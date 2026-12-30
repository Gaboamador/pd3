import test from 'node:test';
import assert from 'node:assert/strict';
import { auditAssets } from '../scripts/audit-assets.mjs';

test('asset audit checks all catalog categories and groups missing references',()=>{
 const r=auditAssets();
 for(const category of ['primary','secondary','iconic','attachment','perk','overkillMod','plate','armor','throwable','deployable','tool','legacySkill','legacyGroup','skill3','role','rolePerk','heist','slot'])assert.ok(r.totals[category].checked>0,category);
 assert.deepEqual(r.sheetErrors,[]);
 assert.equal(r.referenceCount,r.issues.reduce((n,i)=>n+i.references.length,0));
 assert.equal(new Set(r.issues.map(i=>JSON.stringify([i.category,i.key,i.status]))).size,r.issues.length);
 for(const i of r.issues.filter(i=>i.category==='attachment'))assert.ok(i.references.every(ref=>ref.context.includes('map:')));
});
test('missing files and sprite sheets are detected without modifying data',()=>{
 const r=auditAssets({root:new URL('./nonexistent-fixture/',import.meta.url)});
 assert.ok(r.sheetErrors.length>0);
 assert.equal(r.totals.skill3.missing,r.totals.skill3.checked);
 assert.ok(r.totals.primary.invalid>0);
});

test('los nueve nuevos iconos de perks resuelven a posiciones únicas', async()=>{
 const {default:perks}=await import('../src/data/perksData.js');
 const {default:definitions}=await import('../src/data/payday3_perks.json');
 const keys=['perk_source_wolves','perk_bounce_back','perk_source_bounty','perk_baba','perk_quickshot','perk_spray_and_pray','perk_source_nomad','perk_viper_strike','perk_weapons_free'];
 const coords=new Set();
 const audit=auditAssets();
 for(const key of keys){
  const pos=perks[key]?.sprite_pos;
  assert.ok(pos,key);
  assert.deepEqual(pos,definitions[key].sprite_pos,key);
  const coord=`${pos.r},${pos.c}`;
  assert.ok(!coords.has(coord),key);
  coords.add(coord);
  assert.ok(!audit.issues.some(i=>i.category==='perk'&&i.key===key),key);
 }
 assert.equal(definitions.perk_source_bounty.sourceKey,'Perk_Bounty');
 assert.deepEqual(definitions.perk_source_bounty.values,{});
});

test('PD5 y Dual Atlantis tienen imágenes con referencias persistentes y sin duplicar el magazine de Atlantis',async()=>{
 const {default:positions}=await import('../src/data/weapon_attachment_sprite_positions.json');
 const {getWeaponAttachmentSpritePos}=await import('../src/build/utils/sprites/weaponAttachmentSprites.js');
 const {readFileSync}=await import('node:fs');
 const manifest=JSON.parse(readFileSync(new URL('../tools/weapon-mod-sources/pd3_sprite_project.json',import.meta.url),'utf8'));
 const mapping=JSON.parse(readFileSync(new URL('../tools/weapon-mod-sources/mapa_mods.json',import.meta.url),'utf8'));
 for(const key of ['PD5_Mag_Extended','PD5_Mag_Quick']){
  const item=manifest.items.find(x=>x.filename===mapping.PD5[key]);
  assert.ok(item,key);
  const {r,c}=item;
  assert.ok(manifest.occupiedIndices.includes((r-1)*manifest.projectConfig.cols+c-1),key);
  assert.deepEqual(getWeaponAttachmentSpritePos('PD5',key),{r,c});
 }
 assert.notDeepEqual(positions.PD5.PD5_Mag_Extended,positions.PD5.PD5_Mag_Quick);
 assert.equal(mapping.Dual_Atlantis.Dual_Atlantis_Mag_Quick,mapping.Atlantis.Atlantis_Mag_Quick);
 assert.ok(positions.Atlantis.Atlantis_Mag_Quick);
 assert.deepEqual(getWeaponAttachmentSpritePos('Dual_Atlantis','Dual_Atlantis_Mag_Quick'),positions.Atlantis.Atlantis_Mag_Quick);
 const audit=auditAssets();
 for(const key of ['PD5_Mag_Extended','PD5_Mag_Quick','Dual_Atlantis_Mag_Quick'])assert.ok(!audit.issues.some(i=>i.category==='attachment'&&i.key===key),key);
});
