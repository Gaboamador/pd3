import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import attachmentPositions from '../src/data/weapon_attachment_sprite_positions.json';
import { getWeaponAttachmentSpritePos } from '../src/build/utils/sprites/weaponAttachmentSprites.js';

test('Brute Compensator reutiliza la imagen compartida en las armas nuevas', () => {
  const expected = { r: 2, c: 3 };
  for (const weapon of ['DualOutlaw', 'Bison', 'Castigo44', 'Bullkick500']) {
    assert.deepEqual(getWeaponAttachmentSpritePos(weapon, 'BarrelExt_BruteComp'), expected, weapon);
  }
});

test('12G Grim Compensator reutiliza la imagen sin duplicar coordenadas', () => {
  const expected = getWeaponAttachmentSpritePos('DualGrimshot', 'BarrelExt_12GGrimComp');
  assert.deepEqual(expected, { r: 1, c: 1 });
  for (const weapon of ['Fsa12', 'Justicar', 'TAS12']) {
    assert.deepEqual(getWeaponAttachmentSpritePos(weapon, 'BarrelExt_12GGrimComp'), expected, weapon);
  }
});

test('Las imágenes específicas siguen teniendo prioridad', () => {
  assert.deepEqual(getWeaponAttachmentSpritePos('KU59', 'KU59_Grip_Biofit'), { r: 1, c: 14 });
  assert.deepEqual(getWeaponAttachmentSpritePos('PFLK', 'KU59_Grip_Biofit'), { r: 5, c: 12 });
  assert.deepEqual(getWeaponAttachmentSpritePos('KU59', 'KU59_Grip_Tac'), { r: 14, c: 6 });
  assert.deepEqual(getWeaponAttachmentSpritePos('PFLK', 'KU59_Grip_Tac'), { r: 5, c: 15 });
});

test('Las claves con coordenadas divergentes no tienen fallback ambiguo', () => {
  assert.equal(getWeaponAttachmentSpritePos('CAR4', 'KU59_Grip_Biofit'), null);
  assert.equal(getWeaponAttachmentSpritePos('CAR4', 'KU59_Grip_Tac'), null);
});

test('Respeta los null explícitos y las referencias desconocidas', () => {
  for (const [weapon, positions] of Object.entries(attachmentPositions)) {
    for (const [key, position] of Object.entries(positions)) {
      if (position === null) assert.equal(getWeaponAttachmentSpritePos(weapon, key), null, key);
    }
  }
  assert.equal(getWeaponAttachmentSpritePos('CAR4', 'mod_inexistente'), null);
  assert.equal(getWeaponAttachmentSpritePos('CAR4', ''), null);
  assert.equal(getWeaponAttachmentSpritePos(null, 'BarrelExt_BruteComp'), null);
});


