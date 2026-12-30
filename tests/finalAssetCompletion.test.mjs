import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { auditAssets } from '../scripts/audit-assets.mjs';
import { auditLoadout } from '../scripts/audit-loadout.mjs';
import loadout from '../src/data/loadoutData.js';
import perks from '../src/data/perksData.js';
import { getSourceWeapon, getWeaponSourceKey } from '../src/data/weaponAttachments.js';
import {
  getWeaponByKey, getWeaponModSlots, getWeaponAttachmentMapKey,
  normalizeLoadoutData, normalizeModsForWeapon, validateWeaponMods,
} from '../src/build/utils/loadout.utils.js';
import { getWeaponAttachmentSpritePos } from '../src/build/utils/sprites/weaponAttachmentSprites.js';
import { getWeaponPerks, isIconicWeapon, validateLoadoutPerks } from '../src/build/utils/perks.utils.js';
import { weaponByKey, compatibleSkills } from '../src/features/catalog/skills3/catalogModel.js';
import { createEmptyBuild } from '../src/build/build.utils.js';
import { encodeBuildToUrl, decodeBuildFromUrl } from '../src/build/build.buildUrl.utils.js';
import { createPublicBuildSnapshot, isValidPublicBuildSnapshot } from '../src/build/share/shortBuildLinks.utils.js';

const json = p => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'));
const weapon = key => getWeaponByKey(loadout, key);

test('all active asset references resolve, including additional S40 Partisan options', () => {
  const audit = auditAssets();
  assert.deepEqual(audit.sheetErrors, []);
  assert.deepEqual(audit.issues, []);
  assert.equal(audit.referenceCount, 0);
  for (const category of Object.values(audit.totals)) {
    assert.equal(category.missing, 0);
    assert.equal(category.placeholder, 0);
    assert.equal(category.invalid, 0);
  }
  const dataAudit = auditLoadout();
  assert.deepEqual(dataAudit.errors, []);
  assert.deepEqual(dataAudit.warnings, []);
});

test('Bullkick attachments use four distinct atlas cells; Sharp Thunder shares its Ranged Barrel', () => {
  const keys = [
    ['Bullkick500_Barrel_CQC', 19, 14],
    ['Bullkick500_Barrel_Ranged', 19, 15],
    ['Bullkick500_Barrel_Tactical', 19, 16],
    ['Bullkick500_Grip_Hardwood', 20, 1],
  ];
  const mapping = json('../tools/weapon-mod-sources/mapa_mods.json');
  const manifest = json('../tools/weapon-mod-sources/pd3_sprite_project.json');
  const mapKey = getWeaponAttachmentMapKey(weapon('Bullkick500'));
  for (const [key, r, c] of keys) {
    assert.equal(mapping[mapKey][key], key + '.png');
    assert.deepEqual(getWeaponAttachmentSpritePos(mapKey, key), { r, c });
    assert.deepEqual(manifest.items.find(x => x.filename === key + '.png'), {
      filename: key + '.png', key: null, r, c,
    });
    assert.ok(manifest.occupiedIndices.includes((r - 1) * manifest.projectConfig.cols + c - 1));
  }
  const sharp = weapon('Bullkick500_SharpThunder');
  assert.equal(getWeaponAttachmentMapKey(sharp), mapKey);
  assert.equal(sharp.fixedMods.Barrel, 'Bullkick500_Barrel_Ranged');
  assert.deepEqual(getWeaponAttachmentSpritePos(mapKey, sharp.fixedMods.Barrel), { r: 19, c: 15 });
});

test('Lethal Cadence has its approved Lawman icon without changing its perk identity', () => {
  assert.deepEqual(perks.perk_lethal_cadence.sprite_pos, { r: 10, c: 3 });
  assert.equal(perks.perk_lethal_cadence.key, 'perk_lethal_cadence');
  assert.equal(perks.perk_lethal_cadence.sourceKey, 'Perk_Lethal_Cadence');
  assert.equal(weapon('Spearfish_Lawman').perk, 'perk_lethal_cadence');
});

test('S40 Partisan is independently selectable with Signature 40 stats, editable mods and perks', () => {
  const s40 = weapon('S40'), partisan = weapon('S40_Partisan');
  assert.equal(partisan.id, 26);
  assert.equal(partisan.slot, 'secondary');
  assert.equal(partisan.type, 'pistol');
  assert.equal(partisan.preset, 0);
  assert.equal(isIconicWeapon(partisan), false);
  assert.equal(partisan.fixedMods, undefined);
  assert.equal(partisan.perk, undefined);
  assert.deepEqual(s40.sprite_pos, { r: 4, c: 1 });
  assert.deepEqual(partisan.sprite_pos, { r: 23, c: 3 });
  assert.equal(getWeaponSourceKey(partisan), 'S40');
  assert.strictEqual(getSourceWeapon(partisan), getSourceWeapon(s40));
  assert.deepEqual(partisan.stats, s40.stats);
  assert.equal(partisan.trait, s40.trait);
  assert.deepEqual(getWeaponModSlots(partisan), getWeaponModSlots(s40));
  assert.equal(getWeaponAttachmentMapKey(partisan), getWeaponAttachmentMapKey(s40));
  assert.deepEqual(getWeaponPerks(perks, partisan.type, partisan), getWeaponPerks(perks, s40.type, s40));
  assert.ok(normalizeLoadoutData(loadout).secondary.pistol.some(w => w.key === partisan.key));
  assert.deepEqual(compatibleSkills(weaponByKey.get(partisan.key)), compatibleSkills(weaponByKey.get(s40.key)));
});

test('both S40 variants keep separate keys, chosen attachments and perks in shared builds', () => {
  const s40 = weapon('S40'), partisan = weapon('S40_Partisan');
  const options = getWeaponPerks(perks, s40.type, s40);
  assert.ok(options.length);
  for (const [definition, mag] of [[s40, 'S40_Mag_Extended'], [partisan, 'S40_Mag_Quick']]) {
    const build = createEmptyBuild();
    const selection = {
      weaponKey: definition.key, preset: 0,
      mods: normalizeModsForWeapon(definition, { Mag: mag }),
      perk: options[0].key,
    };
    assert.equal(selection.mods.Mag, mag);
    build.loadout.secondary = selection;
    assert.deepEqual(validateWeaponMods(build.loadout, loadout), []);
    assert.deepEqual(validateLoadoutPerks(build.loadout, loadout, perks), []);
    assert.deepEqual(decodeBuildFromUrl(encodeBuildToUrl(build)).loadout.secondary, selection);
    const snapshot = createPublicBuildSnapshot(build);
    assert.ok(isValidPublicBuildSnapshot(snapshot));
    assert.deepEqual(snapshot.loadout.secondary, selection);
  }
});
