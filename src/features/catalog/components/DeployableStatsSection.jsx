import { useTranslation } from "react-i18next";
import StatsGrid from "./common/StatsGrid";
import { equipmentStatLabel, formatEquipmentStat } from "./utils/equipmentStats.js";
import { resolveDescription } from "../../../utils/resolveDescription.js";
import { formatDeployableStat } from "./utils/formatters";

function formatDeployableStatValue(key, value) {
  const formatted = formatEquipmentStat(key, value);
  return formatted !== value ? formatted : formatDeployableStat(key, value);
}

export default function DeployableStatsSection({ deployable }) {
  const { t } = useTranslation();
  if (!deployable) return null;

  const rows = Object.entries(deployable.stats || {})
    .filter(([, v]) => v === null || typeof v === "number" || typeof v === "string")
    .map(([key, value]) => [
      { value: equipmentStatLabel(key) },
      { value: formatDeployableStatValue(key, value) },
    ]);

  return (
    <StatsGrid
      description={resolveDescription(deployable.description, deployable.desc_values)}
      columns={[t('catalog.header-stat'), t('catalog.header-value')]}
      rows={rows}
    />
  );
}