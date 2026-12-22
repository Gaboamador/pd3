import { isSkills3, SKILLS_3 } from "./skillSystem.js";
import { validateSkills3, paidSkillIds, getRole } from "./skills3Model.js";
import LZString from "lz-string";
const { compressToEncodedURIComponent, decompressFromEncodedURIComponent } = LZString;

import skillsData from "../data/payday3_skills.json";
import { DEFAULT_BUILD } from "./build.constants.js";
import { createSkillIndexMap } from "./build.shareSkillMap.js";
import { normalizeBuildWeaponMods } from "./utils/loadout.utils.js";

/* ===============================
   MAPA SKILLS (sí conviene índice)
================================ */

const { keyToIndex, indexToKey } = createSkillIndexMap(skillsData);

/* ===============================
   MODS (robusto y seguro)
================================ */

function compactMods(mods) {
  const result = [];

  for (const [slot, modId] of Object.entries(mods || {})) {
    result.push([slot, modId]);
  }

  // ordenar mejora compresión LZ
  result.sort((a, b) => a[0].localeCompare(b[0]));

  return result;
}

function reconstructMods(modArray) {
  const result = {};

  for (const [slot, modId] of modArray || []) {
    result[slot] = modId;
  }

  return result;
}

/* ===============================
   ENCODE
================================ */

export function encodeBuildToUrl(build) {
  try {
    /* ---------- Skills compactas ---------- */
    const modern = isSkills3(build);
    if (modern && validateSkills3(build).length) return null;
    const compactSkills = [];

    for (const [key, value] of Object.entries(build.skills || {})) {
      const index = keyToIndex[key];
      if (index === undefined) continue;

      const level = value.aced ? 2 : 1;
      compactSkills.push([index, level]);
    }

    compactSkills.sort((a, b) => a[0] - b[0]);

    /* ---------- Loadout ---------- */

    const l = normalizeBuildWeaponMods(build).loadout;

    const compact = {
      i: build.id ?? null,
      v: modern ? 2 : build.version,
      n: build.name || "",

      l: [
        // PRIMARY
        l.primary
          ? [
              l.primary.weaponKey,
              compactMods(l.primary.mods),
              l.primary.preset ?? 0,
            ]
          : null,

        // SECONDARY
        l.secondary
          ? [
              l.secondary.weaponKey,
              compactMods(l.secondary.mods),
              l.secondary.preset ?? 0,
            ]
          : null,

        l.deployable,
        l.throwable,
        l.tool,
        l.overkill,
        [l.armor.key, l.armor.plates],
      ],

      // Perks/configuración nueva se guarda fuera del array legacy para
      // mantener estables las posiciones históricas de loadout.
      p: [
        l.primary?.perk ?? null,
        l.secondary?.perk ?? null,
        l.overkillConfig ?? {},
      ],

      s: modern ? paidSkillIds(build).sort() : compactSkills,
      ...(modern ? { r: getRole(build)?.id ?? null } : {}),
    };

    return compressToEncodedURIComponent(JSON.stringify(compact));
  } catch (err) {
    console.warn("Failed to encode build", err);
    return null;
  }
}

/* ===============================
   DECODE
================================ */

export function decodeBuildFromUrl(encoded) {
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;

    const parsed = JSON.parse(json);

    if (!parsed || ![DEFAULT_BUILD.version, 2].includes(parsed.v)) {
      return null;
    }

    /* ---------- Skills ---------- */

    const skills = {};

    const modern = parsed.v === 2;
    if (modern) {
      if (typeof parsed.n !== "string" || !Array.isArray(parsed.l) || !Array.isArray(parsed.l[6]) || !Array.isArray(parsed.l[6][1])) return null;
      if (!Array.isArray(parsed.s) || parsed.s.some(id => typeof id !== "string") || new Set(parsed.s).size !== parsed.s.length) return null;
      for (const id of parsed.s) Object.defineProperty(skills, id, { value: true, enumerable: true });
    } else for (const [index, level] of parsed.s || []) {
      const key = indexToKey[index];
      if (!key) continue;

      skills[key] = {
        base: true,
        aced: level === 2,
      };
    }

    /* ---------- Loadout ---------- */

    const [
      primary,
      secondary,
      deployable,
      throwable,
      tool,
      overkill,
      armor,
    ] = parsed.l;

    // URLs anteriores no tienen `p`: el fallback conserva compatibilidad.
    const [primaryPerk, secondaryPerk, overkillConfig] =
      Array.isArray(parsed.p) ? parsed.p : [null, null, {}];

    const build = normalizeBuildWeaponMods({
      ...DEFAULT_BUILD,
      id: parsed.i ?? null,
      version: DEFAULT_BUILD.version,
      ...(modern ? { skillSystem: SKILLS_3, roleId: parsed.r ?? null } : {}),
      name: parsed.n,

      loadout: {
        primary: primary
          ? {
              weaponKey: primary[0],
              mods: reconstructMods(primary[1]),
              preset: primary[2],
              perk: primaryPerk ?? null,
            }
          : null,

        secondary: secondary
          ? {
              weaponKey: secondary[0],
              mods: reconstructMods(secondary[1]),
              preset: secondary[2],
              perk: secondaryPerk ?? null,
            }
          : null,

        deployable,
        throwable,
        tool,
        overkill,
        overkillConfig:
          overkillConfig && typeof overkillConfig === "object"
            ? overkillConfig
            : {},

        armor: {
          key: armor[0],
          plates: armor[1],
        },
      },

      skills,
    });
    return modern && validateSkills3(build).length ? null : build;
  } catch (err) {
    console.warn("Failed to decode build", err);
    return null;
  }
}