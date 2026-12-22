import { SKILLS_3, LEGACY_SKILLS, filterSkillSystem } from "../../build/skillSystem.js";
import { skills as modernSkills, roles as modernRoles } from "../../features/catalog/skills3/catalogModel.js";
import { useMemo, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import styles from "./LibraryExplorer.module.scss";
import { useLocation, useNavigate } from "react-router-dom";
import { IoClose } from "react-icons/io5";
import { IoMdOpen } from "react-icons/io";
import { LuTarget } from "react-icons/lu";
import Section from "../../build/components/common/Section";
import { useUserLibrary } from "../hooks/useUserLibrary";
import { filterActiveBuilds, filterLegacyBuilds, isLegacyBuild } from "../utils/legacyBuilds";
import { useLoadBuild } from "../../hooks/useLoadBuild";
import { attachSearchIndexToBuilds } from "../utils/buildSearchIndex";
import { filterBuilds } from "../utils/librarySearchEngine";
import { buildCatalog } from "../utils/buildCatalog";
import { getSuggestions } from "../utils/getSuggestions";
import { buildWeaponTypeIndex } from "../utils/buildWeaponTypeIndex";
import { normalize } from "../utils/normalize";
import { encodeFilters, decodeFilters } from "../utils/filterSerialization";
import { formatWeaponTypeWithSlot, getChipLabel, getChipKindLabel, getChipKindColor, formatKindLabel, buildSuggestionsWithDividers } from "../../utils/searchPresentation.utils";
import { saveCompareBuilds } from "../../features/compareBuilds/utils/compareBuildsSession";
import ScrollArrow from "../../components/ScrollArrow";

import skillsData from "../../data/payday3_skills.json";
import loadoutData from "../../data/loadoutData.js";
import platesData from "../../data/payday3_armor_plates.json";
import perksData from "../../data/perksData.js";
import Spinner from "../../components/Spinner";

  const modernSkillData = Object.fromEntries(modernSkills.map(s => [s.id, {key: s.id, name: s.name, base_description: s.desc, aced_description: ""}]));
  const NAME_BY_KEY = { ...buildNameByKey({...skillsData, ...modernSkillData}, loadoutData, platesData, perksData), ...Object.fromEntries(modernRoles.map(r => [String(r.id),r.name])) };

  function buildNameByKey(skillsData, loadoutData, platesData, perksData) {
    const map = {};

    // skillsData (es un diccionario plano key -> skill)
    Object.values(skillsData || {}).forEach((skill) => {
      if (skill?.key && skill?.name) map[skill.key] = skill.name;
    });

    // loadoutData: sections (primary/secondary/overkill/throwable/deployable/tool/armor)
    Object.values(loadoutData || {}).forEach((section) => {
      Object.values(section || {}).forEach((item) => {
        if (item?.key && item?.name) map[item.key] = item.name;
      });
    });

    // platesData
    Object.values(platesData || {}).forEach((plate) => {
      if (plate?.key && plate?.name) map[plate.key] = plate.name;
    });

    // perksData
    Object.values(perksData || {}).forEach((perk) => {
      if (perk?.key && perk?.name) map[perk.key] = perk.name;
    });

    return map;
  }

export default function LibraryExplorer() {
  const { t } = useTranslation();
  const { library, loading } = useUserLibrary();
  const { loadBuild } = useLoadBuild();

  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeChips, setActiveChips] = useState([]);
  // El toggle queda también en la URL para conservarlo al abrir un build o la ruleta.
  const [includeLegacy, setIncludeLegacy] = useState(
    () => new URLSearchParams(location.search).get("includeLegacy") === "1"
  );
  const [system, setSystem] = useState(() => {
    const params = new URLSearchParams(location.search);
    // Existing bookmarked skill filters are interpreted in the legacy system.
    return params.get("skills") === LEGACY_SKILLS || (!params.has("skills") && (params.has("filters") || params.has("includeLegacy"))) ? LEGACY_SKILLS : SKILLS_3;
  });
  const systemLibrary = useMemo(() => filterSkillSystem(library, system), [library,system]);
  const legacyCount = filterLegacyBuilds(systemLibrary).length;
  const searchableLibrary = useMemo(
    () => includeLegacy ? systemLibrary : filterActiveBuilds(systemLibrary),
    [systemLibrary, includeLegacy]
  );

  const [comparisonEnabled, setComparisonEnabled] = useState(false);
    const [selectedIds, setSelectedIds] = useState([]);

    const selectedBuilds = useMemo(() => {
      if (!selectedIds.length) return [];
      const byId = new Map((library ?? []).map(b => [b.id, b]));
      return selectedIds.map(id => byId.get(id)).filter(Boolean);
    }, [selectedIds, library]);


    function toggleSelected(id) {
      setSelectedIds(prev => {
          if (prev.includes(id)) {
            return prev.filter(x => x !== id);
          }

          if (prev.length >= 3) {
            return prev; // no agregar más
          }

          return [...prev, id];
        });
    }

    function clearSelected() {
      setSelectedIds([]);
      setComparisonEnabled(false);
    }

  const indexedBuilds = useMemo(
    () =>
      attachSearchIndexToBuilds(searchableLibrary ?? [], {
        loadoutData,
        perksData,
      }),
    [searchableLibrary]
  );

  const weaponTypeIndex = useMemo(() => {
    return buildWeaponTypeIndex(loadoutData);
  }, []);

  const catalog = useMemo(() => {
    const catalog = buildCatalog({
      skillsData: system === SKILLS_3 ? modernSkillData : skillsData,
      loadoutData,
      armorPlatesData: platesData,
      perksData,
      weaponTypesBySlot: weaponTypeIndex.typesBySlot,
    });
    if (system === SKILLS_3) catalog.push(...modernRoles.map(r => ({kind: "role",key: String(r.id),label: r.name,searchText: normalize(r.name+" "+r.perk.name+" role")})));
    return catalog;
  }, [weaponTypeIndex, system]);


  const suggestions = useMemo(() => {
  const baseSuggestions = getSuggestions(query, catalog, activeChips, { enableDescriptionSearch: false });

    const q = query.trim().toLowerCase();
    if (!q) return baseSuggestions;

    const buildSuggestions = searchableLibrary
      .filter(b => b.name && b.name.toLowerCase().includes(q))
      .slice(0, 5)
      .map(b => ({
        kind: "buildName",
        key: b.id,
        label: b.name,
        searchText: b.name.toLowerCase(),
        __score: 200, // prioridad alta
      }));

    return [...buildSuggestions, ...baseSuggestions];
  }, [query, catalog, activeChips, searchableLibrary]);

  // Chips → filtros reales
  const filters = useMemo(() => {
    return activeChips.map((chip) => {
      if (chip.kind === "skill") {
        return {
          type: "skill",
          key: chip.key,
          state: system === SKILLS_3 ? "any" : chip.state ?? "any",
        };
      }

      if (chip.kind === "weaponType") {
        return {
          type: "weaponType",
          slot: chip.slot, // primary|secondary
          weaponType: chip.weaponType, // NORMALIZADO
        };
      }

      if (chip.kind === "buildName") {
        return {
          type: "buildName",
          // value: chip.label.toLowerCase(),
          value: normalize(chip.label.replace(/^buildname:\s*/i, "")),
        };
      }

      return { type: chip.kind, key: chip.key };
    });
  }, [activeChips, system]);

  const filteredBuilds = useMemo(() => {
  const result = filterBuilds(indexedBuilds, filters, {
    weaponTypeByKey: weaponTypeIndex.weaponTypeByKey,
  });

  return result.sort((a, b) => {
    if (a.slot == null && b.slot == null) {
      return (a.name ?? "").trim().localeCompare((b.name ?? "").trim(), "en", {
        sensitivity: "base",
        numeric: true,
      });
    }
    if (a.slot == null) return 1;
    if (b.slot == null) return -1;
    return a.slot - b.slot;
  });
}, [indexedBuilds, filters, weaponTypeIndex]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const raw = params.get("filters");
    if (!raw) return;

    const decoded = decodeFilters(raw);

    // Reconstruimos chips mínimos
    const rebuilt = decoded.map((f) => {
      switch (f.k) {
        case "skill":
          return {
            kind: "skill",
            key: f.key,
            state: f.state,
          };

        case "weaponType":
          return {
            kind: "weaponType",
            slot: f.slot,
            weaponType: f.weaponType,
            key: `${f.slot}:${f.weaponType}`,
          };

        case "buildName":
          return {
            kind: "buildName",
            rawValue: f.value,
            label: f.value,
          };

        default:
          return {
            kind: f.k,
            key: f.key,
          };
      }
    });

    setActiveChips(rebuilt);
  }, []);

  useEffect(() => {
    const serialized = encodeFilters(activeChips);

    const params = new URLSearchParams(location.search);

    params.set("skills",system);
    if (serialized) {
      params.set("filters", serialized);
    } else {
      params.delete("filters");
    }
    if (includeLegacy) {
      params.set("includeLegacy", "1");
    } else {
      params.delete("includeLegacy");
    }

    navigate(
      {
        pathname: location.pathname,
        search: params.toString(),
      },
      { replace: true }
    );
  }, [activeChips, includeLegacy, system]);

    useEffect(() => {
      const allowed = new Set((filteredBuilds ?? []).map(b => b.id));
      setSelectedIds(prev => prev.filter(id => allowed.has(id)));
    }, [filteredBuilds]);

    const suggestionsWithDividers = useMemo(() => {
      return buildSuggestionsWithDividers(suggestions);
    }, [suggestions]);

    useEffect(() => {
  const restoreQuery = location.state?.restoreQuery;
  if (restoreQuery) {
    setQuery(restoreQuery);
  }
}, []);

