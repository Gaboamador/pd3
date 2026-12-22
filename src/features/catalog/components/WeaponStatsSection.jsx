import { useTranslation } from "react-i18next";
import StatsGrid from "./common/StatsGrid";
import { prettifyKey } from "./utils/prettifyKey";
import styles from "./WeaponStatsSection.module.scss";
import PerkDescriptionText from "../../../components/PerkDescriptionText.jsx";
import perksData from "../../../data/perksData.js";
import { getPerkByKey, getWeaponPerks, isIconicWeapon } from "../../../build/utils/perks.utils";
import { getWeaponModSlots } from "../../../build/utils/loadout.utils";
import PerkSprite from "../../../build/components/perks/PerkSprite";
import WeaponAttachmentSprite from "../../../build/components/weapons/WeaponAttachmentSprite";
import { getWeaponAttachmentSpritePos } from "../../../build/utils/sprites/weaponAttachmentSprites";

// Orden “humano” típico (ajustalo si querés)
const MOD_SLOT_ORDER = [
  "Barrel",
  "BarrelExtension",
  "ForeGrip",
  "Grip",
  "Mag",
  "Receiver",
  "Stock",
  "Sight",
];

const STAT_DEFINITIONS = [
  { key: "damage", labelKey: "catalog.weapon.damage", fallback: "Damage" },
  { key: "ap", labelKey: "catalog.weapon.ap", fallback: "Armor Penetration" },
  { key: "recoil", labelKey: "catalog.weapon.recoil", fallback: "Recoil" },
  { key: "stability", labelKey: "catalog.weapon.stability", fallback: "Stability" },
  { key: "accuracy", labelKey: "catalog.weapon.accuracy", fallback: "Accuracy" },
  { key: "handling", labelKey: "catalog.weapon.handling", fallback: "Handling" },
  { key: "rof", labelKey: "catalog.weapon.rof", fallback: "Rate of Fire" },
  { key: "magazine", labelKey: "catalog.weapon.magazine", fallback: "Magazine" },
  { key: "ammo", labelKey: "catalog.weapon.ammo", fallback: "Ammo" },
];

function formatStatValue(value) {
  if (value == null) return null;

  if (typeof value === "number") {
    return Number.isFinite(value) ? String(value) : null;
  }

  if (typeof value === "string") {
    return value;
  }

  return String(value);
}

function formatDamage(stats) {
  if (!stats || stats.damage == null) return null;

  const damage = formatStatValue(stats.damage);
  if (damage == null) return null;

  if (stats.pellets != null) {
    const pellets = formatStatValue(stats.pellets);
    if (pellets != null) {
      return `${pellets} x ${damage}`;
    }
  }

  return damage;
}

function buildStatsRows(stats, t) {
  if (!stats || typeof stats !== "object") return [];

  return STAT_DEFINITIONS
    .map(({ key, labelKey, fallback }) => {
      const value =
        key === "damage"
          ? formatDamage(stats)
          : formatStatValue(stats[key]);

      return [
        t(labelKey, { defaultValue: fallback }),
        value,
      ];
    })
    .filter(([_, value]) => value != null)
    .map(([label, value]) => [{ value: label }, { value }]);
}

function buildModsInfo(weapon) {
  // Conservar id y nombre: las coordenadas del sprite se buscan por
  // arma original + attachmentKey. El nombre visible no es una clave segura.
  const entries = getWeaponModSlots(weapon).map(({ slot, options }) => ({
    slot,
    options: options.filter(option => option.name),
  })).filter(item => item.options.length > 0);

  // Ordenar slots (primero los conocidos, después alfabético)
  entries.sort((a, b) => {
    const ia = MOD_SLOT_ORDER.indexOf(a.slot);
    const ib = MOD_SLOT_ORDER.indexOf(b.slot);

    const aKnown = ia !== -1;
    const bKnown = ib !== -1;

    if (aKnown && bKnown) return ia - ib;
    if (aKnown) return -1;
    if (bKnown) return 1;
    return a.slot.localeCompare(b.slot);
  });

  return entries;
}

export default function WeaponStatsSection({ weapon }) {
  const { t } = useTranslation();
  if (!weapon) return null;

  const rows = buildStatsRows(weapon.stats, t);
  const modsInfo = buildModsInfo(weapon);
  // Las Iconic usan los attachments y el mapeo visual del arma base.
  const sourceWeaponKey = weapon.preset === 1
    ? (weapon.baseWeaponKey ?? weapon.sourceKey ?? weapon.key)
    : (weapon.sourceKey ?? weapon.key);

  const isIconic = isIconicWeapon(weapon);
  const perks = isIconic
    ? [getPerkByKey(perksData, weapon.perk)].filter(Boolean)
    : getWeaponPerks(perksData, weapon.type, weapon);

  if (rows.length === 0 && modsInfo.length === 0 && perks.length === 0) return null;

  return (
    <>
      {rows.length > 0 && (
        <StatsGrid columns={[t('catalog.header-stat'), t('catalog.header-value')]} rows={rows} />
      )}

      {perks.length > 0 && (
        <div className={styles.perksSection}>
          <div className={styles.modsTitle}>
            {isIconic
              ? t('catalog.label.iconic-perk')
              : t('catalog.title.weapon-perks')}
          </div>

          <div className={styles.perkGrid}>
            {perks.map((perk) => (
              <div key={perk.key} className={`${styles.perkCard} ${perk.equipped ? styles.equipped : ""} ${perk.persistent ? styles.persistent : ""}`}>
                <div className={styles.perkHeader}>
                  <PerkSprite
                    spritePos={perk.sprite_pos}
                    perkType={perk.perkType}
                    height={42}
                  />
                  <div className={styles.perkName}>{perk.name}</div>
                </div>
                <div className={styles.perkDescription}><PerkDescriptionText description={perk.description} /></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {modsInfo.length > 0 && (
        <div className={styles.modsSection}>
          <div className={styles.modsTitle}>{t('catalog.title.weapon-mods')}</div>

          <div className={styles.modsGrid}>
            {modsInfo.map(({ slot, options }) => (
              <div key={slot} className={styles.modRow}>
                <div className={styles.modSlot}>
                  {slot === "Mag" ? "Magazine" : prettifyKey(slot)}
                </div>

                <div className={styles.modNames}>
                  {options.map((option) => {
                    const spritePos = getWeaponAttachmentSpritePos(sourceWeaponKey, option.id);

                    return (
                      <span key={String(option.id ?? "default")} className={styles.modChip}>
                        {spritePos && (
                          <WeaponAttachmentSprite spritePos={spritePos} height={36} />
                        )}
                        <span className={styles.modName}>{option.name}</span>
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
