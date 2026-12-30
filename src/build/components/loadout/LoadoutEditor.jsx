import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import styles from "./LoadoutEditor.module.scss";
import WeaponCard from "../weapons/WeaponCard";
import LoadoutItemPickerModal from "./LoadoutItemPickerModal";
import LoadoutItemCard from "./LoadoutItemCard";
import OverkillSprite from "./OverkillSprite";
import ArmorSprite from "./ArmorSprite";
import ArmorPlatesPreview from "./ArmorPlatesPreview";
import DeployableSprite from "./DeployableSprite";
import ThrowableSprite from "./ThrowableSprite";
import ToolSprite from "./ToolSprite";
import Modal from "../common/Modal";
import ArmorPlatesEditor from "./ArmorPlatesEditor";
import OverkillConfigModal from "./OverkillConfigModal";
import { getArmorByKey, getArmorMaxPlates, buildEmptyPlateSlots } from "../../utils/armor.utils";
import { useLoadoutItemController } from "../../../hooks/useLoadoutItemController";
import {
  buildOverkillLoadoutSelection,
  getEffectiveOverkillConfig,
  getOverkillConfigGroups,
} from "../../utils/perks.utils";

export default function LoadoutEditor({
  build,
  setBuild,
  loadoutNormalized,
  platesData,
  loadoutData,
  perksData,
}) {
  const { t } = useTranslation();
  const {
    primary: weaponsPrimaryByType,
    secondary: weaponsSecondaryByType,
    armors,
  } = loadoutNormalized;

  const [openPicker, setOpenPicker] = useState(null);

  const [openArmorEditor, setOpenArmorEditor] = useState(false);
  const [openOverkillEditor, setOpenOverkillEditor] = useState(false);

  function updateLoadout(patch) {
    setBuild(prev => ({
      ...prev,
      loadout: {
        ...prev.loadout,
        ...patch,
      },
    }));
  }

  // ✅ OJO: allowEdit: true para weapons
  const primaryCtrl = useLoadoutItemController({
    slotKey: "primary",
    build,
    updateLoadout,
    allowEdit: true,
  });

  const secondaryCtrl = useLoadoutItemController({
    slotKey: "secondary",
    build,
    updateLoadout,
    allowEdit: true,
  });

  const armorCtrl = useLoadoutItemController({
    slotKey: "armor",
    build,
    updateLoadout,
  });

  const deployableCtrl = useLoadoutItemController({
    slotKey: "deployable",
    build,
    updateLoadout,
  });

  const throwableCtrl = useLoadoutItemController({
    slotKey: "throwable",
    build,
    updateLoadout,
  });

  const toolCtrl = useLoadoutItemController({
    slotKey: "tool",
    build,
    updateLoadout,
  });


  function findWeaponDef(itemsByType, weaponKey) {
    if (!weaponKey) return null;
    for (const weapons of Object.values(itemsByType)) {
      const found = weapons.find(w => w.key === weaponKey);
      if (found) return found;
    }
    return null;
  }

  const primaryWeaponDef = useMemo(
    () => findWeaponDef(weaponsPrimaryByType, build.loadout.primary?.weaponKey),
    [weaponsPrimaryByType, build.loadout.primary?.weaponKey]
  );

  const secondaryWeaponDef = useMemo(
    () =>
      findWeaponDef(
        weaponsSecondaryByType,
        build.loadout.secondary?.weaponKey
      ),
    [weaponsSecondaryByType, build.loadout.secondary?.weaponKey]
  );

    function findArmorDef(armors, armorKey) {
      if (!armorKey) return null;
      return armors.find(a => a.key === armorKey) ?? null;
    }

    const armorDef = useMemo(
      () =>
        findArmorDef(
          armors,
          build.loadout.armor?.key
        ),
      [armors, build.loadout.armor?.key]
    );

  function findItem(items, key) {
  return items.find(it => it.key === key) ?? null;
}

const overkillDef = useMemo(
  () => findItem(loadoutNormalized.overkill, build.loadout.overkill),
  [loadoutNormalized.overkill, build.loadout.overkill]
);

const overkillConfigGroups = useMemo(
  () => getOverkillConfigGroups(perksData, build.loadout.overkill),
  [perksData, build.loadout.overkill]
);

const effectiveOverkillConfig = useMemo(
  () =>
    getEffectiveOverkillConfig(
      build.loadout.overkillConfig,
      perksData,
      build.loadout.overkill
    ),
  [build.loadout.overkillConfig, build.loadout.overkill, perksData]
);

const selectedOverkillConfigCount = useMemo(() => {
  return overkillConfigGroups.filter(
    (group) => Boolean(effectiveOverkillConfig?.[group.slotKey])
  ).length;
}, [overkillConfigGroups, effectiveOverkillConfig]);

const selectedOverkillConfigNames = useMemo(() => {
  return overkillConfigGroups
    .map((group) => perksData?.[effectiveOverkillConfig?.[group.slotKey]]?.name)
    .filter(Boolean)
    .join(" · ");
}, [overkillConfigGroups, effectiveOverkillConfig, perksData]);

const deployableDef = useMemo(
  () => findItem(loadoutNormalized.deployable, build.loadout.deployable),
  [loadoutNormalized.deployable, build.loadout.deployable]
);

const throwableDef = useMemo(
  () => findItem(loadoutNormalized.throwable, build.loadout.throwable),
  [loadoutNormalized.throwable, build.loadout.throwable]
);

const toolDef = useMemo(
  () => findItem(loadoutNormalized.tool, build.loadout.tool),
  [loadoutNormalized.tool, build.loadout.tool]
);

function setArmorFrame(key) {
  if (!key) {
    updateLoadout({ armor: { key: null, plates: [] } });
    return;
  }

  const nextArmorDef = getArmorByKey(loadoutData, key);
  const nextMaxPlates = getArmorMaxPlates(nextArmorDef);
  const nextPlates = buildEmptyPlateSlots(nextMaxPlates);

  updateLoadout({
    armor: {
      key,
      plates: nextPlates,
    },
  });
}

function handleSelectOverkill(def, openEditor = false) {
  updateLoadout(buildOverkillLoadoutSelection(perksData, def.key));
  setOpenPicker(null);
  if (openEditor) setOpenOverkillEditor(true);
}

const armorPlates = build.loadout.armor?.plates ?? [];
const hasAnyPlateSelected = armorPlates.some(p => p != null);

return (
  <div className={styles.wrapper}>
    <div className={styles.grid}>
      {/* PRIMARY */}
      <div className={`${styles.cell} ${styles.primary}`}>
        <WeaponCard
          slot="primary"
          weaponDef={primaryWeaponDef}
          modsState={build.loadout.primary?.mods}
          perkState={build.loadout.primary?.perk}
          perksData={perksData}
          onChangePerk={perk =>
            updateLoadout({
              primary: {
                ...build.loadout.primary,
                perk,
              },
            })
          }
          onChangeMods={mods =>
            updateLoadout({
              primary: {
                ...build.loadout.primary,
                mods,
              },
            })
          }
          onClick={() => setOpenPicker("primary")}
          forceOpenMods={primaryCtrl.requestEdit}
          onModsOpened={primaryCtrl.consumeEditRequest}
          showWeaponMods={true}
          showWeaponPerk={true}
        />

        <LoadoutItemPickerModal
          open={openPicker === "primary"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-primary')}
          slot="primary"
          itemsByType={weaponsPrimaryByType}
          renderCard={def => (
            <WeaponCard
              key={def.key}
              slot="primary"
              mode="item-picker"
              weaponDef={def}
              onClick={() => {
                primaryCtrl.handleSelectItem(def);
                setOpenPicker(null);
              }}
              onBeforeEdit={weaponDef => {
                primaryCtrl.handleEditItem(weaponDef);
                setOpenPicker(null);
              }}
            />
          )}
        />
      </div>

      {/* SECONDARY */}
      <div className={`${styles.cell} ${styles.secondary}`}>
        <WeaponCard
          slot="secondary"
          weaponDef={secondaryWeaponDef}
          modsState={build.loadout.secondary?.mods}
          perkState={build.loadout.secondary?.perk}
          perksData={perksData}
          onChangePerk={perk =>
            updateLoadout({
              secondary: {
                ...build.loadout.secondary,
                perk,
              },
            })
          }
          onChangeMods={mods =>
            updateLoadout({
              secondary: {
                ...build.loadout.secondary,
                mods,
              },
            })
          }
          onClick={() => setOpenPicker("secondary")}
          forceOpenMods={secondaryCtrl.requestEdit}
          onModsOpened={secondaryCtrl.consumeEditRequest}
          showWeaponMods={true}
          showWeaponPerk={true}
        />

        <LoadoutItemPickerModal
          open={openPicker === "secondary"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-secondary')}
          slot="secondary"
          itemsByType={weaponsSecondaryByType}
          renderCard={def => (
            <WeaponCard
              key={def.key}
              slot="secondary"
              mode="item-picker"
              weaponDef={def}
              onClick={() => {
                secondaryCtrl.handleSelectItem(def);
                setOpenPicker(null);
              }}
              onBeforeEdit={weaponDef => {
                secondaryCtrl.handleEditItem(weaponDef);
                setOpenPicker(null);
              }}
            />
          )}
        />
      </div>

      {/* OVERKILL */}
      <div className={`${styles.cell} ${styles.overkill}`}>
        <LoadoutItemCard
          slot="overkill"
          itemDef={overkillDef}
          SpriteComponent={OverkillSprite}
          onClick={() => setOpenPicker("overkill")}
          onEdit={
            overkillDef && overkillConfigGroups.length > 0
              ? () => setOpenOverkillEditor(true)
              : undefined
          }
          headerExtra={
            overkillDef && overkillConfigGroups.length > 0 ? (
              <span
                className={styles.overkillConfigCount}
                title={selectedOverkillConfigNames}
              >
                {selectedOverkillConfigCount}/{overkillConfigGroups.length}
              </span>
            ) : null
          }
        />

        <LoadoutItemPickerModal
          open={openPicker === "overkill"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.label.select-overkill')}
          itemsByType={{ all: loadoutNormalized.overkill }}
          renderCard={def => (
            <LoadoutItemCard
              key={def.key}
              slot="overkill"
              mode="item-picker"
              itemDef={def}
              SpriteComponent={OverkillSprite}
              onClick={() => handleSelectOverkill(def)}
              onEdit={
                getOverkillConfigGroups(perksData, def.key).length > 0
                  ? () => handleSelectOverkill(def, true)
                  : undefined
              }
            />
          )}
        />

        <OverkillConfigModal
          open={openOverkillEditor}
          onClose={() => setOpenOverkillEditor(false)}
          weaponDef={overkillDef}
          config={build.loadout.overkillConfig ?? {}}
          perksData={perksData}
          onChange={(overkillConfig) => updateLoadout({ overkillConfig })}
        />
      </div>

      {/* ARMOR */}
      <div className={`${styles.cell} ${styles.armor}`}>
        <LoadoutItemCard
          slot="armor"
          itemDef={armorDef}
          SpriteComponent={ArmorSprite}
          onClick={() => setOpenPicker("armor")}
          onEdit={() => setOpenArmorEditor(true)}
          headerExtra={
            hasAnyPlateSelected ? (
              <ArmorPlatesPreview
                plates={armorPlates}
                platesData={platesData}
              />
            ) : null
          }
        />

        <LoadoutItemPickerModal
          open={openPicker === "armor"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-armor')}
          itemsByType={{ all: armors }}
          renderCard={def => (
            <LoadoutItemCard
              key={def.key}
              slot="armor"
              mode="item-picker"
              itemDef={def}
              SpriteComponent={ArmorSprite}
              onClick={() => {
                setArmorFrame(def.key);
                setOpenPicker(null);
              }}
              onEdit={() => {
                setArmorFrame(def.key);
                setOpenPicker(null);
                setOpenArmorEditor(true);
              }}
            />
          )}
        />

        <Modal
          open={openArmorEditor}
          onClose={() => setOpenArmorEditor(false)}
          title={`${t('build.loadout.edit-armor-plates')}${armorDef?.name ? ` – ${armorDef.name}` : ""}`}
          width="720px"
        >
          <ArmorPlatesEditor
            value={build.loadout.armor}
            platesData={platesData}
            loadoutData={loadoutData}
            onChange={armor => updateLoadout({ armor })}
          />
        </Modal>
      </div>

      {/* THROWABLE */}
      <div className={`${styles.cell} ${styles.throwable}`}>
        <LoadoutItemCard
          slot="throwable"
          itemDef={throwableDef}
          SpriteComponent={ThrowableSprite}
          onClick={() => setOpenPicker("throwable")}
        />

        <LoadoutItemPickerModal
          open={openPicker === "throwable"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-throwable')}
          itemsByType={{ all: loadoutNormalized.throwable }}
          renderCard={def => (
            <LoadoutItemCard
              key={def.key}
              slot="throwable"
              mode="item-picker"
              itemDef={def}
              SpriteComponent={ThrowableSprite}
              onClick={() => {
                throwableCtrl.handleSelectItem(def);
                setOpenPicker(null);
              }}
            />
          )}
        />
      </div>

      {/* DEPLOYABLE */}
      <div className={`${styles.cell} ${styles.deployable}`}>
        <LoadoutItemCard
          slot="deployable"
          itemDef={deployableDef}
          SpriteComponent={DeployableSprite}
          onClick={() => setOpenPicker("deployable")}
        />

        <LoadoutItemPickerModal
          open={openPicker === "deployable"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-deployable')}
          itemsByType={{ all: loadoutNormalized.deployable }}
          renderCard={def => (
            <LoadoutItemCard
              key={def.key}
              slot="deployable"
              mode="item-picker"
              itemDef={def}
              SpriteComponent={DeployableSprite}
              onClick={() => {
                deployableCtrl.handleSelectItem(def);
                setOpenPicker(null);
              }}
            />
          )}
        />
      </div>

      {/* TOOL */}
      <div className={`${styles.cell} ${styles.tool}`}>
        <LoadoutItemCard
          slot="tool"
          itemDef={toolDef}
          SpriteComponent={ToolSprite}
          onClick={() => setOpenPicker("tool")}
        />

        <LoadoutItemPickerModal
          open={openPicker === "tool"}
          onClose={() => setOpenPicker(null)}
          title={t('build.loadout.select-tool')}
          itemsByType={{ all: loadoutNormalized.tool }}
          renderCard={def => (
            <LoadoutItemCard
              key={def.key}
              slot="tool"
              mode="item-picker"
              itemDef={def}
              SpriteComponent={ToolSprite}
              onClick={() => {
                toolCtrl.handleSelectItem(def);
                setOpenPicker(null);
              }}
            />
          )}
        />
      </div>
    </div>
  </div>
);
}
