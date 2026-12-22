import test from "node:test";
import assert from "node:assert/strict";
import LZString from "lz-string";
import { createEmptyBuild, loadBuildFromSession, saveBuildToSession } from "../src/build/build.utils.js";
import { selectUsedSkillPoints } from "../src/build/build.selectors.js";
import { SKILLS_3, LEGACY_SKILLS, getSkillSystem, filterSkillSystem, slotAssignments } from "../src/build/skillSystem.js";
import { roles3ById, skills3ById, effectiveSkillIds, freeSkillIds, paidSkillIds, usedSkills3Points, toggleSkill3, selectRole3, resetSkills3, validateSkills3 } from "../src/build/skills3Model.js";
import { encodeBuildToUrl, decodeBuildFromUrl } from "../src/build/build.buildUrl.utils.js";
import { createPublicBuildSnapshot, isValidPublicBuildSnapshot } from "../src/build/share/shortBuildLinks.utils.js";
import { buildSearchIndex } from "../src/library/utils/buildSearchIndex.js";
import { filterBuilds } from "../src/library/utils/librarySearchEngine.js";
import { getSourceWeapon, getSourceModSlots, getSourcePerkIds, resolveAttachmentKey } from "../src/data/weaponAttachments.js";
import { normalizeModsForWeapon } from "../src/build/utils/loadout.utils.js";
import { getWeaponPerks } from "../src/build/utils/perks.utils.js";
import loadout from "../src/data/loadoutData.js";
import perks from "../src/data/perksData.js";
import legacySkills from "../src/data/payday3_skills.json";
import { saveBuildToLibrary, loadBuildLibrary, assignBuildSlot, setBuildLegacy } from "../src/utils/buildLibrary.local.js";

const madDog = [...roles3ById.values()].find(r => r.name === "Mad Dog");
const paid = [...skills3ById.values()].find(s => !madDog.skills.includes(s.id) && s.cost === 2);
const modern = () => createEmptyBuild();
const store = () => {const m = new Map();return { getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k) };};

