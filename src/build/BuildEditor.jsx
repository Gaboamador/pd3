import { isSkills3, getSkillSystem, filterSkillSystem, LEGACY_SKILLS, SKILLS_3 } from "./skillSystem.js";
import { validateSkills3 } from "./skills3Model.js";
import Skills3Editor from "./components/skills3/Skills3Editor.jsx";
import { useMemo, useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useParams, useLocation, Link } from "react-router-dom";
import { useAuth } from "../auth/useAuth";
import { nanoid } from "nanoid";
import { useToast } from "../context/ToastContext";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { FaFolder, FaFolderOpen } from "react-icons/fa";
import { IoClose, IoChevronBackCircleSharp } from "react-icons/io5";
import { LuCrosshair, LuBrain, LuPencil } from "react-icons/lu";
import { createPortal } from "react-dom";
import { useHeaderEditorSlot } from "../context/HeaderEditorSlotContext";
import styles from "./BuildEditor.module.scss";
import skillsData from "../data/payday3_skills.json";
import skillGroupsData from "../data/payday3_skill_groups.json";
import loadoutData from "../data/loadoutData.js";
import platesData from "../data/payday3_armor_plates.json";
import perksData from "../data/perksData.js";

import { useUserLibrary } from "../library/hooks/useUserLibrary";
import { filterActiveBuilds, isLegacyBuild } from "../library/utils/legacyBuilds";
import { loadBuildFromSession, saveBuildToSession, createEmptyBuild } from "./build.utils";
import { encodeBuildToUrl, decodeBuildFromUrl } from "./build.buildUrl.utils";
import { createShortBuildLink } from "./share/shortBuildLinks.service.js";
import { createPublicBuildSnapshot } from "./share/shortBuildLinks.utils.js";
import { selectUsedSkillPoints } from "./build.selectors";
import { buildSkillTree } from "./utils/skillTree.utils";
import { normalizeBuildWeaponMods, normalizeLoadoutData } from "./utils/loadout.utils";
import { validateBuild } from "./build.validators";
import { BuildLibraryService } from "../services/buildLibraryService";
import { makeCopyNameIfNeeded } from "../utils/makeCopyNameIfNeeded";
import { requireAuthForAction } from "../utils/requireAuthForAction";

import LoadoutEditor from "./components/loadout/LoadoutEditor";
import SkillsEditor from "./components/skills/SkillsEditor";
import Section from "./components/common/Section";
import BuildLibrary from "./BuildLibrary";
import Spinner from "../components/Spinner";
import ShareQrModal from "../components/ShareQRModal";
import ScrollArrow from "../components/ScrollArrow";
import Modal from "./components/common/Modal";
import useIsMobile from "../hooks/useIsMobile";
import { BREAKPOINTS } from "../constants/breakpoints";