test('Los 59 mods nuevos resuelven a sus archivos y celdas asignadas', () => {
  const project = JSON.parse(readFileSync(new URL('../tools/weapon-mod-sources/pd3_sprite_project.json', import.meta.url), 'utf8'));
  const mapping = JSON.parse(readFileSync(new URL('../tools/weapon-mod-sources/mapa_mods.json', import.meta.url), 'utf8'));
  const manifestByFile = new Map(project.items.map(item => [item.filename, item]));
  const cases = [
    ['RG5', 'RG5_Mag_Compact', 'ARG5_Compact_Mag.webp'],
    ['RG5', 'RG5_Barrel_CQC', 'ARG5_CQC_Barrel.webp'],
    ['RG5', 'RG5_Mag_Extended', 'ARG5_Extended_Mag.webp'],
    ['RG5', 'RG5_Mag_Quick', 'ARG5_Quick-Pull_Mag.webp'],
    ['RG5', 'RG5_Barrel_Ranged', 'ARG5_Ranged_Barrel.webp'],
    ['Atlantis', 'Atlantis_Mag_Compact', 'AS90_Compact_Mag.webp'],
    ['Atlantis', 'Atlantis_Stock_Extended', 'AS90_Extended_Stock.webp'],
    ['Atlantis', 'Atlantis_Grip_Friction', 'AS90_Friction_Grip.webp'],
    ['Atlantis', 'Atlantis_Grip_Grained', 'AS90_Grained_Grip.webp'],
    ['Atlantis', 'Atlantis_Stock_Padded', 'AS90_Padded_Stock.webp'],
    ['Atlantis', 'Atlantis_Mag_Quick', 'AS90_Quick-Pull_Mag.webp'],
    ['Atlantis', 'Atlantis_Barrel_Long', 'AS90_Ranged_Barrel.webp'],
    ['Atlantis', 'Atlantis_Grip_Ribbed', 'AS90_Ribbed_Grip.webp'],
    ['Atlantis', 'Atlantis_Stock_Sling', 'AS90_Sling.webp'],
    ['Atlantis', 'Atlantis_Barrel_Short', 'AS90_Ultralight_Barrel.webp'],
    ['chs3', 'CHS3_Mag_Compact', 'CS3_Compact_Mag.webp'],
    ['chs3', 'CHS3_Barrel_CQC', 'CS3_CQC_Barrel.webp'],
    ['chs3', 'CHS3_Mag_Extended', 'CS3_Extended_Mag.webp'],
    ['chs3', 'CHS3_Stock_Fortified', 'CS3_Fortified_Stock.webp'],
    ['chs3', 'CHS3_Mag_Quick', 'CS3_Quick-Pull_Mag.webp'],
    ['chs3', 'CHS3_Barrel_Ranged', 'CS3_Ranged_Barrel.webp'],
    ['PC9', 'PC9_Mag_Compact', 'FIKPC9_Compact_Mag.webp'],
    ['PC9', 'PC9_Mag_Extended', 'FIKPC9_Extended_Mag.webp'],
    ['PC9', 'PC9_Mag_Quick', 'FIKPC9_Quick-Pull_Mag.webp'],
    ['Fsa12', 'FSA12_Mag_Compact', 'FSA12G_Compact_Mag.webp'],
    ['Fsa12', 'FSA12_Barrel_CQC', 'FSA12G_CQC_Barrel.webp'],
    ['Fsa12', 'FSA12_Mag_Extended', 'FSA12G_Extended_Mag.webp'],
    ['Fsa12', 'FSA12_Mag_Quick', 'FSA12G_Quick-Pull_Mag.webp'],
    ['Fsa12', 'FSA12_Barrel_Ranged', 'FSA12G_Ranged_Barrel.webp'],
    ['Osiris', 'Osiris_Mag_Short', 'GLRR_Compact_Mag.webp'],
    ['Osiris', 'Osiris_Barrel_Short', 'GLRR_CQC_Barrel.webp'],
    ['Osiris', 'Osiris_Mag_Extended', 'GLRR_Extended_Mag.webp'],
    ['Osiris', 'Osiris_Barrel_Long', 'GLRR_Ranged_Barrel.webp'],
    ['Osiris', 'Osiris_Stock_Slim', 'GLRR_Slim_Stock.webp'],
    ['Osiris', 'Osiris_ForeGrip_Slitted', 'GLRR_Slitted_Handguard.webp'],
    ['Osiris', 'Osiris_ForeGrip_Vented', 'GLRR_Vented_Handguard.webp'],
    ['GarstiniViper', 'GarstiniViper_Mag_GarstiniViper_Mag_extended', 'GV50AE_Extended_Mag.webp'],
    ['SE5', 'SE5_Mag_Extended', 'JSE5_Extended_Mag.webp'],
    ['SE5', 'SE5_Mag_quickpull', 'JSE5_Quick-Pull_Mag.webp'],
    ['KU59', 'KU59_Mag_Compact', 'KU59_Compact_Mag.webp'],
    ['KU59', 'KU59_Mag_Extended', 'KU59_Extended_Mag.webp'],
    ['KU59', 'KU59_Mag_Quick', 'KU59_Quick-Pull_Mag.webp'],
    ['Pilum', 'Pilum_Mag_Short', 'PMPAR_Compact_Mag.webp'],
    ['Pilum', 'Pilum_Barrel_Short', 'PMPAR_CQC_Barrel.webp'],
    ['Pilum', 'Pilum_Mag_Extended', 'PMPAR_Extended_Mag.webp'],
    ['Pilum', 'Pilum_Mag_Quick', 'PMPAR_Quick-Pull_Mag.webp'],
    ['Pilum', 'Pilum_Barrel_Long', 'PMPAR_Ranged_Barrel.webp'],
    ['S403', 'S403_Grip_Grained', 'S403_Grained_Grip.webp'],
    ['VF7S', 'VF7S_Mag_Compact', 'VF7S_Compact_Mag.webp'],
    ['VF7S', 'VF7S_Barrel_CQC', 'VF7S_CQC_Barrel.webp'],
    ['VF7S', 'VF7S_Mag_Extended', 'VF7S_Extended_Mag.webp'],
    ['VF7S', 'VF7S_Mag_Quick', 'VF7S_Quick-Pull_Mag.webp'],
    ['VF7S', 'VF7S_Barrel_Ranged', 'VF7S_Ranged_Barrel.webp'],
    ['War45', 'WAR45_Mag_Compact', 'WAR45_Compact_Mag.webp'],
    ['War45', 'WAR45_Mag_Extended', 'WAR45_Extended_Mag.webp'],
    ['War45', 'WAR45_Mag_Quick', 'WAR45_Quick-Pull_Mag.webp'],
    ['Commando', 'Commando_Mag_Compact', 'ZC_Compact_Mag.webp'],
    ['Commando', 'Commando_Mag_Extended', 'ZC_Extended_Mag.webp'],
    ['Commando', 'Commando_Mag_Quick', 'ZC_Quick-Pull_Mag.webp'],
  ];
  const positions = new Set();
  for (const [weapon, key, filename] of cases) {
    assert.equal(mapping[weapon][key], filename);
    const item = manifestByFile.get(filename);
    assert.ok(item, filename);
    const expected = { r: item.r, c: item.c };
    assert.deepEqual(getWeaponAttachmentSpritePos(weapon, key), expected, key);
    assert.ok(item.r >= 16 && item.r <= 20);
    positions.add(`${item.r},${item.c}`);
  }
  assert.equal(positions.size, cases.length);
});

test('Atlantis y Dual Atlantis comparten solo los mods de key idéntica', () => {
  const common = ['Atlantis_Barrel_Short','Atlantis_Barrel_Long','Atlantis_Grip_Friction','Atlantis_Grip_Grained','Atlantis_Grip_Ribbed','Atlantis_Stock_Sling','Atlantis_Stock_Padded','Atlantis_Stock_Extended'];
  for (const key of common) {
    const expected = getWeaponAttachmentSpritePos('Atlantis', key);
    assert.ok(expected, key);
    assert.deepEqual(getWeaponAttachmentSpritePos('Dual_Atlantis', key), expected, key);
  }
  for (const key of ['Dual_Atlantis_Mag_Quick','Dual_Atlantis_Mag_Compact']) {
    assert.deepEqual(getWeaponAttachmentSpritePos('Dual_Atlantis',key), attachmentPositions.Dual_Atlantis[key]);
  }
});
