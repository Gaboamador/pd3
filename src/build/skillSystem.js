// Persisted skill-system identity is independent of the library archive flag.
export const LEGACY_SKILLS = "legacy";
export const SKILLS_3 = "3.0";
export const getSkillSystem = build => build?.skillSystem === SKILLS_3 ? SKILLS_3 : LEGACY_SKILLS;
export const isSkills3 = build => getSkillSystem(build) === SKILLS_3;
export const filterSkillSystem = (builds, system) => (builds ?? []).filter(build => getSkillSystem(build) === system);

export function slotAssignments(builds, id, slot) {
  const target = builds.find(build => build.id === id);
  if (!target || target.isLegacy === true) return [];
  return builds.flatMap(build => {
    if (build.id === id) return [{ ...build, slot }];
    if (slot != null && build.slot === slot && getSkillSystem(build) === getSkillSystem(target)) {
      return [{ ...build, slot: null }];
    }
    return [];
  });
}
