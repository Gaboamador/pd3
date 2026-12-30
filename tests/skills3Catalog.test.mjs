import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import {
  roles, skills, weapons, groups, traits, tags, costs, skillById, weaponByKey,
  matchesText, highlightParts, filterSkills, filterWeapons, filterRoles,
  compatibleWeapons, compatibleSkills, matchingEffectTags,
} from "../src/features/catalog/skills3/catalogModel.js";

const json = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const legacy = json("../src/data/payday3_loadout_items.json");
const source = json("../src/data/skills3/skillinfo.json");
const mapping = json("../src/data/skills3/weaponTraits.json");

test("Skills 3.0: 148 unique skills, five groups, nine roles, nine role perks", () => {
  assert.equal(skills.length, 148);
  assert.equal(skillById.size, 148);
  assert.deepEqual(groups, ["Cunning", "Firepower", "Logistics", "Ordnance", "Survival"]);
  assert.equal(roles.length, 9);
  assert.equal(new Set(roles.map(role => role.id)).size, 9);
  assert.equal(new Set(roles.map(role => role.perk.name)).size, 9);
  assert.deepEqual(costs, [1, 2, 3, 4, 5, 6]);
  assert.ok(skills.every(skill => skill.name && skill.desc && Array.isArray(skill.tags)));
  for (const group of source.skillGroups) {
    for (const original of group.skills) {
      const item = skillById.get(original.id);
      for (const key of ["id", "name", "cost", "icon", "desc", "tags"]) assert.deepEqual(item[key], original[key]);
      assert.ok(!Object.hasOwn(item, "unlock"));
      assert.ok(!Object.hasOwn(item, "unlockMethod"));
    }
  }
});

test("all 166 icon references exist, unique, no extra icons", () => {
  const referenced = [...skills.map(skill => skill.icon), ...roles.flatMap(role => [role.icon, role.perk.icon])];
  assert.equal(new Set(referenced).size, 166);
  const folder = new URL("../public/skills3/icons/", import.meta.url);
  assert.deepEqual(readdirSync(folder).sort(), referenced.slice().sort());
  for (const icon of referenced) {
    assert.ok(existsSync(new URL(icon, folder)));
    assert.match(readFileSync(new URL(icon, folder), "utf8"), /<svg\b/);
  }
});

test("role references resolve and are bidirectional, without treating roles as skill groups", () => {
  for (const role of roles) {
    for (const id of role.skills) assert.ok(skillById.get(id).roleIds.includes(String(role.id)));
    assert.deepEqual(filterSkills({ role: role.id }).map(skill => skill.id).sort(), role.skills.slice().sort());
  }
  for (const skill of skills) {
    for (const id of skill.roleIds) assert.ok(roles.find(role => String(role.id) === id).skills.includes(skill.id));
  }
  assert.deepEqual(filterRoles("Tank").filter(role => role.perk.name === "Tank").map(role => role.name), ["Enforcer"]);
  assert.ok(filterRoles("Drone Domination").some(role => role.name === "Operator"));
});

test("all 41 supplied traits, 1 source addition and S40 Partisan map exactly to base weapons with stable keys", () => {
  assert.equal(weapons.length, 43);
  assert.equal(weaponByKey.size, 43);
  assert.equal(traits.length, 7);
  assert.deepEqual(Object.fromEntries(traits.map(trait => [trait, filterWeapons({ trait }).length])), {
    Brutal: 6, "Close Quarters": 4, Lethal: 4, Precision: 7, Tactical: 7, Versatile: 6, Wild: 9,
  });
  assert.deepEqual(weapons.map(weapon => weapon.key).sort(), Object.keys(mapping.traitsByWeaponKey).filter(key => key !== "Dual_Atlantis").sort());
  const names = "CAR-4|KU-59|Northwest B-9|VF-7S|Adelig RG5|Chanit S3|Skogskrigare AG-9|Pilum MPAR|Ziv Commando|SG Compact-7|FIK PC9|WAR-45|ATK-7|Russell JB-9|SA A144|Reinfeld 900S|Gila LRR|FIK 22 TLR|Spearfish 1895|Mosconi 12 Classic|Reinfeld 880|FSA-12G|M7 Pursuivant|TAS-12|Locomotive 12G|Justicar|Dual Grimshot|Blyspruta MX63|Zokas-17|Signature 40|Signature 403|SP Model 11|Stryk 7|Picchio Duro 5|Tribune 32|Garstini Viper .50AE|Jackknife SE5|Sforza Bison|J&M Castigo 44|Bullkick 500|Dual Outlaw";
  const suppliedTraits = "Versatile|Brutal|Wild|Precision|Precision|Tactical|Versatile|Tactical|Wild|Tactical|Close Quarters|Brutal|Versatile|Close Quarters|Tactical|Precision|Lethal|Wild|Precision|Brutal|Precision|Wild|Tactical|Brutal|Close Quarters|Wild|Versatile|Wild|Brutal|Tactical|Versatile|Brutal|Precision|Versatile|Wild|Lethal|Close Quarters|Precision|Lethal|Lethal|Wild";
  names.split("|").forEach((name, i) => assert.equal(weapons.find(w => w.name === name)?.trait, suppliedTraits.split("|")[i]));
});

