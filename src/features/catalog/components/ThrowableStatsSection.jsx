import { useTranslation } from "react-i18next";
import StatsGrid from "./common/StatsGrid";
import { equipmentStatLabel, formatEquipmentStat } from "./utils/equipmentStats.js";
import { resolveDescription } from "../../../utils/resolveDescription.js";

const STAT_ORDER = [
  "damage",
  "specialEffect",
  "ap",
  "capacity",
  "explosionRadius",
  "affectedEnemies",
  "activationTime",
  "detonationTime",
  "secondaryDetonationTime",
  "duration",
  "scanInterval",
  "scanRadius",
  "markDuration",
  "damageVsMarked",
  "carryLimit",
];

const STAT_LABELS = {
  damage: "Damage",
  specialEffect: "Special Effect",
  ap: "Armor Penetration",
  capacity: "Capacity",
  explosionRadius: "Explosion Radius",
  affectedEnemies: "Affected Enemies",
  activationTime: "Activation Time",
  detonationTime: "Detonation Time",
  secondaryDetonationTime: "Secondary Explosion Time",
};

export default function ThrowableStatsSection({ throwable }) {
  const { t } = useTranslation();
  if (!throwable) return null;

  const stats = throwable.stats ?? {};
  const rows = Object.entries(stats)
    .filter(([, value]) =>
      value === null || typeof value === "number" || typeof value === "string"
    )
    .sort(([a], [b]) => {
      const ai = STAT_ORDER.indexOf(a);
      const bi = STAT_ORDER.indexOf(b);
      const aOrder = ai < 0 ? Number.MAX_SAFE_INTEGER : ai;
      const bOrder = bi < 0 ? Number.MAX_SAFE_INTEGER : bi;
      return aOrder - bOrder;
    })
    .map(([key, value]) => [
      { value: STAT_LABELS[key] ?? equipmentStatLabel(key) },
      { value: formatEquipmentStat(key, value) },
    ]);

  return (
    <StatsGrid
      description={resolveDescription(throwable.description, throwable.desc_values)}
      columns={[t("catalog.header-stat"), t("catalog.header-value")]}
      rows={rows}
    />
  );
}
