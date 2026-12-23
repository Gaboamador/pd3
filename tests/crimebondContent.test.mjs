import test from 'node:test';
import assert from 'node:assert/strict';
import loadout from '../src/data/loadoutData.js';
import localLoadout from '../src/data/payday3_loadout_items.json';
import plates from '../src/data/payday3_armor_plates.json';
import perks from '../src/data/perksData.js';
import { auditLoadout } from '../scripts/audit-loadout.mjs';
import { getWeaponByKey, getWeaponModSlots, normalizeModsForWeapon, getWeaponAttachmentMapKey, normalizeLoadoutData } from '../src/build/utils/loadout.utils.js';
import { getEffectiveWeaponPerkKey, validateLoadoutPerks } from '../src/build/utils/perks.utils.js';
import { getWeaponAttachmentSpritePos } from '../src/build/utils/sprites/weaponAttachmentSprites.js';
import { validateArmorPlatesOrder, getArmorMaxPlates } from '../src/build/utils/armor.utils.js';
import { armorPlateCount, randomArmor } from '../src/data/armor.js';
import { createEmptyBuild } from '../src/build/build.utils.js';
import { encodeBuildToUrl, decodeBuildFromUrl } from '../src/build/build.buildUrl.utils.js';
import { createPublicBuildSnapshot, isValidPublicBuildSnapshot } from '../src/build/share/shortBuildLinks.utils.js';

const w = key => getWeaponByKey(loadout, key);

test('both Crimebonds: all seven weapons and four equipment entries have stable IDs and sprites', () => {
  const entries = [
    ['primary',44,'Atlantis',21,4],['primary',45,'Dual_Atlantis',22,3],
    ['primary',46,'Pilum',22,1],['primary',47,'Osiris',22,2],['primary',48,'CAR4_516',22,4],
    ['secondary',24,'S403_VDM',23,2],['secondary',25,'Bullkick500_SharpThunder',23,1],
    ['throwable',8,'GS50Mine',3,1],['throwable',9,'Snitch',3,2],
    ['deployable',5,'Snowy',2,3],['tool',6,'BolaWrangler',2,3],
  ];
  for (const [slot,id,key,r,c] of entries) {
    const def = loadout[slot][id];
    assert.equal(def.key,key);
    assert.equal(def.id,id);
    assert.deepEqual(def.sprite_pos,{r,c});
  }
  assert.deepEqual(w('S403').sprite_pos,{r:5,c:3});
  assert.notDeepEqual(w('S403').sprite_pos,w('S403_VDM').sprite_pos);
});

test('all four Iconics lock exactly their confirmed perks and mods, not Tactical Laser', () => {
  const cases = [
    ['CAR4_516','perk_source_nomad',6],
    ['Bullkick500_SharpThunder','perk_source_wolves',3],
    ['Dual_Atlantis','perk_weapons_free',5],
    ['S403_VDM','perk_baba',4],
  ];
  for (const [key,perk,n] of cases) {
    const def=w(key);
    assert.equal(def.preset,1);
    assert.equal(getEffectiveWeaponPerkKey({perk:'perk_vampire'},def),perk);
    const slots=getWeaponModSlots(def);
    assert.equal(slots.length,n);
    assert.ok(slots.every(s=>s.options.length===1));
    assert.deepEqual(normalizeModsForWeapon(def,{Mag:'invalid',Perk:'Tactical Laser'}),def.fixedMods);
    assert.ok(perks[perk]?.name);
  }
  assert.equal(w('Dual_Atlantis').fixedMods.Mag,'Dual_Atlantis_Mag_Quick');
  assert.equal(getWeaponAttachmentMapKey(w('Dual_Atlantis')),'Dual_Atlantis');
  assert.equal(getWeaponAttachmentMapKey(w('Bullkick500_SharpThunder')),'bullkick500');
});

