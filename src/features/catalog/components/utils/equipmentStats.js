import { prettifyKey } from "./prettifyKey.js";

const LABELS = {
  carryLimit: "Carry Limit",
  damageVsMarked: "Damage vs. Marked",
  weaponHandlingSpeed: "Weapon Handling Speed",
  interactionSpeed: "Interaction Speed",
  damageResistance: "Damage Resistance",
};
const SECONDS = new Set(["duration", "scanInterval", "markDuration", "activationTime", "detonationTime", "secondaryDetonationTime"]);
const METERS = new Set(["effectRadius", "scanRadius", "explosionRadius"]);
const BONUS_RATES = new Set(["damageVsMarked", "interactionSpeed", "weaponHandlingSpeed", "damageResistance"]);

export function equipmentStatLabel(key) {
  return LABELS[key] ?? prettifyKey(key);
}

export function formatEquipmentStat(key, value) {
  if (value == null) return "N/A";
  if (typeof value !== "number") return value;
  if (SECONDS.has(key)) return `${value}s`;
  if (METERS.has(key)) return `${value}m`;
  if (BONUS_RATES.has(key)) return `${value > 0 ? "+" : ""}${Number((value * 100).toFixed(3))}%`;
  return value;
}
