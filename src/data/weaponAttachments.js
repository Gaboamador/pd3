/**
 * Fuentes de Payday 3 obtenidas de terceros. Los dos archivos externos se
 * mantienen sin modificaciones: las excepciones propias viven aquí.
 * Vite carga sus contenidos como texto, porque los originales no exportan módulos.
 */
import weaponsText from './external/weapons.js?raw';
import attachmentsText from './external/attachments.js?raw';

const SLOT_NAMES = {
  barrelExtension: 'BarrelExtension', barrel: 'Barrel', grip: 'Grip',
  mag: 'Mag', stock: 'Stock', sight: 'Sight',
  verticalGrip: 'VerticalGrip', foreGrip: 'ForeGrip',
  chargingHandle: 'ChargingHandle',
};

function parseFrozenJson(source, variable) {
  const prefix = `const ${variable} = Object.freeze(`;
  const trimmed = source.trim();
  if (!trimmed.startsWith(prefix) || !trimmed.endsWith(');')) {
    throw new Error(`Formato inesperado de ${variable}`);
  }
  return JSON.parse(trimmed.slice(prefix.length, -2));
}

const weaponSource = parseFrozenJson(weaponsText, 'WEAPON_DATA');
const attachmentSource = parseFrozenJson(attachmentsText, 'ATTACHMENT_DATA');

// Confirmación dentro del juego: la PC9 admite Viewpoint Sight. Mantener la
// excepción separada permite reemplazar weapons.js sin perder la corrección.
const AVAILABILITY_OVERRIDES = {
  PC9: { Sight: ['Sight_ViewPoint'] },
};

// Stable application IDs (saved builds, personal presets and sprite positions)
// mapped onto the renamed external references. Source bytes stay untouched.
const ATTACHMENT_ALIASES = {
  BarrelExt_BruteComp: "BarrelExt_BruteCompensator",
  BarrelExt_12GGrimComp: "BarrelExt_12GGrimCompensator",
  DualOutlaw_Barrel_Ranged: "Outlaw_Barrel_Long",
  DualOutlaw_Barrel_CQC: "Outlaw_Barrel_Small",
  DualOutlaw_Mag_Brute: "Outlaw_Mag_Brute",
  DualOutlaw_Mag_Engraved: "Outlaw_Mag_Engraved",
  DualOutlaw_Mag_Smooth: "Outlaw_Mag_Unfluted",
  DualOutlaw_Grip_Ivory: "Outlaw_Grip_Ivory",
  DualOutlaw_Grip_Tactical: "Outlaw_Grip_Tactical",
  DualOutlaw_Grip_Timber: "Outlaw_Grip_Timber",
  DualGrimshot_Barrel_Medium: "Grimshot_Barrel_Medium",
  DualGrimshot_Barrel_Octagon: "Grimshot_Barrel_Octagon",
  DualGrimshot_Barrel_CQC: "Grimshot_Barrel_Small",
  DualGrimshot_ChargingHandle_Swift: "Grimshot_ChargingHandle_Swift",
  DualGrimshot_ChargingHandle_Stable: "Grimshot_ChargingHandle_Stable",
  DualGrimshot_Grip_Birdhead: "Grimshot_Grip_Birdhead",
  DualGrimshot_Grip_Ranger: "Grimshot_Grip_Ranger",
  Perk_BounceBack: "Perk_Numbskull",
  Perk_DoubleCross: "Perk_Pelletpopper",
  Perk_Lethal_Cadence: "Perk_Lawman",
  Perk_ViperStrike: "Perk_Rapido",
};
const canonicalBySource = new Map(Object.entries(ATTACHMENT_ALIASES).map(([local, source]) => [source.toLowerCase(), local]));
const sourceKeyByName = new Map(Object.entries(weaponSource).map(([key, weapon]) => [weapon.displayName, key]));
const sourceKeysLower = new Map(Object.keys(weaponSource).map(key => [key.toLowerCase(), key]));
export function getWeaponSourceKey(weaponDef) {
  const preferred = weaponDef?.sourceKey ?? weaponDef?.key;
  return sourceKeysLower.get(String(preferred).toLowerCase()) ?? sourceKeyByName.get(weaponDef?.name) ?? null;
}
export function getSourceWeapon(weaponDef) {
  return weaponSource[getWeaponSourceKey(weaponDef)] ?? null;
}
export function getSourcePerkIds(weaponDef) {
  return getSourceWeapon(weaponDef)?.modularConfiguration?.perk1?.uniqueParts?.map(resolveAttachmentKey).filter(Boolean) ?? null;
}
const allAttachmentNames = new Map(
  Object.entries(attachmentSource).map(([key, value]) => [key.toLowerCase(), key])
);

