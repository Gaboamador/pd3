// Run from the project root: npm run audit:loadout.
// Read-only audit. Missing data/images are warnings, broken references are errors.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import loadout from '../src/data/loadoutData.js';
import plates from '../src/data/payday3_armor_plates.json';
import perks from '../src/data/perksData.js';
import { getAttachment, getSourceWeapon, getSourceModSlots, resolveAttachmentKey } from '../src/data/weaponAttachments.js';
import { getWeaponByKey, getWeaponModSlots, getWeaponAttachmentMapKey } from '../src/build/utils/loadout.utils.js';
import * as weapons from '../src/build/utils/sprites/weaponSprites.js';
import * as overkills from '../src/build/utils/sprites/overkillsSprites.js';
import * as armors from '../src/build/utils/sprites/armorsSprites.js';
import * as armorPlates from '../src/build/utils/sprites/platesSprites.js';
import * as throwables from '../src/build/utils/sprites/throwablesSprites.js';
import * as deployables from '../src/build/utils/sprites/deployablesSprites.js';
import * as tools from '../src/build/utils/sprites/toolsSprites.js';
import * as mods from '../src/build/utils/sprites/weaponAttachmentSprites.js';
import { WEAPON_PLACEHOLDERS, LOADOUT_PLACEHOLDERS } from '../src/build/utils/sprites/placeholders.js';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const config = (module, prefix) => ({
  url: module[prefix + '_SPRITE_URL'],
  width: module[prefix + '_SPRITE_IMAGE_W'],
  height: module[prefix + '_SPRITE_IMAGE_H'],
  cols: module[prefix + '_SPRITE_COLS'],
  rows: module[prefix + '_SPRITE_ROWS'],
});
const sheets = {
  primary: config(weapons, 'WEAPON'),
  secondary: config(weapons, 'WEAPON'),
  overkill: config(overkills, 'OVERKILL'),
  armor: config(armors, 'ARMOR'),
  plate: config(armorPlates, 'PLATE'),
  throwable: config(throwables, 'THROWABLE'),
  deployable: config(deployables, 'DEPLOYABLE'),
  tool: config(tools, 'TOOL'),
  attachments: config(mods, 'WEAPON_ATTACHMENT'),
};

