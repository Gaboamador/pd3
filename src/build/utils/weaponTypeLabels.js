// utils/weaponTypeLabels.js
import { weaponTypeOrder } from "../../data/loadoutData.js";
const OVERRIDES = {
  assaultrifle: "Assault Rifle",
  smg: "SMG",
  lmg: "LMG",
  marksman: "Marksman Rifle",
  sniperrifle: "Sniper Rifle",
  machinepistol: "Machine Pistol",
};

export function buildWeaponTypeLabels(types) {
  const map = {};

  for (const type of types) {
    map[type] =
      OVERRIDES[type] ??
      type
        .replace(/_/g, " ")
        .replace(/\b\w/g, c => c.toUpperCase());
  }

  return map;
}

export function getWeaponTypeLabel(type, labelsMap) {
  if (!type) return "";
  return labelsMap[type] ?? type;
}

const DEFAULT_TYPES = {
  primary: ["assaultrifle", "smg", "shotgun", "marksman", "sniperrifle", "lmg",
    "pistol", "revolver", "machinepistol", "shotgun_secondary"],
  secondary: ["pistol", "revolver", "shotgun", "machinepistol", "shotgun_secondary", "smg"],
};

export function orderWeaponTypes(types, slot = "primary", config = weaponTypeOrder) {
  const configured = config?.[slot];
  const preferred = Array.isArray(configured) ? configured : DEFAULT_TYPES[slot] ?? [];
  return [...new Set([...preferred.filter(type => types.includes(type)), ...types])];
}