export default function BuildEditor({mode, initialSharedBuild = null}) {
  const { t } = useTranslation();
  const { uid } = useAuth();
  const navigate = useNavigate();
  const { encoded } = useParams();
  const userHasEditedRef = useRef(false);
  const location = useLocation();
  const [fromExplorerSearch] = useState(() => location.state?.fromExplorer ?? null);
  const [fromRoulette] = useState(() => location.state?.fromRoulette ?? null);
  const [fromComparison] = useState(() => location.state?.fromComparison ?? false);
  const [shareState, setShareState] = useState(null);
  const shareRequestRef = useRef(0);

  // const [library, setLibrary] = useState([]);
  // const [libraryLoading, setLibraryLoading] = useState(true);
  const { library, loading, setLibrary } = useUserLibrary();

  const [showAuthRequired, setShowAuthRequired] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const mobileEditor = useIsMobile(BREAKPOINTS.mobile);
  const { editorSlot } = useHeaderEditorSlot();
  const [mobileTab, setMobileTab] = useState("loadout");
  const [mobileNameDialog, setMobileNameDialog] = useState(null); // rename | saveAs
  const [mobileNameDraft, setMobileNameDraft] = useState("");
  const [mobileActionsOpen, setMobileActionsOpen] = useState(false);
  const mobileActionsRef = useRef(null);
  const mobileMoreButtonRef = useRef(null);
  const mobileMoreCloseRef = useRef(null);
  // Evitar cambios de foco mientras se está revelando/ocultando el menú.
  const mobileMenuFocusOnOpenRef = useRef(false);
  const mobileMenuRestoreFocusRef = useRef(false);
  const prefersReducedMotion = useReducedMotion();
  function selectMobileTab(tab) {
    // El contenido mobile muestra una sola vista: Loadout, Skills o Builds.
    setShowLibrary(false);
    setMobileTab(tab);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function closeMobileBuildLibrary() {
    // Conserva mobileTab para regresar a la vista anterior.
    setShowLibrary(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function openNameDialog(kind) {
    setMobileActionsOpen(false);
    setMobileNameDraft(kind === "saveAs"
      ? makeCopyNameIfNeeded(build.name, library)
      : build.name ?? "");
    setMobileNameDialog(kind);
  }
  function submitMobileName(event) {
    event.preventDefault();
    const nextName = mobileNameDraft.trim();
    if (!nextName) return;
    const kind = mobileNameDialog;
    setMobileNameDialog(null);
    if (kind === "saveAs") {
      void handleSaveAs(nextName);
    } else if (kind === "rename" && nextName !== build.name) {
      updateBuild(prev => ({ ...prev, name: nextName }));
    }
  }
  function openBuildLibrary() {
    setMobileActionsOpen(false);
    setShowLibrary(true);
    // Builds reemplaza a la vista actual, no se despliega sobre ella.
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  useEffect(() => {
    if (!mobileActionsOpen) {
      mobileMenuFocusOnOpenRef.current = false;
      return;
    }
    function onOutsidePointer(event) {
      if (!mobileActionsRef.current?.contains(event.target)) {
        mobileMenuRestoreFocusRef.current = false;
        setMobileActionsOpen(false);
      }
    }
    function onEscape(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        // Restaurar el foco una vez terminado el exit, no durante el cierre.
        mobileMenuRestoreFocusRef.current = true;
        setMobileActionsOpen(false);
      }
    }
    document.addEventListener('pointerdown', onOutsidePointer);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', onOutsidePointer);
      document.removeEventListener('keydown', onEscape);
    };
  }, [mobileActionsOpen]);

  const [saving, setSaving] = useState(false);
  const { showToast } = useToast();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  function normalizeOwnedBuild(build) {
  const clean = { ...build };
  delete clean.__shared;
  return clean;
}

const [build, setBuild] = useState(() => {
  if (mode === "share" && initialSharedBuild) {
    return { ...normalizeBuildWeaponMods(initialSharedBuild), id: null, slot: null, __shared: true };
  }
  if (encoded) {
    const fromUrl = decodeBuildFromUrl(encoded);

    if (fromUrl) {
      if (mode === "share") {
        return {
          ...fromUrl,
          id: null,
          slot: null,
          __shared: true,
        };
      }

      return normalizeOwnedBuild(fromUrl);
    }
  }

  if (encoded) return null;
  const fromSession = loadBuildFromSession();
    return fromSession ? normalizeOwnedBuild(fromSession) : createEmptyBuild();
  });

  function updateBuild(updater) {
    userHasEditedRef.current = true;
    setBuild(updater);
  }

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (!build) return;
    const clean = normalizeOwnedBuild(build);
    if (mode !== "share" || userHasEditedRef.current) saveBuildToSession(clean);

    const nextEncoded = encodeBuildToUrl(clean);
    if (!nextEncoded) return;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    // Si estamos en share y el usuario NO editó todavía → no navegar
    if (mode === "share" && !userHasEditedRef.current) {
      return;
    }

    navigate(`/build-editor/b/${nextEncoded}`, { replace: true });

  }, [build, navigate, mode]);


  const usedPoints = useMemo(
    () => build ? selectUsedSkillPoints(build, skillsData) : 0,
    [build]
  );

  const skillTree = useMemo(
    () => buildSkillTree(skillsData, skillGroupsData),
    []
  );

  const loadoutNormalized = useMemo(
    () => normalizeLoadoutData(loadoutData),
    []
  );

  const validation = useMemo(() => {
    if (!build) return null;
    return validateBuild(build, {
      skillsData,
      loadoutData,
      platesData,
      perksData,
    });
  }, [build]);


  async function handleSaveBuild() {

    if (!canSave) return;

    const ok = requireAuthForAction({
      uid,
      navigate,
      location,
      onAuthRequired: () => setShowAuthRequired(true),
      autoRedirect: false,
    });

    if (!ok) return;

    try {
      setSaving(true);

      const isShared = Boolean(build.__shared);
      const isNew = !build.id;

      // Los metadatos de biblioteca no viajan en el enlace comprimido.
      // En una recarga, preservar el estado real (slot y Legacy) desde la library.
      const savedBuild = library.find(item => item.id === build.id);
      const nextRaw = {
        ...build,
        id: (isShared || isNew) ? nanoid() : build.id,
        slot: isShared ? null : savedBuild ? (savedBuild.slot ?? null) : (build.slot ?? null),
        isLegacy: isShared ? false : isLegacyBuild(savedBuild ?? build),
      };

      const next = normalizeOwnedBuild(nextRaw);

      const updated = await BuildLibraryService.save(uid, next);
      setLibrary(updated);
      setBuild(next);

      const nextEncoded = encodeBuildToUrl(next);
      if (nextEncoded) {
        navigate(`/build-editor/b/${nextEncoded}`, { replace: true });
      }

        showToast({
        type: "success",
        message: isShared || isNew ? t('build.saved') : t('build.updated'),
        });
      } catch (err) {
        console.error(err);
        showToast({
          type: "error",
          message: t('build.failed-to-save'),
        });
      } finally {
        setSaving(false);
      }
  }


  async function handleSaveAs(explicitName = null) {
    if (isSkills3(build) && validateSkills3(build).length) return;

    const ok = requireAuthForAction({
      uid,
      navigate,
      location,
      onAuthRequired: () => setShowAuthRequired(true),
      autoRedirect: false,
    });

    if (!ok) return;

    try {
      setSaving(true);

      const nextName = makeCopyNameIfNeeded(typeof explicitName === "string" ? explicitName : build.name, library);

      const duplicatedRaw = {
        ...build,
        id: nanoid(),
        slot: null,
        isLegacy: false,
        name: nextName,
      };

      const duplicated = normalizeOwnedBuild(duplicatedRaw);

      const updated = await BuildLibraryService.save(uid, duplicated);
      setLibrary(updated);
      setBuild(duplicated);

        showToast({
          type: "success",
          message: t('build.saved-as-new'),
        });
      } catch (err) {
        console.error(err);
        showToast({
          type: "error",
          message: t('builds.failed-save-as-new'),
        });
      } finally {
        setSaving(false);
      }
  }

  async function performDeleteBuild() {
    if (!pendingDeleteId) return;

    try {
      setSaving(true);

      const nextLibrary = await BuildLibraryService.delete(uid, pendingDeleteId);
      setLibrary(nextLibrary);

      if (pendingDeleteId === build.id) {
        const fallback = filterSkillSystem(nextLibrary, getSkillSystem(build))[0] ?? createEmptyBuild(getSkillSystem(build));
        setBuild(normalizeBuildWeaponMods(fallback));
      }

      showToast({
        type: "success",
        message: t('build.deleted'),
      });

    } catch (err) {
      console.error(err);
      showToast({
        type: "error",
        message: t('build.failed-delete'),
      });
    } finally {
      setSaving(false);
      setConfirmDeleteOpen(false);
      setPendingDeleteId(null);
    }
  }

  function handleDeleteBuild(id) {
    setPendingDeleteId(id);
    setConfirmDeleteOpen(true);
  }

function handleNewBuild(system = SKILLS_3) {
  if (typeof system !== "string") system = SKILLS_3;
  setMobileTab("loadout");
  setShowLibrary(false);
  const draft = normalizeOwnedBuild(createEmptyBuild(system));
  setBuild(draft);
  saveBuildToSession(draft);
  navigate("/build-editor", { replace: true });
}

function handleShare() {
  const clean = normalizeOwnedBuild(build);
  const encoded = encodeBuildToUrl(clean);
  if (!encoded) return;

  // El mecanismo anterior funciona inmediatamente y sigue siendo el respaldo.
  const fallbackUrl = `${window.location.origin}/s/${encoded}`;
  const sharedBuild = createPublicBuildSnapshot(clean);
  const requestId = ++shareRequestRef.current;
  setShareState({ url: fallbackUrl, fallbackUrl, status: uid ? "loading" : "original", sharedBuild });

  if (!uid) return; // Usuarios anónimos: exactamente el QR anterior.

  // Limitar la espera de la primera escritura. Un fallo nunca impide compartir.
  let timeoutId;
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error("SHORT_LINK_TIMEOUT")), 8000);
  });
  Promise.race([createShortBuildLink(uid, clean), timeout])
    .then(shortId => {
      if (shareRequestRef.current !== requestId) return;
      setShareState(prev => prev && ({
        ...prev,
        url: `${window.location.origin}/q/${shortId}`,
        status: "short",
      }));
    })
    .catch(err => {
      console.warn("Short link unavailable; sharing original URL", err);
      if (shareRequestRef.current !== requestId) return;
      setShareState(prev => prev && ({ ...prev, status: "fallback" }));
    })
    .finally(() => clearTimeout(timeoutId));
}

