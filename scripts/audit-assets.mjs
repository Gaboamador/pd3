// Read-only inventory of game asset references. Run from any working directory.
import { readFileSync, statSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import loadout from '../src/data/loadoutData.js';
import perks from '../src/data/perksData.js';
import plates from '../src/data/payday3_armor_plates.json';
import legacySkills from '../src/data/payday3_skills.json';
import legacyGroups from '../src/data/payday3_skill_groups.json';
import skillinfo from '../src/data/skills3/skillinfo.json';
import { heists } from '../src/data/heists.js';
import { getAttachment } from '../src/data/weaponAttachments.js';
import { getWeaponModSlots, getWeaponAttachmentMapKey } from '../src/build/utils/loadout.utils.js';
import { WEAPON_MOD_SLOT_SPRITES } from '../src/build/utils/sprites/weaponModSlotMap.js';
import { WEAPON_PLACEHOLDERS, LOADOUT_PLACEHOLDERS } from '../src/build/utils/sprites/placeholders.js';
import * as weapons from '../src/build/utils/sprites/weaponSprites.js';
import * as overkills from '../src/build/utils/sprites/overkillsSprites.js';
import * as armors from '../src/build/utils/sprites/armorsSprites.js';
import * as armorPlates from '../src/build/utils/sprites/platesSprites.js';
import * as throwables from '../src/build/utils/sprites/throwablesSprites.js';
import * as deployables from '../src/build/utils/sprites/deployablesSprites.js';
import * as tools from '../src/build/utils/sprites/toolsSprites.js';
import * as mods from '../src/build/utils/sprites/weaponAttachmentSprites.js';
import * as slots from '../src/build/utils/sprites/weaponModsSprites.js';
import * as perkSheet from '../src/build/utils/sprites/perksSprites.js';
import * as overkillMods from '../src/build/utils/sprites/overkillModsSprites.js';
import * as skills from '../src/build/utils/sprites/skillsSprites.js';
import * as groups from '../src/build/utils/sprites/skillGroupSprites.js';

const sheet = (m,p) => ({url:m[`${p}_SPRITE_URL`],cols:m[`${p}_SPRITE_COLS`],rows:m[`${p}_SPRITE_ROWS`],width:m[`${p}_SPRITE_IMAGE_W`],height:m[`${p}_SPRITE_IMAGE_H`]});
const sheets = {primary:sheet(weapons,'WEAPON'),secondary:sheet(weapons,'WEAPON'),overkill:sheet(overkills,'OVERKILL'),armor:sheet(armors,'ARMOR'),plate:sheet(armorPlates,'PLATE'),throwable:sheet(throwables,'THROWABLE'),deployable:sheet(deployables,'DEPLOYABLE'),tool:sheet(tools,'TOOL'),attachment:sheet(mods,'WEAPON_ATTACHMENT'),slot:sheet(slots,'WEAPON_MOD'),perk:sheet(perkSheet,'PERK'),overkillMod:sheet(overkillMods,'OVERKILL_MOD'),legacySkill:sheet(skills,'SKILL'),legacyGroup:sheet(groups,'SKILL_GROUP')};
const samePos = (a,b) => a && b && a.r===b.r && a.c===b.c;
export function auditAssets({root=new URL('../',import.meta.url)}={}) {
  const issues=[], totals={}, badSheets=new Map();
  const add=(category,key,name,status,asset,context='')=>{totals[category]??={checked:0,missing:0,placeholder:0,invalid:0};totals[category].checked++;if(status!=='ok'){totals[category][status]++;issues.push({category,key,name,status,asset,context});}};
  for(const s of Object.values(sheets)) {
    if(badSheets.has(s.url)) continue;
    try {const b=readFileSync(new URL('public'+s.url,root));if(b.subarray(12,16).toString()!=='IHDR'||b.readUInt32BE(16)!==s.width||b.readUInt32BE(20)!==s.height) badSheets.set(s.url,'invalid PNG dimensions/header');}
    catch {badSheets.set(s.url,'missing or unreadable sheet');}
  }
  function sprite(category,key,name,pos,s,context='',fallback=null){
    const status=!pos?'missing':badSheets.has(s.url)||!Number.isInteger(pos.r)||!Number.isInteger(pos.c)||pos.r<1||pos.c<1||pos.r>s.rows||pos.c>s.cols?'invalid':samePos(pos,fallback)?'placeholder':'ok';
    add(category,key,name,status,s.url+(pos?` (${pos.r},${pos.c})`:''),context);
  }
  function file(category,key,name,path){let status='ok';if(!path)status='missing';else try{if(!statSync(new URL(path,root)).isFile())status='invalid';}catch{status='missing';}add(category,key,name,status,path??'');}
  for(const [category,items] of Object.entries(loadout)) for(const item of Object.values(items)){
    sprite(item.preset===1?'iconic':category,item.key,item.name,item.sprite_pos,sheets[category],'',WEAPON_PLACEHOLDERS[category]??LOADOUT_PLACEHOLDERS[category]);
    if(!['primary','secondary'].includes(category))continue;
    for(const {slot,options} of getWeaponModSlots(item)){
      sprite('slot',slot,slot,WEAPON_MOD_SLOT_SPRITES[slot],sheets.slot,item.key);
      for(const o of options){if(!o.id||o.isDefault)continue;const mapKey=getWeaponAttachmentMapKey(item);sprite('attachment',o.id,getAttachment(o.id)?.displayName??o.id,mods.getWeaponAttachmentSpritePos(mapKey,o.id),sheets.attachment,`${item.key} / ${slot} (map: ${mapKey})`);}
    }
  }
  for(const p of Object.values(plates))sprite('plate',p.key,p.name,p.sprite_pos,sheets.plate);
  for(const p of Object.values(perks)){const ov=p.scope==='overkill';sprite(ov?'overkillMod':'perk',p.key,p.name,p.sprite_pos,ov?sheets.overkillMod:sheets.perk,'',ov?null:perkSheet.PERK_SPRITE_FALLBACK_POS);}
  for(const p of Object.values(legacySkills))sprite('legacySkill',p.key,p.name,p.sprite,sheets.legacySkill);
  for(const p of Object.values(legacyGroups))sprite('legacyGroup',p.key,p.name,p.sprite,sheets.legacyGroup);
  for(const g of skillinfo.skillGroups)for(const p of g.skills)file('skill3',p.id,p.name,p.icon?`public/skills3/icons/${p.icon}`:null);
  for(const r of skillinfo.roles){file('role',String(r.id),r.name,r.icon?`public/skills3/icons/${r.icon}`:null);file('rolePerk',String(r.id),r.perk.name,r.perk.icon?`public/skills3/icons/${r.perk.icon}`:null);}
  for(const h of heists)file('heist',h,h,`src/assets/heists/${h.replace(/&/g,'And').replace(/\s+/g,'_')}.webp`);
  const grouped=new Map();for(const i of issues){const k=JSON.stringify([i.category,i.key,i.status]);if(!grouped.has(k))grouped.set(k,{category:i.category,key:i.key,name:i.name,status:i.status,references:[]});grouped.get(k).references.push({asset:i.asset,context:i.context});}
  return {
    totals,
    sheetErrors: [...badSheets].map(([asset, reason]) => ({ asset, reason })),
    issues: [...grouped.values()].sort((a, b) =>
      a.category.localeCompare(b.category) ||
      (a.category === 'perk'
        ? a.name.localeCompare(b.name)
        : a.key.localeCompare(b.key))
    ),
    referenceCount: issues.length
  };
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2);if(args.some(a=>!['--json','--strict'].includes(a))){console.error('Usage: npm run audit:assets -- [--json] [--strict]');process.exitCode=2;}else{
 const r=auditAssets();if(args.includes('--json'))console.log(JSON.stringify(r,null,2));else{console.table(r.totals);for(const e of r.sheetErrors)console.error('ERROR:',e.asset,e.reason);for(const i of r.issues){console.log(`[${i.status.toUpperCase()}] ${i.category}: ${i.name} [${i.key}]`);for(const ref of i.references)console.log(`  ${ref.context?ref.context+' — ':''}${ref.asset||'(no file assigned)'}`);}console.log(`${r.issues.length} grouped issues; ${r.referenceCount} affected references.`);}
 if(r.sheetErrors.length||r.issues.some(i=>i.status==='invalid')||(args.includes('--strict')&&r.issues.length))process.exitCode=1;
 }}
