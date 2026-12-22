import { slotAssignments } from "./skillSystem.js";
import { BUILDS_LIBRARY_KEY } from "./build.constants.js";

export function loadBuildLibrary() {
  try {
    const raw = localStorage.getItem(BUILDS_LIBRARY_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed)) {
      console.warn(
        "Build library corrupted, resetting.",
        parsed
      );
      return [];
    }

    return parsed;
  } catch (err) {
    console.warn("Failed to load build library", err);
    return [];
  }
}


export function saveBuildLibrary(builds) {
  localStorage.setItem(
    BUILDS_LIBRARY_KEY,
    JSON.stringify(builds)
  );
}

export function saveBuildToLibrary(build) {
  const builds = loadBuildLibrary();

  const idx = builds.findIndex(b => b.id === build.id);

  if (idx >= 0) {
    builds[idx] = build; // update
  } else {
    builds.push(build); // new
  }

  saveBuildLibrary(builds);
}

export function getBuildFromLibrary(id) {
  const builds = loadBuildLibrary();
  return builds.find(b => b.id === id) ?? null;
}

export function deleteBuildFromLibrary(id) {
  const builds = loadBuildLibrary().filter(b => b.id !== id);
  saveBuildLibrary(builds);
  return builds;
}

export function assignBuildSlot(id, slot) {
  const builds = loadBuildLibrary();

  const updates = new Map(slotAssignments(builds, id, slot).map(build => [build.id, build]));
  for (let i = 0; i < builds.length; i++) builds[i] = updates.get(builds[i].id) ?? builds[i];

  saveBuildLibrary(builds);
  return builds;
}

export function clearBuildSlot(id) {
  const builds = loadBuildLibrary();
  const target = builds.find(b => b.id === id);
  if (!target) return builds;

  target.slot = null;
  saveBuildLibrary(builds);
  return builds;
}
