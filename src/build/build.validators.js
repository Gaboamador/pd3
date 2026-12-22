import { isSkills3 } from "./skillSystem.js";
import { validateSkills3 } from "./skills3Model.js";
import { MAX_SKILL_POINTS } from "./build.constants.js";
import { calculateSkillPoints } from "./utils/skillPoints.utils.js";
import { validateArmorPlatesOrder } from "./utils/armor.utils.js";
import { validateWeaponMods } from "./utils/loadout.utils.js";
import { validateLoadoutPerks } from "./utils/perks.utils.js";

/**
 * @param {import("./build.types").Build} build
 * @param {{ skillsData: Record<string, any>, loadoutData: any, platesData: Record<string, any>, perksData?: Record<string, any> }} data
 */
export function validateBuild(build, data) {
  const issues = [];

  // Skills
  if (isSkills3(build)) issues.push(...validateSkills3(build));
  else {
  const points = calculateSkillPoints(build.skills, data.skillsData);
  if (points > MAX_SKILL_POINTS) {
    issues.push({
      code: "SKILL_POINTS_EXCEEDED",
      message: `Skill points excedidos: ${points}/${MAX_SKILL_POINTS}`,
    });
  }

  for (const [skillKey, state] of Object.entries(build.skills || {})) {
    if (state?.aced && !state?.base) {
      issues.push({
        code: "SKILL_ACED_WITHOUT_BASE",
        message: `Skill ${skillKey}: aced requiere base`,
        meta: { skillKey },
      });
    }
  }

  }

  // Armor plates order / capacity
  const armorIssues = validateArmorPlatesOrder(build.loadout?.armor, data.loadoutData, data.platesData);
  issues.push(...armorIssues);

  // Weapons & mods validity
  const modIssues = validateWeaponMods(build.loadout, data.loadoutData);
  issues.push(...modIssues);

  // Weapon perks + Overkill customization. Optional data keeps this validator
  // backwards-compatible for callers that have not supplied perks yet.
  if (data.perksData) {
    const perkIssues = validateLoadoutPerks(
      build.loadout,
      data.loadoutData,
      data.perksData
    );
    issues.push(...perkIssues);
  }

  return { ok: issues.length === 0, issues };
}
