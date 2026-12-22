import { SKILLS_3 } from "./skillSystem.js";
import { DEFAULT_BUILD } from "./build.constants.js";
import { BUILD_SESSION_KEY } from "./build.constants.js";
import { normalizeBuildWeaponMods } from "./utils/loadout.utils.js";

export function loadBuildFromSession() {
  try {
    const raw = sessionStorage.getItem(BUILD_SESSION_KEY);
    if (!raw) return createEmptyBuild();

    const parsed = JSON.parse(raw);

    // Validación mínima
    if (!parsed || parsed.version !== DEFAULT_BUILD.version) {
      return createEmptyBuild();
    }

    return normalizeBuildWeaponMods(parsed);
  } catch (err) {
    console.warn("Failed to load build from sessionStorage", err);
    return createEmptyBuild();
  }
}

export function saveBuildToSession(build) {
  try {
    sessionStorage.setItem(
      BUILD_SESSION_KEY,
      JSON.stringify(build)
    );
  } catch (err) {
    console.warn("Failed to save build to sessionStorage", err);
  }
}


export function createEmptyBuild(system = SKILLS_3) {
  return {
    id: null,
    name: "",
    version: 1,
    ...(system === SKILLS_3 ? { skillSystem: SKILLS_3, roleId: null } : { skillSystem: system }),
    loadout: {
      primary: null,
      secondary: null,
      overkill: null,
      overkillConfig: {},
      armor: { key: null, plates: [] },
      deployable: null,
      throwable: null,
      tool: null,
    },
    skills: {},
  };
}