test("new build defaults to 3.0; old build markers and archived flags are independent", () => {
  assert.equal(getSkillSystem(modern()), SKILLS_3);
  assert.equal(getSkillSystem({version:1,isLegacy:false}), LEGACY_SKILLS);
  assert.equal(getSkillSystem({...modern(),isLegacy:true}), SKILLS_3);
  assert.equal(getSkillSystem(createEmptyBuild(LEGACY_SKILLS)), LEGACY_SKILLS);
});
test("role gives exactly its data-defined skills for zero points; locked toggle is no-op", () => {
  let b = selectRole3(modern(), madDog.id);
  assert.equal(usedSkills3Points(b),0);
  assert.deepEqual([...freeSkillIds(b)],madDog.skills);
  assert.deepEqual([...effectiveSkillIds(b)],madDog.skills);
  for (const id of madDog.skills) assert.equal(toggleSkill3(b,id),b);
  assert.equal(toggleSkill3(b,"unknown"),b);
  assert.deepEqual(b.skills,{});
  assert.deepEqual(validateSkills3(b),[]);
});
test("changing role refunds overlap, reset keeps grants, removing role removes grants", () => {
  const g=madDog.skills[0];
  let b=toggleSkill3(toggleSkill3(modern(),g),paid.id);
  assert.equal(usedSkills3Points(b),skills3ById.get(g).cost+paid.cost);
  b=selectRole3(b,madDog.id);
  assert.equal(usedSkills3Points(b),paid.cost);
  assert.equal(b.skills[g],undefined);
  assert.deepEqual(paidSkillIds(b),[paid.id]);
  b=resetSkills3(b);
  assert.equal(b.roleId,madDog.id);
  assert.equal(effectiveSkillIds(b).size,madDog.skills.length);
  const other=[...roles3ById.values()].find(r=>r.id!==madDog.id);
  b=selectRole3(b,other.id);
  assert.deepEqual([...effectiveSkillIds(b)],other.skills);
  b=selectRole3(b,null);
  assert.equal(effectiveSkillIds(b).size,0);
  assert.deepEqual(b.skills,{});
});
test("never exceed 51 points; removing selected skills still works at cap", () => {
  let b=modern();
  for (const s of skills3ById.values()) b=toggleSkill3(b,s.id);
  assert.equal(usedSkills3Points(b),51);
  const notSelected=[...skills3ById.keys()].find(id=>!b.skills[id]);
  assert.equal(toggleSkill3(b,notSelected),b);
  const id=paidSkillIds(b)[0];
  assert.equal(usedSkills3Points(toggleSkill3(b,id)),51-skills3ById.get(id).cost);
  assert.equal(selectUsedSkillPoints(b,legacySkills),51);
});
test("invalid role, unknown skills, duplicate paid/free or over-budget payloads cannot be exported", () => {
  for (const b of [
    {...modern(),roleId:9999},
    {...modern(),skills:{unknown:true}},
    {...modern(),skills:{[paid.id]:{base:true}}},
    {...selectRole3(modern(),madDog.id),skills:{[madDog.skills[0]]:true}},
    {...modern(),skills:Object.fromEntries([...skills3ById.keys()].map(id=>[id,true]))}
  ]) {
    assert.ok(validateSkills3(b).length);
    assert.equal(encodeBuildToUrl(b),null);
    assert.throws(()=>createPublicBuildSnapshot(b));
  }
});
test("new URL and short snapshot preserve paid skills, role, mods and all other loadout", () => {
  const weapon=Object.values(loadout.primary).find(w=>w.key==="DualOutlaw");
  const mods=normalizeModsForWeapon(weapon,{Barrel:"DualOutlaw_Barrel_Ranged"});
  const b={...toggleSkill3(selectRole3(modern(),madDog.id),paid.id),id:"private",name:"Test build",slot:9,isLegacy:false};
  b.loadout={...b.loadout,primary:{weaponKey:weapon.key,mods,preset:0,perk:"perk_trickshot"},throwable:"x",overkill:"y",overkillConfig:{a:"b"},armor:{key:"z",plates:["q",null]}};
  const code=encodeBuildToUrl(b);
  assert.ok(code);
  const raw=JSON.parse(LZString.decompressFromEncodedURIComponent(code));
  assert.equal(raw.v,2);
  assert.deepEqual(raw.s,[paid.id]);
  const decoded=decodeBuildFromUrl(code);
  assert.equal(decoded.skillSystem,SKILLS_3);
  assert.equal(decoded.roleId,madDog.id);
  assert.deepEqual(decoded.skills,b.skills);
  assert.deepEqual(decoded.loadout,b.loadout);
  const snapshot=createPublicBuildSnapshot(b);
  assert.ok(isValidPublicBuildSnapshot(snapshot));
  assert.equal(snapshot.roleId,madDog.id);
  assert.deepEqual(snapshot.skills,b.skills);
  assert.equal(snapshot.id,undefined);
  assert.equal(snapshot.slot,undefined);
  raw.s.push(raw.s[0]);
  assert.equal(decodeBuildFromUrl(LZString.compressToEncodedURIComponent(JSON.stringify(raw))),null);
});
test("legacy compressed URLs keep v1, historical indexed skills and loadout", () => {
  const key=Object.keys(legacySkills)[0];
  const old={...createEmptyBuild(LEGACY_SKILLS),name:"Old",skills:{[key]:{base:true,aced:true}}};
  delete old.skillSystem;
  const encoded=encodeBuildToUrl(old);
  assert.equal(JSON.parse(LZString.decompressFromEncodedURIComponent(encoded)).v,1);
  const decoded=decodeBuildFromUrl(encoded);
  assert.equal(getSkillSystem(decoded),LEGACY_SKILLS);
  assert.deepEqual(decoded.skills,old.skills);
  assert.deepEqual(decoded.loadout,old.loadout);
  assert.equal(encodeBuildToUrl(decoded),encoded);
});
test("session and local library survive roundtrip; archive and slot changes do not cross systems", () => {
  globalThis.sessionStorage=store();
  globalThis.localStorage=store();
  assert.equal(getSkillSystem(loadBuildFromSession()),SKILLS_3);
  const b={...toggleSkill3(selectRole3(modern(),madDog.id),paid.id),id:"a",slot:1};
  const old={...createEmptyBuild(LEGACY_SKILLS),id:"old",slot:1};
  const c={...modern(),id:"c",slot:2};
  saveBuildToSession(b);
  assert.deepEqual(loadBuildFromSession(),b);
  for(const x of [b,c,old])saveBuildToLibrary(x);
  assert.deepEqual(filterSkillSystem(loadBuildLibrary(),SKILLS_3).map(x=>x.id),["a","c"]);
  assert.deepEqual(slotAssignments(loadBuildLibrary(),"a",1).map(x=>[x.id,x.slot]),[["a",1]]);
  assignBuildSlot("c",1);
  assert.deepEqual(loadBuildLibrary().map(x=>[x.id,x.slot]),[["a",null],["c",1],["old",1]]);
  setBuildLegacy("c",true);
  assert.equal(getSkillSystem(loadBuildLibrary().find(x=>x.id==="c")),SKILLS_3);
});
test("search finds paid and role-granted IDs and role, not fake aced skills", () => {
  const b=toggleSkill3(selectRole3(modern(),madDog.id),paid.id);
  const indexed={...b,__searchIndex:buildSearchIndex(b,{loadoutData:loadout,perksData:perks})};
  for(const id of [...madDog.skills,paid.id]) {
    assert.equal(filterBuilds([indexed],[{type:"skill",key:id,state:"any"}],{}).length,1);
    assert.equal(filterBuilds([indexed],[{type:"skill",key:id,state:"aced"}],{}).length,0);
  }
  assert.equal(filterBuilds([indexed],[{type:"role",key:String(madDog.id)}],{}).length,1);
});
test("all 43 weapons resolve against external data; source stats and perk lists match", () => {
 const weapons=["primary","secondary"].flatMap(slot=>Object.values(loadout[slot])).filter(w=>w.preset===0);
 assert.equal(weapons.length,43);
 for(const weapon of weapons){
   const source=getSourceWeapon(weapon);
   assert.ok(source,weapon.key);
   assert.equal(weapon.stats.damage,source.fireData.damageDistanceArray[0].damage);
   assert.ok(getSourceModSlots(weapon).length,weapon.key);
   assert.deepEqual(new Set(getWeaponPerks(perks,weapon.type,weapon).map(p=>resolveAttachmentKey(p.sourceKey))),new Set(getSourcePerkIds(weapon)),weapon.key);
 }
 for(const key of ["Pilum","Osiris","Atlantis","Dual_Atlantis"]){
   const w=weapons.find(x=>x.key===key);
   assert.ok(w);assert.equal(w.sprite_pos,null);
 }
});
test("new external mod names and old IDs resolve to the same stable saved mod",()=>{
 const w=Object.values(loadout.primary).find(w=>w.key==="DualOutlaw");
 assert.equal(normalizeModsForWeapon(w,{Barrel:"Outlaw_Barrel_Long",BarrelExtension:"BarrelExt_BruteCompensator"}).Barrel,"DualOutlaw_Barrel_Ranged");
 assert.equal(normalizeModsForWeapon(w,{BarrelExtension:"BarrelExt_BruteCompensator"}).BarrelExtension,"BarrelExt_BruteComp");
});
