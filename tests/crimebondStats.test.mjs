import test from 'node:test';
import assert from 'node:assert/strict';
import loadout, { reconcileWeapon } from '../src/data/loadoutData.js';
import local from '../src/data/payday3_loadout_items.json';
import { getSourceWeapon } from '../src/data/weaponAttachments.js';
import { formatWeaponStat, sortableWeaponStat, comparisonStatColumns } from '../src/features/catalog/components/utils/weaponStats.js';
import { formatEquipmentStat, equipmentStatLabel } from '../src/features/catalog/components/utils/equipmentStats.js';

const byKey = key => ['primary','secondary'].flatMap(slot => Object.values(loadout[slot])).find(w => w.key === key);

test('all five photographed weapons have verified stats, including fixed-mod Iconics', () => {
  const cases = [
    ['Atlantis',74,2,950,50,300,6,12,.3,2.13,2.67,'Full-auto','Wild'],
    ['Dual_Atlantis',54.85,2,950,100,400,8,15,.3,3.69,3.99,'Full-auto','Wild'],
    ['CAR4_516',90,2.8,720,30,300,6,8,.41,1.99,2.27,'Full-auto','Versatile'],
    ['Bullkick500_SharpThunder',319,6,100,5,50,1,2,.5,3.09,3.09,'Semi-auto','Lethal'],
    ['S403_VDM',80,1.6,375,17,170,4,6,.4,1.13,1.56,'Semi-auto','Versatile'],
  ];
  for (const [key,damage,ap,rof,magazine,ammo,min,max,ads,reload,empty,mode,trait] of cases) {
    const w = byKey(key);
    assert.deepEqual([w.stats.damage,w.stats.ap,w.stats.rof,w.stats.magazine],[damage,ap,rof,magazine],key);
    assert.equal(formatWeaponStat(w,'ammo'),String(ammo),key);
    assert.equal(sortableWeaponStat(w,'ammo'),ammo,key);
    assert.deepEqual(w.stats.ammoPickup,{min,max},key);
    assert.equal(formatWeaponStat(w,'ammoPickup'),`${min}–${max}`,key);
    assert.equal(formatWeaponStat(w,'adsTime'),`${ads}s`,key);
    assert.equal(formatWeaponStat(w,'reloadTime'),`${reload}s`,key);
    assert.equal(formatWeaponStat(w,'reloadEmptyTime'),`${empty}s`,key);
    assert.equal(formatWeaponStat(w,'fireMode'),mode,key);
    assert.equal(w.trait,trait,key);
  }
  assert.equal(formatWeaponStat(byKey('CAR4_516'),'adsZoom'),'×1.2');
  assert.equal(formatWeaponStat(byKey('S403_VDM'),'adsZoom'),'×1.1');
  for (const key of ['recoil','stability','accuracy','handling']) {
    assert.equal(byKey('S403_VDM').stats[key],undefined,key);
  }
});

test('in-game ammo is not mistaken for the source ammo limit', () => {
  for (const [key,source,game] of [['Atlantis',450,300],['Dual_Atlantis',300,400]]) {
    const w=byKey(key);
    assert.equal(w.stats.ammo,source);
    assert.equal(w.stats.ammoInGame,game);
    assert.equal(formatWeaponStat(w,'ammoSourceLimit'),String(source));
    assert.equal(getSourceWeapon(w).fireData.ammoInventoryMax,source);
  }
  assert.equal(formatWeaponStat(byKey('CAR4_516'),'ammoSourceLimit'),null);
});

test('standard weapons reconcile additional external data, retaining legacy values and never inventing missing bounds', () => {
  for (const slot of ['primary','secondary']) {
    for (const entry of Object.values(local[slot])) {
      const w=reconcileWeapon(entry);
      if (entry.preset===1) {
        assert.strictEqual(w,entry);
        continue;
      }
      const source=getSourceWeapon(entry);
      if (!source) continue;
      for (const k of ['reloadTime','reloadEmptyTime']) {
        if (Number.isFinite(source[k])) assert.equal(w.stats[k],source[k],entry.key);
      }
      if (source.fireData.ammoPickup) assert.deepEqual(w.stats.ammoPickup,source.fireData.ammoPickup,entry.key);
      if (source.fireData.fireType) assert.equal(w.stats.fireMode,source.fireData.fireType,entry.key);
      for (const k of ['recoil','stability','accuracy','handling']) assert.equal(w.stats[k],entry.stats?.[k],entry.key);
    }
  }
  const unknown = {stats:{}};
  assert.equal(formatWeaponStat(unknown,'adsTime'),null);
  assert.equal(sortableWeaponStat(unknown,'adsTime'),null);
  assert.equal(formatWeaponStat({stats:{ammoPickup:{min:8}}},'ammoPickup'),'min 8');
  assert.equal(formatWeaponStat({stats:{ammoPickup:{max:7}}},'ammoPickup'),'max 7');
  assert.equal(formatWeaponStat({stats:{ammoPickup:{min:1,max:1}}},'ammoPickup'),'1');
  assert.equal(formatWeaponStat(unknown,'ammoPickup'),null);
  const columns=comparisonStatColumns([byKey('Atlantis'),byKey('Dual_Atlantis')]).map(x=>x.key);
  for (const key of ['ammoSourceLimit','ammoPickup','adsTime','reloadTime','reloadEmptyTime','fireMode','trait']) assert.ok(columns.includes(key),key);
  assert.ok(!comparisonStatColumns([unknown]).some(x=>x.key==='adsTime'));
});

test('Snowy, Snitch and Bola Wrangler carry limits, durations, range and effect rates are confirmed', () => {
  const snowy=loadout.deployable[5], snitch=loadout.throwable[9], bola=loadout.tool[6];
  assert.deepEqual(snowy.stats,{duration:40,effectRadius:5,interactionSpeed:.5,weaponHandlingSpeed:.2,damageResistance:.1,charges:6,carryLimit:2});
  assert.deepEqual(snitch.stats,{duration:15,scanInterval:3,scanRadius:6,markDuration:6,damageVsMarked:.2,carryLimit:5});
  assert.deepEqual(bola.stats,{carryLimit:5});
  assert.match(snitch.description,/follow you after entering its range/);
  assert.match(snowy.description,/Snowy drone/);
  assert.match(bola.description,/non-lethal/);
  for (const [item,expected] of [[snowy,['40s','5m','+50%','+20%','+10%',6,2]],[snitch,['15s','3s','6m','6s','+20%',5]],[bola,[5]]]) {
    assert.deepEqual(Object.entries(item.stats).map(([k,v])=>formatEquipmentStat(k,v)),expected);
  }
  assert.equal(equipmentStatLabel('damageVsMarked'),'Damage vs. Marked');
  assert.equal(formatEquipmentStat('activationTime',4),'4s');
  assert.equal(formatEquipmentStat('ap',2),2);
  assert.equal(formatEquipmentStat('damage',null),'N/A');
});