test("all 43 base weapon identities resolve; populated sprites match local definitions", () => {
  const existing = ["primary", "secondary"].flatMap(slot => Object.values(legacy[slot]).filter(w => w.preset === 0));
  assert.equal(existing.length, 43);
  for (const old of existing) {
    const current = weaponByKey.get(old.key);
    assert.equal(current.legacyKey, old.key);
    for (const field of ["name", "slot", "type", "sprite_pos"]) assert.deepEqual(current[field], old[field]);
  }
  for (const key of ["Pilum", "Osiris", "Atlantis"]) {
    assert.ok(weaponByKey.get(key).sprite_pos);
    assert.equal(weaponByKey.get(key).legacyKey, key);
  }
  assert.deepEqual(filterWeapons({weapon:"skills3:pilum-mpar"}).map(w=>w.key),["Pilum"]);
  assert.deepEqual(filterSkills({weapon:"skills3:gila-lrr"}),filterSkills({weapon:"Osiris"}));
  assert.ok(!["primary", "secondary"].some(slot => Object.values(legacy[slot]).some(w => w.key.startsWith("skills3:"))));
});

test("weapon query matches trait, type, name and filters intersect", () => {
  assert.deepEqual(filterWeapons({ q: "  WILD " }), filterWeapons({ trait: "Wild" }));
  assert.deepEqual(filterWeapons({ q: "vf7s" }).map(w => w.key), ["VF7S"]);
  assert.deepEqual(filterWeapons({ slot: "primary", type: "shotgun", trait: "Wild" }).map(w => w.name), ["FSA-12G"]);
  assert.deepEqual(filterWeapons({ trait: "Wild", type: "shotgun", slot: "secondary" }).map(w => w.name), ["Justicar"]);
  assert.deepEqual(filterWeapons({ trait: "Lethal", type: "marksman" }).map(w => w.name), ["Gila LRR"]);
  assert.equal(filterWeapons({ trait: "Wild", type: "lmg" })[0].name, "Blyspruta MX63");
  assert.equal(filterWeapons({ slot: "overkill" }).length, 0);
});

test("skill search name, description and tag; combine group, tag and cost", () => {
  assert.ok(filterSkills({ q: "reload" }).some(skill => skill.name === "Rapid Reload"));
  assert.ok(filterSkills({ q: "ammo drop" }).some(skill => skill.name === "Spoils of War"));
  assert.ok(filterSkills({ q: "SMG" }).some(skill => skill.tags.includes("SMG")));
  const result = filterSkills({ q: "reload", group: "Firepower", tag: "Versatile", cost: 2 });
  assert.deepEqual(result.map(skill => skill.name), ["Rapid Reload"]);
  assert.ok(tags.includes("Close Quarters"));
  assert.deepEqual(filterSkills({ q: "nonexistentxyz" }), []);
  assert.equal(filterSkills({}).length, 148);
});

test("literal punctuation and repeated highlight are safe and preserve the original text", () => {
  assert.equal(matchesText("[", ["reload"]), false);
  assert.equal(matchesText("C++", ["C++"]), true);
  assert.equal(matchesText("C++", ["Combat"]), false);
  assert.equal(matchesText("10%", ["10 seconds"]), false);
  assert.equal(matchesText("car4", ["CAR-4"]), true);
  for (const [text, query, count] of [
    ["Reload then reload", "reload", 2],
    ["[alpha] [beta]", "[", 2],
    ["CAR-4", "car4", 1],
    ["unchanged", "(", 0],
    ["   ", "", 0],
  ]) {
    const parts = highlightParts(text, query);
    assert.equal(parts.map(p => p.text).join(""), text);
    assert.equal(parts.filter(p => p.match).length, count);
  }
});

test("effect relations are OR by exact weapon tags and bidirectional", () => {
  const ricochet = skills.find(s => s.name === "Ricochet");
  const gila = weapons.find(w => w.name === "Gila LRR");
  assert.deepEqual(matchingEffectTags(ricochet, gila), ["Marksman", "Lethal"]);
  assert.ok(matchingEffectTags(ricochet, weaponByKey.get("A114")).includes("Marksman"));
  assert.ok(matchingEffectTags(ricochet, weaponByKey.get("Bullkick500")).includes("Lethal"));
  assert.deepEqual(matchingEffectTags(ricochet, weaponByKey.get("CAR4")), []);
  for (const skill of skills) {
    for (const w of compatibleWeapons(skill)) assert.ok(compatibleSkills(w).includes(skill));
    assert.deepEqual(filterWeapons({ skill: skill.id }), compatibleWeapons(skill));
  }
  for (const weapon of weapons) assert.deepEqual(filterSkills({ weapon: weapon.key }), compatibleSkills(weapon));
  assert.deepEqual(compatibleWeapons(skills.find(s => s.name === "Locksmith")), []);
  assert.deepEqual(filterSkills({ weapon: "unknown" }), []);
});

test("old unlock data and URL filters no longer influence the active catalog", () => {
  assert.ok(roles.every(role => !Object.hasOwn(role, "unlock")));
  assert.deepEqual(filterSkills({ unlock: "Challenge" }), filterSkills({}));
  assert.deepEqual(filterSkills({}, { challenges: true }), filterSkills({}));
  assert.deepEqual(filterWeapons({ challenge: "old-id" }), filterWeapons({}));
  assert.deepEqual(filterSkills({ q: "double kills" }), []);
  assert.deepEqual(filterRoles("Crimebond"), []);
});

test("only Skills, Weapons and Roles tabs remain; role skill links are preserved", () => {
  const jsx = readFileSync(new URL("../src/features/catalog/skills3/Skills3Catalog.jsx", import.meta.url), "utf8");
  assert.doesNotMatch(jsx, /Unlock Challenges|Unlock Method|styles\.unlock|Associated Skills:<\/span>|challengeWeaponRequirement/);
  assert.match(jsx, /View all associated Skills/);
  assert.match(jsx, /role\.skills\.map/);
});
