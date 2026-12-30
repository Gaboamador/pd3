// Local metadata owns stable build IDs, sprite positions, Iconic variants and
// DLC labels. Current numeric weapon data is reconciled from the external source.
import catalog from "./payday3_loadout_items.json";
// Keep ordering metadata out of the item-only runtime catalog.
const { weaponTypeOrder = {}, ...local } = catalog;
export { weaponTypeOrder };
import { getSourceWeapon, getWeaponSourceKey } from "./weaponAttachments.js";

const TRAIT_NAMES = { Mayhem: "Wild", Cannon: "Lethal", Bruiser: "Brutal", CQC: "Close Quarters" };
export function getSourceTrait(source) {
  const trait = source?.traits?.[0]?.split(".").at(-1);
  return trait ? TRAIT_NAMES[trait] ?? trait : null;
}
export function reconcileWeapon(weapon) {
  // Iconic-specific stats and fixed perks are not represented by base source.
  if (weapon.preset === 1) return weapon;
  const source = getSourceWeapon(weapon);
  if (!source) return weapon;
  const fire = source.fireData ?? {};
  const stats = { ...weapon.stats };
  // Only overwrite fields actually supplied; legacy UI bars are not the same
  // as the source's raw recoil/spread values.
  for (const [key, value] of Object.entries({
    damage: fire.damageDistanceArray?.[0]?.damage,
    ap: fire.armorPenetration,
    rof: fire.roundsPerMinute,
    magazine: fire.ammoLoaded,
    ammo: fire.ammoInventoryMax,
    pellets: fire.projectilesPerFiredRound,
    reloadTime: source.reloadTime,
    reloadEmptyTime: source.reloadEmptyTime,
  })) if (Number.isFinite(value)) stats[key] = value;
  // Partial pickup ranges are valid source data; never fabricate the missing bound.
  const ammoPickup = Object.fromEntries(["min", "max"]
    .filter(key => Number.isFinite(fire.ammoPickup?.[key]))
    .map(key => [key, fire.ammoPickup[key]]));
  if (Object.keys(ammoPickup).length) stats.ammoPickup = ammoPickup;
  if (typeof fire.fireType === "string" && fire.fireType.trim()) stats.fireMode = fire.fireType;
  // ammoInGame and adsTime are local, explicitly verified values. The external
  // ammoInventoryMax is not necessarily the amount displayed by the game.
  return { ...weapon, stats, trait: getSourceTrait(source), sourceWeaponKey: getWeaponSourceKey(weapon) };
}
const loadoutData = {
  ...local,
  ...Object.fromEntries(["primary","secondary"].map(slot => [slot,
    Object.fromEntries(Object.entries(local[slot]).map(([key, weapon]) => [key, reconcileWeapon(weapon)]))
  ])),
};
export default loadoutData;
