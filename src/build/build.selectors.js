import { isSkills3 } from "./skillSystem.js";
import { usedSkills3Points } from "./skills3Model.js";
import { calculateSkillPoints } from "./utils/skillPoints.utils.js";
import { MAX_SKILL_POINTS } from "./build.constants.js";

/**
 * @param {import("./build.types").Build} build
 * @param {Record<string, any>} skillsData
 */
export function selectUsedSkillPoints(build, skillsData) {
  return isSkills3(build) ? usedSkills3Points(build) : calculateSkillPoints(build.skills, skillsData);
}

export function selectRemainingSkillPoints(build, skillsData) {
  return MAX_SKILL_POINTS - selectUsedSkillPoints(build, skillsData);
}

export function selectIsOverSkillCap(build, skillsData) {
  return selectUsedSkillPoints(build, skillsData) > MAX_SKILL_POINTS;
}