export function resolveAttachmentKey(key) {
  if (typeof key !== 'string' || !key) return null;
  const alias = Object.keys(ATTACHMENT_ALIASES).find(id => id.toLowerCase() === key.toLowerCase());
  const source = allAttachmentNames.get((ATTACHMENT_ALIASES[alias] ?? key).toLowerCase()) ??
    allAttachmentNames.get(key.toLowerCase());
  return source ? canonicalBySource.get(source.toLowerCase()) ?? source : null;
}

export function getAttachment(key) {
  const resolved = resolveAttachmentKey(key);
  return resolved ? attachmentSource[ATTACHMENT_ALIASES[resolved]] ?? attachmentSource[resolved] : null;
}

function getDefaultOption(defaultKey) {
  if (!defaultKey) {
    return { id: null, name: 'None', isDefault: true, isVirtual: true };
  }
  return {
    id: defaultKey,
    name: getAttachment(defaultKey)?.displayName ?? 'Default',
    isDefault: true,
  };
}

function optionFor(id) {
  return {
    id,
    name: getAttachment(id)?.displayName ?? id,
    isDefault: false,
  };
}

function getSourceConfiguration(weaponDef) {
  return getSourceWeapon(weaponDef)?.modularConfiguration ?? null;
}

/** Lista única de slots que el selector de attachments puede presentar. */
export function getSourceModSlots(weaponDef, { includeDefaultOnly = false } = {}) {
  const config = getSourceConfiguration(weaponDef);
  if (!config) return [];
  const sourceKey = getWeaponSourceKey(weaponDef);
  const overrides = AVAILABILITY_OVERRIDES[sourceKey] ?? {};
  const result = [];

  for (const [sourceSlot, definition] of Object.entries(config)) {
    const slot = SLOT_NAMES[sourceSlot];
    if (!slot || !definition) continue;
    const defaultKey = resolveAttachmentKey(definition.defaultPart);
    const seen = new Set(defaultKey ? [defaultKey] : []);
    const options = [getDefaultOption(defaultKey)];
    const refs = [...(definition.uniqueParts ?? []), ...(overrides[slot] ?? [])];

    for (const rawRef of refs) {
      const key = resolveAttachmentKey(rawRef);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      options.push(optionFor(key));
    }
    // El editor solo muestra categorías donde hay algo para elegir.
    // Las categorías con una única pieza Default siguen accesibles para
    // resolver los fixedMods de armas Iconic.
    if (options.length > 1 || (includeDefaultOnly && defaultKey)) {
      result.push({ slot, options });
    }
  }
  return result;
}

/**
 * La Iconic conserva sus fixedMods en nuestro JSON. Un attachment que ya no
 * exista, o que no corresponda a su arma base, cae silenciosamente a Default/None.
 */
export function getIconicModSlots(weaponDef, baseWeaponDef) {
  
  const sourceWeaponDef = getSourceWeapon(weaponDef)
    ? weaponDef
    : baseWeaponDef;

  const baseSlots = getSourceModSlots(sourceWeaponDef, {
    includeDefaultOnly: true
  });

  const baseSlotsByName = new Map(
    baseSlots.map(s => [s.slot, s])
  );

  const slotOrder = new Map(
    baseSlots.map((s, index) => [s.slot, index])
  );

  const result = [];

  for (const [slot, rawFixed] of Object.entries(weaponDef.fixedMods ?? {})) {
    const parentSlot = baseSlotsByName.get(slot);
    const defaultOpt = parentSlot?.options[0] ?? getDefaultOption(null);
    const fixed = resolveAttachmentKey(rawFixed);
    const matched = parentSlot?.options.find(o => o.id === fixed);
    const selected = matched ?? defaultOpt;

    result.push({ slot, options: [selected] });
  }

  return result.sort((a, b) =>
    (slotOrder.get(a.slot) ?? Infinity) -
    (slotOrder.get(b.slot) ?? Infinity)
  );
}
