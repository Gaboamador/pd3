/**
 * @typedef {Object} SkillState
 * @property {boolean} base
 * @property {boolean} aced
 */

/**
 * @typedef {Object} WeaponSlotState
 * @property {string|null} weaponKey
 * @property {Record<string, number|null>} mods  // mod slots -> mod id
 * @property {string|null} perk  // weapon perk key; Iconic weapons may derive this from weapon data
 */

/**
 * @typedef {Object} ArmorState
 * @property {string|null} key
 * @property {string[]} plates  // ordered plate keys
 */

/**
 * @typedef {Object} LoadoutState
 * @property {WeaponSlotState} primary
 * @property {WeaponSlotState} secondary
 * @property {string|null} overkill
 * @property {Record<string, string|null>} overkillConfig // data-driven Overkill customization groups
 * @property {string|null} throwable
 * @property {string|null} deployable
 * @property {string|null} tool
 * @property {ArmorState} armor
 */

/**
 * @typedef {Object} Build
 * @property {number} version
 * @property {LoadoutState} loadout
 * @property {"legacy"|"3.0"} [skillSystem] // missing means legacy
 * @property {number|null} [roleId] // Skills 3.0 only; grants derived from source
 * @property {Record<string, SkillState|boolean>} skills // 3.0 stores paid selections only
 */

// Archivo de documentación viva; no exporta runtime por defecto.
export {};
