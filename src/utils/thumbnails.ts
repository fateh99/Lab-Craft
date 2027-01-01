import simMicroStreak from '../assets/images/micro_streak_photo_1798671045519.jpg';
import simDistillationLle from '../assets/images/distillation_setup_real_1798842849891.jpg';
import simFungalMycology from '../assets/images/sim_fungal_mycology_1795210786087.jpg';
import simAnalyticalHplc from '../assets/images/sim_analytical_hplc_1795210786685.jpg';
import simBiochemElisa from '../assets/images/sim_biochem_elisa_1795210786557.jpg';
import simBioPhysicsLab from '../assets/images/sim_bio_physics_lab_1795210786685.jpg';
import simMobilePhaseStirrer from '../assets/images/sim_mobile_phase_stirrer_1796124316389.jpg';
import simPcrGel from '../assets/images/sim_pcr_gel_1796204085783.jpg';
import simUspDissolution from '../assets/images/sim_usp_dissolution_1796211862922.jpg';
import simAcidBaseTitration from '../assets/images/sim_acid_base_titration_1796239963981.jpg';
import simSterilityFiltration from '../assets/images/sterility_membrane_filtration_thumb_1796403717544.jpg';
import simWaterMembraneFiltration from '../assets/images/water_membrane_filtration_thumb_1796406478628.jpg';
import simSandwichElisa from '../assets/images/sandwich_elisa_thumb_1796408615868.jpg';
import simRapidBiochem from '../assets/images/rapid_biochem_thumb_1796553461479.jpg';
import simFoodPlateCount from '../assets/images/food_plate_count_thumb_1796496885036.jpg';
import simKirbyBauerAst from '../assets/images/kirby_bauer_ast_thumb_1796705136846.jpg';
import simUsp81WellDiffusion from '../assets/images/usp81_agar_well_clean_1796724116394.jpg';
import simImvicTsiId from '../assets/images/sim_imvic_tsi_id_1796764815209.jpg';
import simZiehlNeelsenAfb from '../assets/images/sim_ziehl_neelsen_afb_1796819348336.jpg';
import simGptUsp61 from '../assets/images/sim_gpt_usp61_1796825868862.jpg';
import simAetUsp51 from '../assets/images/sim_aet_usp51_1796830219563.jpg';
import simMpnColiform from '../assets/images/sim_mpn_coliform_1796926149053.jpg';
import simSurfaceHygiene from '../assets/images/sim_surface_hygiene_1796927689011.jpg';
import simSalmonellaIso from '../assets/images/sim_salmonella_iso6579_1796929016474.jpg';
import simUrineCled from '../assets/images/sim_urine_cled_1796931201813.jpg';
import simMicMicrodilution from '../assets/images/sim_mic_microdilution_1796936080375.jpg';
import simCosmeticsIso11930 from '../assets/images/sim_cosmetics_iso11930_1796986078209.jpg';
import simCleanroomEm from '../assets/images/sim_cleanroom_em_usp1116_1796989612022.jpg';
import simCosmeticsIso21149 from '../assets/images/sim_cosmetics_iso21149_enumeration_1796996015250.jpg';
import simBod5WaterDemand from '../assets/images/sim_bod5_water_demand_1797352288544.jpg';
import simDisinfectantEn1276 from '../assets/images/sim_disinfectant_en1276_1797455860737.jpg';
import simLegionellaIso11731 from '../assets/images/sim_legionella_iso11731_1797457743861.jpg';
import simStandardSolutionDilution from '../assets/images/sim_standard_solution_dilution_1797607468592.jpg';
import simCalorimetryThermochemistry from '../assets/images/sim_calorimetry_thermochemistry_1797613390525.jpg';
import simIodineClockKinetics from '../assets/images/sim_iodine_clock_kinetics_1797617524030.jpg';
import simEquilibriumKsp from '../assets/images/equilibrium_ksp_thumb_1797625226575.jpg';
import simRedoxTitration from '../assets/images/redox_titration_thumb_1797629116016.jpg';
import simUvVisBeerLambert from '../assets/images/uv_vis_beer_lambert_thumb_1798493515398.jpg';
import simBiomoleculesQualitative from '../assets/images/biomolecules_qualitative_thumb.svg';
import simBradfordProtein from '../assets/images/bradford_protein_thumb.svg';
import simTlcChromatography from '../assets/images/tlc_rf_chromatography_thumb.svg';
import simAspirinSynthesis from '../assets/images/aspirin_synthesis_thumb.svg';
import simPlasmidGeneticCircuits from '../assets/images/plasmid_genetic_circuits_thumb.svg';
import simEnzymeEngineering from '../assets/images/enzyme_engineering_cover_1798795661444.jpg';
import simPatientDiagnosticJourney from '../assets/images/patient_diagnostic_journey_thumb.svg';
import { ThumbnailKey } from '../types/lab';

