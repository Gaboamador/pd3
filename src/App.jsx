import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "./auth/useAuth.js";
import AuthScreen from "./auth/AuthScreen.jsx";
import Header from "./components/Header.jsx";
import { HeaderEditorSlotProvider } from "./context/HeaderEditorSlotContext.jsx";
import MobileNavigation from "./components/MobileNavigation.jsx";
import Home from "./pages/Home.jsx";
import Randomizer from "./randomizer/Randomizer.jsx";
import ChallengeMode from "./challenges/ChallengeMode.jsx";
import BuildEditor from "./build/BuildEditor.jsx";
import ShortBuildRoute from "./build/share/ShortBuildRoute.jsx";
import LibraryExplorer from "./library/pages/LibraryExplorer.jsx";
import Spinner from "./components/Spinner.jsx";
import MigrationPrompt from "./components/MigrationPrompt.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import LibraryRoulette from "./library/pages/LibraryRoulette.jsx";
import Catalog from "./features/catalog/Catalog.jsx";
import CompareBuilds from "./features/compareBuilds/CompareBuilds.jsx";

const Skills3Catalog = lazy(() => import("./features/catalog/skills3/Skills3Catalog.jsx"));

function App() {
  const { t } = useTranslation();
  const { loading } = useAuth();

   // Esperamos a Firebase
  if (loading) {
    return <Spinner label={t('spinner.auth-validation')} />;
  }

  return (
    <ToastProvider>
    <HeaderEditorSlotProvider>
      <MigrationPrompt />
      <Header />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/randomizer" element={<Randomizer />} />
        <Route path="/challenge-mode" element={<ChallengeMode />} />
        <Route path="/build-editor" element={<BuildEditor mode="draft" />} />
        <Route path="/build-editor/b/:encoded" element={<BuildEditor mode="owned" />} />
        <Route path="/build-editor/share/:encoded" element={<BuildEditor mode="share" />} />
        <Route path="/s/:encoded" element={<BuildEditor mode="share" />} />
        <Route path="/q/:shortId" element={<ShortBuildRoute />} />
        <Route path="/library-explorer" element={<LibraryExplorer />} />
        <Route path="/library-roulette" element={<LibraryRoulette />} />
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/catalog/skills-3" element={<Suspense fallback={<Spinner label="Loading catalog..." />}><Skills3Catalog /></Suspense>} />
        <Route path="/catalog/skill-text/:textQuery" element={<Catalog />} />
        <Route path="/catalog/perks" element={<Catalog />} />
        <Route path="/catalog/weapons/:weaponSlot" element={<Catalog />} />
        <Route path="/catalog/:key" element={<Catalog />} />
        <Route path="/catalog/type/:slot/:weaponType" element={<Catalog />} />
        <Route path="/catalog/category/:groupId" element={<Catalog />} />
        <Route path="/catalog/tree/:treeId" element={<Catalog />} />
        <Route path="/compare-builds" element={<CompareBuilds />} />
        <Route path="/auth" element={<AuthScreen/>}/>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <MobileNavigation />
    </HeaderEditorSlotProvider>
    </ToastProvider>
  );
}

export default App;
