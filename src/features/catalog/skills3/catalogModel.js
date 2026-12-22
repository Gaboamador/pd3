import skillinfo from "../../../data/skills3/skillinfo.json";
import weaponTraits from "../../../data/skills3/weaponTraits.json";
import loadoutData from "../../../data/loadoutData.js";
import { normalize } from "../../../library/utils/normalize.js";
import { formatWeaponSlotLabel, formatWeaponTypeLabel } from "../../../utils/searchPresentation.utils.js";

// The new data is read-only and independent of legacy skill IDs and build rules.
export const roles = skillinfo.roles.map(({ id, name, icon, desc, perk, skills }) => ({
  id, name, icon, desc, perk, skills,
}));
const roleIdsBySkill = new Map();
for (const role of roles) {
  for (const id of role.skills) {
    const associated = roleIdsBySkill.get(id) ?? [];
    associated.push(String(role.id));
    roleIdsBySkill.set(id, associated);
  }
}

export const skills = skillinfo.skillGroups.flatMap(group =>
  group.skills.map(({ id, name, cost, icon, desc, tags }) => ({
    id, name, cost, icon, desc, tags,
    group: group.name,
    roleIds: roleIdsBySkill.get(id) ?? [],
  }))
).sort((a, b) => a.name.localeCompare(b.name));

export const skillById = new Map(skills.map(skill => [skill.id, skill]));
export const roleById = new Map(roles.map(role => [String(role.id), role]));
export const groups = skillinfo.skillGroups.map(group => group.name);
export const tags = [...new Set(skills.flatMap(skill => skill.tags))].sort((a, b) => a.localeCompare(b));
export const costs = [...new Set(skills.map(skill => skill.cost))].sort((a, b) => a - b);

const { traitsByWeaponKey } = weaponTraits;

export const weapons = ["primary", "secondary"].flatMap(slot =>
  Object.values(loadoutData[slot] ?? {})
    .filter(weapon => weapon.preset !== 1 && (weapon.trait || traitsByWeaponKey[weapon.key]))
    .map(weapon => ({
      key: weapon.key, name: weapon.name, type: weapon.type, slot,
      sprite_pos: weapon.sprite_pos, legacyKey: weapon.key,
      trait: weapon.trait ?? traitsByWeaponKey[weapon.key],
      typeLabel: formatWeaponTypeLabel(weapon.type),
      slotLabel: formatWeaponSlotLabel(slot),
    }))
).sort((a, b) => a.name.localeCompare(b.name));

export const weaponByKey = new Map(weapons.map(weapon => [weapon.key, weapon]));
// Existing bookmarked catalog links remain valid.
export const resolveCatalogWeapon = key => weaponByKey.get(({ "skills3:pilum-mpar": "Pilum", "skills3:gila-lrr": "Osiris" })[key] ?? key);
export const traits = [...new Set(weapons.map(weapon => weapon.trait))].sort();
export const weaponTypes = [...new Set(weapons.map(weapon => weapon.type))]
  .map(value => ({ value, label: formatWeaponTypeLabel(value) }))
  .sort((a, b) => a.label.localeCompare(b.label));

const typeTags = {
  assaultrifle: "Assault Rifle",
  marksman: "Marksman",
  marksmanrifle: "Marksman",
  shotgun: "Shotgun",
  shotgun_secondary: "Shotgun",
  smg: "SMG",
  lmg: "LMG",
  pistol: "Pistol",
  revolver: "Revolver",
};

export function weaponEffectTags(weapon) {
  return [typeTags[weapon?.type], weapon?.trait].filter(Boolean);
}

export function matchingEffectTags(skill, weapon) {
  if (!skill || !weapon) return [];
  const valid = new Set(weaponEffectTags(weapon).map(normalize));
  return skill.tags.filter(tag => valid.has(normalize(tag)));
}

export function compatibleWeapons(skill) {
  return weapons.filter(weapon => matchingEffectTags(skill, weapon).length > 0);
}

export function compatibleSkills(weapon) {
  return skills.filter(skill => matchingEffectTags(skill, weapon).length > 0);
}

// Literal substring first; normalized matching allows e.g. CAR4 -> CAR-4.
// Never interpret user input as a regular expression.
export function matchesText(query, fields) {
  const term = String(query ?? "").trim().toLowerCase();
  if (!term) return true;
  const normalized = normalize(term);
  const allowNormalized = normalized === term.replace(/\s+/g, " ");
  return fields.some(field => {
    const text = String(field ?? "");
    return text.toLowerCase().includes(term) || Boolean(allowNormalized && normalized && normalize(text).includes(normalized));
  });
}

// Returns alternating highlighted/non-highlighted spans. Map normalized characters
// back to original indices so punctuation-insensitive matches remain visible.
export function highlightParts(value, query) {
  const text = String(value ?? "");
  const needle = String(query ?? "").trim().toLowerCase();
  if (!needle) return [{ text, match: false }];
  const ranges = [];
  let index = 0;
  const lower = text.toLowerCase();
  while ((index = lower.indexOf(needle, index)) !== -1) {
    ranges.push([index, index + needle.length]);
    index += needle.length;
  }
  if (!ranges.length) {
    const n = normalize(needle);
    if (n && n === needle.replace(/\s+/g, " ")) {
      let folded = "";
      const offsets = [];
      for (let i = 0; i < text.length; i++) {
        const ch = text[i].toLowerCase();
        if (/[a-z0-9]/.test(ch)) {
          folded += ch;
          offsets.push(i);
        } else if (/\s/.test(ch) && folded && !folded.endsWith(" ")) {
          folded += " ";
          offsets.push(i);
        }
      }
      index = 0;
      while ((index = folded.indexOf(n, index)) !== -1) {
        ranges.push([offsets[index], offsets[index + n.length - 1] + 1]);
        index += n.length;
      }
    }
  }
  if (!ranges.length) return [{ text, match: false }];
  const parts = [];
  let cursor = 0;
  for (const [start, end] of ranges) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), match: false });
    parts.push({ text: text.slice(start, end), match: true });
    cursor = end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

export function filterSkills(filters = {}) {
  const { q, group, tag, cost, role, skill, weapon } = filters;
  return skills.filter(item =>
    (!skill || item.id === skill) &&
    (!group || item.group === group) &&
    (!tag || item.tags.includes(tag)) &&
    (!cost || String(item.cost) === String(cost)) &&
    (!role || item.roleIds.includes(String(role))) &&
    (!weapon || matchingEffectTags(item, resolveCatalogWeapon(weapon)).length > 0) &&
    matchesText(q, [
      item.name, item.desc, item.group, ...item.tags,
      ...item.roleIds.map(id => roleById.get(id)?.name),
    ])
  );
}

export function filterWeapons(filters = {}) {
  const { q, slot, type, trait, weapon, skill } = filters;
  const effectSkill = skillById.get(skill);
  return weapons.filter(item =>
    (!slot || item.slot === slot) &&
    (!type || item.type === type) &&
    (!trait || item.trait === trait) &&
    (!weapon || item.key === resolveCatalogWeapon(weapon)?.key) &&
    (!skill || matchingEffectTags(effectSkill, item).length > 0) &&
    matchesText(q, [item.name, item.typeLabel, typeTags[item.type], item.trait, item.slotLabel])
  );
}

export function filterRoles(query = "") {
  return roles.filter(role => matchesText(query, [
    role.name, role.desc, role.perk.name, role.perk.desc,
    ...role.skills.map(id => skillById.get(id)?.name),
  ]));
}
