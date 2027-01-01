import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import {
  EvaluationResult,
  MissionCategory,
  MissionDefinition,
  MissionMode,
  PlayerProgress,
} from './types/lab';
import { MISSIONS, getMissionById, isInDevelopmentMission } from './data/missions';
import { isKnownLabId } from './data/labPadRegistry';
import { LabDiagnosticsProvider } from './context/LabDiagnosticsContext';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { FirebaseProvider, useFirebase } from './firebase/FirebaseContext';
import { mergePlayerProgress } from './firebase/payloadGuards';
import { FeedbackProvider } from './components/feedback/FeedbackContext';
import { parseInitialUrlParams } from './engine/streakEngine';
import { labAudio } from './utils/audio';
import { soundEngine } from './utils/soundEngine';
import { stopNarration } from './utils/voiceNarrator';
import { useLabStore } from './store/useLabStore';
import { useCatalogSmoothScroll } from './hooks/useCatalogSmoothScroll';
import { useAdminSession } from './hooks/useAdminSession';
import { usePwaUpdater } from './hooks/usePwaUpdater';
import { TopBar } from './components/TopBar';
import { PwaUpdateBanner } from './components/PwaUpdateBanner';
import { MissionDashboard } from './components/MissionDashboard';
import { InstrumentsCatalogView } from './components/InstrumentsCatalogView';
import { MediaReferenceModal } from './components/MediaReferenceModal';
const FreeformWorkbench = lazy(() =>
  import('./components/FreeformWorkbench').then((m) => ({ default: m.FreeformWorkbench }))
);
const HplcWorkbench = lazy(() =>
  import('./components/hplc/HplcWorkbench').then((m) => ({ default: m.HplcWorkbench }))
);
const MobilePhaseWorkbench = lazy(() =>
  import('./components/mobilePhase/MobilePhaseWorkbench').then((m) => ({ default: m.MobilePhaseWorkbench }))
);
const MicroscopeWorkbench = lazy(() =>
  import('./components/microscope/MicroscopeWorkbench').then((m) => ({ default: m.MicroscopeWorkbench }))
);
const DissolutionWorkbench = lazy(() =>
  import('./components/dissolution/DissolutionWorkbench').then((m) => ({ default: m.DissolutionWorkbench }))
);
const TitrationWorkbench = lazy(() =>
  import('./components/titration/TitrationWorkbench').then((m) => ({ default: m.TitrationWorkbench }))
);
const MitosisWorkbench = lazy(() =>
  import('./components/mitosis/MitosisWorkbench').then((m) => ({ default: m.MitosisWorkbench }))
);
const UvVisWorkbench = lazy(() =>
  import('./components/uvvis/UvVisWorkbench').then((m) => ({ default: m.UvVisWorkbench }))
);
const LalEndotoxinWorkbench = lazy(() =>
  import('./components/lal/LalEndotoxinWorkbench').then((m) => ({ default: m.LalEndotoxinWorkbench }))
);
const SterilityWorkbench = lazy(() =>
  import('./components/sterility/SterilityWorkbench').then((m) => ({ default: m.SterilityWorkbench }))
);
const WaterFiltrationWorkbench = lazy(() =>
  import('./components/waterFiltration/WaterFiltrationWorkbench').then((m) => ({ default: m.WaterFiltrationWorkbench }))
);
const RapidBiochemWorkbench = lazy(() =>
  import('./components/biochem/RapidBiochemWorkbench').then((m) => ({ default: m.RapidBiochemWorkbench }))
);
const FoodPlateCountWorkbench = lazy(() =>
  import('./components/food/FoodPlateCountWorkbench').then((m) => ({ default: m.FoodPlateCountWorkbench }))
);
const KirbyBauerWorkbench = lazy(() =>
  import('./components/kirbyBauer/KirbyBauerWorkbench').then((m) => ({ default: m.KirbyBauerWorkbench }))
);
const Usp81Workbench = lazy(() =>
  import('./components/usp81/Usp81Workbench').then((m) => ({ default: m.Usp81Workbench }))
);
const ImvicTsiWorkbench = lazy(() =>
  import('./components/imvicTsi/ImvicTsiWorkbench').then((m) => ({ default: m.ImvicTsiWorkbench }))
);
const ZnWorkbench = lazy(() =>
  import('./components/ziehlNeelsen/ZnWorkbench').then((m) => ({ default: m.ZnWorkbench }))
);
const GptWorkbench = lazy(() =>
  import('./components/gpt/GptWorkbench').then((m) => ({ default: m.GptWorkbench }))
);
const AetWorkbench = lazy(() =>
  import('./components/aet/AetWorkbench').then((m) => ({ default: m.AetWorkbench }))
);
const MpnWorkbench = lazy(() =>
  import('./components/mpn/MpnWorkbench').then((m) => ({ default: m.MpnWorkbench }))
);
const SurfaceHygieneWorkbench = lazy(() =>
  import('./components/surfaceHygiene/SurfaceHygieneWorkbench').then((m) => ({ default: m.SurfaceHygieneWorkbench }))
);
const SalmonellaWorkbench = lazy(() =>
  import('./components/salmonella/SalmonellaWorkbench').then((m) => ({ default: m.SalmonellaWorkbench }))
);
const UrineCledWorkbench = lazy(() =>
  import('./components/urineCled/UrineCledWorkbench').then((m) => ({ default: m.UrineCledWorkbench }))
);
const MicMicrodilutionWorkbench = lazy(() =>
  import('./components/micMicrodilution/MicMicrodilutionWorkbench').then((m) => ({ default: m.MicMicrodilutionWorkbench }))
);
const CosmeticsChallengeWorkbench = lazy(() =>
  import('./components/cosmeticsChallenge/CosmeticsChallengeWorkbench').then((m) => ({ default: m.CosmeticsChallengeWorkbench }))
);
const CleanroomEmWorkbench = lazy(() =>
  import('./components/cleanroomEm/CleanroomEmWorkbench').then((m) => ({ default: m.CleanroomEmWorkbench }))
);
const CosmeticsEnumWorkbench = lazy(() =>
  import('./components/cosmeticsEnum/CosmeticsEnumWorkbench').then((m) => ({ default: m.CosmeticsEnumWorkbench }))
);
const Bod5Workbench = lazy(() =>
  import('./components/bod5/Bod5Workbench').then((m) => ({ default: m.Bod5Workbench }))
);
const DisinfectantWorkbench = lazy(() =>
  import('./components/disinfectant/DisinfectantWorkbench').then((m) => ({ default: m.DisinfectantWorkbench }))
);
const LegionellaWorkbench = lazy(() =>
  import('./components/legionella/LegionellaWorkbench').then((m) => ({ default: m.LegionellaWorkbench }))
);
const StandardSolutionDilutionLab = lazy(() =>
  import('./components/labs/StandardSolutionDilutionLab').then((m) => ({ default: m.StandardSolutionDilutionLab }))
);
const CalorimetryThermochemistryLab = lazy(() =>
  import('./components/labs/CalorimetryThermochemistryLab').then((m) => ({ default: m.CalorimetryThermochemistryLab }))
);
const IodineClockKineticsLab = lazy(() =>
  import('./components/labs/IodineClockKineticsLab').then((m) => ({ default: m.IodineClockKineticsLab }))
);
const EquilibriumKspQualitativeLab = lazy(() =>
  import('./components/labs/EquilibriumKspQualitativeLab').then((m) => ({ default: m.EquilibriumKspQualitativeLab }))
);
const RedoxTitrationLab = lazy(() =>
  import('./components/labs/RedoxTitrationLab').then((m) => ({ default: m.RedoxTitrationLab }))
);
const UvVisBeerLambertLab = lazy(() =>
  import('./components/labs/UvVisBeerLambertLab').then((m) => ({ default: m.UvVisBeerLambertLab }))
);
const BiomoleculesQualitativeLab = lazy(() =>
  import('./components/labs/BiomoleculesQualitativeLab').then((m) => ({ default: m.BiomoleculesQualitativeLab }))
);
const BradfordProteinLab = lazy(() =>
  import('./components/labs/BradfordProteinLab').then((m) => ({ default: m.BradfordProteinLab }))
);
const TlcWorkbench = lazy(() =>
  import('./components/tlc/TlcWorkbench').then((m) => ({ default: m.TlcWorkbench }))
);
const AspirinWorkbench = lazy(() =>
  import('./components/aspirin/AspirinWorkbench').then((m) => ({ default: m.AspirinWorkbench }))
);
const PlasmidGeneticCircuitsLab = lazy(() =>
  import('./components/labs/PlasmidGeneticCircuitsLab').then((m) => ({ default: m.PlasmidGeneticCircuitsLab }))
);
const EnzymeEngineeringLab = lazy(() =>
  import('./labs/enzyme-engineering/EnzymeEngineeringLab').then((m) => ({ default: m.EnzymeEngineeringLab }))
);
const DistillationLleLab = lazy(() =>
  import('./labs/distillation-lle/DistillationLleLab').then((m) => ({ default: m.DistillationLleLab }))
);
const ClinicalElisaDiagnosticsLab = lazy(() =>
  import('./components/labs/ClinicalElisaDiagnosticsLab').then((m) => ({
    default: m.ClinicalElisaDiagnosticsLab,
  }))
);
const ClinicalPcrGelLab = lazy(() =>
  import('./components/labs/ClinicalPcrGelLab').then((m) => ({
    default: m.ClinicalPcrGelLab,
  }))
);
const ClinicalKaryotypingLab = lazy(() =>
  import('./components/labs/ClinicalKaryotypingLab').then((m) => ({
    default: m.ClinicalKaryotypingLab,
  }))
);
const FullPatientJourneyLab = lazy(() =>
  import('./components/labs/FullPatientJourneyLab').then((m) => ({
    default: m.FullPatientJourneyLab,
  }))
);
import { SafetyBriefingModal } from './components/SafetyBriefingModal';
import { ComingSoonPreviewModal } from './components/ComingSoonPreviewModal';
import { AdminLoginModal } from './components/AdminLoginModal';
import { ExitRatingModal } from './components/ExitRatingModal';
import { SessionEndedScreen } from './components/SessionEndedScreen';
import {
  executeMultiLayerExit,
  type ExitWindowLike,
} from './engine/exitSessionEngine';
import { findInstrumentById } from './engine/instrumentsEngine';
import { PLAYABLE_INSTRUMENT_IDS } from './data/instrumentsCatalog';
import {
  createHistoryState,
  isLabCraftHistoryState,
} from './engine/navHistoryEngine';
import {
  readWelcomeSeen,
  shouldShowWelcomeSplash,
  writeWelcomeSeen,
} from './engine/welcomeSplashState';
import { WelcomeSplashScreen } from './components/WelcomeSplashScreen';
import { LabErrorBoundary } from './components/LabErrorBoundary';
import { TestGuideProvider } from './components/studio/TestGuideContext';
import { GhostGuideProvider } from './components/common/GhostGuideContext';
import { resolveSpotlightTourId } from './data/spotlightTours';
import {
  EMPTY_PLAYER_PROGRESS,
  getSafeLocalStorage,
  getSafeSessionStorage,
  safeStorageGet,
  safeStorageGetJson,
  safeStorageSet,
  safeStorageSetJson,
  sanitizePlayerProgress,
} from './utils/safeStorage';