test('confirmed and pending perk parameters render truthfully', () => {
  assert.match(perks.perk_weapons_free.description,/50% base damage/);
  assert.match(perks.perk_weapons_free.description,/0\.5%/);
  assert.match(perks.perk_weapons_free.description,/3 seconds/);
  assert.match(perks.perk_baba.description,/75%/);
  for (const key of ['perk_source_nomad','perk_source_wolves']) {
    assert.ok(perks[key].description.includes('[value unavailable]'));
    assert.doesNotMatch(perks[key].description,/\{\w+\}/);
  }
  assert.deepEqual(localLoadout.primary[48].stats,{});
  assert.deepEqual(localLoadout.secondary[25].stats,{});
});

test('shared mod images resolve for new weapons and unique unavailable images are not substituted', () => {
  for (const key of ['Pilum','Osiris']) {
    for (const [id,c] of [['Sight_SlimWaywardOptic',13],['Sight_WaywardOptic',14],['BarrelExt_WaywardSilencer',15],['BarrelExt_WaywardWrapSilencer',16]]) {
      assert.deepEqual(getWeaponAttachmentSpritePos(key,id),{r:15,c});
    }
  }
  assert.deepEqual(getWeaponAttachmentSpritePos('Osiris','Sight_AlphaWolf'),{r:15,c:12});
  assert.deepEqual(getWeaponAttachmentSpritePos('Dual_Atlantis','BarrelExt_SkeletonizedComp'),getWeaponAttachmentSpritePos('S403','BarrelExt_SkeletonizedComp'));
  assert.equal(getWeaponAttachmentSpritePos('Dual_Atlantis','Dual_Atlantis_Mag_Quick'),null);
  assert.equal(getWeaponAttachmentSpritePos('bullkick500','Bullkick500_Barrel_Ranged'),null);
});

test('cosmetic HET Operator is not a separate loadout item; generator uses current armor data', () => {
  assert.ok(!Object.values(loadout.armor).some(x=>x.name.includes('HET Operator')));
  assert.ok(!Object.values(loadout.overkill).some(x=>x.name.includes('HET Operator')));
  const het=loadout.overkill[1];
  assert.equal(het.key,'HET5');
  assert.equal(het.name,'HET-5 Red Fox');
  const def=normalizeLoadoutData(loadout).armors.find(x=>x.key==='VanguardFrame');
  assert.equal(getArmorMaxPlates(def),2);
  assert.deepEqual(validateArmorPlatesOrder({key:def.key,plates:['resistant','resistant']},loadout,plates),[]);
  assert.equal(armorPlateCount.Vanguard,2);
  assert.equal(armorPlateCount.Survivalist,3);
  assert.ok(randomArmor(()=>0.99).plates.length>0);
});

test('GS-50 Mine uses confirmed activation time, not a timed detonation', () => {
  const mine=loadout.throwable[8];
  assert.equal(mine.stats.activationTime,4);
  assert.equal(mine.stats.detonationTime,undefined);
  assert.match(mine.description,/Uses Frag Grenade skills/);
  assert.equal(loadout.throwable[9].stats,null);
});

test('build URL and public snapshot preserve new weapon keys, fixed mods, perks and gear', () => {
  const b=createEmptyBuild();
  for (const [slot,key] of [['primary','CAR4_516'],['secondary','Bullkick500_SharpThunder']]) {
    const def=w(key);
    b.loadout[slot]={weaponKey:key,preset:1,mods:normalizeModsForWeapon(def,{}),perk:def.perk};
  }
  Object.assign(b.loadout,{throwable:'Snitch',deployable:'Snowy',tool:'BolaWrangler',armor:{key:'VanguardFrame',plates:['resistant','impact']}});
  assert.deepEqual(validateLoadoutPerks(b.loadout,loadout,perks),[]);
  const decoded=decodeBuildFromUrl(encodeBuildToUrl(b));
  assert.deepEqual(decoded.loadout,b.loadout);
  const snap=createPublicBuildSnapshot(b);
  assert.ok(isValidPublicBuildSnapshot(snap));
  assert.deepEqual(snap.loadout,b.loadout);
});

test('loadout audit: shared sheet bounds, references, unique IDs and generated map agree', () => {
  const result=auditLoadout();
  assert.deepEqual(result.errors,[]);
  assert.equal(result.counts.normalWeapons,42);
  assert.equal(result.counts.iconics,31);
  assert.equal(result.counts.attachmentImages,1141);
});
