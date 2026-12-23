// Use the same displayed values and sorting values in details and comparisons.
// Keep source ammo limits independent of the amount observed in the game.
const FIRE_MODES = { Auto: "Full-auto", SemiAuto: "Semi-auto", Bolt: "Bolt-action", Pump: "Pump-action", Burst: "Burst" };

export const WEAPON_STATS = [
  { key: "damage", labelKey: "catalog.weapon.damage", fallback: "Damage", short: "Dmg" },
  { key: "ap", labelKey: "catalog.weapon.ap", fallback: "Armor Penetration", short: "AP" },
  { key: "recoil", labelKey: "catalog.weapon.recoil", fallback: "Recoil", short: "Reco" },
  { key: "stability", labelKey: "catalog.weapon.stability", fallback: "Stability", short: "Stab" },
  { key: "accuracy", labelKey: "catalog.weapon.accuracy", fallback: "Accuracy", short: "Acc" },
  { key: "handling", labelKey: "catalog.weapon.handling", fallback: "Handling", short: "Hand" },
  { key: "rof", labelKey: "catalog.weapon.rof", fallback: "Rate of Fire", short: "ROF" },
  { key: "magazine", labelKey: "catalog.weapon.magazine", fallback: "Magazine", short: "Mag" },
  { key: "ammo", labelKey: "catalog.weapon.ammo", fallback: "Ammo", short: "Ammo", tooltip: "In-game amount when confirmed; otherwise the available source value." },
  { key: "ammoSourceLimit", fallback: "Ammo limit (source)", short: "Ammo limit", optional: true },
  { key: "ammoPickup", fallback: "Ammo Pickup", short: "Pickup", optional: true },
  { key: "adsTime", fallback: "ADS Time", short: "ADS", optional: true },
  { key: "reloadTime", fallback: "Reload Time", short: "Reload", optional: true },
  { key: "reloadEmptyTime", fallback: "Empty Reload Time", short: "Empty reload", optional: true },
  { key: "adsZoom", fallback: "ADS Zoom", detailOnly: true },
  { key: "fireMode", fallback: "Fire Mode", short: "Mode", optional: true },
  { key: "trait", fallback: "Trait", short: "Trait", optional: true },
];

function scalar(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) return value;
  return null;
}

function rawStat(weapon, key) {
  const stats = weapon?.stats ?? {};
  if (key === "ammo") return stats.ammoInGame ?? stats.ammo;
  if (key === "ammoSourceLimit") return stats.ammoInGame != null && stats.ammo !== stats.ammoInGame ? stats.ammo : null;
  if (key === "trait") return weapon?.trait;
  return stats[key];
}

export function formatWeaponStat(weapon, key) {
  const raw = rawStat(weapon, key);
  if (key === "ammoPickup") {
    const { min, max } = raw ?? {};
    if (Number.isFinite(min) && Number.isFinite(max)) return min === max ? String(min) : `${min}–${max}`;
    if (Number.isFinite(min)) return `min ${min}`;
    if (Number.isFinite(max)) return `max ${max}`;
    return null;
  }
  const value = scalar(raw);
  if (value == null) return null;
  if (key === "damage" && scalar(weapon?.stats?.pellets) != null) return `${weapon.stats.pellets} x ${value}`;
  if (["adsTime", "reloadTime", "reloadEmptyTime"].includes(key) && typeof value === "number") return `${Number(value.toFixed(2))}s`;
  if (key === "adsZoom") return `×${value}`;
  if (key === "fireMode") return FIRE_MODES[value] ?? value;
  return String(value);
}

export function sortableWeaponStat(weapon, key) {
  const raw = rawStat(weapon, key);
  if (key === "ammoPickup") return Number.isFinite(raw?.min) ? raw.min : Number.isFinite(raw?.max) ? raw.max : null;
  if (key === "trait" || key === "fireMode") return formatWeaponStat(weapon, key);
  if (scalar(raw) == null || !Number.isFinite(Number(raw))) return null;
  if (key === "damage") return Number(raw) * (Number(weapon?.stats?.pellets) || 1);
  return Number(raw);
}

export function comparisonStatColumns(weapons) {
  return WEAPON_STATS.filter(def => !def.detailOnly && (!def.optional || weapons.some(weapon => formatWeaponStat(weapon, def.key) != null)));
}