export function auditLoadout() {
  const errors = [], warnings = [], usedCells = new Map(), allKeys = new Set();
  const counts = { items: 0, normalWeapons: 0, iconics: 0, attachmentImages: 0, missingAttachmentImages: 0 };
  function check(condition, msg) { if (!condition) errors.push(msg); }
  function checkPos(pos, label, sheet, unique = false) {
    if (!pos) { warnings.push(`${label}: missing sprite`); return; }
    const { r, c } = pos;
    check(Number.isInteger(r) && Number.isInteger(c) && r >= 1 && c >= 1 && r <= sheet.rows && c <= sheet.cols, `${label}: sprite out of bounds (${r},${c})`);
    if (!unique) return;
    const key = `${sheet.url}:${r},${c}`;
    check(!usedCells.has(key), `${label}: sprite overlaps ${usedCells.get(key)}`);
    usedCells.set(key, label);
  }
  // Compare runtime constants to PNG header, including both shared-sheet users.
  for (const [category, sheet] of Object.entries(sheets)) {
    try {
      const png = readFileSync(new URL('../public' + sheet.url, import.meta.url));
      check(png.subarray(12,16).toString() === 'IHDR', `${category}: invalid PNG header`);
      check(png.readUInt32BE(16) === sheet.width && png.readUInt32BE(20) === sheet.height, `${category}: PNG dimensions disagree with constants`);
      check(Number.isInteger(sheet.width / sheet.cols) && Number.isInteger(sheet.height / sheet.rows), `${category}: fractional tile size`);
    } catch (error) { errors.push(`${category}: ${error.message}`); }
  }
  for (const [category, pos] of Object.entries({...WEAPON_PLACEHOLDERS, ...LOADOUT_PLACEHOLDERS})) {
    if (sheets[category]) checkPos(pos, `${category} placeholder`, sheets[category], true);
  }
  for (const [category, items] of Object.entries(loadout)) {
    for (const [id, item] of Object.entries(items)) {
      counts.items++;
      check(String(item.id) === id, `${category}/${item.key}: ID does not match JSON key`);
      check(typeof item.key === 'string' && item.key && !allKeys.has(item.key), `${category}/${id}: missing or duplicate key ${item.key}`);
      allKeys.add(item.key);
      checkPos(item.sprite_pos, item.key, sheets[category], true);
      if (category === 'armor' && item.stats?.plates == null) warnings.push(`${item.key}: unknown armor plate count`);
      if (!['primary','secondary'].includes(category)) continue;
      if (item.preset === 1) {
        counts.iconics++;
        const parent = getWeaponByKey(loadout, item.baseWeaponKey);
        check(parent?.preset === 0, `${item.key}: missing normal base weapon`);
        check(perks[item.perk]?.scope === 'weapon', `${item.key}: unknown fixed perk ${item.perk}`);
        const allowed = new Map(getSourceModSlots(getSourceWeapon(item) ? item : parent, { includeDefaultOnly:true }).map(s => [s.slot, s.options]));
        const actual = new Map(getWeaponModSlots(item).map(s=>[s.slot,s.options[0]]));
        for (const [slot, ref] of Object.entries(item.fixedMods ?? {})) {
          const resolved = ref == null ? null : resolveAttachmentKey(ref);
          check(ref == null || Boolean(resolved), `${item.key}/${slot}: unknown attachment ${ref}`);
          check(allowed.get(slot)?.some(o=>o.id===resolved) || (ref == null && !allowed.has(slot)), `${item.key}/${slot}: attachment not allowed: ${ref}`);
          check(actual.get(slot)?.id === resolved, `${item.key}/${slot}: fixed attachment resolves incorrectly`);
        }
      } else {
        counts.normalWeapons++;
        check(Boolean(getSourceWeapon(item)), `${item.key}: source weapon missing`);
      }
      for (const {slot, options} of getWeaponModSlots(item)) for (const opt of options) {
        if (opt.id) check(Boolean(getAttachment(opt.id)), `${item.key}/${slot}: invalid attachment ${opt.id}`);
      }
      if (item.stats?.damage == null) warnings.push(`${item.key}: damage/stats not confirmed`);
      const missing = getWeaponModSlots(item).flatMap(s=>s.options).filter(o=>o.id && !o.isDefault && !mods.getWeaponAttachmentSpritePos(getWeaponAttachmentMapKey(item),o.id));
      if (missing.length) warnings.push(`${item.key}: ${missing.length} selectable/fixed mods without image`);
    }
  }
  for (const plate of Object.values(plates)) checkPos(plate.sprite_pos, plate.key, sheets.plate, true);

  const project = json('tools/weapon-mod-sources/pd3_sprite_project.json');
  const mapping = json('tools/weapon-mod-sources/mapa_mods.json');
  const generated = json('src/data/weapon_attachment_sprite_positions.json');
  const byFile = new Map();
  check(project.projectConfig.cols === sheets.attachments.cols && project.projectConfig.rows === sheets.attachments.rows, 'Attachment manifest grid differs from sprite constants');
  for (const item of project.items) {
    check(!byFile.has(item.filename), `Duplicate manifest filename: ${item.filename}`);
    checkPos(item, item.filename, sheets.attachments, true);
    byFile.set(item.filename, {r:item.r,c:item.c});
  }
  const expected = {};
  for (const [weapon, entries] of Object.entries(mapping)) {
    expected[weapon] = {};
    for (const [attachment, filename] of Object.entries(entries)) {
      if (filename == null) { expected[weapon][attachment] = null; counts.missingAttachmentImages++; continue; }
      const pos = byFile.get(filename);
      check(Boolean(pos), `${weapon}/${attachment}: missing manifest filename ${filename}`);
      expected[weapon][attachment] = pos;
      counts.attachmentImages++;
    }
  }
  try { assert.deepEqual(generated, expected); }
  catch { errors.push('Generated attachment positions differ from source map; regenerate the JSON'); }
  return {errors,warnings,counts};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const result = auditLoadout();
  console.log(JSON.stringify(result.counts, null, 2));
  for (const msg of result.warnings) console.warn('WARN:', msg);
  for (const msg of result.errors) console.error('ERROR:', msg);
  console.log(`Audit: ${result.errors.length} errors, ${result.warnings.length} warnings.`);
  if (result.errors.length) process.exitCode = 1;
}