export const SIMULATION_THUMBNAILS: Record<
  ThumbnailKey,
  { src: string; fallbackGradient: string }
> = {
  'micro-streak': {
    src: simMicroStreak,
    fallbackGradient: 'from-sky-100 via-amber-50 to-emerald-50',
  },
  'fungal-mycology': {
    src: simFungalMycology,
    fallbackGradient: 'from-emerald-100 via-amber-50 to-slate-100',
  },
  'analytical-hplc': {
    src: simAnalyticalHplc,
    fallbackGradient: 'from-sky-100 via-slate-100 to-indigo-50',
  },
  'biochem-elisa': {
    src: simBiochemElisa,
    fallbackGradient: 'from-amber-100 via-sky-50 to-violet-50',
  },
  'bio-physics': {
    src: simBioPhysicsLab,
    fallbackGradient: 'from-emerald-100 via-sky-50 to-slate-100',
  },
  'mobile-phase': {
    src: simMobilePhaseStirrer,
    fallbackGradient: 'from-sky-100 via-indigo-50 to-amber-50',
  },
  'pcr-gel': {
    src: simPcrGel,
    fallbackGradient: 'from-cyan-100 via-sky-50 to-emerald-50',
  },
  'usp-dissolution': {
    src: simUspDissolution,
    fallbackGradient: 'from-sky-100 via-cyan-50 to-slate-100',
  },
  'acid-base-titration': {
    src: simAcidBaseTitration,
    fallbackGradient: 'from-rose-50 via-sky-50 to-amber-50',
  },
  'sterility-filtration': {
    src: simSterilityFiltration,
    fallbackGradient: 'from-sky-100 via-slate-50 to-amber-50',
  },
  'water-membrane-filtration': {
    src: simWaterMembraneFiltration,
    fallbackGradient: 'from-sky-100 via-cyan-50 to-amber-50',
  },
  'sandwich-elisa': {
    src: simSandwichElisa,
    fallbackGradient: 'from-sky-100 via-blue-50 to-amber-50',
  },
  'rapid-biochem-bench': {
    src: simRapidBiochem,
    fallbackGradient: 'from-sky-100 via-indigo-50 to-emerald-50',
  },
  'food-plate-count': {
    src: simFoodPlateCount,
    fallbackGradient: 'from-amber-100 via-sky-50 to-emerald-50',
  },
  'kirby-bauer-ast': {
    src: simKirbyBauerAst,
    fallbackGradient: 'from-amber-100 via-sky-50 to-emerald-50',
  },
  'usp81-well-diffusion': {
    src: simUsp81WellDiffusion,
    fallbackGradient: 'from-sky-100 via-amber-50 to-emerald-50',
  },
  'imvic-tsi-id': {
    src: simImvicTsiId,
    fallbackGradient: 'from-amber-100 via-rose-50 to-sky-100',
  },
  'ziehl-neelsen-afb': {
    src: simZiehlNeelsenAfb,
    fallbackGradient: 'from-rose-100 via-sky-50 to-blue-100',
  },
  'growth-promotion-test': {
    src: simGptUsp61,
    fallbackGradient: 'from-amber-100 via-sky-50 to-emerald-50',
  },
  'antimicrobial-effectiveness-test': {
    src: simAetUsp51,
    fallbackGradient: 'from-violet-100 via-sky-50 to-amber-50',
  },
  'mpn-coliform-detection': {
    src: simMpnColiform,
    fallbackGradient: 'from-amber-100 via-emerald-50 to-sky-100',
  },
  'surface-hygiene-swabbing': {
    src: simSurfaceHygiene,
    fallbackGradient: 'from-sky-100 via-teal-50 to-slate-100',
  },
  'salmonella-detection': {
    src: simSalmonellaIso,
    fallbackGradient: 'from-rose-100 via-sky-50 to-amber-50',
  },
  'urine-culture-cled': {
    src: simUrineCled,
    fallbackGradient: 'from-teal-100 via-sky-50 to-amber-50',
  },
  'mic-broth-microdilution': {
    src: simMicMicrodilution,
    fallbackGradient: 'from-sky-100 via-teal-50 to-amber-50',
  },
  'cosmetics-iso11930-challenge': {
    src: simCosmeticsIso11930,
    fallbackGradient: 'from-sky-100 via-amber-50 to-emerald-50',
  },
  'cleanroom-em-usp1116': {
    src: simCleanroomEm,
    fallbackGradient: 'from-sky-100 via-slate-50 to-teal-50',
  },
  'cosmetics-iso21149-enumeration': {
    src: simCosmeticsIso21149,
    fallbackGradient: 'from-amber-100 via-sky-50 to-teal-50',
  },
  'bod5-water-demand': {
    src: simBod5WaterDemand,
    fallbackGradient: 'from-sky-100 via-cyan-50 to-emerald-50',
  },
  'disinfectant-efficacy-en1276': {
    src: simDisinfectantEn1276,
    fallbackGradient: 'from-purple-100 via-sky-50 to-slate-100',
  },
  'legionella-iso11731': {
    src: simLegionellaIso11731,
    fallbackGradient: 'from-sky-100 via-slate-100 to-emerald-50',
  },
  'standard-solution-dilution': {
    src: simStandardSolutionDilution,
    fallbackGradient: 'from-sky-100 via-blue-50 to-slate-100',
  },
  'calorimetry-thermochemistry': {
    src: simCalorimetryThermochemistry,
    fallbackGradient: 'from-orange-50 via-sky-50 to-slate-100',
  },
  'iodine-clock-kinetics': {
    src: simIodineClockKinetics,
    fallbackGradient: 'from-indigo-100 via-sky-50 to-slate-100',
  },
  'equilibrium-ksp-qualitative': {
    src: simEquilibriumKsp,
    fallbackGradient: 'from-fuchsia-100 via-sky-50 to-amber-50',
  },
  'redox-titration': {
    src: simRedoxTitration,
    fallbackGradient: 'from-purple-100 via-pink-50 to-amber-50',
  },
  'uv-vis-beer-lambert': {
    src: simUvVisBeerLambert,
    fallbackGradient: 'from-purple-100 via-emerald-50 to-sky-50',
  },
  'biomolecules-qualitative-tests': {
    src: simBiomoleculesQualitative,
    fallbackGradient: 'from-slate-900 via-indigo-900 to-amber-900',
  },
  'bradford-protein-assay': {
    src: simBradfordProtein,
    fallbackGradient: 'from-slate-900 via-blue-900 to-amber-900',
  },
  'tlc-rf-chromatography': {
    src: simTlcChromatography,
    fallbackGradient: 'from-emerald-950 via-slate-900 to-slate-800',
  },
  'aspirin-synthesis-lab': {
    src: simAspirinSynthesis,
    fallbackGradient: 'from-slate-950 via-purple-950 to-amber-900',
  },
  'plasmid-genetic-circuits': {
    src: simPlasmidGeneticCircuits,
    fallbackGradient: 'from-slate-950 via-indigo-950 to-emerald-900',
  },
  'enzyme-engineering-lab': {
    src: simEnzymeEngineering,
    fallbackGradient: 'from-slate-950 via-sky-950 to-emerald-900',
  },
  'distillation-lle': {
    src: simDistillationLle,
    fallbackGradient: 'from-slate-950 via-amber-950 to-sky-900',
  },
  'patient-diagnostic-journey': {
    src: simPatientDiagnosticJourney,
    fallbackGradient: 'from-slate-900 via-sky-900 to-teal-800',
  },
};