const STORAGE_KEY = 'labcraft_progress_v1';
const PPE_STORAGE_KEY = 'labcraft_ppe_done_v1';

function loadProgress(): PlayerProgress {
  return safeStorageGetJson(
    getSafeLocalStorage(),
    STORAGE_KEY,
    sanitizePlayerProgress,
    EMPTY_PLAYER_PROGRESS
  );
}

function loadPpeDone(skipPpe: boolean): boolean {
  if (skipPpe) return true;
  return safeStorageGet(getSafeLocalStorage(), PPE_STORAGE_KEY) === '1';
}

function WorkbenchLoadingFallback() {
  const { lang } = useI18n();
  return (
    <div
      data-testid="workbench-loading-fallback"
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
      className="h-[100dvh] w-full flex flex-col items-center justify-center gap-3 bg-slate-50 text-slate-700 px-4"
    >
      <div
        className="w-9 h-9 rounded-full border-3 border-slate-200 border-t-sky-600 animate-spin"
        aria-hidden="true"
      />
      <p className="text-sm font-bold tracking-tight text-center">
        {lang === 'ar' ? 'جاري تجهيز المختبر…' : 'Preparing lab bench…'}
      </p>
    </div>
  );
}

function LabCraftShell({
  initialMission,
  initialInstrumentId,
  initialAutostart,
  initialMode,
  skipPpe,
}: {
  initialMission: MissionDefinition | null;
  initialInstrumentId: string | null;
  initialAutostart: boolean;
  initialMode: MissionMode;
  skipPpe: boolean;
}) {
  const autoLaunchInstrument =
    initialAutostart &&
    initialInstrumentId &&
    (PLAYABLE_INSTRUMENT_IDS as readonly string[]).includes(initialInstrumentId)
      ? initialInstrumentId
      : null;

  const muted = useLabStore((s) => s.muted);
  const setMuted = useLabStore((s) => s.setMuted);
  const [activeCategory, setActiveCategory] = useState<MissionCategory>(() =>
    initialInstrumentId ? 'instruments' : 'tests'
  );
  const [pendingDeepLinkInstrumentId, setPendingDeepLinkInstrumentId] =
    useState<string | null>(autoLaunchInstrument ? null : initialInstrumentId);
  const [mediaGuideOpen, setMediaGuideOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [sessionEnded, setSessionEnded] = useState(false);
  const exitFallbackCancelRef = useRef<(() => void) | null>(null);
  const [comingSoonMission, setComingSoonMission] =
    useState<MissionDefinition | null>(null);
  const admin = useAdminSession();

  const [ppeDone, setPpeDone] = useState<boolean>(() => loadPpeDone(skipPpe));
  const [safetyModalOpen, setSafetyModalOpen] = useState<boolean>(
    () => Boolean(initialMission) && !loadPpeDone(skipPpe)
  );
  const [pendingMission, setPendingMission] = useState<{
    mission: MissionDefinition;
    mode: MissionMode;
  } | null>(
    initialMission && !loadPpeDone(skipPpe)
      ? { mission: initialMission, mode: initialMode }
      : null
  );

  const [progress, setProgress] = useState<PlayerProgress>(loadProgress);
  const [activeMission, setActiveMission] = useState<MissionDefinition | null>(
    initialMission && loadPpeDone(skipPpe) ? initialMission : null
  );
  const [activeInstrumentSimulatorId, setActiveInstrumentSimulatorId] =
    useState<string | null>(autoLaunchInstrument);
  const [missionMode, setMissionMode] = useState<MissionMode>(initialMode);
  const [runKey, setRunKey] = useState(0);
  const ignoringPopRef = useRef(false);
  const [welcomeVisible, setWelcomeVisible] = useState<boolean>(() =>
    shouldShowWelcomeSplash({
      hasSeenInSession: readWelcomeSeen(getSafeSessionStorage()),
      autostart: initialAutostart,
      hasDeepLink: Boolean(initialMission || initialInstrumentId),
    })
  );

  // Automatic PWA/APK service worker registration, visibility update check, and safe refresh/banner
  const pwaUpdate = usePwaUpdater({
    isMidExperiment: Boolean(activeMission || activeInstrumentSimulatorId),
  });

  // Smooth scrolling via Lenis ONLY on Catalog view when splash is dismissed
  useCatalogSmoothScroll(
    !activeMission &&
      !activeInstrumentSimulatorId &&
      !welcomeVisible &&
      !sessionEnded
  );

  // Clean up any pending exit fallback timer on unmount
  useEffect(() => {
    return () => {
      exitFallbackCancelRef.current?.();
      exitFallbackCancelRef.current = null;
    };
  }, []);

  const handleDismissWelcome = () => {
    writeWelcomeSeen(getSafeSessionStorage(), true);
    setWelcomeVisible(false);
  };

  const handleReplayIntro = () => {
    writeWelcomeSeen(getSafeSessionStorage(), false);
    setWelcomeVisible(true);
  };

  const { lang } = useI18n();
  const {
    user: firebaseUser,
    authReady: firebaseAuthReady,
    profileLoaded: firebaseProfileLoaded,
    cloudProfile,
    syncProfileToCloud,
    recordLabRun,
  } = useFirebase();
  const lastCloudMergedUidRef = useRef<string | null>(null);
  const lastSyncedSignatureRef = useRef<string>('');

  useEffect(() => {
    safeStorageSetJson(getSafeLocalStorage(), STORAGE_KEY, progress);
  }, [progress]);

  // Merge cloud progress into local state once per signed-in user or when cloud updates from another device
  useEffect(() => {
    if (!firebaseUser || !cloudProfile) {
      if (!firebaseUser) {
        lastCloudMergedUidRef.current = null;
        lastSyncedSignatureRef.current = '';
      }
      return;
    }
    const nextPpeDone = cloudProfile.ppeDone || ppeDone;
    if (cloudProfile.ppeDone && !ppeDone) {
      setPpeDone(true);
      safeStorageSet(getSafeLocalStorage(), PPE_STORAGE_KEY, '1');
    }
    setProgress((prev) => {
      const merged = mergePlayerProgress(prev, cloudProfile.progress);
      if (
        merged.totalXp === prev.totalXp &&
        merged.completedMissionIds.length === prev.completedMissionIds.length &&
        JSON.stringify(merged.bestScores) === JSON.stringify(prev.bestScores)
      ) {
        // Skip redundant write-back when local state already matches cloud
        if (
          cloudProfile.preferredLang === lang &&
          cloudProfile.ppeDone === nextPpeDone
        ) {
          lastSyncedSignatureRef.current = JSON.stringify({
            uid: firebaseUser.uid,
            lang,
            ppeDone: nextPpeDone,
            progress: merged,
          });
        }
        return prev;
      }
      return merged;
    });
    lastCloudMergedUidRef.current = firebaseUser.uid;
  }, [firebaseUser, cloudProfile, ppeDone, lang]);

  // Push local progress/preferences to Firestore ONLY after initial profile snapshot has loaded
  useEffect(() => {
    if (
      !firebaseAuthReady ||
      !firebaseUser ||
      !firebaseUser.emailVerified ||
      !firebaseProfileLoaded
    ) {
      return;
    }
    const signature = JSON.stringify({
      uid: firebaseUser.uid,
      lang,
      ppeDone,
      progress,
    });
    if (signature === lastSyncedSignatureRef.current) return;
    lastSyncedSignatureRef.current = signature;
    void syncProfileToCloud({
      progress,
      ppeDone,
      preferredLang: lang,
    });
  }, [
    firebaseAuthReady,
    firebaseUser,
    firebaseProfileLoaded,
    lang,
    ppeDone,
    progress,
    syncProfileToCloud,
  ]);

  // Seed base dashboard history state & root exit-guard entry for mobile Back-gesture
  useEffect(() => {
    if (!isLabCraftHistoryState(window.history.state)) {
      window.history.replaceState(createHistoryState(0, 'dashboard'), '');
      window.history.pushState(
        createHistoryState(0, 'dashboard', { overlay: 'exit_guard' }),
        ''
      );
    }
  }, []);

  useEffect(() => {
    // Dedicated studio workbenches own their own multi-level History API back stack
    if (
      activeInstrumentSimulatorId === 'generic_hplc' ||
      activeInstrumentSimulatorId === 'generic_magnetic_stirrer' ||
      activeInstrumentSimulatorId === 'generic_biological_microscope' ||
      activeInstrumentSimulatorId === 'generic_pcr_thermal_cycler' ||
      activeInstrumentSimulatorId === 'generic_electrophoresis_system' ||
      activeInstrumentSimulatorId === 'generic_dissolution' ||
      activeInstrumentSimulatorId === 'generic_uv_vis' ||
      activeInstrumentSimulatorId === 'generic_digital_burette' ||
      activeInstrumentSimulatorId === 'generic_photometric_titrator' ||
      activeMission?.id === 'micro-gram-stain' ||
      activeMission?.id === 'chem-hplc-paracetamol-assay' ||
      activeMission?.id === 'pharma-hplc-assay' ||
      activeMission?.id === 'troubleshoot-hplc-gc' ||
      activeMission?.id === 'chem-mobile-phase-prep' ||
      activeMission?.id === 'usp-dissolution-paddle' ||
      activeMission?.id === 'physics-uv-vis-optics' ||
      activeMission?.id === 'acid-base-titration' ||
      activeMission?.id === 'bio-mitosis-microscopy' ||
      activeMission?.id === 'uv-vis-calibration-curve' ||
      activeMission?.id === 'lal-gel-clot' ||
      activeMission?.id === 'sterility-membrane-filtration' ||
      activeMission?.id === 'water-membrane-filtration' ||
      activeMission?.id === 'rapid-biochem-id' ||
      activeMission?.id === 'food-plate-count' ||
      activeMission?.id === 'kirby-bauer-ast' ||
      activeMission?.id === 'usp81-well-diffusion' ||
      activeMission?.id === 'imvic-tsi-id' ||
      activeMission?.id === 'ziehl-neelsen-afb' ||
      activeMission?.id === 'growth-promotion-test' ||
      activeMission?.id === 'antimicrobial-effectiveness-test' ||
      activeMission?.id === 'mpn-coliform-detection' ||
      activeMission?.id === 'cosmetics-iso11930-challenge' ||
      activeMission?.id === 'cleanroom-em-usp1116' ||
      activeMission?.id === 'cosmetics-iso21149-enumeration' ||
      activeMission?.id === 'bod5-water-demand' ||
      activeMission?.id === 'disinfectant-efficacy-en1276' ||
      activeMission?.id === 'legionella-iso11731' ||
      activeMission?.id === 'standard-solution-dilution' ||
      activeMission?.id === 'calorimetry-thermochemistry' ||
      activeMission?.id === 'iodine-clock-kinetics' ||
      activeMission?.id === 'equilibrium-ksp-qualitative' ||
      activeMission?.id === 'redox-titration' ||
      activeMission?.id === 'uv-vis-beer-lambert' ||
      activeMission?.id === 'biomolecules-qualitative-tests' ||
      activeMission?.id === 'bradford-protein-assay' ||
      activeMission?.id === 'tlc-rf-chromatography' ||
      activeMission?.id === 'aspirin-synthesis-lab' ||
      activeMission?.id === 'plasmid-genetic-circuits' ||
      activeMission?.id === 'enzyme-engineering-lab' ||
      activeMission?.id === 'distillation-lle' ||
      activeMission?.id === 'clinical-elisa-diagnostics' ||
      activeMission?.id === 'clinical-pcr-electrophoresis' ||
      activeMission?.id === 'clinical-karyotyping-cytogenetics' ||
      activeMission?.id === 'full-patient-diagnostic-journey'
    ) {
      return;
    }

    const handleShellPopState = (event: PopStateEvent) => {
      if (ignoringPopRef.current) {
        ignoringPopRef.current = false;
        return;
      }
      if (exitModalOpen) {
        setExitModalOpen(false);
        return;
      }
      if (comingSoonMission) {
        setComingSoonMission(null);
        return;
      }
      if (adminModalOpen) {
        setAdminModalOpen(false);
        return;
      }
      if (mediaGuideOpen) {
        setMediaGuideOpen(false);
        return;
      }
      if (safetyModalOpen) {
        setSafetyModalOpen(false);
        return;
      }
      if (activeMission) {
        labAudio.stopFlameLoop();
        setActiveMission(null);
        return;
      }
      // Root dashboard back gesture: intercept and show Exit & Rating modal
      const poppedState = event.state;
      const hitRootBase =
        !welcomeVisible &&
        !sessionEnded &&
        (!isLabCraftHistoryState(poppedState) ||
          (poppedState.route === 'dashboard' &&
            poppedState.depth === 0 &&
            !poppedState.overlay));
      if (hitRootBase) {
        window.history.pushState(
          createHistoryState(0, 'dashboard', { overlay: 'exit_guard' }),
          ''
        );
        setExitModalOpen(true);
      }
    };

    window.addEventListener('popstate', handleShellPopState);
    return () => window.removeEventListener('popstate', handleShellPopState);
  }, [
    activeInstrumentSimulatorId,
    exitModalOpen,
    comingSoonMission,
    adminModalOpen,
    mediaGuideOpen,
    safetyModalOpen,
    activeMission,
    welcomeVisible,
    sessionEnded,
  ]);

  const launchMissionDirectly = (
    mission: MissionDefinition,
    mode: MissionMode
  ) => {
    if (isInDevelopmentMission(mission.id)) {
      window.history.pushState(
        createHistoryState(1, 'dashboard_modal', {
          overlay: 'coming_soon_preview',
        }),
        ''
      );
      setComingSoonMission(mission);
      return;
    }
    labAudio.stopFlameLoop();
    if (
      !activeMission &&
      mission.id !== 'micro-gram-stain' &&
      mission.id !== 'chem-hplc-paracetamol-assay' &&
      mission.id !== 'pharma-hplc-assay' &&
      mission.id !== 'troubleshoot-hplc-gc' &&
      mission.id !== 'chem-mobile-phase-prep' &&
      mission.id !== 'usp-dissolution-paddle' &&
      mission.id !== 'physics-uv-vis-optics' &&
      mission.id !== 'acid-base-titration' &&
      mission.id !== 'bio-mitosis-microscopy' &&
      mission.id !== 'uv-vis-calibration-curve' &&
      mission.id !== 'lal-gel-clot' &&
      mission.id !== 'sterility-membrane-filtration' &&
      mission.id !== 'water-membrane-filtration' &&
      mission.id !== 'rapid-biochem-id' &&
      mission.id !== 'food-plate-count' &&
      mission.id !== 'kirby-bauer-ast' &&
      mission.id !== 'usp81-well-diffusion' &&
      mission.id !== 'imvic-tsi-id' &&
      mission.id !== 'ziehl-neelsen-afb' &&
      mission.id !== 'growth-promotion-test' &&
      mission.id !== 'antimicrobial-effectiveness-test' &&
      mission.id !== 'mpn-coliform-detection' &&
      mission.id !== 'surface-hygiene-swabbing' &&
      mission.id !== 'salmonella-detection' &&
      mission.id !== 'urine-culture-cled' &&
      mission.id !== 'mic-broth-microdilution' &&
      mission.id !== 'cosmetics-iso11930-challenge' &&
      mission.id !== 'cleanroom-em-usp1116' &&
      mission.id !== 'cosmetics-iso21149-enumeration' &&
      mission.id !== 'bod5-water-demand' &&
      mission.id !== 'disinfectant-efficacy-en1276' &&
      mission.id !== 'standard-solution-dilution' &&
      mission.id !== 'calorimetry-thermochemistry' &&
      mission.id !== 'iodine-clock-kinetics' &&
      mission.id !== 'equilibrium-ksp-qualitative' &&
      mission.id !== 'redox-titration' &&
      mission.id !== 'uv-vis-beer-lambert' &&
      mission.id !== 'biomolecules-qualitative-tests' &&
      mission.id !== 'bradford-protein-assay' &&
      mission.id !== 'tlc-rf-chromatography' &&
      mission.id !== 'aspirin-synthesis-lab' &&
      mission.id !== 'plasmid-genetic-circuits' &&
      mission.id !== 'enzyme-engineering-lab' &&
      mission.id !== 'distillation-lle' &&
      mission.id !== 'clinical-elisa-diagnostics' &&
      mission.id !== 'clinical-pcr-electrophoresis' &&
      mission.id !== 'clinical-karyotyping-cytogenetics' &&
      mission.id !== 'full-patient-diagnostic-journey'
    ) {
      window.history.pushState(createHistoryState(1, 'mission_bench'), '');
    }
    setMissionMode(mode);
    setActiveMission(mission);
    setRunKey((k) => k + 1);
  };

  const startMission = (mission: MissionDefinition, mode?: MissionMode) => {
    if (isInDevelopmentMission(mission.id)) {
      window.history.pushState(
        createHistoryState(1, 'dashboard_modal', {
          overlay: 'coming_soon_preview',
        }),
        ''
      );
      setComingSoonMission(mission);
      return;
    }
    const resolvedMode: MissionMode = mode ?? mission.mode ?? 'guided';
    if (!ppeDone) {
      setPendingMission({ mission, mode: resolvedMode });
      setSafetyModalOpen(true);
      return;
    }
    launchMissionDirectly(mission, resolvedMode);
  };

  const handleCompletePpe = () => {
    setPpeDone(true);
    setSafetyModalOpen(false);
    safeStorageSet(getSafeLocalStorage(), PPE_STORAGE_KEY, '1');
    if (pendingMission) {
      const target = pendingMission;
      setPendingMission(null);
      launchMissionDirectly(target.mission, target.mode);
    }
  };

  // Always silence active narration whenever entering, switching, or exiting a workbench
  useEffect(() => {
    stopNarration();
    return () => {
      stopNarration();
    };
  }, [activeMission?.id, activeInstrumentSimulatorId]);

  const handleGoHome = () => {
    labAudio.stopFlameLoop();
    stopNarration();
    const shouldPopHistory =
      isLabCraftHistoryState(window.history.state) &&
      window.history.state.depth > 0;

    // Immediately exit simulation state so Back button never hangs in iframes/mobile WebViews
    setActiveMission(null);
    setActiveInstrumentSimulatorId(null);

    if (shouldPopHistory) {
      ignoringPopRef.current = true;
      window.history.back();
      window.setTimeout(() => {
        ignoringPopRef.current = false;
      }, 250);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    labAudio.setMuted(next);
    soundEngine.setMuted(next);
    if (next) {
      stopNarration();
    }
  };

  useEffect(() => {
    return () => {
      exitFallbackCancelRef.current?.();
      exitFallbackCancelRef.current = null;
    };
  }, []);

  const handleConfirmExit = () => {
    labAudio.stopFlameLoop();
    stopNarration();
    setExitModalOpen(false);
    exitFallbackCancelRef.current?.();
    const handle = executeMultiLayerExit({
      win: window as unknown as ExitWindowLike,
      fallbackDelayMs: 150,
      onFallbackSessionEnded: () => {
        setSessionEnded(true);
      },
    });
    exitFallbackCancelRef.current = handle.cancelFallback;
  };

  const handleReenterLabCraft = () => {
    exitFallbackCancelRef.current?.();
    exitFallbackCancelRef.current = null;
    setSessionEnded(false);
    setExitModalOpen(false);
  };

  const recordCompletedMission = (
    missionId: string,
    score: number,
    passed: boolean,
    xpReward: number,
    specimenId?: string
  ) => {
    let awardedXp = 0;
    setProgress((prev) => {
      const alreadyDone = prev.completedMissionIds.includes(missionId);
      const prevBest = prev.bestScores[missionId] ?? 0;
      awardedXp = passed && !alreadyDone ? xpReward : 0;
      return {
        completedMissionIds:
          passed && !alreadyDone
            ? [...prev.completedMissionIds, missionId]
            : prev.completedMissionIds,
        bestScores: {
          ...prev.bestScores,
          [missionId]: Math.max(prevBest, Math.round(score)),
        },
        totalXp: prev.totalXp + awardedXp,
      };
    });
    void recordLabRun({
      missionId,
      score: Math.round(score),
      passed,
      xpEarned: awardedXp,
      specimenId,
    });
  };

  const handleMissionEvaluated = (result: EvaluationResult) => {
    if (!activeMission) return;
    let computedXpDelta = 0;
    setProgress((prev) => {
      const alreadyDone = prev.completedMissionIds.includes(activeMission.id);
      const prevBest = prev.bestScores[activeMission.id] ?? 0;
      const newBest = Math.max(prevBest, result.overallScore);

      computedXpDelta = result.passed
        ? alreadyDone
          ? 0
          : activeMission.xpReward
        : alreadyDone
          ? 0
          : Math.round(result.xpEarned * 0.5);

      return {
        completedMissionIds:
          result.passed && !alreadyDone
            ? [...prev.completedMissionIds, activeMission.id]
            : prev.completedMissionIds,
        bestScores: {
          ...prev.bestScores,
          [activeMission.id]: newBest,
        },
        totalXp: prev.totalXp + computedXpDelta,
      };
    });
    void recordLabRun({
      missionId: activeMission.id,
      score: Math.round(result.overallScore),
      passed: result.passed,
      xpEarned: computedXpDelta,
    });
  };

  const launchableMissions = admin.adminUnlockedView
    ? MISSIONS.filter((m) => !isInDevelopmentMission(m.id))
    : MISSIONS.filter(
        (m) => m.isFree && !m.comingSoonPreview && !isInDevelopmentMission(m.id)
      );
  const nextMission = activeMission
    ? launchableMissions.find((m) => m.order > activeMission.order) ?? null
    : null;

  const activeGuideId = resolveSpotlightTourId(
    activeMission && !isInDevelopmentMission(activeMission.id)
      ? activeMission.id
      : null,
    activeInstrumentSimulatorId
  );

  const renderActiveView = (): ReactNode => {
  if (sessionEnded) {
    return (
      <SessionEndedScreen
        key="labcraft-session-ended"
        onReenter={handleReenterLabCraft}
      />
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_hplc' ||
    activeMission?.id === 'chem-hplc-paracetamol-assay' ||
    activeMission?.id === 'pharma-hplc-assay' ||
    activeMission?.id === 'troubleshoot-hplc-gc'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_hplc' ||
      activeMission?.category === 'instruments';
    const exitHplc = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey={activeMission?.id ?? 'generic_hplc'}
        onBack={exitHplc}
      >
        <HplcWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitHplc}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_biological_microscope' ||
    activeMission?.id === 'micro-gram-stain'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_biological_microscope';
    const exitMicroscope = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey={activeMission?.id ?? 'generic_biological_microscope'}
        onBack={exitMicroscope}
      >
        <MicroscopeWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onBack={exitMicroscope}
          onCompleted={(score, passed) => {
            recordCompletedMission('micro-gram-stain', score, passed, 360);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_magnetic_stirrer' ||
    activeMission?.id === 'chem-mobile-phase-prep'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_magnetic_stirrer';
    const exitMobilePhase = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="chem-mobile-phase-prep"
        onBack={exitMobilePhase}
      >
        <MobilePhaseWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitMobilePhase}
          onCompleted={(score, passed) => {
            recordCompletedMission('chem-mobile-phase-prep', score, passed, 340);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_uv_vis' ||
    activeMission?.id === 'uv-vis-calibration-curve' ||
    activeMission?.id === 'physics-uv-vis-optics'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_uv_vis' ||
      activeMission?.id === 'physics-uv-vis-optics';
    const exitUvVis = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="uv-vis-calibration-curve"
        onBack={exitUvVis}
      >
        <UvVisWorkbench
          muted={muted}
          launchedFromInstruments={launchedFromInstruments}
          onToggleMute={handleToggleMute}
          onExit={exitUvVis}
          onCompleted={(score, passed) => {
            recordCompletedMission('uv-vis-calibration-curve', score, passed, 340);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_dissolution' ||
    activeMission?.id === 'usp-dissolution-paddle'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_dissolution';
    const exitDissolution = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey={activeInstrumentSimulatorId ?? 'usp-dissolution-mission'}
        onBack={exitDissolution}
      >
        <DissolutionWorkbench
          key={activeInstrumentSimulatorId ?? 'usp-dissolution-mission'}
          muted={muted}
          launchedFromInstruments={launchedFromInstruments}
          startAtUvVisBench={false}
          onToggleMute={handleToggleMute}
          onExit={exitDissolution}
          onCompleted={(score, passed) => {
            recordCompletedMission('usp-dissolution-paddle', score, passed, 400);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_digital_burette' ||
    activeInstrumentSimulatorId === 'generic_photometric_titrator' ||
    activeMission?.id === 'acid-base-titration'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_digital_burette' ||
      activeInstrumentSimulatorId === 'generic_photometric_titrator';
    const exitTitration = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="acid-base-titration"
        onBack={exitTitration}
      >
        <TitrationWorkbench
          muted={muted}
          launchedFromInstruments={launchedFromInstruments}
          onToggleMute={handleToggleMute}
          onExit={exitTitration}
          onCompleted={(score, passed) => {
            recordCompletedMission('acid-base-titration', score, passed, 420);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'bio-mitosis-microscopy') {
    const exitMitosis = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="bio-mitosis-microscopy"
        onBack={exitMitosis}
      >
        <MitosisWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onBack={exitMitosis}
          onCompleted={(score, passed, specimenId) => {
            recordCompletedMission(
              'bio-mitosis-microscopy',
              score,
              passed,
              240,
              specimenId
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'lal-gel-clot') {
    const exitLal = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="lal-gel-clot"
        onBack={exitLal}
      >
        <LalEndotoxinWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitLal}
          onCompleted={(score, passed) => {
            recordCompletedMission('lal-gel-clot', score, passed, 360);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'sterility-membrane-filtration') {
    const exitSterility = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="sterility-membrane-filtration"
        onBack={exitSterility}
      >
        <SterilityWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitSterility}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'sterility-membrane-filtration',
              score,
              passed,
              380
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'water-membrane-filtration') {
    const exitWaterFiltration = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="water-membrane-filtration"
        onBack={exitWaterFiltration}
      >
        <WaterFiltrationWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitWaterFiltration}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'water-membrane-filtration',
              score,
              passed,
              390
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'rapid-biochem-id') {
    const exitBiochem = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="rapid-biochem-id"
        onBack={exitBiochem}
      >
        <RapidBiochemWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitBiochem}
          onCompleted={(score, passed) => {
            recordCompletedMission('rapid-biochem-id', score, passed, 410);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'food-plate-count') {
    const exitFood = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="food-plate-count"
        onBack={exitFood}
      >
        <FoodPlateCountWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitFood}
          onCompleted={(score, passed) => {
            recordCompletedMission('food-plate-count', score, passed, 430);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'kirby-bauer-ast') {
    const exitKirby = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="kirby-bauer-ast"
        onBack={exitKirby}
      >
        <KirbyBauerWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitKirby}
          onCompleted={(score, passed) => {
            recordCompletedMission('kirby-bauer-ast', score, passed, 420);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'usp81-well-diffusion') {
    const exitUsp81 = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="usp81-well-diffusion"
        onBack={exitUsp81}
      >
        <Usp81Workbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitUsp81}
          onCompleted={(score, passed) => {
            recordCompletedMission('usp81-well-diffusion', score, passed, 460);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'imvic-tsi-id') {
    const exitImvicTsi = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="imvic-tsi-id"
        onBack={exitImvicTsi}
      >
        <ImvicTsiWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitImvicTsi}
          onCompleted={(score, passed) => {
            recordCompletedMission('imvic-tsi-id', score, passed, 440);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'ziehl-neelsen-afb') {
    const exitZn = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="ziehl-neelsen-afb"
        onBack={exitZn}
      >
        <ZnWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitZn}
          onCompleted={(score, passed) => {
            recordCompletedMission('ziehl-neelsen-afb', score, passed, 450);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'growth-promotion-test') {
    const exitGpt = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="growth-promotion-test"
        onBack={exitGpt}
      >
        <GptWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitGpt}
          onCompleted={(score, passed) => {
            recordCompletedMission('growth-promotion-test', score, passed, 480);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'antimicrobial-effectiveness-test') {
    const exitAet = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="antimicrobial-effectiveness-test"
        onBack={exitAet}
      >
        <AetWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitAet}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'antimicrobial-effectiveness-test',
              score,
              passed,
              500
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'mpn-coliform-detection') {
    const exitMpn = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="mpn-coliform-detection"
        onBack={exitMpn}
      >
        <MpnWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitMpn}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'mpn-coliform-detection',
              score,
              passed,
              520
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'surface-hygiene-swabbing') {
    const exitSurfaceHygiene = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="surface-hygiene-swabbing"
        onBack={exitSurfaceHygiene}
      >
        <SurfaceHygieneWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitSurfaceHygiene}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'surface-hygiene-swabbing',
              score,
              passed,
              540
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'salmonella-detection') {
    const exitSalmonella = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="salmonella-detection"
        onBack={exitSalmonella}
      >
        <SalmonellaWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitSalmonella}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'salmonella-detection',
              score,
              passed,
              560
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'urine-culture-cled') {
    const exitUrineCled = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="urine-culture-cled"
        onBack={exitUrineCled}
      >
        <UrineCledWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitUrineCled}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'urine-culture-cled',
              score,
              passed,
              580
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'mic-broth-microdilution') {
    const exitMic = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="mic-broth-microdilution"
        onBack={exitMic}
      >
        <MicMicrodilutionWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitMic}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'mic-broth-microdilution',
              score,
              passed,
              600
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'cosmetics-iso11930-challenge') {
    const exitCosmetics = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="cosmetics-iso11930-challenge"
        onBack={exitCosmetics}
      >
        <CosmeticsChallengeWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitCosmetics}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'cosmetics-iso11930-challenge',
              score,
              passed,
              620
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'cleanroom-em-usp1116') {
    const exitCleanroom = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="cleanroom-em-usp1116"
        onBack={exitCleanroom}
      >
        <CleanroomEmWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitCleanroom}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'cleanroom-em-usp1116',
              score,
              passed,
              640
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'cosmetics-iso21149-enumeration') {
    const exitCosmEnum = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="cosmetics-iso21149-enumeration"
        onBack={exitCosmEnum}
      >
        <CosmeticsEnumWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitCosmEnum}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'cosmetics-iso21149-enumeration',
              score,
              passed,
              620
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'bod5-water-demand') {
    const exitBod5 = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="bod5-water-demand"
        onBack={exitBod5}
      >
        <Bod5Workbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitBod5}
          onCompleted={(score, passed) => {
            recordCompletedMission('bod5-water-demand', score, passed, 640);
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'disinfectant-efficacy-en1276') {
    const exitDisinfectant = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="disinfectant-efficacy-en1276"
        onBack={exitDisinfectant}
      >
        <DisinfectantWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitDisinfectant}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'disinfectant-efficacy-en1276',
              score,
              passed,
              660
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'legionella-iso11731') {
    const exitLegionella = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="legionella-iso11731"
        onBack={exitLegionella}
      >
        <LegionellaWorkbench
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitLegionella}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'legionella-iso11731',
              score,
              passed,
              680
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'standard-solution-dilution') {
    const exitStdDilution = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="standard-solution-dilution"
        onBack={exitStdDilution}
      >
        <StandardSolutionDilutionLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitStdDilution}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'standard-solution-dilution',
              score,
              passed,
              540
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'calorimetry-thermochemistry') {
    const exitCalorimetry = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="calorimetry-thermochemistry"
        onBack={exitCalorimetry}
      >
        <CalorimetryThermochemistryLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitCalorimetry}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'calorimetry-thermochemistry',
              score,
              passed,
              560
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'iodine-clock-kinetics') {
    const exitKinetics = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="iodine-clock-kinetics"
        onBack={exitKinetics}
      >
        <IodineClockKineticsLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitKinetics}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'iodine-clock-kinetics',
              score,
              passed,
              580
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'equilibrium-ksp-qualitative') {
    const exitEquilibrium = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="equilibrium-ksp-qualitative"
        onBack={exitEquilibrium}
      >
        <EquilibriumKspQualitativeLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitEquilibrium}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'equilibrium-ksp-qualitative',
              score,
              passed,
              600
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'redox-titration') {
    const exitRedox = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="redox-titration"
        onBack={exitRedox}
      >
        <RedoxTitrationLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitRedox}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'redox-titration',
              score,
              passed,
              650
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'uv-vis-beer-lambert') {
    const exitUvVis = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="uv-vis-beer-lambert"
        onBack={exitUvVis}
      >
        <UvVisBeerLambertLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitUvVis}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'uv-vis-beer-lambert',
              score,
              passed,
              650
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'biomolecules-qualitative-tests') {
    const exitBio = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="biomolecules-qualitative-tests"
        onBack={exitBio}
      >
        <BiomoleculesQualitativeLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitBio}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'biomolecules-qualitative-tests',
              score,
              passed,
              600
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'bradford-protein-assay') {
    const exitBradford = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="bradford-protein-assay"
        onBack={exitBradford}
      >
        <BradfordProteinLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitBradford}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'bradford-protein-assay',
              score,
              passed,
              650
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'tlc-rf-chromatography') {
    const exitTlc = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="tlc-rf-chromatography"
        onBack={exitTlc}
      >
        <Suspense fallback={<div className="min-h-[100dvh] bg-slate-100" />}>
          <TlcWorkbench
            mode={missionMode === 'exam' ? 'exam' : 'training'}
            muted={muted}
            onToggleMute={handleToggleMute}
            onExit={exitTlc}
            onCompleted={(score, passed) => {
              recordCompletedMission('tlc-rf-chromatography', score, passed, 620);
            }}
          />
        </Suspense>
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'aspirin-synthesis-lab') {
    const exitAspirin = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="aspirin-synthesis-lab"
        onBack={exitAspirin}
      >
        <Suspense fallback={<div className="min-h-[100dvh] bg-slate-100" />}>
          <AspirinWorkbench
            mode={missionMode === 'exam' ? 'exam' : 'training'}
            muted={muted}
            onToggleMute={handleToggleMute}
            onExit={exitAspirin}
            onCompleted={(score, passed) => {
              recordCompletedMission('aspirin-synthesis-lab', score, passed, 680);
            }}
          />
        </Suspense>
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'enzyme-engineering-lab') {
    const exitEnzyme = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="enzyme-engineering-lab"
        onBack={exitEnzyme}
      >
        <Suspense fallback={<div className="min-h-[100dvh] bg-slate-100" />}>
          <EnzymeEngineeringLab
            mode={missionMode === 'exam' ? 'exam' : 'training'}
            muted={muted}
            onToggleMute={handleToggleMute}
            onExit={exitEnzyme}
            onCompleted={(score, passed) => {
              recordCompletedMission('enzyme-engineering-lab', score, passed, 760);
            }}
          />
        </Suspense>
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'distillation-lle') {
    const exitDistill = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="distillation-lle"
        onBack={exitDistill}
      >
        <Suspense fallback={<div className="min-h-[100dvh] bg-slate-100" />}>
          <DistillationLleLab
            mode={missionMode === 'exam' ? 'exam' : 'training'}
            muted={muted}
            onToggleMute={handleToggleMute}
            onExit={exitDistill}
            onCompleted={(score, passed) => {
              recordCompletedMission('distillation-lle', score, passed, 780);
            }}
          />
        </Suspense>
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'plasmid-genetic-circuits') {
    const exitSynbio = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="plasmid-genetic-circuits"
        onBack={exitSynbio}
      >
        <PlasmidGeneticCircuitsLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitSynbio}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'plasmid-genetic-circuits',
              score,
              passed,
              750
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'clinical-elisa-diagnostics') {
    const exitClinicalElisa = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="clinical-elisa-diagnostics"
        onBack={exitClinicalElisa}
      >
        <ClinicalElisaDiagnosticsLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitClinicalElisa}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'clinical-elisa-diagnostics',
              score,
              passed,
              620
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (
    activeInstrumentSimulatorId === 'generic_pcr_thermal_cycler' ||
    activeInstrumentSimulatorId === 'generic_electrophoresis_system' ||
    activeMission?.id === 'clinical-pcr-electrophoresis'
  ) {
    const launchedFromInstruments =
      activeInstrumentSimulatorId === 'generic_pcr_thermal_cycler' ||
      activeInstrumentSimulatorId === 'generic_electrophoresis_system';
    const exitClinicalPcr = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
      if (launchedFromInstruments) {
        setActiveCategory('instruments');
      }
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="clinical-pcr-electrophoresis"
        onBack={exitClinicalPcr}
      >
        <ClinicalPcrGelLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitClinicalPcr}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'clinical-pcr-electrophoresis',
              score,
              passed,
              640
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'clinical-karyotyping-cytogenetics') {
    const exitKaryotyping = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="clinical-karyotyping-cytogenetics"
        onBack={exitKaryotyping}
      >
        <ClinicalKaryotypingLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitKaryotyping}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'clinical-karyotyping-cytogenetics',
              score,
              passed,
              680
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission?.id === 'full-patient-diagnostic-journey') {
    const exitJourney = () => {
      setActiveInstrumentSimulatorId(null);
      setActiveMission(null);
    };
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey="full-patient-diagnostic-journey"
        onBack={exitJourney}
      >
        <FullPatientJourneyLab
          muted={muted}
          onToggleMute={handleToggleMute}
          onExit={exitJourney}
          onCompleted={(score, passed) => {
            recordCompletedMission(
              'full-patient-diagnostic-journey',
              score,
              passed,
              900
            );
          }}
        />
      </LabErrorBoundary>
    );
  }

  if (activeMission && !isInDevelopmentMission(activeMission.id)) {
    return (
      <LabErrorBoundary
        scope="simulation"
        resetKey={`${activeMission.id}-${runKey}`}
        onBack={handleGoHome}
      >
        <FreeformWorkbench
          key={`${activeMission.id}-${runKey}`}
          mission={activeMission}
          mode={missionMode}
          hasNextMission={Boolean(nextMission)}
          muted={muted}
          onChangeMode={setMissionMode}
          onToggleMute={handleToggleMute}
          onBackToMap={handleGoHome}
          onRetry={() => launchMissionDirectly(activeMission, missionMode)}
          onNextMission={() => {
            if (nextMission) launchMissionDirectly(nextMission, missionMode);
          }}
          onMissionEvaluated={handleMissionEvaluated}
        />
        <SafetyBriefingModal
          open={safetyModalOpen}
          onComplete={handleCompletePpe}
        />
      </LabErrorBoundary>
    );
  }

  if (welcomeVisible) {
    return (
      <WelcomeSplashScreen
        key="labcraft-welcome-splash"
        onEnter={handleDismissWelcome}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col studio-backdrop text-slate-900">
      <TopBar
        muted={muted}
        activeView="dashboard"
        activeCategory={activeCategory}
        progress={progress}
        isAdmin={admin.isAdmin}
        adminUsername={admin.adminUsername}
        simulateNormalUser={admin.simulateNormalUser}
        onChangeCategory={setActiveCategory}
        onGoHome={handleGoHome}
        onOpenMediaGuide={() => {
          window.history.pushState(
            createHistoryState(1, 'dashboard_modal', { overlay: 'media_guide' }),
            ''
          );
          setMediaGuideOpen(true);
        }}
        onToggleMute={handleToggleMute}
        onOpenAdminModal={() => {
          void admin.refreshStatus();
          window.history.pushState(
            createHistoryState(1, 'dashboard_modal', { overlay: 'admin_login' }),
            ''
          );
          setAdminModalOpen(true);
        }}
        onSetSimulateNormalUser={admin.setSimulateNormalUser}
        onAdminLogout={() => {
          void admin.logout();
        }}
        onReset={handleReplayIntro}
        onRequestExit={() => setExitModalOpen(true)}
      />

      {activeCategory === 'instruments' ? (
        <InstrumentsCatalogView
          adminUnlockedView={admin.adminUnlockedView}
          initialDeepLinkInstrumentId={pendingDeepLinkInstrumentId}
          onConsumeDeepLink={() => setPendingDeepLinkInstrumentId(null)}
          onOpenSafetyBriefing={() => setSafetyModalOpen(true)}
          onReplayIntro={handleReplayIntro}
          onLaunchLinkedMission={(missionId) => {
            const matched = getMissionById(missionId);
            if (matched) startMission(matched, 'guided');
          }}
          onLaunchInstrumentSimulator={(instrumentId) => {
            if (
              instrumentId === 'generic_hplc' ||
              instrumentId === 'generic_magnetic_stirrer' ||
              instrumentId === 'generic_biological_microscope' ||
              instrumentId === 'generic_pcr_thermal_cycler' ||
              instrumentId === 'generic_electrophoresis_system' ||
              instrumentId === 'generic_dissolution' ||
              instrumentId === 'generic_uv_vis' ||
              instrumentId === 'generic_digital_burette' ||
              instrumentId === 'generic_photometric_titrator'
            ) {
              labAudio.stopFlameLoop();
              setActiveInstrumentSimulatorId(instrumentId);
            }
          }}
        />
      ) : (
        <MissionDashboard
          activeCategory={activeCategory}
          progress={progress}
          adminUnlockedView={admin.adminUnlockedView}
          onSelectMission={startMission}
          onOpenSafetyBriefing={() => setSafetyModalOpen(true)}
          onReplayIntro={handleReplayIntro}
        />
      )}

      <MediaReferenceModal
        open={mediaGuideOpen}
        onClose={() => {
          if (
            isLabCraftHistoryState(window.history.state) &&
            window.history.state.overlay === 'media_guide'
          ) {
            window.history.back();
          } else {
            setMediaGuideOpen(false);
          }
        }}
      />

      <SafetyBriefingModal
        open={safetyModalOpen}
        onComplete={handleCompletePpe}
      />

      <ComingSoonPreviewModal
        mission={comingSoonMission}
        onClose={() => {
          if (
            isLabCraftHistoryState(window.history.state) &&
            window.history.state.overlay === 'coming_soon_preview'
          ) {
            window.history.back();
          } else {
            setComingSoonMission(null);
          }
        }}
      />

      <AdminLoginModal
        open={adminModalOpen}
        needsBootstrap={admin.needsBootstrap}
        onClose={() => {
          if (
            isLabCraftHistoryState(window.history.state) &&
            window.history.state.overlay === 'admin_login'
          ) {
            window.history.back();
          } else {
            setAdminModalOpen(false);
          }
        }}
        onLogin={admin.login}
        onBootstrap={admin.claimAdmin}
      />

      <ExitRatingModal
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        onConfirmExit={handleConfirmExit}
      />
    </div>
  );
  };

  const resolvedDiagnosticsLabId =
    activeMission &&
    !isInDevelopmentMission(activeMission.id) &&
    isKnownLabId(activeMission.id)
      ? activeMission.id
      : isKnownLabId(activeGuideId)
        ? activeGuideId
        : null;

  const activeLabMode = missionMode === 'exam' ? 'exam' : 'training';
  const activeFeedbackLabId =
    activeMission?.id ?? activeInstrumentSimulatorId ?? resolvedDiagnosticsLabId ?? 'catalog';
  const activeFeedbackLabTitle = activeMission
    ? lang === 'ar'
      ? activeMission.title.ar
      : activeMission.title.en
    : activeInstrumentSimulatorId
      ? findInstrumentById(activeInstrumentSimulatorId)?.[lang === 'ar' ? 'name_ar' : 'name_en'] ??
        activeInstrumentSimulatorId
      : lang === 'ar'
        ? 'فهرس مختبرات LabCraft'
        : 'LabCraft Catalog';

  return (
    <TestGuideProvider
      activeGuideId={activeGuideId}
      suppressAutoOpen={true}
    >
      <LabDiagnosticsProvider
        labId={resolvedDiagnosticsLabId}
        resetKey={`${resolvedDiagnosticsLabId ?? 'dashboard'}-${runKey}`}
        mode={missionMode === 'exam' ? 'realistic' : 'guided'}
        onModeChange={(next) =>
          setMissionMode(next === 'realistic' ? 'exam' : 'guided')
        }
      >
        <GhostGuideProvider mode={activeLabMode} isAr={lang === 'ar'}>
          <FeedbackProvider
            activeLabId={activeFeedbackLabId}
            activeLabTitle={activeFeedbackLabTitle}
            activeLabMode={activeLabMode}
          >
            <div
              data-lab-mode={activeLabMode}
              data-testid="lab-workspace-mode-shell"
              className="contents"
            >
              <Suspense fallback={<WorkbenchLoadingFallback />}>
                {renderActiveView()}
              </Suspense>
            </div>
          </FeedbackProvider>
        </GhostGuideProvider>
      </LabDiagnosticsProvider>
      <PwaUpdateBanner
        open={pwaUpdate.updateAvailable}
        onRefresh={pwaUpdate.refreshNow}
        onDismiss={pwaUpdate.dismissBanner}
      />
    </TestGuideProvider>
  );
}

export default function App() {
  const initialUrl = parseInitialUrlParams(
    typeof window !== 'undefined' ? window.location.search : ''
  );

  const initialInstrumentId = initialUrl.instrumentId
    ? findInstrumentById(initialUrl.instrumentId)?.id ?? null
    : null;

  const initialMission = (() => {
    if (initialInstrumentId) return null;
    if (initialUrl.missionId) {
      const matched = getMissionById(initialUrl.missionId);
      if (matched && matched.isFree && !matched.comingSoonPreview) return matched;
    }
    if (initialUrl.autostart) {
      return MISSIONS.find((m) => m.isFree && !m.comingSoonPreview) ?? null;
    }
    return null;
  })();

  const initialMode: MissionMode =
    initialUrl.mode ?? initialMission?.mode ?? 'guided';

  return (
    <I18nProvider initialLang={initialUrl.lang}>
      <FirebaseProvider>
        <LabCraftShell
          initialMission={initialMission}
          initialInstrumentId={initialInstrumentId}
          initialAutostart={initialUrl.autostart}
          initialMode={initialMode}
          skipPpe={initialUrl.skipPpe}
        />
      </FirebaseProvider>
    </I18nProvider>
  );
}
