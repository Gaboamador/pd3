import loadoutData from "./payday3_loadout_items.json";

const frames = Object.values(loadoutData.armor ?? {});
const armorName = frame => frame.name.replace(/ Frame$/, "");
// Unknown plate counts stay out of random generation until confirmed.
export const armorPlateCount = Object.fromEntries(frames
  .filter(frame => Number.isInteger(frame.stats?.plates) && frame.stats.plates > 0)
  .map(frame => [armorName(frame), frame.stats.plates]));
export const armorTypes = Object.keys(armorPlateCount);
export const plateTypes = ["Resistant", "Adaptive", "Impact"];

export function randomArmor(rng = Math.random) {
  const type = armorTypes[Math.floor(rng() * armorTypes.length)];
  const count = armorPlateCount[type];
  const plates = [];

  for (let i = 0; i < count; i++) {
    plates.push(plateTypes[Math.floor(rng() * plateTypes.length)]);
  }

  // Shuffle (Fisher-Yates)
  for (let i = plates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [plates[i], plates[j]] = [plates[j], plates[i]];
  }

  return { type, plates };
}