useEffect(() => {
  const shouldRestoreScroll = location.state?.restoreScroll;
  if (!shouldRestoreScroll) return;

  const savedScroll = sessionStorage.getItem("pd3_library_explorer_scroll");
  if (savedScroll == null) return;

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.scrollTo(0, Number(savedScroll));
      sessionStorage.removeItem("pd3_library_explorer_scroll");
    });
  });
}, [query, activeChips.length, filteredBuilds.length]);

  function goCompare(selectedBuilds) {
    // selectedBuilds: array de builds JSON completos (como el ejemplo que pegaste)
    saveCompareBuilds(selectedBuilds);
    navigate("/compare-builds", { state: { builds: selectedBuilds } });
  }

  function clearAllFilters() {
    setActiveChips([]);
    setQuery("");
  }

  if (loading) return <Spinner label={t('spinner.loading')} />;

  return (
    <div className={styles.page}>
      <div className={styles.wrapper}>
        <Section>
          <div className={styles.btnWrapper}>
          <button
            className={styles.btn}
            onClick={() => navigate({pathname: "/library-roulette",search: location.search,},{state: { fromExplorer: true },})}
          >
            <LuTarget />
          </button>
          <div className={styles.rouletteBtnText}>{t('library-explorer.msg.spin-roulette')}</div>
        </div>

        </Section>

        <Section title={t('section.title.input')}>
          <label style={{display:"flex", alignItems:"center", gap:8, marginBottom:8}}>Skill system
            <select aria-label="Skill system" value={system} onChange={e => {setSystem(e.target.value);clearAllFilters();clearSelected();}}>
              <option value={SKILLS_3}>Skills 3.0</option><option value={LEGACY_SKILLS}>Legacy</option>
            </select>
          </label>
          {/* Input */}
          <input
            className={styles.input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('title.placeholder.search')}
          />

          <label className={styles.legacyToggle}>
            <input
              type="checkbox"
              checked={includeLegacy}
              onChange={event => setIncludeLegacy(event.target.checked)}
            />
            <span className={styles.legacySwitch} aria-hidden="true" />
            <span>{t("library-explorer.legacy.include")}</span>
            <span className={styles.legacyToggleCount}>({legacyCount})</span>
          </label>

          {/* Suggestions */}
          {query && suggestions.length > 0 && (
            <div className={styles.suggestions}>
              {suggestionsWithDividers.map((entry, index) => {
                if (entry.__type === "divider") {
                  return (
                    <div
                      key={`divider-${entry.kind}-${index}`}
                      className={styles.suggestionDivider}
                    >
                      <span>{formatKindLabel(entry.kind)}</span>
                    </div>
                  );
                }

                const s = entry;

                return (
                  <div
                    key={`${s.kind}-${s.key}`}
                    className={styles.suggestion}
                    onClick={() => {
                      if (s.kind === "weaponType") {
                        setActiveChips((prev) => [
                          ...prev,
                          {
                            kind: "weaponType",
                            key: s.key,
                            slot: s.slot,
                            weaponType: s.weaponType,
                          },
                        ]);
                      } else if (s.kind === "buildName") {
                        setActiveChips((prev) => [
                          ...prev,
                          { kind: "buildName", key: s.key, label: s.label },
                        ]);
                      } else {
                        setActiveChips((prev) => [
                          ...prev,
                          { kind: s.kind, key: s.key, state: s.kind === "skill" ? "any" : undefined },
                        ]);
                      }

                      setQuery("");
                    }}
                  >
                    <div className={styles.suggestionLabel}>
                      <strong>
                        {s.kind === "weaponType"
                          ? formatWeaponTypeWithSlot(s.slot, s.weaponType ?? s.label)
                          : s.label}
                      </strong>
                      {s.kind === "buildName" && isLegacyBuild(library.find(b => b.id === s.key)) && (
                        <span className={styles.legacyBadge}>{t("library-explorer.legacy.badge")}</span>
                      )}
                    </div>

                    {s.kind !== "buildName" && (
                      <button
                        className={styles.catalogBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          
                          if (s.kind === "buildName") return;
                          
                          sessionStorage.setItem(
                            "pd3_library_explorer_scroll",
                            String(window.scrollY)
                          );

                          if (s.kind === "weaponType") {
                            navigate(
                              `/catalog/type/${s.slot}/${encodeURIComponent(s.weaponType)}`,
                              { state: { fromExplorer: true, explorerQuery: query, explorerSearch: location.search } }
                            );
                          } else {
                            navigate(
                              system === SKILLS_3 && s.kind === "skill" ? `/catalog/skills-3?view=skills&skill=${encodeURIComponent(s.key)}` : s.kind === "role" ? `/catalog/skills-3?view=roles&role=${s.key}` : `/catalog/${s.key}`,
                              {state: { fromExplorer: true, explorerQuery: query, explorerSearch: location.search }});
                          }
                        }}
                      >
                        <IoMdOpen />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        {activeChips?.length >= 1 &&
          <Section title={t('section.title.filters')}>
            <div className={styles.filtersWrapper}>
              {/* Clear all filters */}
              <div className={styles.filtersHeaderRow}>
                <button
                  className={styles.clearAllBtn}
                  onClick={clearAllFilters}
                >
                  {t('library-explorer.actions.clear')}
                </button>
              </div>
              {/* Chips */}
              <div className={styles.chips}>
                {activeChips.map((chip, i) => (
                  <div key={`${chip.kind}-${chip.key}`} className={styles.chip}>
                    <div className={styles.chipContent}>
                      <span className={styles.chipLabel}>
                        {getChipLabel(chip, NAME_BY_KEY)}
                      </span>
                      <span className={styles.chipKindBadge} style={{ background: getChipKindColor(chip.kind) }}>
                        {getChipKindLabel(chip)}
                      </span>
                    </div>

                    {chip.kind === "skill" && system === LEGACY_SKILLS && (
                      <select
                        value={chip.state ?? "any"}
                        onChange={(e) => {
                          const next = [...activeChips];
                          next[i] = { ...chip, state: e.target.value };
                          setActiveChips(next);
                        }}
                        className={styles.skillStateSelect}
                      >
                        <option value="any">{t('select.option.any')}</option>
                        <option value="base">{t('select.option.base')}</option>
                        <option value="aced">{t('select.option.aced')}</option>
                      </select>
                    )}

                    <button
                      onClick={() =>
                        setActiveChips((prev) => prev.filter((c) => c !== chip))
                      }
                      className={styles.removeChipBtn}
                    >
                      <IoClose />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </Section>
        }
        <Section title={t('section.title.results')}>
          <div className={styles.resultsWrapper}>

            <div className={styles.resultsLengthAndButtonCompare}>
              
              {/* BOTÓN COMPARE */}
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
                <button
                  onClick={() => {
                    if (!comparisonEnabled) {
                      setComparisonEnabled(true);
                      return;
                    }

                    if (selectedBuilds.length >= 2 && selectedBuilds.length <= 4) {
                      goCompare(selectedBuilds);
                    }
                  }}
                  disabled={comparisonEnabled && (selectedBuilds.length < 2 || selectedBuilds.length > 4)}
                >
                  {comparisonEnabled
                    ? `${t('library-explorer.actions.compare')} (${selectedBuilds.length})`
                    : t('library-explorer.actions.compare')}
                </button>

                {comparisonEnabled && (
                  <button
                    className="secondary"
                    onClick={clearSelected}
                  >
                    {t('library-explorer.actions.clear')}
                  </button>
                )}
              </div>

              {/* RESULTS LENGTH LINE */}
              <div className={styles.resultsLength}>{filteredBuilds.length} {t('library-explorer.msg.results')}</div>

            </div>

            <div className={styles.results}>
              {filteredBuilds.map((build) => {
                const checked = selectedIds.includes(build.id);
                
                return (
                <div key={build.id} className={styles.card}>
                  <div className={styles.buildNameWrapper}>
                  
                    {comparisonEnabled && (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleSelected(build.id)}
                        className={styles.compareCheckbox}
                      />
                    )}

                    <span className={styles.slotNumber}>{build.slot ?? t('select.option.none')}</span>
                    <span className={styles.buildName}>{build.name || `(${t('build.library.label.fallbackName')})`}</span>
                    {isLegacyBuild(build) && (
                      <span className={styles.legacyBadge}>{t("library-explorer.legacy.badge")}</span>
                    )}
                  
                  </div>

                  <div className={styles.btnWrapper}>
                    <button
                      className={styles.btn}
                      onClick={() =>
                        loadBuild(build, {
                          fromExplorer: location.search,
                        })
                      }
                    >
                      <IoMdOpen />
                    </button>
                    <div>{t('library-explorer.actions.open')}</div>
                  </div>
                </div>
                )

              })}
            </div>
          </div>
        </Section>
      </div>

      <ScrollArrow/>
    </div>
  );
}