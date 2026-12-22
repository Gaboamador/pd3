import { MAX_SKILL_POINTS } from "./build.constants.js";
import { isSkills3 } from "./skillSystem.js";
import skillinfo from "../data/skills3/skillinfo.json";

export const skills3ById = new Map(skillinfo.skillGroups.flatMap(group =>
  group.skills.map(skill => [skill.id, skill])
));
export const roles3ById = new Map(skillinfo.roles.map(role => [String(role.id), role]));
export const getRole = build => roles3ById.get(String(build?.roleId)) ?? null;
export const freeSkillIds = build => new Set(getRole(build)?.skills ?? []);
export const paidSkillIds = build => {
  const free = freeSkillIds(build);
  return Object.entries(build?.skills ?? {}).filter(([id, state]) =>
    state === true && skills3ById.has(id) && !free.has(id)
  ).map(([id]) => id);
};
export const effectiveSkillIds = build => new Set([...paidSkillIds(build), ...freeSkillIds(build)]);
export const usedSkills3Points = build => paidSkillIds(build).reduce((sum, id) => sum + skills3ById.get(id).cost, 0);

export function toggleSkill3(build, id) {
  if (!isSkills3(build) || !skills3ById.has(id) || freeSkillIds(build).has(id)) return build;
  const skills = { ...build.skills };
  if (skills[id] === true) delete skills[id];
  else {
    if (usedSkills3Points(build) + skills3ById.get(id).cost > MAX_SKILL_POINTS) return build;
    skills[id] = true;
  }
  return { ...build, skills };
}
export function selectRole3(build, id) {
  if (!isSkills3(build)) return build;
  const role = id == null || id === "" ? null : roles3ById.get(String(id));
  if (id != null && id !== "" && !role) return build;
  const free = new Set(role?.skills ?? []);
  return {
    ...build,
    roleId: role?.id ?? null,
    skills: Object.fromEntries(Object.entries(build.skills ?? {}).filter(([key]) => !free.has(key))),
  };
}
export const resetSkills3 = build => isSkills3(build) ? { ...build, skills: {} } : build;

export function validateSkills3(build) {
  const issues = [];
  if (build.roleId != null && !getRole(build)) issues.push({ code: "ROLE_UNKNOWN", message: "Unknown role" });
  if (!build.skills || typeof build.skills !== "object" || Array.isArray(build.skills)) {
    return [...issues, { code: "SKILLS_INVALID", message: "Invalid skill selection" }];
  }
  const free = freeSkillIds(build);
  for (const [id, value] of Object.entries(build.skills)) {
    if (!skills3ById.has(id) || value !== true || free.has(id)) {
      issues.push({ code: "SKILL_INVALID", message: `Invalid paid skill: ${id}` });
    }
  }
  const points = usedSkills3Points(build);
  if (points > MAX_SKILL_POINTS) issues.push({ code: "SKILL_POINTS_EXCEEDED", message: `Skill points: ${points}/${MAX_SKILL_POINTS}` });
  return issues;
}