function closeShare() {
  shareRequestRef.current += 1; // Ignorar respuestas tardías de solicitudes anteriores.
  setShareState(null);
}

const activeBuildCount = filterActiveBuilds(filterSkillSystem(library, getSkillSystem(build))).length;

const orderedLibrary = useMemo(() => {
  if (!Array.isArray(library)) return [];

  return [...library].sort((a, b) => {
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
}, [library]);


  async function handleSetLegacy(id, isLegacy) {
    try {
      setSaving(true);
      const updated = await BuildLibraryService.setLegacy(uid, id, isLegacy);
      setLibrary(updated);
      showToast({
        type: "success",
        message: t(isLegacy ? "build.library.legacy.archived" : "build.library.legacy.restored"),
      });
    } catch (err) {
      console.error(err);
      showToast({ type: "error", message: t("build.library.legacy.failed") });
    } finally {
      setSaving(false);
    }
  }

  async function handleAssignSlot(id, slot) {
    try {
      setSaving(true);

      const next = await BuildLibraryService.assignSlot(uid, id, slot);
      setLibrary(next);

      showToast({
        type: "success",
        message: t('build.slot-updated'),
      });
    } catch (err) {
      console.error(err);
      showToast({
        type: "error",
        message: t('build.failed-update-slot'),
      });
    } finally {
      setSaving(false);
    }
  }


if (!build) return <Section title="Invalid build link"><p>This build link is invalid or uses an unsupported version.</p><Link to="/">Home</Link></Section>;

if (loading) {
  return <Spinner label={t('spinner.loading')} />;
}

const canSave =
  Boolean(build.id) &&
  !build.__shared && (!isSkills3(build) || validateSkills3(build).length === 0);
const invalidSkills3 = isSkills3(build) && validateSkills3(build).length > 0;


return (
    <div className={styles.page} data-mobile-build-editor="true">

    {mobileEditor && editorSlot && createPortal(
      <nav className={styles.mobileHeaderEditor} aria-label="Build Editor">
        <button
          type="button"
          className={`${styles.mobileHeaderButton} ${styles.mobileHeaderName}`}
          aria-label={`${t('mobile.editor.edit-name')}: ${build.name?.trim() || t('mobile.editor.unnamed')}`}
          title={t('mobile.editor.edit-name')}
          onClick={() => openNameDialog("rename")}
        >
          <span className={styles.mobileHeaderNameHint} aria-hidden="true">
            BUILD NAME
            <LuPencil size={10} strokeWidth={2} />
          </span>
          <span className={styles.mobileHeaderNameText}>
            {build.name?.trim() || t('mobile.editor.unnamed')}
          </span>
        </button>

        <div className={styles.mobileHeaderTabs} role="group" aria-label="Editor tabs">
          <button type="button" className={`${styles.mobileHeaderButton} ${styles.mobileHeaderTab} ${!showLibrary && mobileTab === "loadout" ? styles.mobileHeaderTabActive : ""}`}
            aria-label={t('mobile.editor.loadout')}
            aria-pressed={!showLibrary && mobileTab === "loadout"}
            title={t('mobile.editor.loadout')}
            onClick={() => selectMobileTab("loadout")}>
            <LuCrosshair aria-hidden="true" size={22} />
            <span>{t('mobile.editor.loadout')}</span>
          </button>
          <button type="button" className={`${styles.mobileHeaderButton} ${styles.mobileHeaderTab} ${!showLibrary && mobileTab === "skills" ? styles.mobileHeaderTabActive : ""}`}
            aria-label={t('mobile.editor.skills')}
            aria-pressed={!showLibrary && mobileTab === "skills"}
            title={t('mobile.editor.skills')}
            onClick={() => selectMobileTab("skills")}>
            <LuBrain aria-hidden="true" size={22} />
            <span>{t('mobile.editor.skills')}</span>
          </button>
        </div>
      </nav>,
      editorSlot
    )}

    {mode === "share" && !(mobileEditor && showLibrary) && (
      <div className={styles.sharedBanner}>
        {t('build.shared_flag')}
      </div>
    )}

    {shareState && (
      <ShareQrModal
        url={shareState.url}
        fallbackUrl={shareState.fallbackUrl}
        status={shareState.status}
        onClose={closeShare}
        sharedBuild={shareState.sharedBuild}
      />
    )}

    {!(mobileEditor && showLibrary) && (fromExplorerSearch !== null || fromRoulette !== null || fromComparison) && (
      <Section>
        <div className={styles.backToExplorerWrapper}>
          <button
          onClick={() => {
              if (fromComparison) {
                navigate(-1);
              } else if (fromRoulette !== null) {
                navigate(`/library-roulette${fromRoulette}`);
              } else if (fromExplorerSearch !== null) {
                navigate(`/library-explorer${fromExplorerSearch}`);
              }
            }}
            className={styles.backBtn}
          >
            <IoChevronBackCircleSharp />
          </button>

          <span>
            {/* {fromComparison ? t('nav.back-to-comparison') : t('nav.back-to-explorer')} */}
              {fromComparison
                ? t('nav.back-to-comparison')
                : fromRoulette !== null
                ? t('nav.back-to-roulette')
                : t('nav.back-to-explorer')
              }
          </span>
        </div>
      </Section>
    )}

    {!mobileEditor && (
    <div className={styles.editorSection}>
    <Section title={t('section.title.manage_builds')}>
      <div className={styles.manageBuildsWrapper}>
        <button
          className="secondary"
          onClick={() => setShowLibrary(v => !v)}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <div style={{ position: "relative", width: 18, height: 18 }}>
            <AnimatePresence mode="wait">
              {showLibrary ? (
                <motion.div
                  key="open"
                  initial={{ opacity: 0, rotate: -10, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: 10, scale: 0.85 }}
                  transition={{ duration: 0.18 }}
                  style={{ position: "absolute" }}
                >
                  <FaFolderOpen size={18} className={styles.folderIcon}/>
                </motion.div>
              ) : (
                <motion.div
                  key="closed"
                  initial={{ opacity: 0, rotate: 10, scale: 0.85 }}
                  animate={{ opacity: 1, rotate: 0, scale: 1 }}
                  exit={{ opacity: 0, rotate: -10, scale: 0.85 }}
                  transition={{ duration: 0.18 }}
                  style={{ position: "absolute" }}
                >
                  <FaFolder size={18} className={styles.folderIcon}/>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <span>
            {t('build.actions.open_library2')} ({activeBuildCount})
          </span>
        </button>

        <button onClick={handleNewBuild}>
          {t('build.actions.new')}
        </button>

        <button onClick={handleShare}>
          {t('build.actions.share')}
        </button>

        
          <div className={styles.handleSaveActionsWrapper}>
            <button className={!canSave ? styles.handleSaveActionBtn : ''} onClick={handleSaveBuild} disabled={!canSave || saving} title={!canSave ? t('build.msg.save-disabled') : ""}>
              {t('build.actions.save')}
            </button>
            <span className={styles.handleSaveActionsMessage}>{t('build.msg.update-current')}</span>
          </div>
          
          <div className={styles.handleSaveActionsWrapper}>
            <button className={!canSave ? styles.handleSaveActionBtn : ''} onClick={handleSaveAs} disabled={saving || invalidSkills3}>
              {t('build.actions.save-as')}
            </button>
            <span className={styles.handleSaveActionsMessage}>{t('build.msg.save-as-new')}</span>
          </div>
      </div>

      {showAuthRequired && (
        <>
        <div className={styles.handleLoginWrapper}>
          <span>{t('auth.msg.login-required.builds')}</span>
          
          <button onClick={() => navigate("/auth")}>
            {t('auth.actions.login')}
          </button>
        </div>
        </>
      )}
      
      {saving && <Spinner label={t('spinner.saving')} />}
    </Section>
    </div>
    )}
    {mobileEditor && showAuthRequired && (
      <div className={styles.mobileAuthMessage}>
        <span>{t('auth.msg.login-required.builds')}</span>
        <button type="button" onClick={() => navigate("/auth")}>{t('auth.actions.login')}</button>
      </div>
    )}

  <AnimatePresence>
    {showLibrary && (
      <motion.div
        className={styles.libraryPanel}
        key="build-library"
        initial={mobileEditor ? false : { opacity: 0, height: 0 }}
        animate={
          mobileEditor
            ? { opacity: 1 }
            : { opacity: 1, height: "auto" }
        }
        exit={
          mobileEditor
            ? { opacity: 0, transition: { duration: 0 } }
            : { opacity: 0, height: 0 }
        }
        transition={
          mobileEditor
            ? { duration: 0 }
            : { duration: 0.25, ease: "easeOut" }
        }
        style={mobileEditor ? undefined : { overflow: "hidden" }}
      >
        <Section title={t('section.title.library')} stretch>
          <BuildLibrary
            skillSystem={getSkillSystem(build)}
            builds={orderedLibrary}
            currentBuildId={build.id}
            onLoadBuild={(b) => {
              const clean = normalizeBuildWeaponMods(normalizeOwnedBuild(b));
              userHasEditedRef.current = true;
              setBuild(clean);
              setShowLibrary(false);
              setMobileTab("loadout");
              if (mobileEditor) window.scrollTo({ top: 0, behavior: "instant" });
              const nextEncoded = encodeBuildToUrl(clean);
              if (nextEncoded) {
                navigate(`/build-editor/b/${nextEncoded}`, { replace: true });
              }
            }}
            onDeleteBuild={handleDeleteBuild}
            onAssignSlot={handleAssignSlot}
            onSetLegacy={handleSetLegacy}
            disabled={saving}
          />
        </Section>
      </motion.div>
    )}
  </AnimatePresence>

      {!mobileEditor && <div className={styles.editorSection}>
      <Section title={t('section.title.build_name')}>
        <input
          type="text"
          placeholder={t('title.placeholder.build-name')}
          className={styles.buildNameInput}
          value={build.name}
          onChange={(e) =>
            updateBuild(prev => ({
              ...prev,
              name: e.target.value,
            }))
          }
        />
      </Section>
      </div>}

      <div className={`${styles.editorSection} ${mobileEditor && (showLibrary || mobileTab !== "loadout") ? styles.mobileTabPanelHidden : ""}`}> 
      <Section title={t('section.title.loadout')}>
        <LoadoutEditor
          build={build}
          setBuild={updateBuild}
          loadoutNormalized={loadoutNormalized}
          platesData={platesData}
          loadoutData={loadoutData}
          perksData={perksData}
        />
      </Section>
      </div>

<div className={`${styles.editorSection} ${styles.backgroundImage} ${isSkills3(build) ? styles.modernSkills : ""} ${mobileEditor && (showLibrary || mobileTab !== "skills") ? styles.mobileTabPanelHidden : ""}`}>
      <Section title={isSkills3(build) ? "Skills 3.0" : "Skills · Legacy"} overrideBg>
        <div className={styles.skillSystemBar}>
          <button type="button" className="secondary" onClick={() => {
            if (window.confirm("Start a new build? Unsaved changes to this draft will be lost.")) handleNewBuild(isSkills3(build) ? LEGACY_SKILLS : SKILLS_3);
          }}>{isSkills3(build) ? "New Legacy build" : "New Skills 3.0 build"}</button>
        </div>
        {isSkills3(build) ? <Skills3Editor key={build.id ?? "draft"} build={build} setBuild={updateBuild}/> : <SkillsEditor
          build={build}
          setBuild={updateBuild}
          skillTree={skillTree}
          isVisible={!mobileEditor || (!showLibrary && mobileTab === "skills")}
          skillsData={skillsData}
          usedPoints={usedPoints}
          skillGroupsData={skillGroupsData}
        />}
      </Section>
</div>

      <Modal open={Boolean(mobileNameDialog)}
        onClose={() => setMobileNameDialog(null)}
        title={mobileNameDialog === "saveAs" ? t('mobile.editor.save-as-name') : t('mobile.editor.edit-name')}
        width="480px">
        <form className={styles.mobileNameForm} onSubmit={submitMobileName}>
          <label htmlFor="mobile-build-name">{t('mobile.editor.name-prompt')}</label>
          <input id="mobile-build-name" type="text" required maxLength={120}
            autoFocus placeholder={t('title.placeholder.build-name')}
            value={mobileNameDraft} onChange={event => setMobileNameDraft(event.target.value)} />
          <div className={styles.mobileNameActions}>
            <button type="button" className="secondary" onClick={() => setMobileNameDialog(null)}>
              {t('modal.actions.cancel')}
            </button>
            <button type="submit" disabled={!mobileNameDraft.trim() || saving}>
              {mobileNameDialog === "saveAs" ? t('build.actions.save-as') : t('mobile.editor.save-name')}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
      <Modal
        open={confirmDeleteOpen}
        onClose={() => {
          if (!saving) {
            setConfirmDeleteOpen(false);
            setPendingDeleteId(null);
          }
        }}
        title={t('modal.title.delete-build')}
        width="520px"
      >
        <div style={{ marginBottom: "20px" }}>
          {t('modal.msg.delete-build')}
        </div>
        {saving && (
          <div style={{ marginBottom: 16 }}>
            <Spinner size="sm" label={t('spinner.deleting')} />
          </div>
        )}
        <div style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: "12px"
        }}>
          <button
            className="secondary"
            onClick={() => {
              setConfirmDeleteOpen(false);
              setPendingDeleteId(null);
            }}
            disabled={saving}
          >
            {t('modal.actions.cancel')}
          </button>

          <button
            onClick={performDeleteBuild}
            disabled={saving}
          >
            {saving ? t('modal.actions.deleting') : t('modal.actions.delete')}
          </button>
        </div>
      </Modal>

      <div ref={mobileActionsRef} className={`${styles.mobileActionsBar} ${showLibrary ? styles.mobileActionsBarLibraryOpen : ""}`}>
        {mobileEditor && saving && (
          <div className={styles.mobileSavingIndicator} role="status">
            <Spinner size="sm" label="spinner.saving" />
          </div>
        )}
        <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileToolbarButton}`} onClick={handleSaveBuild} disabled={!canSave || saving}
          title={!canSave ? t('build.msg.save-disabled') : undefined}>
          {t('build.actions.save')}
        </button>
        <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileToolbarButton}`} onClick={() => openNameDialog("saveAs")} disabled={saving || invalidSkills3}>
          {t('build.actions.save-as')}
        </button>
        <div className={styles.mobileMoreWrapper}>
          {showLibrary ? (
            <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileCloseLibraryButton}`}
              onClick={closeMobileBuildLibrary}>
              <span>{t('mobile.editor.library-close')}</span>
              <span><IoClose /></span>
            </button>
          ) : (
            <button ref={mobileMoreButtonRef} type="button"
              className={`${styles.mobileEditorButton} ${styles.mobileMoreButton}`}
              aria-expanded={mobileActionsOpen}
              aria-haspopup="true"
              aria-controls="mobile-build-more-menu"
              aria-label={t('mobile.editor.more')}
              onClick={(event) => {
                // Con mouse/touch no forzar foco: evita el salto visual del focus ring.
                mobileMenuFocusOnOpenRef.current = !mobileActionsOpen && event.detail === 0;
                mobileMenuRestoreFocusRef.current = false;
                setMobileActionsOpen(value => !value);
              }}>⋯</button>
          )}
        </div>

        {/* El ancho se expande desde el extremo derecho. El contenido queda
            montado, con ancho fijo, y overflow lo recorta sin animar clip-path:
            evita que el compositor repinte fugazmente ambos grupos de botones. */}
        <motion.div
          id="mobile-build-more-menu"
          className={styles.mobileMoreMenu}
          role="group"
          aria-label={t('mobile.editor.more')}
          aria-hidden={!mobileActionsOpen || showLibrary}
          data-open={mobileActionsOpen && !showLibrary ? "true" : "false"}
          style={{ pointerEvents: mobileActionsOpen && !showLibrary ? "auto" : "none" }}
          initial={false}
          animate={mobileActionsOpen && !showLibrary ? "open" : "closed"}
          variants={{
            open: { width: "100%" },
            closed: { width: "0%" },
          }}
          transition={{ duration: prefersReducedMotion ? 0 : 0.32, ease: [0.22, 1, 0.36, 1] }}
          onAnimationComplete={(phase) => {
            if (phase === "open" && mobileMenuFocusOnOpenRef.current) {
              mobileMenuFocusOnOpenRef.current = false;
              mobileMoreCloseRef.current?.focus({ preventScroll: true });
            }
            if (phase === "closed" && mobileMenuRestoreFocusRef.current) {
              mobileMenuRestoreFocusRef.current = false;
              mobileMoreButtonRef.current?.focus({ preventScroll: true });
            }
          }}
        >
          <div className={styles.mobileMoreMenuContent}>
          <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileMenuButton}`}
            tabIndex={mobileActionsOpen && !showLibrary ? 0 : -1}
            onClick={openBuildLibrary}>
            {`${t('build.actions.open_library1')} (${activeBuildCount} ${t('build.actions.open_library2')})`}
          </button>
          <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileMenuButton}`}
            tabIndex={mobileActionsOpen && !showLibrary ? 0 : -1}
            onClick={() => { setMobileActionsOpen(false); handleNewBuild(); }}>
            {t('build.actions.new')}
          </button>
          <button type="button" className={`${styles.mobileEditorButton} ${styles.mobileMenuButton}`}
            tabIndex={mobileActionsOpen && !showLibrary ? 0 : -1}
            onClick={() => { setMobileActionsOpen(false); handleShare(); }}>
            {t('build.actions.share')}
          </button>
          <button ref={mobileMoreCloseRef} type="button"
            className={`${styles.mobileEditorButton} ${styles.mobileMenuClose}`}
            tabIndex={mobileActionsOpen && !showLibrary ? 0 : -1}
            aria-label={t('modal.actions.close')}
            onClick={(event) => {
              mobileMenuRestoreFocusRef.current = event.detail === 0;
              setMobileActionsOpen(false);
            }}>
            <IoClose aria-hidden="true" />
          </button>
          </div>
        </motion.div>
      </div>

      {(!mobileEditor || (isSkills3(build) && mobileTab === "skills" && !showLibrary)) && <ScrollArrow editorToolbar onlyNearBottom={!isSkills3(build)}/>}
    </div>
  );
}
