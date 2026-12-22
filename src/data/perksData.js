/**
 * Catálogo de perks para toda la aplicación.
 *
 * Las Weapon Perks usan la redacción oficial del catálogo externo y nuestros
 * valores tipados (como las skills). Las opciones de OVERKILL no se modifican.
 * Los archivos JS descargados de terceros nunca se escriben desde aquí.
 */
import perkDefinitions from './payday3_perks.json';
import loadoutData from './loadoutData.js';
import { getSourcePerkIds } from './weaponAttachments.js';
import { getAttachment } from './weaponAttachments.js';
import { renderSkillText } from '../build/utils/skillText.utils.js';

const UNAVAILABLE_DESCRIPTION = 'Description unavailable.';
const TOKEN_PATTERN = /\{([A-Za-z0-9_]+)\}/g;

/** Resuelve únicamente Weapon Perks; no toca textos propios de OVERKILL. */
export function resolveWeaponPerkDescription(perk, getSource = getAttachment) {
  if (perk?.scope !== 'weapon') return perk?.description ?? '';

  const template = perk.sourceKey ? getSource(perk.sourceKey)?.description : null;
  if (typeof template !== 'string' || !template.trim()) {
    return perk.description || UNAVAILABLE_DESCRIPTION;
  }

  // Detectar placeholders nuevos después de una actualización de attachments.js.
  // Nunca filtrar un texto a medias ni imprimir {Parameter} en la interfaz.
  const required = [...template.matchAll(TOKEN_PATTERN)].map(match => match[1]);
  if (required.some(key => {
    const parameter = perk.values?.[key];
    return !parameter || parameter.value == null || !Number.isFinite(Number(parameter.value));
  })) {
    return perk.description || UNAVAILABLE_DESCRIPTION;
  }

  const description = renderSkillText(template, perk.values ?? {});
  if (!description || /\{[A-Za-z0-9_]+\}/.test(description)) {
    return perk.description || UNAVAILABLE_DESCRIPTION;
  }
  return description;
}

function hydrateWeaponPerk(perk, getSource) {
  const source = perk.sourceKey ? getSource(perk.sourceKey) : null;
  const perkType = source?.perkType;
  // Source templates occasionally rename parameters without supplying values.
  // Retain confirmed local values and label missing quantities; never guess.
  const valueAliases = {
    perk_lethal_cadence: { IncreasedReloadSpeed: "CycleSpeedIncrease" },
    perk_double_cross: { BuffDuration: "DecayDuration" },
    perk_trickshot: { IncreasedEquipSpeed: "IncreasedSwapSpeed" },
  };
  const values = { ...perk.values };
  for (const [target, previous] of Object.entries(valueAliases[perk.key] ?? {})) {
    if (!values[target] && values[previous]) values[target] = values[previous];
  }
  const resolved = resolveWeaponPerkDescription({ ...perk, values }, getSource);
  const partial = getSource === getAttachment && source?.description && Object.keys(values).some(key => Number.isFinite(values[key]?.value))
    ? renderSkillText(source.description, values).replace(/\{[A-Za-z0-9_]+\}/g, "[value unavailable]") : null;
  const sourceText = getSource === getAttachment && source?.description
    ? source.description.replace(/<[^>]*>/g, "").replace(/\{[A-Za-z0-9_]+\}/g, "[value unavailable]") : null;

  return {
    ...perk,
    perkType: perkType === 'equipped' || perkType === 'persistent' ? perkType : null,
    // Mantener los flags derivados para no cambiar contratos de componentes.
    equipped: perkType === 'equipped',
    persistent: perkType === 'persistent',
    description: resolved === UNAVAILABLE_DESCRIPTION ? partial ?? sourceText ?? resolved : resolved,
  };
}

export function buildPerksData(definitions, getSource = getAttachment) {
  return Object.fromEntries(Object.entries(definitions).map(([key, perk]) => [
    key,
    perk?.scope === 'weapon' ? hydrateWeaponPerk(perk, getSource) : perk,
  ]));
}

// New source perks get stable application keys; unknown parameters are not
// invented. Existing definitions / preset references remain valid.
const definitions = { ...perkDefinitions };
const knownBySource = new Map(Object.values(definitions).filter(p => p.scope === "weapon").map(p => [p.sourceKey, p]));
for (const weapon of ["primary", "secondary"].flatMap(slot => Object.values(loadoutData[slot])).filter(w => w.preset !== 1)) {
  for (const sourceKey of getSourcePerkIds(weapon) ?? []) {
    let perk = knownBySource.get(sourceKey);
    if (!perk) {
      const source = getAttachment(sourceKey);
      if (!source?.displayName) continue;
      const key = "perk_source_" + sourceKey.slice(5).toLowerCase();
      perk = { key, sourceKey, name: source.displayName, scope: "weapon", optionType: "perk", weaponTypes: [],
        description: source.description?.replace(/<[^>]*>/g,"").replace(/\{[A-Za-z0-9_]+\}/g,"[value unavailable]") ?? UNAVAILABLE_DESCRIPTION,
        values: {}, sprite_pos: null };
      definitions[key] = perk;
      knownBySource.set(sourceKey, perk);
    }
    // Reconcile type coverage without mutating the original JSON.
    if (perk.iconicOnly || !perk.weaponTypes?.includes(weapon.type)) {
      perk = { ...perk, iconicOnly: false, weaponTypes: [...new Set([...(perk.weaponTypes ?? []), weapon.type])] };
      definitions[perk.key] = perk;
      knownBySource.set(sourceKey, perk);
    }
  }
}
const perksData = buildPerksData(definitions);
export default perksData;
