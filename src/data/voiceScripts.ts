import type { Language, LocalizedText } from '../types/lab';

export type VoiceCueCategory =
  | 'welcome'
  | 'spotlight'
  | 'step-complete'
  | 'verdict';

export interface VoiceScriptEntry {
  id: string;
  category: VoiceCueCategory;
  text: LocalizedText;
}

/**
 * Centralized Bilingual Voiceover Script Registry for LabCraft.
 * Every Arabic (`ar`) cue uses fully diacritized Modern Standard Arabic
 * (فُصْحَى عِلْمِيَّة مُشَكَّلَة وَفَصِيحَة) with expanded units, formulas,
 * and acronyms for broadcast-grade narration, paired with clear Technical
 * English (`en`), mapped 1-to-1 to `/public/audio/{ar,en}/{cueId}.mp3`
 * with automatic Smart Web Speech API fallback.
 */
export const VOICE_SCRIPTS = {
  // ==================== WELCOME & GOAL SELECTION ====================
  welcome_intro: {
    id: 'welcome_intro',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكُمْ فِي مُخْتَبَرِ لَاب كْرَافْت التَّفَاعُلِيّ. ادْخُلْ، اخْتَبِرْ، وَارْتَقِ بِمَهَارَاتِكَ المَخْبَرِيَّةِ العَمَلِيَّةِ.',
      en: 'Welcome to the LabCraft interactive laboratory. Step in, test your skills, and level up.',
    },
  },
  goal_tests: {
    id: 'goal_tests',
    category: 'welcome',
    text: {
      ar: 'اِخْتَرِ اِخْتِبَارًا مَخْبَرِيًّا مِنَ الْمَكْتَبَةِ، لِتَبْدَأَ التَّطْبِيقَ الْعَمَلِيَّ خُطْوَةً بِخُطْوَةٍ.',
      en: 'Select a laboratory test from the library to begin hands-on practice.',
    },
  },
  goal_instruments: {
    id: 'goal_instruments',
    category: 'welcome',
    text: {
      ar: 'اسْتَكْشِفِ الأَجْهِزَةَ التَّحْلِيلِيَّةَ وَالمَخْبَرِيَّةَ، وَتَدَرَّبْ عَلَى تَشْغِيلِهَا وَمُعَايَرَتِهَا بِدِقَّةٍ.',
      en: 'Explore analytical laboratory instruments and practice operating and calibrating them.',
    },
  },

  // ==================== SPOTLIGHT TOUR STEPS (ALL WORKBENCHES) ====================
  // 1. UV-Vis Spectrophotometry
  'uvvis-wavelength': {
    id: 'uvvis-wavelength',
    category: 'spotlight',
    text: {
      ar: 'اضْبُطِ الطُّولَ المَوْجِيَّ عَلَى مِئَتَيْنِ وَثَلَاثَةٍ وَأَرْبَعِينَ نَانُومِتْرًا، عِنْدَ ذُرْوَةِ امْتِصَاصِ البَارَاسِيتَامُول.',
      en: 'Tune the spectrophotometer wavelength to 243 nanometers for the paracetamol absorption peak.',
    },
  },
  'uvvis-dock': {
    id: 'uvvis-dock',
    category: 'spotlight',
    text: {
      ar: 'امْسَحِ الْكِيُوفِيتَ بِوَرَقِ الْعَدَسَاتِ لِإِزَالَةِ الْبَصَمَاتِ، ثُمَّ اسْحَبْهَا إِلَى حُجْرَةِ الْقِيَاسِ.',
      en: 'Wipe the cuvette with lens tissue to clear smudges, then place it into the sample slot.',
    },
  },
  'uvvis-chamber': {
    id: 'uvvis-chamber',
    category: 'spotlight',
    text: {
      ar: 'أَغْلِقِ الغِطَاءَ المُعْتِمَ لِحَجْبِ الضَّوْءِ الشَّارِدِ، ثُمَّ نَفِّذِ التَّصْفِيرَ وَاقْرَأِ الامْتِصَاصِيَّةَ.',
      en: 'Close the dark chamber lid to block stray light, then zero the blank and take your reading.',
    },
  },
  'uvvis-labpad': {
    id: 'uvvis-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ فِي أَيِّ وَقْتٍ، لِمُرَاجَعَةِ قَانُونِ بِير لَامْبِيرْت، وَمِعْيَارِ الخَطِّيَّةِ، وَجَدْوَلِ القِرَاءَاتِ.',
      en: 'Open LabPad anytime to review Beer-Lambert Law, linearity criteria, and your live readings.',
    },
  },

  // 2. Mitosis Microscopy
  'mitosis-specimen': {
    id: 'mitosis-specimen',
    category: 'spotlight',
    text: {
      ar: 'اخْتَرِ العَيِّنَةَ البَيُولُوجِيَّةَ المُنَاسِبَةَ، لِتَبْدَأَ تَحْضِيرَ شَرِيحَةِ الانْقِسَامِ الخَيْطِيِّ المُتَسَاوِي.',
      en: 'Select your biological specimen to begin preparing the mitosis slide.',
    },
  },
  'mitosis-workspace': {
    id: 'mitosis-workspace',
    category: 'spotlight',
    text: {
      ar: 'اقْطَعِ القِمَّةَ النَّامِيَةَ فِي مِنْطَقَةِ التَّحْضِيرِ، ثُمَّ اضْغَطْ مُطَوَّلًا لِلْحُصُولِ عَلَى طَبَقَةٍ خَلَوِيَّةٍ أُحَادِيَّةٍ.',
      en: 'Slice the apical meristem on the bench, then press and hold to create a clear monolayer.',
    },
  },
  'mitosis-dock': {
    id: 'mitosis-dock',
    category: 'spotlight',
    text: {
      ar: 'اسْتَخْدِمِ المِشْرَطَ، وَحِمْضَ الهِيدْرُوكْلُورِيكِ، وَالشَّطْفَ، وَالصِّبْغَةَ، وَغِطَاءَ الشَّرِيحَةِ بِالتَّرْتِيبِ الصَّحِيحِ.',
      en: 'Apply the scalpel, acid hydrolysis, water rinse, stain, and angled coverslip in sequence.',
    },
  },
  'mitosis-labpad': {
    id: 'mitosis-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُرَاجَعَةِ أَطْوَارِ الانْقِسَامِ الخَلَوِيِّ وَمُعَادَلَةِ المُؤَشِّرِ الانْقِسَامِيِّ.',
      en: 'Open LabPad to inspect mitotic phases and the mitotic index formula.',
    },
  },

  // 3. Microbiology Isolation & Differential Media
  'micro-workflow': {
    id: 'micro-workflow',
    category: 'spotlight',
    text: {
      ar: 'اخْتَرْ نَوْعَ العَيِّنَةِ المِيكْرُوبِيَّةِ، وَتَحَقَّقْ مِنْ وَسَطِ الآغَارِ الانْتِقَائِيِّ أَوِ التَّفْرِيقِيِّ المُنَاسِبِ.',
      en: 'Choose the microbial workflow and verify the target selective or differential agar medium.',
    },
  },
  'micro-zone': {
    id: 'micro-zone',
    category: 'spotlight',
    text: {
      ar: 'ضَعْ طَبَقَ الآغَارِ فِي مِنْطَقَةِ العَمَلِ، وَخَطِّطِ الأَرْبَاعَ الأَرْبَعَةَ بِدِقَّةٍ لِلْحُصُولِ عَلَى المُسْتَعْمَرَاتِ المَعْزُولَةِ.',
      en: 'Place the agar plate in the center zone and streak all four quadrants for isolated colonies.',
    },
  },
  'micro-tools': {
    id: 'micro-tools',
    category: 'spotlight',
    text: {
      ar: 'أَشْعِلِ المَوْقِدَ وَعَقِّمِ العُرْوَةَ حَتَّى الاحْمِرَارِ، ثُمَّ بَرِّدْهَا قَبْلَ الانْتِقَالِ إِلَى كُلِّ رُبْعٍ جَدِيدٍ.',
      en: 'Ignite the burner, flame the loop until red-hot, and allow it to cool between quadrants.',
    },
  },
  'micro-hint': {
    id: 'micro-hint',
    category: 'spotlight',
    text: {
      ar: 'انْقُرْ زِرَّ التَّلْمِيحِ السَّرِيعِ مَتَى احْتَجْتَ إِلَى إِرْشَادٍ حَوْلَ خُطْوَةِ التَّعْقِيمِ التَّالِيَةِ.',
      en: 'Tap the quick hint button whenever you need guidance on the next aseptic step.',
    },
  },

  // 4. Gram/LPCB Stain & 3D Microscope
  'scope-stage': {
    id: 'scope-stage',
    category: 'spotlight',
    text: {
      ar: 'تَفَاعَلْ مُبَاشَرَةً مَعَ أَجْزَاءِ المِجْهَرِ ثُلَاثِيِّ الأَبْعَادِ، لِضَبْطِ الإِضَاءَةِ وَالعَدَسَاتِ وَالبُؤْرَةِ.',
      en: 'Interact directly with the 3D microscope parts to adjust illumination, objectives, and focus.',
    },
  },
  'scope-dock': {
    id: 'scope-dock',
    category: 'spotlight',
    text: {
      ar: 'ابْدَأْ بِتَحْضِيرِ صِبْغَةِ غَرَام، أَوِ اسْحَبْ وَرَقَ العَدَسَاتِ وَالشَّرِيحَةَ وَزَيْتَ الغَمْرِ مِنَ الشَّرِيطِ السُّفْلِيِّ.',
      en: 'Start Gram staining or drag lens paper, slides, and immersion oil from the bottom dock.',
    },
  },
  'scope-ocular': {
    id: 'scope-ocular',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ نَافِذَةَ العَدَسَةِ العَيْنِيَّةِ، لِفَحْصِ البِنْيَةِ الخَلَوِيَّةِ بِوُضُوحٍ بَعْدَ ضَبْطِ البُؤْرَةِ.',
      en: 'Expand the ocular eyepiece view to examine cellular morphology once focus is dialed in.',
    },
  },
  'scope-labpad': {
    id: 'scope-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُتَابَعَةِ خُطُوَاتِ الفَحْصِ المِجْهَرِيِّ وَدَلِيلِ الأَشْكَالِ الخَلَوِيَّةِ.',
      en: 'Open LabPad to review the microscopy checklist and cellular morphology key.',
    },
  },

  // 5. Mobile Phase & Buffer Prep
  'mp-nozzles': {
    id: 'mp-nozzles',
    category: 'spotlight',
    text: {
      ar: 'اضْغَطْ مُطَوَّلًا عَلَى صَنَابِيرِ المَحْلُولِ المُنَظِّمِ، وَالمَاءِ، وَالمُذِيبِ العُضْوِيِّ لِتَحْضِيرِ النِّسْبَةِ الدَّقِيقَةِ.',
      en: 'Press and hold the solvent nozzles to dispense buffer, water, and organic phase accurately.',
    },
  },
  'mp-stirrer': {
    id: 'mp-stirrer',
    category: 'spotlight',
    text: {
      ar: 'أَضِفِ القَضِيبَ المِغْنَاطِيسِيَّ دَاخِلَ الدَّوْرَقِ، وَاضْبُطْ سُرْعَةَ التَّقْلِيبِ حَتَّى يَتَجَانَسَ الطَّوْرُ المُتَحَرِّكُ.',
      en: 'Drop the magnetic stir bar into the beaker and tune stirring speed until fully mixed.',
    },
  },
  'mp-ph': {
    id: 'mp-ph',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ قُطْبَ قِيَاسِ الحُمُوضَةِ إِلَى الدَّوْرَقِ، وَاضْبُطْ قِيمَةَ الأُسِّ الهِيدْرُوجِينِيِّ ضِمْنَ النِّطَاقِ الدُّسْتُورِيِّ.',
      en: 'Lower the pH electrode into the beaker and adjust the pH within the target specification.',
    },
  },
  'mp-labpad': {
    id: 'mp-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِلتَّحَقُّقِ مِنَ النِّسَبِ المَطْلُوبَةِ وَحُدُودِ الأُسِّ الهِيدْرُوجِينِيِّ المُسْتَهْدَفَةِ.',
      en: 'Open LabPad to confirm exact solvent ratios and target pH tolerances.',
    },
  },

  // 6. Quantitative HPLC Assay
  'hplc-stage': {
    id: 'hplc-stage',
    category: 'spotlight',
    text: {
      ar: 'تَفَاعَلْ مُبَاشَرَةً مَعَ المِيزَانِ التَّحْلِيلِيِّ، وَوَحْدَةِ التَّرْشِيحِ، وَجِهَازِ إِتْش بِي إِل سِي ثُلَاثِيِّ الأَبْعَادِ.',
      en: 'Interact directly with the analytical balance, syringe filter, and 3D chromatography system.',
    },
  },
  'hplc-dock': {
    id: 'hplc-dock',
    category: 'spotlight',
    text: {
      ar: 'تَنَقَّلْ بِالتَّرْتِيبِ بَيْنَ مَحَطَّةِ الوَزْنِ، وَالتَّرْشِيحِ الغِشَائِيِّ بِمَسَامِ صِفْرٍ فَاصِلَة خَمْسَةٍ وَأَرْبَعِينَ مَايْكْرُومِتْر، ثُمَّ الحَقْنِ وَقِرَاءَةِ الكُرُومَاتُوغْرَام.',
      en: 'Move in order across weighing, 0.45 micron filtration, sample injection, and chromatogram analysis.',
    },
  },
  'hplc-labpad': {
    id: 'hplc-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُرَاجَعَةِ ظُرُوفِ الفَصْلِ الكُرُومَاتُوغْرَافِيِّ وَنَتَائِجِ المُعَايَرَةِ الكَمِّيَّةِ.',
      en: 'Open LabPad to inspect chromatographic parameters and quantitative assay data.',
    },
  },

  // 8. USP <711> Dissolution
  'diss-stage': {
    id: 'diss-stage',
    category: 'spotlight',
    text: {
      ar: 'اضْبُطْ حَرَارَةَ الحَمَّامِ المَائِيِّ عَلَى سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً، وَخَمْسِينَ دَوْرَةً فِي الدَّقِيقَةِ، ثُمَّ أَسْقِطِ القُرْصَ لِلْبَدْءِ.',
      en: 'Set the dissolution bath to 37 degrees Celsius and 50 RPM, then drop the tablet to begin.',
    },
  },
  'diss-nav': {
    id: 'diss-nav',
    category: 'spotlight',
    text: {
      ar: 'تَنَقَّلْ بِسَلَاسَةٍ بَيْنَ إِعْدَادِ الحَمَّامِ المَائِيِّ، وَسَحْبِ العَيِّنَاتِ المُرَشَّحَةِ، وَالتَّحْلِيلِ الكَمِّيِّ لِنِسْبَةِ الذَّوَبَانِ.',
      en: 'Advance smoothly through bath setup, filtered sampling, and quantitative assay evaluation.',
    },
  },
  'diss-labpad': {
    id: 'diss-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُرَاجَعَةِ مِعْيَارِ القَبُولِ فِي دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيِّ وَجَدْوَلِ العَيِّنَاتِ المَسْحُوبَةِ.',
      en: 'Open LabPad to review the compendial Q acceptance criterion and your sample log.',
    },
  },

  // 9. Acid-Base Titration & pH Meter (Wave-1 Upgrade)
  'titration-mode': {
    id: 'titration-mode',
    category: 'spotlight',
    text: {
      ar: 'اشْطُفِ السَّحَّاحَةَ وَاطْرُدْ فُقَاعَةَ الْهَوَاءِ، ثُمَّ عَايِرْ مِقْيَاسَ الأُسِّ الْهِيدْرُوجِينِيِّ عِنْدَ سَبْعَةٍ وَأَرْبَعَةٍ.',
      en: 'Rinse the burette, purge the tip air bubble, and calibrate the pH meter at pH 7.00 and 4.00.',
    },
  },
  'titration-flask': {
    id: 'titration-flask',
    category: 'spotlight',
    text: {
      ar: 'أَضِفْ ثَلَاثَ قَطَرَاتٍ مِنَ الْفِينُولِفْثَالِينِ، وَشَغِّلِ الْمُحَرِّكَ الْمَغْنَاطِيسِيَّ لِمُرَاقَبَةِ أَوَّلِ وَرْدِيٍّ بَاهِتٍ.',
      en: 'Add three drops of phenolphthalein and spin the magnetic stirrer to catch the first faint pale pink.',
    },
  },
  'titration-controls': {
    id: 'titration-controls',
    category: 'spotlight',
    text: {
      ar: 'أَدِرِ الصُّنْبُورَ بِبُطْءٍ إِلَى قَطْرَةٍ بِقَطْرَةٍ عِنْدَ اقْتِرَابِ نُقْطَةِ التَّكَافُؤِ، لِتَجَنُّبِ اللَّوْنِ الْفُوشِيِّ الزَّائِدِ.',
      en: 'Rotate the stopcock smoothly to dropwise past pH 3.5 to avoid overshooting into deep fuchsia.',
    },
  },
  'titration-labpad': {
    id: 'titration-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ الْمَخْبَرِيَّ لِمُرَاجَعَةِ قَانُونِ التَّعَادُلِ، وَمَيْلِ نِيرْنِسْت، وَمُنْحَنَى الْمُشْتَقَّةِ الْأُولَى.',
      en: 'Open LabPad to review stoichiometry, Nernst slope, and the first-derivative ΔpH/ΔV curve.',
    },
  },

  // 10. LAL Gel-Clot Endotoxins (USP <85>)
  'lal-pipette': {
    id: 'lal-pipette',
    category: 'spotlight',
    text: {
      ar: 'اِسْحَبِ الْمَاصَّةَ الدَّقِيقَةَ، لِتَرْكِيبِ طَرَفٍ مُعَقَّمٍ خَالٍ مِنَ الْبِيرُوجِينَاتِ، قَبْلَ نَقْلِ أَيِّ مَحْلُولٍ.',
      en: 'Attach a sterile pyrogen-free tip to the micropipette before aspirating any reagent.',
    },
  },
  'lal-tubes': {
    id: 'lal-tubes',
    category: 'spotlight',
    text: {
      ar: 'وَزِّعْ كَاشِفَ اللِّيسَاتِ، وَالعَيِّنَةَ، وَالشَّاهِدَ السَّالِبَ وَالمُوجَبَ فِي الأَنَابِيبِ، مَعَ تَبْدِيلِ الأَطْرَافِ دَائِمًا.',
      en: 'Dispense LAL reagent, sample, and negative and positive controls using fresh tips every time.',
    },
  },
  'lal-bath': {
    id: 'lal-bath',
    category: 'spotlight',
    text: {
      ar: 'احْضُنِ الأَنَابِيبَ سِتِّينَ دَقِيقَةً عِنْدَ سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً دُونَ اهْتِزَازٍ، ثُمَّ اقْلِبْهَا مِئَةً وَثَمَانِينَ دَرَجَةً.',
      en: 'Incubate undisturbed for 60 minutes at 37 degrees Celsius, then invert 180 degrees to inspect.',
    },
  },
  'lal-labpad': {
    id: 'lal-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُرَاجَعَةِ حَسَاسِيَةِ الكَاشِفِ وَمَعَايِيرِ صَلَاحِيَةِ الضَّوَابِطِ وَفْقَ دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيِّ.',
      en: 'Open LabPad to review reagent sensitivity and compendial control validity rules.',
    },
  },

  // 11. Sterility Testing — Membrane Filtration (USP <71>)
  'sterility-filtration': {
    id: 'sterility-filtration',
    category: 'spotlight',
    text: {
      ar: 'عَقِّمْ سِدَادَةَ القَارُورَةِ بِكُحُولِ الأَيْزُوبْرُوبَانُول بِتَرْكِيزِ سَبْعِينَ بِالمِئَة، ثُمَّ رَشِّحِ العَيِّنَةَ عَبْرَ غِشَاءِ صِفْرٍ فَاصِلَة خَمْسَةٍ وَأَرْبَعِينَ مَايْكْرُومِتْر، وَلَا تَنْسَ شَطْفَهَا بِمَحْلُولِ فْلُوِيد أِيه.',
      en: 'Swab the vial septum with 70 percent IPA, vacuum-filter the sample, and complete the Fluid A rinse.',
    },
  },
  'sterility-cutting': {
    id: 'sterility-cutting',
    category: 'spotlight',
    text: {
      ar: 'ارْفَعِ الغِشَاءَ بِالمِلْقَطِ المُعَقَّمِ، وَاشْطُرْهُ بِالمِقَصِّ إِلَى نِصْفَيْنِ، لِتَلْقِيحِ وَسَطِ إِف تِي إِم وَوَسَطِ تِي إِس بِي.',
      en: 'Lift the membrane with sterile forceps, bisect it with scissors, and inoculate both FTM and TSB media.',
    },
  },
  'sterility-inspection': {
    id: 'sterility-inspection',
    category: 'spotlight',
    text: {
      ar: 'أَمِلِ الأَنَابِيبَ أَمَامَ لَوْحَةِ التَّبَايُنِ السَّوْدَاءِ وَالبَيْضَاءِ بَعْدَ أَرْبَعَةَ عَشَرَ يَوْمًا، لِرَصْدِ أَيِّ عَكَارَةٍ أَوْ قِشْرَةٍ سَطْحِيَّةٍ.',
      en: 'Tilt each tube against the black-and-white contrast card after 14 days to inspect for turbidity or pellicles.',
    },
  },
  'sterility-labpad': {
    id: 'sterility-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ الْمَخْبَرِيَّ، لِمُرَاجَعَةِ دَرَجَاتِ الْحَاضِنَةِ، وَمَعَايِيرِ قَبُولِ اخْتِبَارِ الْعَقَامَةِ وَفْقَ دُسْتُورِ الْأَدْوِيَةِ الْأَمْرِيكِيِّ.',
      en: 'Open LabPad to review compendial incubation temperatures and sterility acceptance criteria.',
    },
  },

  // 12. Pharmaceutical Water Membrane Filtration (USP <1231> / ISO 9308-1)
  'water-filtration-dock': {
    id: 'water-filtration-dock',
    category: 'spotlight',
    text: {
      ar: 'عَقِّمْ حَافَّةَ القُمْعِ الزُّجَاجِيِّ بِاللَّهَبِ، ثُمَّ اسْكُبْ مِئَةَ مِلِّيلِتْر مِنْ عَيِّنَةِ مِيَاهِ الحَقْنِ دَاخِلَ القُمْعِ المُدَرَّجِ.',
      en: 'Flame-sanitize the glass funnel rim first, then pour 100 milliliters of Water for Injection into the graduated funnel.',
    },
  },
  'water-vacuum-pump': {
    id: 'water-vacuum-pump',
    category: 'spotlight',
    text: {
      ar: 'شَغِّلْ مِضَخَّةَ التَّفْرِيغِ لِسَحْبِ الْعَيِّنَةِ عَبْرَ غِشَاءِ التَّرْشِيحِ الْغِشَائِيِّ، وَتَذَكَّرْ إِطْفَاءَهَا تَمَامًا قَبْلَ فَتْحِ مِشْبَكِ الْقُمْعِ.',
      en: 'Switch the vacuum pump on to draw the sample through the filter, and switch it off completely before releasing the clamp.',
    },
  },
  'water-transfer-stage': {
    id: 'water-transfer-stage',
    category: 'spotlight',
    text: {
      ar: 'انْقُلِ الغِشَاءَ الشَّبَكِيَّ بِالمِلْقَطِ المُسَطَّحِ، وَدَحْرِجْهُ بِنُعُومَةٍ دُونَ فُقَّاعَاتٍ عَلَى وَسَطِ آر تُو إِيه، ثُمَّ احْضُنْهُ خَمْسَةَ أَيَّامٍ.',
      en: 'Lift the gridded membrane with flat-tip forceps, roll it smoothly bubble-free onto R2A agar, and incubate for five days.',
    },
  },
  'water-labpad': {
    id: 'water-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ، لِمُرَاجَعَةِ حُدُودِ دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيِّ لِمِيَاهِ الحَقْنِ وَالمِيَاهِ المُنَقَّاةِ، وَنَظَرِيَّةِ وَسَطِ آر تُو إِيه.',
      en: 'Open LabPad to review USP 1231 action limits for purified water and WFI along with R2A agar theory.',
    },
  },

  // 14. Rapid Biochemical Identification Bench (Catalase, Oxidase & Coagulase)
  'biochem-stage': {
    id: 'biochem-stage',
    category: 'spotlight',
    text: {
      ar: 'أَمَامَكَ طَبَقُ عَزْلَةٍ بَكْتِيرِيَّةٍ مَجْهُولَةٍ. نَفِّذِ اخْتِبَارَاتِ الكَاتَالَازِ، وَالأُوكْسِيدَازِ، وَالكُوأَغْيُولَازِ الشَّرَائِحِيِّ، ثُمَّ شَخِّصِ الكَائِنَ الدَّقِيقَ بِدِقَّةٍ.',
      en: 'You have an unknown pure bacterial isolate on the plate. Perform Catalase, Oxidase, and Slide Coagulase tests, then identify the organism.',
    },
  },
  'biochem-tools': {
    id: 'biochem-tools',
    category: 'spotlight',
    text: {
      ar: 'اخْتَرِ الأَدَاةَ المُعَقَّمَةَ المُطَابِقَةَ لِلْبُرُوتُوكُولِ، وَتَجَنَّبِ العُرْوَةَ المَعْدِنِيَّةَ فِي اخْتِبَارِ الأُوكْسِيدَازِ لِمَنْعِ الأَكْسَدَةِ الكَاذِبَةِ، ثُمَّ سَجِّلْ نَتِيجَتَكَ.',
      en: 'Equip the proper sterile tool for each test, never use a metal wire loop on the oxidase strip to avoid false oxidation, then record your outcome.',
    },
  },
  'biochem-tabs': {
    id: 'biochem-tabs',
    category: 'spotlight',
    text: {
      ar: 'تَنَقَّلْ بِسَلَاسَةٍ بَيْنَ اخْتِبَارِ الكَاتَالَازِ، وَالأُوكْسِيدَازِ، وَالكُوأَغْيُولَازِ، ثُمَّ افْتَحْ مَرْحَلَةَ التَّشْخِيصِ النِّهَائِيِّ بَعْدَ تَسْجِيلِ النَّتَائِجِ الثَّلَاثِ.',
      en: 'Move smoothly across Catalase, Oxidase, and Slide Coagulase, then open the final identification step once all three outcomes are recorded.',
    },
  },
  'biochem-labpad': {
    id: 'biochem-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ فِي أَيِّ وَقْتٍ، لِمُرَاجَعَةِ المَبَادِئِ الكِيمْيَائِيَّةِ الحَيَوِيَّةِ، وَجَدْوَلِ التَّشْخِيصِ البَكْتِيرِيِّ المُعْتَمَدِ.',
      en: 'Open LabPad anytime to review rapid biochemical principles and the official bacterial identification decision matrix.',
    },
  },

  // 15. Food Homogenization, Serial Dilution & Plate Count (ISO 6887 / ISO 4833-1 / USP <61>)
  'food-stage': {
    id: 'food-stage',
    category: 'spotlight',
    text: {
      ar: 'صَفِّرِ المِيزَانَ التَّحْلِيلِيَّ أَوَّلًا، ثُمَّ وَزِّنْ خَمْسًا وَعِشْرِينَ غِرَامًا مِنَ العَيِّنَةِ الغِذَائِيَّةِ، وَأَضِفْ مِئَتَيْنِ وَخَمْسًا وَعِشْرِينَ مِلِّيلِتْرًا مِنَ المَحْلُولِ المُخَفِّفِ لِتَحْضِيرِ المُعَلَّقِ العُشْرِيِّ.',
      en: 'Tare the analytical balance first, weigh 25 grams of the food sample, and add 225 milliliters of Buffered Peptone Water for the 1 to 10 primary homogenate.',
    },
  },
  'food-tools': {
    id: 'food-tools',
    category: 'spotlight',
    text: {
      ar: 'اسْتَخْدِمْ شَرِيطَ الأَدَوَاتِ التَّفَاعُلِيَّ لِلتَّوْزِينِ وَالتَّخْفِيفَاتِ العَشْرِيَّةِ، وَاحْرِصْ عَلَى طَرْدِ الطَّرَفِ المُسْتَعْمَلِ وَتَرْكِيبِ طَرَفٍ عَقِيمٍ جَدِيدٍ لِكُلِّ تَخْفِيفٍ.',
      en: 'Use the tactile tool dock for weighing, serial dilutions, and agar pouring, and always eject and mount a fresh sterile tip for every dilution step.',
    },
  },
  'food-tabs': {
    id: 'food-tabs',
    category: 'spotlight',
    text: {
      ar: 'تَدَرَّجْ عَبْرَ المَرَاحِلِ الثَّلَاثِ، مِنَ التَّجَانُسِ المِجْدَافِيِّ، إِلَى التَّخْفِيفَاتِ العَشْرِيَّةِ وَالصَّبِّ عَلَى الوَسَطِ الغِذَائِيِّ، ثُمَّ عَدِّ المُسْتَعْمَرَاتِ وَحِسَابِ التَّعْدَادِ المِيكْرُوبِيِّ.',
      en: 'Progress through all three stages: paddle homogenization, serial dilutions with agar pour-plate, and countable plate colony enumeration.',
    },
  },
  'food-labpad': {
    id: 'food-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ فِي أَيِّ وَقْتٍ، لِمُرَاجَعَةِ مَبْدَأِ التَّخْفِيفِ العُشْرِيِّ، وَقَاعِدَةِ ثَلَاثِينَ إِلَى ثَلَاثِمِئَةِ مُسْتَعْمَرَةٍ، وَمُعَادَلَةِ حِسَابِ التَّعْدَادِ البَكْتِيرِيِّ.',
      en: 'Open LabPad anytime to review the ISO 6887 one-to-ten dilution principle, the 30 to 300 colony rule, and the CFU per gram formula.',
    },
  },
  'kirby-stage': {
    id: 'kirby-stage',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المَسْحَةَ المُعَقَّمَةَ لِغَمْسِهَا فِي مُعَلَّقِ مَاكْفَارْلَانْد، ثُمَّ اعْصِرْهَا عَلَى الجِدَارِ الدَّاخِلِيِّ، وَخَطِّطْ طَبَقَ مُولَر هِنْتُون ثَلَاثَ تَمْرِيرَاتٍ مَعَ تَدْوِيرِهِ سِتِّينَ دَرَجَةً.',
      en: 'Drag the sterile swab into the 0.5 McFarland suspension, squeeze it against the inner glass wall, and streak Mueller-Hinton agar in three passes rotating 60 degrees.',
    },
  },
  'kirby-discs': {
    id: 'kirby-discs',
    category: 'spotlight',
    text: {
      ar: 'التَقِطْ أَقْرَاصَ المُضَادَّاتِ الحَيَوِيَّةِ الأَرْبَعَةَ بِالمِلْقَطِ المُعَقَّمِ، وَضَعْهَا بِتَبَاعُدٍ لَا يَقِلُّ عَنْ أَرْبَعَةٍ وَعِشْرِينَ مِلِّيمِتْرًا، ثُمَّ ثَبِّتْهَا بِلُطْفٍ وَاحْضُنِ الطَّبَقَ.',
      en: 'Pick up all four antibiotic discs with sterile forceps, space them at least 24 millimeters apart and 15 millimeters from the rim, press flat, and incubate at 35 degrees Celsius.',
    },
  },
  'kirby-ruler': {
    id: 'kirby-ruler',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المِسْطَرَةَ المِلِّيمِتْرِيَّةَ الشَّفَّافَةَ لِقِيَاسِ قُطْرِ كُلِّ هَالَةِ تَثْبِيطٍ عَبْرَ مَرْكَزِ القُرْصِ، ثُمَّ صَنِّفْهَا إِلَى حَسَّاسٍ أَوْ مُتَوَسِّطٍ أَوْ مُقَاوِمٍ.',
      en: 'Drag and rotate the translucent millimeter ruler across each disc center to measure zone diameter, then classify Susceptible, Intermediate, or Resistant.',
    },
  },
  'kirby-labpad': {
    id: 'kirby-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ اللَّوْحَ المَخْبَرِيَّ فِي أَيِّ وَقْتٍ، لِمُرَاجَعَةِ مِعْيَارِ العَكَارَةِ، وَجَدْوَلِ الحُدُودِ القَاطِعَةِ لِاخْتِبَارِ كِيرْبِي بَاوَر، وَسِجِلِّ العَزْلَةِ السَّرِيرِيَّةِ.',
      en: 'Open LabPad anytime to review the 0.5 McFarland standard, Mueller-Hinton agar depth, and the CLSI M100 breakpoint table.',
    },
  },

  // ==================== KEY STEP-COMPLETE CUES ====================
  step_sterility_filtered: {
    id: 'step_sterility_filtered',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ التَّرْشِيحُ الغِشَائِيُّ وَالشَّطْفُ المُعَادِلُ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى شَطْرِ الغِشَاءِ وَتَلْقِيحِ الأَوْسَاطِ.',
      en: 'Membrane filtration and neutralizing rinse complete. Proceed to bisect the membrane and inoculate media.',
    },
  },
  step_sterility_inoculated: {
    id: 'step_sterility_inoculated',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ وَضْعُ أُنْبُوبَي إِف تِي إِم وَتِي إِس بِي فِي الْحَاضِنَاتِ. يُمْكِنُكَ الْآنَ بَدْءُ فَتْرَةِ الْحَضْنِ، لِمُدَّةِ أَرْبَعَةَ عَشَرَ يَوْمًا.',
      en: 'Both FTM and TSB tubes are placed in the incubators. Begin the 14-day incubation period now.',
    },
  },
  step_sterility_incubated: {
    id: 'step_sterility_incubated',
    category: 'step-complete',
    text: {
      ar: 'انْتَهَتْ مُدَّةُ الحَضْنِ البَالِغَةُ أَرْبَعَةَ عَشَرَ يَوْمًا. افْحَصْ صَفَاءَ الأَوْسَاطِ وَالعَكَارَةَ أَمَامَ لَوْحَةِ التَّبَايُنِ، ثُمَّ أَصْدِرْ قَرَارَ الجَوْدَةِ.',
      en: 'Fourteen-day incubation is complete. Inspect broth clarity against the contrast card and submit your QC verdict.',
    },
  },
  step_water_filtered: {
    id: 'step_water_filtered',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ تَرْشِيحُ مِئَةِ مِلِّيلِتْر مِنْ مِيَاهِ الحَقْنِ. أَطْفِئْ مِضَخَّةَ التَّفْرِيغِ أَوَّلًا، ثُمَّ افْتَحْ مِشْبَكَ القُمْعِ بِأَمَانٍ.',
      en: 'Filtration of 100 milliliters of WFI is complete. Switch the vacuum pump off first, then safely release the funnel clamp.',
    },
  },
  step_water_incubated: {
    id: 'step_water_incubated',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ حَضْنُ خَمْسَةِ أَيَّامٍ عَلَى وَسَطِ آر تُو إِيه. انْتَقِلِ الآنَ لِعَدِّ المُسْتَعْمَرَاتِ الظَّاهِرَةِ عَلَى شَبَكَةِ الغِشَاءِ.',
      en: 'Five-day R2A agar incubation is complete. Proceed now to count visible colonies directly on the gridded membrane.',
    },
  },
  step_biochem_catalase: {
    id: 'step_biochem_catalase',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ تَسْجِيلُ نَتِيجَةِ اخْتِبَارِ الكَاتَالَازِ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى اخْتِبَارِ الأُوكْسِيدَازِ بِاسْتِخْدَامِ عُرْوَةٍ بْلَاسْتِيكِيَّةٍ مُعَقَّمَةٍ حَصْرًا.',
      en: 'Catalase result recorded. Proceed now to the TMPD Oxidase strip test using a sterile plastic loop only.',
    },
  },
  step_biochem_oxidase: {
    id: 'step_biochem_oxidase',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ تَسْجِيلُ نَتِيجَةِ اخْتِبَارِ الأُوكْسِيدَازِ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى اخْتِبَارِ الكُوأَغْيُولَازِ الشَّرَائِحِيِّ بِبْلَازْمَا الأَرَانِبِ.',
      en: 'Oxidase result recorded. Proceed now to the Rabbit Plasma Slide Coagulase test.',
    },
  },
  step_biochem_coagulase: {
    id: 'step_biochem_coagulase',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَتِ الاخْتِبَارَاتُ الثَّلَاثَةُ بِنَجَاحٍ. افْتَحِ الآنَ مَرْحَلَةَ التَّشْخِيصِ النِّهَائِيِّ، وَطَابِقْ نَتَائِجَكَ مَعَ الجَدْوَلِ الكِيمْيَائِيِّ الحَيَوِيِّ.',
      en: 'All three rapid enzyme tests are recorded. Open the Final Identification tab and match your results against the biochemical matrix.',
    },
  },
  step_food_homogenized: {
    id: 'step_food_homogenized',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَتِ المُجَانَسَةُ المِجْدَافِيَّةُ لِمُدَّةِ سِتِّينَ ثَانِيَةً بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى مَرْحَلَةِ التَّخْفِيفَاتِ العَشْرِيَّةِ وَالصَّبِّ عَلَى الوَسَطِ الغِذَائِيِّ.',
      en: 'Sixty-second paddle homogenization is complete. Proceed now to the 10-fold serial dilutions and agar pour-plate stage.',
    },
  },
  step_food_incubated: {
    id: 'step_food_incubated',
    category: 'step-complete',
    text: {
      ar: 'انْتَهَى حَضْنُ اثْنَتَيْنِ وَسَبْعِينَ سَاعَةً عِنْدَ ثَلَاثِينَ دَرَجَةً مِئَوِيَّةً. اخْتَرِ الآنَ الطَّبَقَ الصَّالِحَ لِلْعَدِّ، وَاحْسُبِ التَّعْدَادَ المِيكْرُوبِيَّ النِّهَائِيَّ.',
      en: 'Seventy-two-hour incubation at 30 degrees Celsius is complete. Select the statistically valid plate and calculate final CFU per gram.',
    },
  },
  step_kirby_streaked: {
    id: 'step_kirby_streaked',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ تَخْطِيطُ الطَّبَقَةِ البَكْتِيرِيَّةِ المُتَجَانِسَةِ عَبْرَ الثَّلَاثِ زَوَايَا بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى وَضْعِ أَقْرَاصِ المُضَادَّاتِ الحَيَوِيَّةِ بِالمِلْقَطِ المُعَقَّمِ.',
      en: 'Confluent bacterial lawn streaking across all three 60-degree passes is complete. Proceed now to place the antibiotic discs with sterile forceps.',
    },
  },
  step_kirby_incubated: {
    id: 'step_kirby_incubated',
    category: 'step-complete',
    text: {
      ar: 'انْتَهَى الحَضْنُ عِنْدَ خَمْسٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً، وَظَهَرَتْ هَالَاتُ التَّثْبِيطِ بِوُضُوحٍ. انْتَقِلِ الآنَ لِقِيَاسِ الأَقْطَارِ بِالمِسْطَرَةِ المِلِّيمِتْرِيَّةِ.',
      en: 'Incubation at 35 degrees Celsius is complete and clear zones of inhibition have formed. Proceed now to measure each zone diameter with the millimeter ruler.',
    },
  },
  step_lal_dispensed: {
    id: 'step_lal_dispensed',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ تَوْزِيعُ المَحَالِيلِ وَكَاشِفِ اللِّيسَاتِ. انْقُلِ الحَامِلَ إِلَى حَمَّامِ التَّسْخِينِ عِنْدَ سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'All tubes are dispensed with LAL reagent. Transfer the rack to the 37 degree dry bath now.',
    },
  },
  step_lal_incubated: {
    id: 'step_lal_incubated',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ الحَضْنُ الدُّسْتُورِيُّ لِمُدَّةِ سِتِّينَ دَقِيقَةً. اقْلِبْ كُلَّ أُنْبُوبٍ بِزَاوِيَةِ مِئَةٍ وَثَمَانِينَ دَرَجَةً، لِفَحْصِ تَشَكُّلِ الجَلْطَةِ.',
      en: 'Sixty-minute incubation is complete. Smoothly invert each tube 180 degrees to inspect for a firm gel clot.',
    },
  },
  step_uvvis_blanked: {
    id: 'step_uvvis_blanked',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ تَصْفِيرُ المِطْيَافِ عِنْدَ خَطِّ الأَسَاسِ بِنَجَاحٍ. قِسِ الآنَ المَحَالِيلَ القِيَاسِيَّةَ، لِبِنَاءِ مُنْحَنَى المُعَايَرَةِ.',
      en: 'Spectrophotometer baseline zeroed successfully. Measure the calibration standards next.',
    },
  },
  step_uvvis_curve_ready: {
    id: 'step_uvvis_curve_ready',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ مُنْحَنَى المُعَايَرَةِ الخَطِّيُّ. أَدْخِلِ الآنَ العَيِّنَةَ المَجْهُولَةَ، لِحِسَابِ تَرْكِيزِهَا الدَّقِيقِ.',
      en: 'Linear calibration curve complete. Measure the unknown sample to calculate its concentration.',
    },
  },
  step_hplc_filtered: {
    id: 'step_hplc_filtered',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ تَرْشِيحُ العَيِّنَةِ عَبْرَ مُرَشِّحِ الحُقْنَةِ الدَّقِيقِ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى مَحَطَّةِ الحَقْنِ فِي إِتْش بِي إِل سِي.',
      en: 'Sample syringe filtration complete. Proceed to the chromatography injector station.',
    },
  },
  step_dissolution_sampled: {
    id: 'step_dissolution_sampled',
    category: 'step-complete',
    text: {
      ar: 'تَمَّ سَحْبُ عَيِّنَاتِ الذَّوَبَانِ وَتَرْشِيحُهَا بِدِقَّةٍ. انْتَقِلِ الآنَ إِلَى التَّحْلِيلِ الكَمِّيِّ، لِحِسَابِ نِسْبَةِ التَّحَرُّرِ الدَّوَائِيِّ.',
      en: 'Dissolution aliquots sampled and filtered. Proceed to quantitative analysis to verify drug release.',
    },
  },
  step_micro_streaked: {
    id: 'step_micro_streaked',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ التَّخْطِيطُ الرُّبَاعِيُّ عَلَى طَبَقِ الْآغَارِ. اِقْلِبِ الطَّبَقَ، وَضَعْهُ فِي الْحَاضِنَةِ لِتَقْيِيمِ الْمُسْتَعْمَرَاتِ الْمَعْزُولَةِ.',
      en: 'Four-quadrant streaking is complete. Invert the agar plate and incubate to inspect isolated colonies.',
    },
  },

  // ==================== RESULT VERDICT CUES ====================
  verdict_lal_pass: {
    id: 'verdict_lal_pass',
    category: 'verdict',
    text: {
      ar: 'نَتِيجَةٌ مُمْتَازَةٌ. الدُّفْعَةُ مُطَابِقَةٌ، وَخَالِيَةٌ مِنَ السُّمُومِ الدَّاخِلِيَّةِ البَكْتِيرِيَّةِ ضِمْنَ حُدُودِ دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيِّ.',
      en: 'Excellent work. The batch passed and meets compendial bacterial endotoxin limits.',
    },
  },
  verdict_lal_fail: {
    id: 'verdict_lal_fail',
    category: 'verdict',
    text: {
      ar: 'قَرَارُ مُرَاقَبَةِ جَوْدَةٍ دَقِيقٌ. تَمَّ رَصْدُ تَلَوُّثٍ بِالسُّمُومِ الدَّاخِلِيَّةِ، وَرَفْضُ الدُّفْعَةِ حِمَايَةً لِسَلَامَةِ المَرْضَى.',
      en: 'Accurate quality control decision. Endotoxin contamination was detected and the batch was properly rejected.',
    },
  },
  verdict_lal_invalid: {
    id: 'verdict_lal_invalid',
    category: 'verdict',
    text: {
      ar: 'اخْتِبَارٌ غَيْرُ صَالِحٍ. رَاجِعْ صَلَاحِيَةَ الشَّاهِدِ السَّالِبِ وَالمُوجَبِ، وَتَأَكَّدْ مِنْ تَبْدِيلِ الأَطْرَافِ وَتَجَنُّبِ الاهْتِزَازِ.',
      en: 'Invalid assay result. Review control validity, fresh tip discipline, and vibration-free incubation.',
    },
  },
  verdict_sterility_pass: {
    id: 'verdict_sterility_pass',
    category: 'verdict',
    text: {
      ar: 'تَطْبِيقٌ دُسْتُورِيٌّ مُتْقَنٌ لِاخْتِبَارِ الْعَقَامَةِ. قَرَارُ مُرَاقَبَةِ الْجَوْدَةِ مُطَابِقٌ تَمَامًا لِنَتَائِجِ الْحَاضِنَةِ الدَّوَائِيَّةِ.',
      en: 'Textbook compendial sterility execution. Your quality control verdict accurately matches the batch outcome.',
    },
  },
  verdict_sterility_fail: {
    id: 'verdict_sterility_fail',
    category: 'verdict',
    text: {
      ar: 'تَحْتَاجُ النَّتِيجَةُ إِلَى مُرَاجَعَةٍ. تَحَقَّقْ مِنْ تَعْقِيمِ كُحُولِ الْأَيْزُوبْرُوبَانُول بِتَرْكِيزِ سَبْعِينَ بِالْمِئَةِ، وَشَطْفِ فْلُوِيد أِيه، وَدَرَجَاتِ حَرَارَةِ الْحَاضِنَاتِ.',
      en: 'This run requires review. Check 70 percent IPA disinfection, Fluid A rinsing, and incubator temperatures.',
    },
  },
  verdict_water_pass: {
    id: 'verdict_water_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مَخْبَرِيٌّ مُتْقَنٌ. تَمَّ تَطْبِيقُ التَّرْشِيحِ الغِشَائِيِّ وَعَدِّ المُسْتَعْمَرَاتِ وَفْقَ مَعَايِيرِ دُسْتُورِ الأَدْوِيَةِ الأَمْرِيكِيِّ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Excellent laboratory execution. Membrane filtration, colony counting, and USP 1231 evaluation were completed accurately.',
    },
  },
  verdict_water_fail: {
    id: 'verdict_water_fail',
    category: 'verdict',
    text: {
      ar: 'تَحْتَاجُ التَّجْرِبَةُ إِلَى مُرَاجَعَةٍ. تَحَقَّقْ مِنْ إِطْفَاءِ التَّفْرِيغِ، وَالدَّحْرَجَةِ بِلَا فُقَّاعَاتٍ، وَعَدِّ المُسْتَعْمَرَاتِ مُقَارَنَةً بِحَدِّ مِيَاهِ الحَقْنِ.',
      en: 'This run requires review. Check vacuum shutoff safety, bubble-free R2A transfer, and colony counting against the WFI limit.',
    },
  },
  verdict_biochem_pass: {
    id: 'verdict_biochem_pass',
    category: 'verdict',
    text: {
      ar: 'تَشْخِيصٌ كِيمْيَائِيٌّ حَيَوِيٌّ مُمْتَازٌ. تَعَرَّفْتَ عَلَى العَزْلَةِ البَكْتِيرِيَّةِ المَجْهُولَةِ بِدِقَّةٍ عِلْمِيَّةٍ مُطَابِقَةٍ لِلْمَعَايِيرِ الدُّسْتُورِيَّةِ.',
      en: 'Excellent rapid biochemical identification. You accurately identified the unknown bacterial isolate in full compliance with compendial standards.',
    },
  },
  verdict_biochem_fail: {
    id: 'verdict_biochem_fail',
    category: 'verdict',
    text: {
      ar: 'يَحْتَاجُ التَّشْخِيصُ إِلَى مُرَاجَعَةٍ. تَحَقَّقْ مِنْ قِرَاءَاتِ الكَاتَالَازِ، وَالأُوكْسِيدَازِ دُونَ عُرْوَةٍ مَعْدِنِيَّةٍ، وَالتَّكْتُّلِ الحُبَيْبِيِّ فِي الكُوأَغْيُولَازِ.',
      en: 'This identification requires review. Check your Catalase bubbling, non-metal Oxidase reading, and Slide Coagulase clumping observations.',
    },
  },
  verdict_food_pass: {
    id: 'verdict_food_pass',
    category: 'verdict',
    text: {
      ar: 'تَنْفِيذٌ مَخْبَرِيٌّ مُتْقَنٌ لِفَحْصِ التَّعْدَادِ المِيكْرُوبِيِّ لِلْأَغْذِيَةِ. اخْتِيَارُ الطَّبَقِ الصَّالِحِ وَحِسَابُ الوَحَدَاتِ المُكَوِّنَةِ لِلْمُسْتَعْمَرَاتِ وَقَرَارُ الجَوْدَةِ مُطَابِقَةٌ تَمَامًا لِلْمَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Textbook food microbiology execution. Your valid plate selection, CFU per gram calculation, and quality verdict fully match international standards.',
    },
  },
  verdict_food_fail: {
    id: 'verdict_food_fail',
    category: 'verdict',
    text: {
      ar: 'تَحْتَاجُ التَّجْرِبَةُ إِلَى مُرَاجَعَةٍ. تَحَقَّقْ مِنْ تَصْفِيرِ المِيزَانِ، وَتَبْدِيلِ أَطْرَافِ المَاصَّةِ، وَاخْتِيَارِ طَبَقِ ثَلَاثِينَ إِلَى ثَلَاثِمِئَةِ مُسْتَعْمَرَةٍ، وَمُقَارَنَةِ النَّتِيجَةِ بِحَدِّ المُواصَفَةِ.',
      en: 'This run requires review. Verify balance taring, fresh pipette tips, the 30 to 300 colony plate rule, and comparison against the specification limit.',
    },
  },
  verdict_kirby_pass: {
    id: 'verdict_kirby_pass',
    category: 'verdict',
    text: {
      ar: 'تَقْرِيرُ حَسَاسِيَّةٍ دَوَائِيَّةٍ دَقِيقٌ وَمُطَابِقٌ لِلْمَعَايِيرِ السَّرِيرِيَّةِ. قِيَاسُ هَالَاتِ التَّثْبِيطِ وَتَصْنِيفُ المُضَادَّاتِ الحَيَوِيَّةِ مُتْقَنٌ تَمَامًا.',
      en: 'Accurate antibiotic susceptibility report in full compliance with CLSI M02 and M100 standards. Your zone measurements and clinical classifications are spot-on.',
    },
  },
  verdict_kirby_fail: {
    id: 'verdict_kirby_fail',
    category: 'verdict',
    text: {
      ar: 'يَحْتَاجُ التَّقْرِيرُ إِلَى مُرَاجَعَةٍ. تَحَقَّقْ مِنْ عَصْرِ المَسْحَةِ، وَتَبَاعُدِ الأَقْرَاصِ، وَدِقَّةِ قِيَاسِ الهَالَاتِ مُقَارَنَةً بِجَدْوَلِ الحُدُودِ القَاطِعَةِ.',
      en: 'This susceptibility report requires review. Check tube-wall swab squeezing, 24-millimeter disc spacing, and zone diameter measurements against CLSI breakpoints.',
    },
  },
  verdict_uvvis_pass: {
    id: 'verdict_uvvis_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ تَحْلِيلِيٌّ مُمْتَازٌ. مُنْحَنَى المُعَايَرَةِ خَطِّيٌّ، وَتَمَّ تَحْدِيدُ تَرْكِيزِ العَيِّنَةِ المَجْهُولَةِ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Outstanding analytical accuracy. Your calibration curve is linear and the unknown concentration is on target.',
    },
  },
  verdict_uvvis_fail: {
    id: 'verdict_uvvis_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ خُطُوَاتِ التَّحْلِيلِ الطَّيْفِيِّ، مِنْ ضَبْطِ الطُّولِ الْمَوْجِيِّ، وَمَسْحِ الْكِيُوفِيتِ، وَإِغْلَاقِ الْغِطَاءِ، وَالتَّصْفِيرِ الْمَرْجِعِيِّ.',
      en: 'Review your spectrophotometry protocol: peak wavelength, cuvette wiping, closed lid, and reference blanking.',
    },
  },
  verdict_hplc_pass: {
    id: 'verdict_hplc_pass',
    category: 'verdict',
    text: {
      ar: 'مُعَايَرَةٌ كُرُومَاتُوغْرَافِيَّةٌ نَاجِحَةٌ بِتَقْنِيَةِ إِتْش بِي إِل سِي. القِمَمُ مُتَمَاثِلَةٌ، وَالتَّرْكِيزُ الدَّوَائِيُّ ضِمْنَ المُواصَفَاتِ الدُّسْتُورِيَّةِ.',
      en: 'Successful chromatographic assay. Peaks are well-resolved and drug potency meets pharmacopeial limits.',
    },
  },
  verdict_hplc_fail: {
    id: 'verdict_hplc_fail',
    category: 'verdict',
    text: {
      ar: 'تُوجَدُ مُلَاحَظَاتٌ فِي التَّحْضِيرِ أَوِ التَّرْشِيحِ الغِشَائِيِّ. رَاجِعِ التَّقْرِيرَ التَّشْخِيصِيَّ، وَأَعِدِ المُحَاوَلَةَ بِدِقَّةٍ أَكْبَرَ.',
      en: 'Preparation or filtration deviations were detected. Review the diagnostic report and try again.',
    },
  },
  verdict_dissolution_pass: {
    id: 'verdict_dissolution_pass',
    category: 'verdict',
    text: {
      ar: 'اخْتِبَارُ ذَوَبَانٍ مُطَابِقٌ لِلْمُواصَفَاتِ الدُّسْتُورِيَّةِ. تَحَقَّقَتْ نِسْبَةُ التَّحَرُّرِ الدَّوَائِيِّ المَطْلُوبَةُ بِدِقَّةٍ كَامِلَةٍ.',
      en: 'Dissolution testing meets pharmacopeial criteria. Target drug release was verified accurately.',
    },
  },
  verdict_dissolution_fail: {
    id: 'verdict_dissolution_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ حَرَارَةَ الحَمَّامِ المَائِيِّ، وَسُرْعَةَ المِجْدَافِ، وَتَوْقِيتَ السَّحْبِ فِي التَّقْرِيرِ التَّشْخِيصِيِّ.',
      en: 'Review bath temperature, paddle speed, and sampling timing in the diagnostic report.',
    },
  },
  verdict_micro_pass: {
    id: 'verdict_micro_pass',
    category: 'verdict',
    text: {
      ar: 'تَقْنِيَةُ عَزْلٍ وَتَعْقِيمٍ مُمْتَازَةٌ. ظَهَرَتِ المُسْتَعْمَرَاتُ النَّقِيَّةُ وَالمَعْزُولَةُ بِوُضُوحٍ فِي الرُّبْعِ الرَّابِعِ.',
      en: 'Excellent aseptic streaking technique. Clean isolated colonies formed clearly in Quadrant Four.',
    },
  },
  verdict_micro_fail: {
    id: 'verdict_micro_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ أَخْطَاءَ التَّعْقِيمِ أَوِ الوَسَطِ الغِذَائِيِّ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ التَّخْطِيطَ بِدِقَّةٍ.',
      en: 'Review aseptic or media selection feedback in the scientific report and retry your streak plate.',
    },
  },
  verdict_generic_pass: {
    id: 'verdict_generic_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ التَّجْرِبَةَ المَخْبَرِيَّةَ بِنَجَاحٍ وَدِقَّةٍ عِلْمِيَّةٍ عَالِيَةٍ.',
      en: 'Well done! You completed the laboratory experiment with high scientific precision.',
    },
  },
  verdict_generic_fail: {
    id: 'verdict_generic_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعِ المُلَاحَظَاتِ العِلْمِيَّةَ فِي التَّقْرِيرِ، وَأَعِدِ التَّجْرِبَةَ لِتَحْسِينِ دِقَّتِكَ المَخْبَرِيَّةِ.',
      en: 'Review the scientific feedback in the report and retry the experiment to improve accuracy.',
    },
  },
  'usp81-weigh': {
    id: 'usp81-weigh',
    category: 'spotlight',
    text: {
      ar: 'ضَعْ قَارِبَ الوَزْنِ عَلَى كَفَّةِ المِيزَانِ التَّحْلِيلِيِّ وَاضْغَطْ زِرَّ التَّصْفِيرِ، ثُمَّ زِنْ أَرْبَعِينَ مِلِّيجْرَاماً مِنَ المِعْيَارِ المَرْجِعِيِّ وَأَذِبْهَا فِي الدَّوْرَقِ الحَجْمِيِّ لِتَحْضِيرِ المَحْلُولِ الأُمِّ.',
      en: 'Place the weighing boat onto the analytical balance pan, press TARE, weigh 40.0 milligrams of the certified Reference Standard, transfer into the 100 milliliter volumetric flask, bring to volume with USP buffer, and swirl to prepare the 400 microgram per milliliter stock solution.',
    },
  },
  'usp81-dilute': {
    id: 'usp81-dilute',
    category: 'spotlight',
    text: {
      ar: 'نَفِّذْ سِلْسِلَةَ التَّخْفِيفَاتِ القِيَاسِيَّةِ المُضَاعَفَةِ مِنَ المَحْلُولِ الأُمِّ إِلَى الأَنَابِيبِ الثَّلَاثَةِ، مَعَ تَبْدِيلِ الطَّرَفِ المُعَقَّمِ فِي كُلِّ خُطْوَةٍ لِمَنْعِ التَّلَوُّثِ الانْتِقَالِيِّ.',
      en: 'Perform the 1 to 10 and 1 to 2 serial dilutions from Stock into standards S3, S2, and S1, ejecting and attaching a fresh sterile tip at every transfer to prevent carryover contamination.',
    },
  },
  'usp81-punch': {
    id: 'usp81-punch',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ ثَاقِبَ الفَلِّينِ المُعَقَّمَ فَوْقَ طَبَقِ الآغَارِ المُلَقَّحِ بِالسُّلَالَةِ المَرْجِعِيَّةِ لِقَطْعِ أَرْبَعِ آبَارٍ، ثُمَّ أَلْقِ سَدَادَاتِ الآغَارِ وَامْلَأِ الحُفَرَ وَاحْضُنِ الطَّبَقَ.',
      en: 'Cut four 8 millimeter agar wells on the official ATCC-seeded plate with the sterile cork borer, discard each agar plug, pipette 100 microliters of S1, S2, S3, and Sample U with fresh tips, then incubate the plate.',
    },
  },
  'usp81-pipette': {
    id: 'usp81-pipette',
    category: 'spotlight',
    text: {
      ar: 'ثَبِّتْ طَرَفاً مُعَقَّماً جَدِيداً مِنَ العُلْبَةِ، اسْحَبِ المَحْلُولَ مِنَ الأُنْبُوبِ وَفَرِّغْهُ فِي البِئْرِ المُطَابِقِ، ثُمَّ تَخَلَّصْ مِنَ الطَّرَفِ قَبْلَ التَّرْكِيزِ التَّالِي.',
      en: 'Attach a fresh sterile 100 microliter tip from the box, aspirate from the prepared tube and dispense into the matching well, then eject the tip before moving to the next concentration.',
    },
  },
  'usp81-ruler': {
    id: 'usp81-ruler',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المِسْطَرَةَ المِلِّيمِتْرِيَّةَ الشَّفَّافَةَ لِقِيَاسِ أَقْطَارِ هَالَاتِ التَّثْبِيطِ، وَأَدْخِلِ القِيَاسَاتِ لِرَسْمِ المُنْحَنَى نِصْفِ اللُّوغَارِيتْمِيِّ وَحِسَابِ الفَعَّالِيَّةِ.',
      en: 'Drag and rotate the translucent millimeter ruler across each well to measure inhibition zone diameters, verify the Stock concentration and semi-log standard curve, and calculate percent potency.',
    },
  },
  'usp81-labpad': {
    id: 'usp81-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المُخْتَبَرِ لِمُرَاجَعَةِ السُّلَالَاتِ المَرْجِعِيَّةِ وَالأَوْسَاطِ وَالمَحَالِيلِ المُنَظِّمَةِ وَمُعَادَلَاتِ الفَعَّالِيَّةِ وَحُدُودِ القَبُولِ الدُّسْتُورِيَّةِ.',
      en: 'Open LabPad anytime to review official USP 81 ATCC 12228 and ATCC 2601 reference strains, Medium No. 11 and 19 pH, official buffers, and 90 to 115 percent acceptance limits.',
    },
  },
  step_usp81_stock_ready: {
    id: 'step_usp81_stock_ready',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. تَمَّ الوَزْنُ التَّحْلِيلِيُّ وَتَحْضِيرُ المَحْلُولِ الأُمِّ بِدِقَّةٍ. انْتَقِلِ الآنَ إِلَى إِعْدَادِ سِلْسِلَةِ التَّخْفِيفَاتِ القِيَاسِيَّةِ.',
      en: 'Excellent! Analytical weighing and dissolution are complete, yielding the 400 microgram per milliliter stock solution. Proceed to the 1 to 2 serial dilution series.',
    },
  },
  step_usp81_dilutions_ready: {
    id: 'step_usp81_dilutions_ready',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. أَصْبَحَتِ المَعَايِيرُ القِيَاسِيَّةُ الثَّلَاثَةُ جَاهِزَةً. انْتَقِلِ الآنَ إِلَى حَفْرِ آبَارِ الآغَارِ وَتَنْفِيذِ المُقَايَسَةِ عَلَى السُّلَالَةِ المَرْجِعِيَّةِ.',
      en: 'Well done! All three serial standard dilutions are prepared. Proceed to agar well punching, dosing, and incubation on the ATCC-seeded plate.',
    },
  },
  step_usp81_punched: {
    id: 'step_usp81_punched',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. تَمَّ حَفْرُ الآبَارِ الأَرْبَعَةِ وَالتَّخَلُّصُ مِنْ سَدَادَاتِ الآغَارِ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى مَلْءِ الحُفَرِ بِالمَاصَّةِ الدَّقِيقَةِ.',
      en: 'Excellent! All four agar wells are cleanly punched and plugs discarded. Proceed to micropipette dosing.',
    },
  },
  step_usp81_incubated: {
    id: 'step_usp81_incubated',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَتْ مُدَّةُ الحَضْنِ وَظَهَرَتْ هَالَاتُ التَّثْبِيطِ بِوُضُوحٍ. انْتَقِلِ الآنَ إِلَى قِيَاسِ الأَقْطَارِ وَرَسْمِ المُنْحَنَى القِيَاسِيِّ.',
      en: 'Incubation is complete and distinct zones of inhibition have developed. Proceed to millimeter measurement and potency analysis.',
    },
  },
  verdict_usp81_pass: {
    id: 'verdict_usp81_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ الوَزْنَ التَّحْلِيلِيَّ وَسِلْسِلَةَ التَّخْفِيفَاتِ وَقِيَاسَ هَالَاتِ التَّثْبِيطِ وَإِصْدَارَ حُكْمِ الجَوْدَةِ الدُّسْتُورِيِّ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Well done! You accurately completed analytical weighing, serial dilution, zone measurement, and the official USP 81 quality control verdict.',
    },
  },
  verdict_usp81_fail: {
    id: 'verdict_usp81_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعِ الْوَزْنَ التَّحْلِيلِيَّ، أَوْ تَبْدِيلَ الْأَطْرَافِ الْمُعَقَّمَةِ، أَوْ قِيَاسَاتِ الْأَقْطَارِ وَحِسَابَ الْفَعَّالِيَّةِ فِي التَّقْرِيرِ الْعِلْمِيِّ، ثُمَّ أَعِدِ الْمُعَايَرَةَ بِدِقَّةٍ.',
      en: 'Review your analytical weighing, aseptic tip changes, zone measurements, or potency calculation in the scientific debrief, then retry the assay.',
    },
  },
  // ==================== ENTEROBACTERIACEAE IMViC & TSI ====================
  'imvic-burner': {
    id: 'imvic-burner',
    category: 'spotlight',
    text: {
      ar: 'أَشْعِلْ مَوْقِدَ بِنْزِنَ وَسَخِّنِ العُرْوَةَ أَوِ الإِبْرَةَ فِي المَخْرُوطِ الأَزْرَقِ حَتَّى الِاحْمِرَارِ، ثُمَّ اتْرُكْهَا تَبْرُدُ فِي الهَوَاءِ قَبْلَ لَمْسِ المُسْتَعْمَرَةِ.',
      en: 'Ignite the Bunsen burner, flame the inoculating loop or straight needle red-hot in the blue inner cone, and let it cool briefly in air before touching the colony.',
    },
  },
  'imvic-isolate': {
    id: 'imvic-isolate',
    category: 'spotlight',
    text: {
      ar: 'الْتَقِطْ مُسْتَعْمَرَةً مَعْزُولَةً بِالعُرْوَةِ المُعَقَّمَةِ لِتَلْقِيحِ أَنَابِيبِ المَرَقِ الثَّلَاثَةِ، وَاسْتَخْدِمِ الإِبْرَةَ المُسْتَقِيمَةَ لِسَطْحِ السِّتْرَاتِ وَلِغَرْزِ وَمَسْحِ الوَسَطِ ثُلَاثِيِّ السُّكَّرِ.',
      en: 'Pick an isolated colony with the sterile loop to inoculate the three liquid broths, and use the straight needle for the Citrate slant and the TSI stab-and-streak.',
    },
  },
  'imvic-rack': {
    id: 'imvic-rack',
    category: 'spotlight',
    text: {
      ar: 'بَعْدَ تَلْقِيحِ الأَنَابِيبِ الخَمْسَةِ، اسْحَبِ الحَامِلَ إِلَى الحَاضِنَةِ، ثُمَّ أَضِفِ الكَوَاشِفَ الكِيمْيَائِيَّةَ وَرُجَّ أُنْبُوبَ فُوغِس بْرُوسْكَاوِرَ لِلتَّهْوِيَةِ.',
      en: 'After inoculating all five tubes, drag the rack into the incubator, then dispense the chemical reagents and shake the Voges-Proskauer tube to aerate.',
    },
  },
  'imvic-labpad': {
    id: 'imvic-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ الدَّلِيلَ المَرْجِعِيَّ لِمُرَاجَعَةِ التَّفَاعُلَاتِ الكِيمْيَائِيَّةِ لِكُلِّ وَسَطٍ، وَقَاعِدَةِ قَعْرِ الرَّاسِبِ الأَسْوَدِ الحَمْضِيِّ فِي وَسَطِ السُّكَّرِ الثُّلَاثِيِّ، وَمِفْتَاحِ الِاسْتِنْتَاجِ بِالخُطُوَاتِ الثَّلَاثِ.',
      en: 'Open LabPad anytime to review each medium’s metabolic pathway, the black FeS acid-butt rule in TSI, and the 3-step elimination key.',
    },
  },
  welcome_imvic_tsi: {
    id: 'welcome_imvic_tsi',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ التَّعْرِيفِ الكِيمْيَائِيِّ الحَيَوِيِّ لِلأَمْعَائِيَّاتِ. أَشْعِلْ مَوْقِدَ بِنْزِنَ وَابْدَأِ التَّلْقِيحَ العَقِيمَ لِلأَنَابِيبِ الخَمْسَةِ.',
      en: 'Welcome to the Enterobacteriaceae biochemical identification lab. Ignite the Bunsen burner and begin aseptic inoculation of the five culture tubes.',
    },
  },
  step_imvic_incubated: {
    id: 'step_imvic_incubated',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ الحَضْنُ لِمُدَّةِ ثَمَانِيَ عَشْرَةَ إِلَى أَرْبَعٍ وَعِشْرِينَ سَاعَةً. انْتَقِلْ الآنَ لِإِضَافَةِ الكَوَاشِفِ، وَتَأَكَّدْ مِنْ إِضَافَةِ كَاشِفِ بَارِيت أَلِفْ قَبْلَ بَاءْ مَعَ رَجِّ أُنْبُوبِ التَّهْوِيَةِ.',
      en: "Excellent! Incubation for 18 to 24 hours is complete. Move to reagent dosing, making sure to add Barritt's A strictly before B and shake the VP tube to aerate.",
    },
  },
  step_imvic_reagents_ready: {
    id: 'step_imvic_reagents_ready',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. ظَهَرَتِ الأَلْوَانُ وَالتَّفَاعُلَاتُ. مَيِّزْ فِي الإِنْدُولِ بَيْنَ الحَلْقَةِ الحَمْرَاءِ القُرْمُزِيَّةِ المُوجَبَةِ وَالطَّبَقَةِ الصَّفْرَاءِ السَّالِبَةِ. وَفِي وَسَطِ السُّكَّرِ الثُّلَاثِيِّ، تَذَكَّرْ أَنَّ القَعْرَ الأَسْوَدَ يَدُلُّ عَلَى وَسَطٍ حَمْضِيٍّ وَلَيْسَ قَلَوِيًّا. اسْتَعْمِلْ مِفْتَاحَ الِاسْتِنْتَاجِ بِالمُقَارَنَةِ الخُطْوِيَّةِ قَبْلَ إِرْسَالِ التَّشْخِيصِ.',
      en: 'Well done! All reactions have developed. In Indole, distinguish the positive cherry-red ring from the negative yellow layer. In TSI, remember that a black FeS butt still scores as acid (A), never alkaline (K). Follow the step-by-step elimination key before submitting your identification.',
    },
  },
  verdict_imvic_pass: {
    id: 'verdict_imvic_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ التَّلْقِيحَ العَقِيمَ وَإِضَافَةَ الكَوَاشِفِ بِالتَّرْتِيبِ الصَّحِيحِ وَقِرَاءَةَ التَّفَاعُلَاتِ الكِيمْيَائِيَّةِ الحَيَوِيَّةِ وَتَشْخِيصَ العُزْلَةِ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Well done! You completed aseptic inoculation, proper reagent sequencing, biochemical reading, and accurate Enterobacteriaceae identification.',
    },
  },
  verdict_imvic_fail: {
    id: 'verdict_imvic_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعِ الأَلْوَانَ المُكَبَّرَةَ، وَلَا سِيَّمَا حَلْقَةَ الإِنْدُولِ الحَمْرَاءَ مُقَابِلَ الصَّفْرَاءِ وَقَاعِدَةَ القَعْرِ الأَسْوَدِ الحَمْضِيِّ، ثُمَّ طَابِقْ نَمَطَكَ مَعَ مِفْتَاحِ الِاسْتِنْتَاجِ وَأَعِدِ الِاخْتِبَارَ.',
      en: 'Review your magnified tube colors—especially the red vs. yellow Indole layer and the black FeS acid-butt rule—then re-check the elimination key and retry.',
    },
  },
  'zn-vial': {
    id: 'zn-vial',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ الحَلَقَةَ العَقِيمَةَ وَاغْمِسْهَا دَاخِلَ عُبْوَةِ البَلْغَمِ لِالْتِقَاطِ جُزْءٍ قَيْحِيٍّ مُخَاطِيٍّ مُنَاسِبٍ لِتَحْضِيرِ المَسْحَةِ السَّرِيرِيَّةِ.',
      en: 'Drag the sterile applicator loop into the clinical sputum vial to collect a mucopurulent portion for smear preparation.',
    },
  },
  'zn-slide': {
    id: 'zn-slide',
    category: 'spotlight',
    text: {
      ar: 'افْرِدِ العَيِّنَةَ بِحَرَكَةٍ بَيْضَاوِيَّةٍ مُتَجَانِسَةٍ عَلَى الشَّرِيحَةِ الزُّجَاجِيَّةِ، ثُمَّ أَمْسِكْهَا بِالمِلْقَطِ المَعْدِنِيِّ لِلتَّثْبِيتِ الحَرَارِيِّ.',
      en: 'Spread the specimen in an even oval smear on the glass slide, then pick up the slide with forceps for flame fixation.',
    },
  },
  'zn-burner': {
    id: 'zn-burner',
    category: 'spotlight',
    text: {
      ar: 'اضْغَطْ عَلَى صِمَامِ مَوْقِدِ بِنْزِنَ لِإِشْعَالِ اللَّهَبِ، ثُمَّ مَرِّرِ الشَّرِيحَةَ بِسَلَاسَةٍ ثَلَاثَ مَرَّاتٍ دُونَ إِبْقَائِهَا سَاكِنَةً لِتَفَادِي الِاحْتِرَاقِ.',
      en: 'Tap the Bunsen burner valve to ignite the flame, then pass the slide smoothly three times without pausing to avoid scorching.',
    },
  },
  'zn-labpad': {
    id: 'zn-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِّرَةِ المَرْجِعِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ آلِيَّةِ أَحْمَاضِ المِيكُولِيكِ وَقَاعِدَةِ التَّبْخِيرِ اللَّطِيفِ وَمِقْيَاسِ التَّصْنِيفِ العَالَمِيِّ.',
      en: 'Open LabPad anytime to review mycolic acid chemistry, gentle steaming temperature rules, and the official WHO smear grading table.',
    },
  },
  welcome_ziehl_neelsen: {
    id: 'welcome_ziehl_neelsen',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ صَبْغَةِ تْسِيلَ نِيلْسِنَ لِلْعُصَيَّاتِ المُقَاوِمَةِ لِلْحَمْضِ. ابْدَأْ بِالْتِقَاطِ عَيِّنَةِ البَلْغَمِ وَفَرْدِ المَسْحَةِ وَتَثْبِيتِهَا بِاللَّهَبِ.',
      en: 'Welcome to the Ziehl-Neelsen Acid-Fast Staining lab. Begin by collecting the sputum sample, spreading an oval smear, and heat-fixing over the flame.',
    },
  },
  step_zn_fixed: {
    id: 'step_zn_fixed',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ تَحْضِيرُ المَسْحَةِ وَتَثْبِيتُهَا الحَرَارِيُّ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى مَرْحَلَةِ التَّلْوِينِ السَّاخِنِ بِصَبْغَةِ كَارْبُولَ فُوكْسِينَ.',
      en: 'Great work! Smear preparation and flame fixation are complete. Proceed now to hot Carbol Fuchsin steaming and Acid-Alcohol decolorization.',
    },
  },
  step_zn_stained: {
    id: 'step_zn_stained',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. اكْتَمَلَ التَّلْوِينُ السَّاخِنُ وَإِزَالَةُ اللَّوْنِ وَالتَّلْوِينُ المُضَادُّ. ضَعْ قَطْرَةَ زَيْتِ الغَمْرِ وَافْحَصِ الشَّرِيحَةَ بِالعَدَسَةِ الزَّيْتِيَّةِ.',
      en: 'Well done! Hot staining, Acid-Alcohol decolorization, and Methylene Blue counterstaining are complete. Apply immersion oil and inspect under the 100x oil objective.',
    },
  },
  verdict_zn_pass: {
    id: 'verdict_zn_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ التَّلْوِينَ السَّاخِنَ دُونَ غَلَيَانٍ وَفَحَصْتَ الحُقُولَ الزَّيْتِيَّةَ وَأَصْدَرْتَ التَّصْنِيفَ المَرْجِعِيَّ لِلْعُصَيَّاتِ المُقَاوِمَةِ لِلْحَمْضِ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Excellent work! You executed gentle hot staining without boiling, inspected the oil-immersion fields, and issued the exact WHO Acid-Fast Bacilli smear grade.',
    },
  },
  verdict_zn_fail: {
    id: 'verdict_zn_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ مَلَاحَظَاتِ التَّبْخِيرِ اللَّطِيفِ وَزَمَنَ إِزَالَةِ اللَّوْنِ وَجَدْوَلَ تَصْنِيفِ العُصَيَّاتِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الفَحْصَ بِدِقَّةٍ.',
      en: 'Review the gentle steaming, decolorization timing, and WHO smear grading notes in the scientific report, then retry the assay carefully.',
    },
  },
  'gpt-vial': {
    id: 'gpt-vial',
    category: 'spotlight',
    text: {
      ar: 'قَارُورَةُ اللِّقَاحِ المِعْيَارِيِّ تَحْتَوِي عَلَى أَقَلَّ مِنْ مِئَةِ وَحْدَةٍ مُكَوِّنَةٍ لِلْمُسْتَعْمَرَاتِ فِي كُلِّ عُشْرِ مِلِّيلِتْرٍ. اسْحَبْ مِنْهَا بِقُمْعٍ مُعَقَّمٍ جَدِيدٍ.',
      en: 'This standardized ATCC inoculum vial delivers at most 100 CFU per 0.1 mL. Aspirate using a fresh sterile tip for each plate.',
    },
  },
  'gpt-pipette': {
    id: 'gpt-pipette',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المَاصَّةَ الدَّقِيقَةَ إِلَى صُنْدُوقِ الأَقْمَاعِ المُعَقَّمَةِ، ثُمَّ اسْحَبِ اللِّقَاحَ وَقَطِّرْهُ عَلَى الدُّفْعَةِ الجَدِيدَةِ وَالدُّفْعَةِ المَرْجِعِيَّةِ دُونَ لَمْسِ الشَّاهِدِ السَّالِبِ.',
      en: 'Drag the 100 microliter pipette to the sterile tip box, aspirate 0.1 mL, dispense onto Test and Control batches without touching Negative Control, and eject the used tip.',
    },
  },
  'gpt-spreader': {
    id: 'gpt-spreader',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ النَّاشِرَ المُعَقَّمَ وَحَرِّكْهُ بِدَائِرَةٍ مُتَجَانِسَةٍ فَوْقَ سَطْحِ الآغَارِ حَتَّى يَنْتَشِرَ اللِّقَاحُ تَمَامًا، ثُمَّ بَدِّلْهُ بِنَاشِرٍ جَدِيدٍ لِلطَّبَقِ الثَّانِي.',
      en: 'Sweep the sterile L-shaped spreader in circles across the agar until uniformly distributed, then switch to a fresh sterile spreader for the second plate.',
    },
  },
  'gpt-labpad': {
    id: 'gpt-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ الْمِفَكِّرَةِ الْمَرْجِعِيَّةِ فِي أَيِّ وَقْتٍ، لِمُرَاجَعَةِ السُّلَالَاتِ الدُّسْتُورِيَّةِ، وَشَرْطِ اللِّقَاحِ الْمُنْخَفِضِ، وَمُعَادَلَةِ نِسْبَةِ الِاسْتِرْدَادِ.',
      en: 'Open LabPad anytime to check official USP 61 ATCC challenge strains, the 100 CFU maximum inoculum rule, and the 50 to 200 percent recovery criteria.',
    },
  },
  welcome_gpt_usp61: {
    id: 'welcome_gpt_usp61',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ اخْتِبَارِ إِنْمَاءِ الأَوْسَاطِ الغِذَائِيَّةِ. اخْتَرِ المَسَارَ الدُّسْتُورِيَّ ثُمَّ لَقِّحْ وَانْشُرْ وَاحْضُنِ الأَطْبَاقَ الثَّلَاثَةَ بِدِقَّةٍ عَقِيمَةٍ.',
      en: 'Welcome to the Growth Promotion Test lab per USP 61 and ISO 11133. Choose a bacterial TSA or fungal SDA track, then inoculate, spread, and incubate all three plates.',
    },
  },
  step_gpt_incubated: {
    id: 'step_gpt_incubated',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ حَضْنُ الأَطْبَاقِ الثَّلَاثَةِ وَظَهَرَتِ المُسْتَعْمَرَاتُ المُمَيَّزَةُ. انْتَقِلِ الآنَ إِلَى عَدَّادِ كِيبِيكَ المُكَبَّرِ لِعَدِّ المُسْتَعْمَرَاتِ وَفَحْصِ الشَّاهِدِ السَّالِبِ.',
      en: 'Great work! Incubation of all three plates is complete. Open the magnified dark-field Quebec Colony Counter to count colonies and verify the Negative Control.',
    },
  },
  step_gpt_counted: {
    id: 'step_gpt_counted',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. تَمَّ تَثْبِيتُ عَدَدِ المُسْتَعْمَرَاتِ لِلدُّفْعَةِ الجَدِيدَةِ وَالمَرْجِعِيَّةِ وَالتَّحَقُّقُ مِنَ الشَّاهِدِ السَّالِبِ. احْسُبِ الآنَ نِسْبَةَ الِاسْتِرْدَادِ وَأَصْدِرْ قَرَارَ الإِفْرَاجِ.',
      en: 'Excellent! Test Batch, Control Batch, and Negative Control readings are confirmed. Calculate the percent recovery ratio and issue your QC batch disposition.',
    },
  },
  verdict_gpt_pass: {
    id: 'verdict_gpt_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ اخْتِبَارَ إِنْمَاءِ الأَوْسَاطِ الغِذَائِيَّةِ وَحَسَبْتَ نِسْبَةَ الِاسْتِرْدَادِ وَأَصْدَرْتَ قَرَارَ مُرَاقَبَةِ الجَوْدَةِ الدَّوَائِيَّةِ بِدِقَّةٍ كَامِلَةٍ.',
      en: 'Well done! You completed the USP 61 Growth Promotion Test, calculated the recovery ratio accurately, and issued the right pharmaceutical QC batch decision.',
    },
  },
  verdict_gpt_fail: {
    id: 'verdict_gpt_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ نَتَائِجَ عَدِّ المُسْتَعْمَرَاتِ وَمُعَادَلَةَ نِسْبَةِ الِاسْتِرْدَادِ وَحَالَةَ الشَّاهِدِ السَّالِبِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الِاخْتِبَارَ بِدِقَّةٍ.',
      en: 'Review your colony counts, percent recovery formula, and negative control sterility check in the debrief report, then retry the batch qualification.',
    },
  },
  // ==================== ANTIMICROBIAL EFFECTIVENESS TESTING (USP <51>) ====================
  'aet-vials': {
    id: 'aet-vials',
    category: 'spotlight',
    text: {
      ar: 'قَوَارِيرُ التَّحَدِّي المَرْجِعِيَّةُ تَحْتَوِي عَلَى مِئَةِ مِلْيُونِ وَحْدَةٍ مُكَوِّنَةٍ لِلْمُسْتَعْمَرَاتِ فِي المِلِّيلِتْرِ. اسْحَبْ عُشْرَ مِلِّيلِتْرٍ فَقَطْ لِتَحْقِيقِ قَاعِدَةِ وَاحِدٍ بِالمِئَةِ.',
      en: 'These standardized ATCC challenge vials hold one hundred million CFU per milliliter. Aspirate zero point one milliliter to stay within the one percent inoculum volume rule.',
    },
  },
  'aet-pipette': {
    id: 'aet-pipette',
    category: 'spotlight',
    text: {
      ar: 'رَكِّبْ قُمْعًا مُعَقَّمًا جَدِيدًا لِكُلِّ سُلَالَةٍ لِمَنْعِ التَّلَوُّثِ المُتَبَادَلِ، ثُمَّ تَخَلَّصْ مِنَ القُمْعِ المُسْتَعْمَلِ وَرُجَّ كُلَّ عُبْوَةٍ أُفُقِيًّا حَتَّى تَتَجَانَسَ تَمَامًا.',
      en: 'Mount a fresh sterile tip for each challenge organism to avoid cross-contamination, eject the used tip, and shake each bottle horizontally until fully homogenized.',
    },
  },
  'aet-neutralizer': {
    id: 'aet-neutralizer',
    category: 'spotlight',
    text: {
      ar: 'فِي كُلِّ يَوْمِ فَحْصٍ، فَرِّغِ العَيِّنَةَ فِي مَرَقِ دِي إِي المُعَادِلِ أَوَّلًا وَحَرِّكْهُ دَائِرِيًّا لِإِيقَافِ مَفْعُولِ المَادَّةِ الحَافِظَةِ قَبْلَ الزَّرْعِ عَلَى الآغَارِ.',
      en: 'On every sampling day, dispense the product aliquot into D/E Neutralizing Broth first and swirl thoroughly to inactivate the preservative before plating onto agar.',
    },
  },
  'aet-labpad': {
    id: 'aet-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِّرَةِ المَرْجِعِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ السُّلَالَاتِ الخَمْسِ وَمَعَايِيرِ الفِئَتَيْنِ الأُولَى وَالثَّالِثَةِ وَمُعَادَلَةِ الِاخْتِزَالِ اللُّوغَارِيتْمِيِّ.',
      en: 'Open LabPad anytime to review all five official ATCC strains, Category One and Three criteria, Log reduction math, and the No Increase rule.',
    },
  },
  welcome_aet_usp51: {
    id: 'welcome_aet_usp51',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ اخْتِبَارِ فَعَّالِيَّةِ المَوَادِّ الحَافِظَةِ الدَّوَائِيَّةِ وَفْقَ الدُّسْتُورِ الأَمْرِيكِيِّ. اخْتَرْ فِئَةَ المُسْتَحْضَرِ الدَّوَائِيِّ لِتَبْدَأَ تَحَدِّي ثَمَانِيَةٍ وَعِشْرِينَ يَوْمًا.',
      en: 'Welcome to the Antimicrobial Effectiveness Testing lab per USP chapter 51. Select a pharmaceutical product category to begin your twenty-eight-day preservative challenge.',
    },
  },
  aet_scene1_start: {
    id: 'aet_scene1_start',
    category: 'step-complete',
    text: {
      ar: 'افْتَحْ غِطَاءَ كُلِّ عُبْوَةٍ بِسَحْبِهِ لِلأَعْلَى، ثُمَّ لَقِّحْ عُبْوَتَيِ المُسْتَحْضَرِ بِعُشْرِ مِلِّيلِتْرٍ بِأَقْمَاعٍ مُعَقَّمَةٍ مُنْفَصِلَةٍ، وَرُجَّ كُلَّ عُبْوَةٍ أُفُقِيًّا لِلْمُجَانَسَةِ الكَامِلَةِ.',
      en: 'Swipe each bottle cap upward to uncap, inoculate both twenty-milliliter bottles with one hundred microliters using separate sterile tips, and shake horizontally to homogenize.',
    },
  },
  aet_scene2_neutralize: {
    id: 'aet_scene2_neutralize',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ التَّلْقِيحُ وَالمُجَانَسَةُ. نَفِّذِ الآنَ المُعَادَلَةَ الإِلْزَامِيَّةَ فِي مَرَقِ دِي إِي، ثُمَّ افْرِدِ العَيِّنَةَ عَلَى الآغَارِ بِالفَارِدَةِ المُعَقَّمَةِ، وَأَدِرْ قُرْصَ الحَاضِنَةِ الدَّوَّارَ لِثَمَانِيَةٍ وَعِشْرِينَ يَوْمًا.',
      en: 'Great work! Now neutralize each sample in D/E Broth first, sweep the agar plate with the sterile L-spreader, and rotate the twenty-eight-day incubator dial clockwise through all four timepoints.',
    },
  },
  aet_carryover_warning: {
    id: 'aet_carryover_warning',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ دُسْتُورِيٌّ مُهِمٌّ. لَا تَزْرَعِ المُسْتَحْضَرَ مُبَاشَرَةً عَلَى الآغَارِ قَبْلَ مُعَادَلَةِ المَادَّةِ الحَافِظَةِ فِي مَرَقِ دِي إِي، لِئَلَّا تَحْدُثَ نَتِيجَةٌ سَلْبِيَّةٌ كَاذِبَةٌ.',
      en: 'Compendial warning! Never plate unneutralized product directly onto agar, or residual preservative carryover will cause a false-negative count. Transfer to D/E Neutralizing Broth first.',
    },
  },
  aet_scene3_verdict: {
    id: 'aet_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. اكْتَمَلَتْ جَمِيعُ نِقَاطِ السَّحْبِ لِثَمَانِيَةٍ وَعِشْرِينَ يَوْمًا. احْسُبِ الِاخْتِزَالَ اللُّوغَارِيتْمِيَّ وَتَحَقَّقْ مِنْ شَرْطِ عَدَمِ الزِّيَادَةِ لِإِصْدَارِ قَرَارِ الجَوْدَةِ.',
      en: 'Excellent! All twenty-eight-day sampling points are complete. Compute the Day fourteen Log reduction and verify the No Increase criterion to issue your USP 51 verdict.',
    },
  },
  verdict_aet_pass: {
    id: 'verdict_aet_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ اخْتِبَارَ فَعَّالِيَّةِ الْمَوَادِّ الْحَافِظَةِ، وَالْمُعَادَلَةَ الدُّسْتُورِيَّةَ، وَحِسَابَ الِاخْتِزَالِ اللُّوغَارِيتْمِيِّ، وَقَرَارَ الْجَوْدَةِ الدَّوَائِيَّةِ بِدِقَّةٍ عَالِيَةٍ.',
      en: 'Well done! You completed the USP 51 Antimicrobial Effectiveness Test, mandatory preservative neutralization, Log reduction math, and the accurate QC verdict.',
    },
  },
  verdict_aet_fail: {
    id: 'verdict_aet_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ حِسَابَ الِاخْتِزَالِ اللُّوغَارِيتْمِيِّ وَقَاعِدَةَ عَدَمِ الزِّيَادَةِ وَمُلَاحَظَاتِ المُعَادَلَةِ وَالتَّعْقِيمِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الِاخْتِبَارَ بِدِقَّةٍ.',
      en: 'Review your Log reduction math, No Increase check, and preservative neutralization notes in the scientific debrief, then retry the challenge assay.',
    },
  },
  // ==================== MPN COLIFORM DETECTION (ISO 4831 / FDA BAM / APHA 9221) ====================
  'mpn-rack': {
    id: 'mpn-rack',
    category: 'spotlight',
    text: {
      ar: 'يَضُمُّ هَذَا الحَامِلُ تِسْعَ أَنَابِيبَ تَخْمِيرٍ بِمَرَقِ إِلْ إِسْ تِي وَبِدَاخِلِ كُلٍّ مِنْهَا أُنْبُوبُ دِرْهَامٍ مَقْلُوبٌ. اطْرُدِ الفُقَاعَةَ الهَوَائِيَّةَ المُسْبَقَةَ قَبْلَ التَّلْقِيحِ لِتَفَادِي النَّتِيجَةِ الكَاذِبَةِ.',
      en: 'This three-by-three rack holds nine LST fermentation tubes with inverted Durham tubes inside. Expel the pre-existing trapped air bubble before inoculation to prevent a false-positive reading.',
    },
  },
  'mpn-pipette': {
    id: 'mpn-pipette',
    category: 'spotlight',
    text: {
      ar: 'رَكِّبْ قُمْعًا مُعَقَّمًا جَدِيدًا لِكُلِّ مَجْمُوعَةِ تَخْفِيفٍ، وَفَرِّغْ عَشَرَةَ مِلِّيلِتْرَاتٍ فِي المَرَقِ مُضَاعَفِ القُوَّةِ فَقَطْ، ثُمَّ تَخَلَّصْ مِنَ القُمْعِ قَبْلَ الِانْتِقَالِ لِلْمَجْمُوعَةِ التَّالِيَةِ.',
      en: 'Mount a fresh sterile tip for each dilution set, dispense ten milliliter water aliquots into double-strength LST broth only, and eject the tip between sets to prevent carryover.',
    },
  },
  'mpn-bglb': {
    id: 'mpn-bglb',
    category: 'spotlight',
    text: {
      ar: 'عَقِّمِ العُرْوَةَ المَعْدِنِيَّةَ فِي لَهَبِ مَوْقِدِ بِنْزِنَ حَتَّى تَحْمَرَّ تَمَامًا، ثُمَّ بَرِّدْهَا قَلِيلًا وَانْقُلِ الأَنَابِيبَ المُوجَبَةَ لِلْغَازِ إِلَى مَرَقِ بِي جِي إِلْ بِي الأَخْضَرِ لِلتَّأْكِيدِ الدَّقِيقِ.',
      en: 'Flame the metal inoculating loop red-hot in the Bunsen burner, let it cool briefly, and transfer every gas-positive LST tube into emerald-green BGLB two percent broth for confirmation.',
    },
  },
  'mpn-labpad': {
    id: 'mpn-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِّرَةِ المَرْجِعِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ مَرَاحِلِ الفَحْصِ الِاحْتِمَالِيِّ وَالتَّأْكِيدِيِّ وَقَوَاعِدِ أُنْبُوبِ دِرْهَامٍ وَسِجِلِّ الأَنَابِيبِ التِّسْعِ.',
      en: 'Open LabPad anytime to review the presumptive, confirmed, and completed EC broth phases, Durham gas rules, dilution math, and your live nine-tube log.',
    },
  },
  welcome_mpn_coliform: {
    id: 'welcome_mpn_coliform',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ كَشْفِ القُولُونِيَّاتِ بِطَرِيقَةِ العَدَدِ الأَكْثَرِ احْتِمَالًا وَفْقَ المَعَايِيرِ الدَّوْلِيَّةِ. اخْتَرْ مَسَارَ مِيَاهِ الشُّرْبِ أَوِ الحَلِيبِ المُبَسْتَرِ لِتَبْدَأَ الِاخْتِبَارَ.',
      en: 'Welcome to the Most Probable Number Coliform Detection lab. Select either the Drinking Water or Pasteurized Milk track to begin your three-by-three serial dilution assay.',
    },
  },
  mpn_scene1_start: {
    id: 'mpn_scene1_start',
    category: 'step-complete',
    text: {
      ar: 'ابْدَأْ بِفَحْصِ أَنَابِيبِ دِرْهَامٍ وَاطْرُدِ الفُقَاعَةَ العَالِقَةَ، ثُمَّ لَقِّحْ مَجْمُوعَاتِ التَّخْفِيفِ الثَّلَاثِ بِأَقْمَاعٍ مُعَقَّمَةٍ مُنْفَصِلَةٍ وَاحْضِنِ الحَامِلَ عِنْدَ خَمْسٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Start by expelling the trapped Durham air bubble, then inoculate all three dilution sets with fresh sterile tips and move the rack into the thirty-five degree Celsius incubator.',
    },
  },
  mpn_bubble_warning: {
    id: 'mpn_bubble_warning',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ مَخْبَرِيٌّ مُهِمٌّ. لَقَّحْتَ أُنْبُوبًا تَبْقَى بِدَاخِلِهِ فُقَاعَةُ هَوَاءٍ مُسْبَقَةٌ فِي أُنْبُوبِ دِرْهَامٍ، وَقَدْ يُؤَدِّي ذَلِكَ إِلَى قِرَاءَةِ غَازٍ مُوجَبَةٍ كَاذِبَةٍ بَعْدَ التَّحْضِينِ.',
      en: 'Laboratory warning! You inoculated a tube that still contained a pre-existing trapped air bubble inside the Durham tube, which can cause a false-positive gas reading.',
    },
  },
  mpn_scene2_confirm: {
    id: 'mpn_scene2_confirm',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. انْقُرْ عَلَى كُلِّ أُنْبُوبٍ لِفَحْصِ عُكَارَةِ المَرَقِ وَفُقَاعَةِ الغَازِ بِعَدَسَةِ التَّكْبِيرِ، ثُمَّ لَهِّبِ العُرْوَةَ وَأَكِّدِ الأَنَابِيبَ المُوجَبَةَ فِي مَرَقِ بِي جِي إِلْ بِي الأَخْضَرِ.',
      en: 'Well done! Tap each incubated tube to inspect turbidity and Durham gas under the magnifier lens, then flame your loop and transfer gas-positive tubes into selective emerald BGLB broth.',
    },
  },
  mpn_scene3_verdict: {
    id: 'mpn_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. اكْتَمَلَ التَّأْكِيدُ المِيكْرُوبِيُّ وَثَبَّطَ الوَسَطُ الأَخْضَرُ الغَازَ الكَاذِبَ. أَدْخِلِ الرَّمْزَ الثُّلَاثِيَّ المُؤَكَّدَ وَاسْتَخْرِجْ دَلِيلَ العَدَدِ الأَكْثَرِ احْتِمَالًا وَقَرَارَ الجَوْدَةِ.',
      en: 'Excellent! Confirmation is complete and the selective green broth suppressed the false-positive tube. Enter your confirmed three-digit code, read the official MPN index, and issue your QC verdict.',
    },
  },
  verdict_mpn_pass: {
    id: 'verdict_mpn_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ اخْتِبَارَ العَدَدِ الأَكْثَرِ احْتِمَالًا لِلْقُولُونِيَّاتِ وَتَأْكِيدَ بِي جِي إِلْ بِي وَاسْتِخْرَاجَ الجَدْوَلِ الإِحْصَائِيِّ وَقَرَارَ مُرَاقَبَةِ الجَوْدَةِ بِدِقَّةٍ مِهَنِيَّةٍ عَالِيَةٍ.',
      en: 'Well done! You completed the three-by-three MPN coliform assay, BGLB two percent confirmation, official statistical table lookup, and accurate QC compliance verdict.',
    },
  },
  verdict_mpn_fail: {
    id: 'verdict_mpn_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعِ الرَّمْزَ الثُّلَاثِيَّ المُؤَكَّدَ مِنْ أَنَابِيبِ بِي جِي إِلْ بِي فَقَطْ وَقَاعِدَةَ فُقَاعَةِ دِرْهَامٍ وَحُدُودَ المُوَاصَفَةِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الِاخْتِبَارَ بِدِقَّةٍ.',
      en: 'Review your confirmed BGLB three-digit count, Durham bubble precautions, and compliance threshold in the scientific debrief, then retry the MPN assay.',
    },
  },
  'sh-template': {
    id: 'sh-template',
    category: 'spotlight',
    text: {
      ar: 'ثَبِّتْ إِطَارَ التَّحْدِيدِ المُعَقَّمَ ذَا المِسَاحَةِ القِيَاسِيَّةِ مِئَةِ سَنْتِيمِتْرٍ مُرَبَّعٍ عَلَى سَطْحِ الفُولَاذِ قَبْلَ البَدْءِ بِالمَسْحِ وَفْقَ المِعْيَارِ الدَّوْلِيِّ.',
      en: 'Seat the sterile ten-by-ten centimeter delimiting template flat onto the stainless-steel production surface before swabbing per ISO 18593.',
    },
  },
  'sh-swab': {
    id: 'sh-swab',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المَسْحَةَ المُعَقَّمَةَ مِنْ غِلَافِهَا وَامْسَحْ دَاخِلَ الإِطَارِ بِثَلَاثَةِ اتِّجَاهَاتٍ مُتَقَاطِعَةٍ، أُفُقِيًّا ثُمَّ عَمُودِيًّا ثُمَّ قُطْرِيًّا مَعَ تَدْوِيرِ الرَّأْسِ دُونَ خُرُوجٍ عَنِ الحُدُودِ.',
      en: 'Pull the sterile swab out of its sleeve and scrub inside the frame horizontally, vertically, and diagonally while rotating the tip without crossing the border.',
    },
  },
  'sh-assay': {
    id: 'sh-assay',
    category: 'spotlight',
    text: {
      ar: 'اكْسِرْ صِمَامَ الكَاشِفِ العَنْبَرِيِّ وَاعْصِرْهُ وَرُجَّ الأُنْبُوبَ لِقِيَاسِ التَّوَهُّجِ الحَيَوِيِّ، أَوْ عَادِلِ بَقَايَا المُطَهِّرَاتِ فِي مَرَقِ التَّعَادُلِ قَبْلَ الزَّرْعِ عَلَى الآغَارِ.',
      en: 'Snap the amber bioluminescence valve, squeeze and shake to measure relative light units, or elute into neutralizing broth before spread plating.',
    },
  },
  'sh-labpad': {
    id: 'sh-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِرَةِ المَخْبَرِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ حُدُودِ خُطُوطِ الإِنْتَاجِ الدَّوَائِيَّةِ وَالغِذَائِيَّةِ وَمُعَادَلَاتِ الحِسَابِ وَسِجِلِّ الفَحْصِ الحَيِّ.',
      en: 'Open LabPad anytime to inspect Pharmaceutical GMP and Food HACCP limits, ISO 18593 equations, neutralizer science, and your live assay log.',
    },
  },
  welcome_surface_hygiene: {
    id: 'welcome_surface_hygiene',
    category: 'welcome',
    text: {
      ar: 'أَهْلًا بِكَ فِي مُخْتَبَرِ فَحْصِ نَظَافَةِ أَسْطُحِ خُطُوطِ الإِنْتَاجِ. اخْتَرْ قِطَاعَ التَّصْنِيعِ الدَّوَائِيِّ أَوِ الغِذَائِيِّ وَطَرِيقَةَ التَّحَقُّقِ السَّرِيعِ أَوِ الزَّرْعِ المِيكْرُوبِيِّ لِلْبَدْءِ.',
      en: 'Welcome to Production Line Surface Hygiene Swabbing. Choose Pharmaceutical GMP or Food and Dairy HACCP, then pick Instant ATP Bioluminescence or ISO 18593 Culture to begin.',
    },
  },
  sh_scene1_start: {
    id: 'sh_scene1_start',
    category: 'step-complete',
    text: {
      ar: 'ابْدَأْ بِسَحْبِ إِطَارِ التَّحْدِيدِ المُعَقَّمِ وَتَثْبِيتِهِ عَلَى سَطْحِ الفُولَاذِ، ثُمَّ نَفِّذِ المَسْحَ الثُّلَاثِيَّ المُتَقَاطِعَ أُفُقِيًّا وَعَمُودِيًّا وَقُطْرِيًّا دَاخِلَ المُرَبَّعِ.',
      en: 'Start by dragging the sterile ten-by-ten centimeter template onto the stainless steel, then perform three cross-hatch passes horizontally, vertically, and diagonally.',
    },
  },
  sh_scene2_atp: {
    id: 'sh_scene2_atp',
    category: 'step-complete',
    text: {
      ar: 'أَعِدِ المَسْحَةَ إِلَى الأُنْبُوبِ، وَاثْنِ صِمَامَ لُوسِيفِيرِينَ جَانِبِيًّا حَتَّى يَنْكَسِرَ، ثُمَّ اعْصِرِ الكَاشِفَ وَرُجَّ الأُنْبُوبَ وَأَدْخِلْهُ فِي جِهَازِ القِيَاسِ الضَّوْئِيِّ.',
      en: 'Reinsert the swab into its tube, bend the amber snap-valve sideways to break it, squeeze the reagent down, shake for five seconds, and insert into the handheld luminometer.',
    },
  },
  sh_scene2_culture: {
    id: 'sh_scene2_culture',
    category: 'step-complete',
    text: {
      ar: 'أَدْخِلِ المَسْحَةَ فِي عَشَرَةِ مِلِّلِتْرَاتٍ مِنْ مَرَقِ التَّعَادُلِ وَرُجَّهَا لِإِبْطَالِ بَقَايَا المُطَهِّرَاتِ، ثُمَّ ازْرَعْ مِلِّلِتْرًا وَاحِدًا بِالنَّاشِرِ المُعَقَّمِ وَاحْضِنِ الطَّبَقَ.',
      en: 'Elute the swab in ten milliliters of neutralizing broth and shake to inactivate residual sanitizers, then spread one milliliter onto agar and incubate at thirty degrees Celsius.',
    },
  },
  sh_scene3_verdict: {
    id: 'sh_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. قَارِنِ القِرَاءَةَ المُسَجَّلَةَ بِحُدُودِ المُواصَفَةِ المُعْتَمَدَةِ لِخَطِّ الإِنْتَاجِ، ثُمَّ أَصْدِرْ قَرَارَ الإِفْرَاجِ أَوِ التَّحْذِيرِ أَوْ إِيقَافِ الخَطِّ وَإِعَادَةِ التَّنْظِيفِ.',
      en: 'Excellent. Compare your measured readout against the production line specification limits, then issue your CAPA decision to release, re-test, or hold and re-clean.',
    },
  },
  verdict_surface_hygiene_pass: {
    id: 'verdict_surface_hygiene_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ بُرُوتُوكُولَ فَحْصِ نَظَافَةِ الأَسْطُحِ وَقَرَارَ الإِفْرَاجِ عَنْ خَطِّ الإِنْتَاجِ بِدِقَّةٍ مِهَنِيَّةٍ عَالِيَةٍ مُطَابِقَةٍ لِلْمَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Well done. You executed the surface hygiene verification protocol and issued an accurate production-line CAPA decision in full compliance with ISO 18593, GMP, and HACCP standards.',
    },
  },
  verdict_surface_hygiene_fail: {
    id: 'verdict_surface_hygiene_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ حُدُودَ قَبُولِ القِطَاعِ وَمُعَادَلَةَ حِسَابِ الوَحَدَاتِ المُكَوِّنَةِ لِلْمُسْتَعْمَرَاتِ وَتَثْبِيتَ إِطَارِ التَّحْدِيدِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ المُحَاوَلَةَ بِدِقَّةٍ.',
      en: 'Review the industry acceptance limits, surface CFU dilution formula, and aseptic swabbing precautions in the scientific debrief, then try again.',
    },
  },
  // ==================== SALMONELLA DETECTION (ISO 6579-1 / USP <62>) ====================
  'sal-bpw': {
    id: 'sal-bpw',
    category: 'spotlight',
    text: {
      ar: 'ضَعْ كِيسَ مَاءِ البِبْتُونِ المُتَعَادِلِ عَلَى كَفَّةِ المِيزَانِ وَصَفِّرْهُ، ثُمَّ زِنْ خَمْسَةً وَعِشْرِينَ غَرَامًا مِنَ العَيِّنَةِ وَجَانِسْهَا قَبْلَ الحَضْنِ عِنْدَ سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Place the 225 milliliter Buffered Peptone Water bag onto the balance, press TARE, weigh 25.0 grams of sample with the sterile scoop, homogenize, and incubate at 37 degrees Celsius.',
    },
  },
  'sal-selective': {
    id: 'sal-selective',
    category: 'spotlight',
    text: {
      ar: 'انْقُلْ عُشْرَ مِلِّلِتْرٍ فَقَطْ إِلَى الوَسَطِ الأَزْرَقِ لِيُحْضَنَ عِنْدَ وَاحِدٍ وَأَرْبَعِينَ وَنِصْفِ دَرَجَةٍ مِئَوِيَّةٍ، وَانْقُلْ مِلِّلِتْرًا وَاحِدًا إِلَى الوَسَطِ الثَّانِي مَعَ تَحْرِيكِ رَاسِبِ كَرْبُونَاتِ الكَالْسِيُومِ قَبْلَ حَضْنِهِ عِنْدَ سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Transfer strictly 0.1 milliliter into cobalt-blue RVS for 41.5 degrees Celsius incubation, and 1.0 milliliter into MKTTn after swirling the white calcium carbonate sediment for 37 degrees Celsius incubation.',
    },
  },
  'sal-xld': {
    id: 'sal-xld',
    category: 'spotlight',
    text: {
      ar: 'عَقِّمِ العُرْوَةَ بِاللَّهَبِ حَتَّى الِاحْمِرَارِ وَبَرِّدْهَا، ثُمَّ خَطِّطْ طَبَقَ آغَارِ إِكْسْ إِلْ دِي وَافْحَصِ المُسْتَعْمَرَاتِ بِالعَدَسَةِ المُكَبِّرَةِ وَشَغِّلْ شَرِيطَ التَّأْكِيدِ لِاسْتِبْعَادِ بَكْتِيرْيَا البْرُوتِيُوسَ.',
      en: 'Flame the inoculating loop red-hot and cool it, streak coral-red XLD Agar in four quadrants, inspect colonies under the magnified lens, and run the confirmation strip to exclude Proteus.',
    },
  },
  'sal-labpad': {
    id: 'sal-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِرَةِ المَخْبَرِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ كِيمْيَاءِ وَسَطِ العَزْلِ وَأَهَمِّيَّةِ الإِثْرَاءِ المُزْدَوَجِ وَجَدْوَلِ التَّفْرِيقِ الكِيمْيَائِيِّ الحَيَوِيِّ.',
      en: 'Open LabPad anytime to inspect XLD Agar chemistry, dual RVS and MKTTn enrichment rationale, and the biochemical differentiation table.',
    },
  },
  welcome_salmonella_iso6579: {
    id: 'welcome_salmonella_iso6579',
    category: 'welcome',
    text: {
      ar: 'أَهْلًا بِكَ فِي مُخْتَبَرِ الكَشْفِ عَنْ بَكْتِيرْيَا السَّالْمُونِيلَا وَفْقَ المِعْيَارِ الدَّوْلِيِّ. اخْتَرِ المَصْفُوفَةَ الغِذَائِيَّةَ لِتَبْدَأَ بُرُوتُوكُولَ الصِّفْرِ تَسَامُحٍ فِي خَمْسَةٍ وَعِشْرِينَ غَرَامًا.',
      en: 'Welcome to the Salmonella detection laboratory aligned with ISO 6579-1 and USP 62. Select your food matrix to begin the zero-tolerance Absent in 25 grams protocol.',
    },
  },
  sal_scene1_bpw: {
    id: 'sal_scene1_bpw',
    category: 'step-complete',
    text: {
      ar: 'ابْدَأْ بِوَضْعِ كِيسِ مَاءِ البِبْتُونِ المُتَعَادِلِ عَلَى المِيزَانِ وَاضْغَطْ زِرَّ التَّصْفِيرِ، ثُمَّ زِنْ خَمْسَةً وَعِشْرِينَ غَرَامًا مِنَ العَيِّنَةِ وَجَانِسْهَا قَبْلَ الحَضْنِ.',
      en: 'Start by placing the 225 milliliter BPW bag onto the analytical balance, pressing TARE, weighing 25.0 grams of sample, homogenizing, and incubating at 37 degrees Celsius.',
    },
  },
  sal_scene2_selective: {
    id: 'sal_scene2_selective',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. انْتَقِلِ الآنَ إِلَى الإِثْرَاءِ الانْتِقَائِيِّ المُزْدَوَجِ. انْقُلْ عُشْرَ مِلِّلِتْرٍ إِلَى أُنْبُوبِ آرْ فِي إِسْ الأَزْرَقِ وَمِلِّلِتْرًا وَاحِدًا إِلَى أُنْبُوبِ إِمْ كِيه تِي تِي إِنْ، ثُمَّ احْضُنْ كُلَّ أُنْبُوبٍ فِي حُجْرَتِهِ الحَرَارِيَّةِ الصَّحِيحَةِ.',
      en: 'Well done. Proceed to dual selective enrichment: transfer 0.1 milliliter to cobalt-blue RVS and 1.0 milliliter to MKTTn, swirl the calcium carbonate sediment, and incubate each tube at its exact temperature.',
    },
  },
  sal_rvs_volume_warning: {
    id: 'sal_rvs_volume_warning',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ مَخْبَرِيٌّ مُهِمٌّ. الكَمِّيَّةُ الزَّائِدَةُ تُضْعِفُ انْتِقَائِيَّةَ وَسَطِ آرْ فِي إِسْ. الحَدُّ الصَّحِيحُ هُوَ عُشْرُ مِلِّلِتْرٍ فَقَطْ.',
      en: 'Critical SOP warning. Excess volume of 1.0 milliliter weakens RVS broth selectivity. Use strictly 0.1 milliliter only.',
    },
  },
  sal_temp_mismatch_warning: {
    id: 'sal_temp_mismatch_warning',
    category: 'step-complete',
    text: {
      ar: 'خَطَأٌ حَرَارِيٌّ. يَجِبُ حَضْنُ أُنْبُوبِ آرْ فِي إِسْ عِنْدَ وَاحِدٍ وَأَرْبَعِينَ وَنِصْفِ دَرَجَةٍ مِئَوِيَّةٍ، وَحَضْنُ أُنْبُوبِ إِمْ كِيه تِي تِي إِنْ عِنْدَ سَبْعٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Temperature mismatch warning. Incubate RVS strictly at 41.5 degrees Celsius and MKTTn strictly at 37.0 degrees Celsius.',
    },
  },
  sal_scene3_xld: {
    id: 'sal_scene3_xld',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. أَشْعِلْ مَوْقِدَ بِنْزِنَ وَعَقِّمِ العُرْوَةَ بِاللَّهَبِ، ثُمَّ خَطِّطْ وَسَطَ إِكْسْ إِلْ دِي الأَحْمَرَ المَرْجَانِيَّ وَافْحَصِ المُسْتَعْمَرَاتِ مَعَ شَرِيطِ التَّأْكِيدِ الكِيمْيَائِيِّ الحَيَوِيِّ.',
      en: 'Excellent. Ignite the Bunsen burner, flame and cool the loop, streak coral-red XLD Agar, incubate, then inspect under the magnified lens and run the biochemical confirmation strip.',
    },
  },
  verdict_salmonella_pass: {
    id: 'verdict_salmonella_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ بُرُوتُوكُولَ الكَشْفِ عَنِ السَّالْمُونِيلَا وَالتَّأْكِيدَ الكِيمْيَائِيَّ الحَيَوِيَّ وَقَرَارَ سَلَامَةِ الأَغْذِيَةِ بِدِقَّةٍ عِلْمِيَّةٍ مُطَابِقَةٍ لِلْمَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Well done. You executed the ISO 6579-1 Salmonella detection protocol, biochemical confirmation, and zero-tolerance food safety verdict with full accuracy.',
    },
  },
  verdict_salmonella_fail: {
    id: 'verdict_salmonella_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ نَتَائِجَ مُورْفُولُوجْيَا وَسَطِ إِكْسْ إِلْ دِي وَتَفَاعُلَ اليُورْيَا وَنِزْعِ الكَرْبُوكْسِيلِ وَحُجُمَ وَحَرَارَةَ الإِثْرَاءِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الفَحْصَ بِدِقَّةٍ.',
      en: 'Review your XLD colony morphology, Urea and LDC confirmation reactions, and selective enrichment volume or temperature notes in the scientific report, then try again.',
    },
  },
  // ==================== QUANTITATIVE URINE CULTURE ON CLED AGAR (ASM / UK SMI B 41) ====================
  welcome_urine_cled: {
    id: 'welcome_urine_cled',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مَخْبَرِ زَرْعِ البَوْلِ الكَمِّيِّ عَلَى وَسَطِ سِي إِلْ إِي دِي. اخْتَرْ نَوْعَ العَيِّنَةِ السَّرِيرِيَّةِ وَاللُّوبَ المُعَايَرَ، وَنَفِّذِ المَزْجَ وَالغَمْسَ العَمُودِيَّ وَالتَّخْطِيطَ الكَمِّيَّ بِيَدَيْكَ.',
      en: 'Welcome to the Quantitative Urine Culture laboratory on CLED Agar. Select the clinical specimen order and calibrated loop, then perform mixing, vertical dipping, and quantitative streaking hands-on.',
    },
  },
  'urine-cup': {
    id: 'urine-cup',
    category: 'spotlight',
    text: {
      ar: 'امْزُجْ كُوبَ عَيِّنَةِ البَوْلِ المُغْلَقَ بِلُطْفٍ لِإِعَادَةِ تَعْلِيقِ الجَرَاثِيمِ، ثُمَّ افْتَحِ الغِطَاءَ وَاغْمِسِ اللُّوبَ المُعَايَرَ عَمُودِيًّا تَحْتَ السَّطْحِ مُبَاشَرَةً دُونَ إِغْرَاقِ السَّاقِ.',
      en: 'Swirl the closed urine specimen cup gently to resuspend bacteria, uncap, and lower the calibrated loop vertically at 90 degrees just beneath the liquid meniscus.',
    },
  },
  'urine-cled': {
    id: 'urine-cled',
    category: 'spotlight',
    text: {
      ar: 'ارْسُمْ خَطًّا مَرْكَزِيًّا عَمُودِيًّا عَلَى قُطْرِ طَبَقِ سِي إِلْ إِي دِي، ثُمَّ خَطِّطْ خُطُوطًا أُفُقِيَّةً مُتَعَامِدَةً كَثِيفَةً، وَأَدِرِ الطَّبَقَ تِسْعِينَ دَرَجَةً بِيَدِكَ قَبْلَ التَّمْرِيرَةِ النِّهَائِيَّةِ وَالحَضْنِ.',
      en: 'Draw one vertical center diameter line across CLED Agar, cross-streak densely back-and-forth, physically rotate the plate 90 degrees, make a light final pass, and incubate at 35 to 37 degrees Celsius.',
    },
  },
  'urine-counter': {
    id: 'urine-counter',
    category: 'spotlight',
    text: {
      ar: 'انْقُرْ عَلَى طَبَقِ سِي إِلْ إِي دِي المَحْضُونِ لِفَتْحِ العَدَّادِ المُكَبَّرِ مَعَ الشَّبَكَةِ، ثُمَّ اضْرِبْ عَدَدَ المُسْتَعْمَرَاتِ فِي مُعَامِلِ اللُّوبِ وَأَصْدِرِ التَّقْرِيرَ السَّرِيرِيَّ النِّهَائِيَّ.',
      en: 'Tap the incubated CLED plate to open the magnified grid colony counter, multiply the colony count by the loop calibration factor, and submit your final clinical report.',
    },
  },
  'urine-labpad': {
    id: 'urine-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَفْتَرَ المَخْبَرِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ الفَرْقِ بَيْنَ لُوبِ المِيكْرُولِتْرِ الوَاحِدِ وَلُوبِ العَشَرَةِ مِيكْرُولِتْرَاتٍ، وَآلِيَّةِ مَنْعِ زَحْفِ البْرُوتِيُوسِ عَلَى وَسَطِ سِي إِلْ إِي دِي.',
      en: 'Open LabPad anytime to review 1 microliter versus 10 microliter loop factors, CLED anti-swarming chemistry, and clinical CFU per milliliter cutoffs.',
    },
  },
  urine_scene1_mix_dip: {
    id: 'urine_scene1_mix_dip',
    category: 'step-complete',
    text: {
      ar: 'حَرِّكْ كُوبَ البَوْلِ المُغْلَقَ يَمِينًا وَيَسَارًا حَتَّى تَتَجَانَسَ العَيِّنَةُ، ثُمَّ اسْحَبِ الغِطَاءَ لِلْأَعْلَى وَاغْمِسِ اللُّوبَ عَمُودِيًّا بِزَاوِيَةِ تِسْعِينَ دَرَجَةً تَحْتَ السَّطْحِ.',
      en: 'Swirl the closed urine cup gently until homogenized, swipe the screw cap off, and dip the calibrated loop vertically at 90 degrees just beneath the meniscus.',
    },
  },
  urine_unmixed_warning: {
    id: 'urine_unmixed_warning',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ مَخْبَرِيٌّ مُهِمٌّ. فَتَحْتَ عَيِّنَةَ البَوْلِ قَبْلَ مَزْجِهَا، مِمَّا يُسَبِّبُ تَرَسُّبَ الجَرَاثِيمِ وَانْخِفَاضًا كَاذِبًا فِي التَّعْدَادِ الكَمِّيِّ.',
      en: 'SOP warning. You uncapped the urine specimen before mixing, which risks false-low colony counts due to bacterial settling.',
    },
  },
  urine_deep_dip_warning: {
    id: 'urine_deep_dip_warning',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ دَقِيقٌ. الغَمْسُ العَمِيقُ أَوِ المَائِلُ يَحْمِلُ كَمِّيَّةً زَائِدَةً عَلَى سَاقِ اللُّوبِ وَيُضَخِّمُ حِسَابَ الوَحَدَاتِ المُكَوِّنَةِ لِلْمُسْتَعْمَرَاتِ. حَافِظْ عَلَى زَاوِيَةِ تِسْعِينَ دَرَجَةً تَحْتَ السَّطْحِ مُبَاشَرَةً.',
      en: 'Precision warning. Plunging the loop shaft too deeply or dipping at a tilted angle carries excess urine and overestimates CFU per milliliter. Hold 90 degrees vertical just below the meniscus.',
    },
  },
  urine_scene2_cled_streak: {
    id: 'urine_scene2_cled_streak',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. انْتَقِلِ الآنَ إِلَى وَسَطِ سِي إِلْ إِي دِي. ارْسُمِ الخَطَّ المَرْكَزِيَّ العَمُودِيَّ، ثُمَّ خَطِّطْ أُفُقِيًّا بِكَثَافَةٍ، وَأَدِرِ الطَّبَقَ تِسْعِينَ دَرَجَةً بِيَدِكَ قَبْلَ التَّمْرِيرَةِ النِّهَائِيَّةِ وَالحَضْنِ.',
      en: 'Well done. Draw the central vertical line on CLED Agar, cross-streak densely, physically rotate the plate 90 degrees, complete the final pass, and load the incubator.',
    },
  },
  urine_scene3_count_report: {
    id: 'urine_scene3_count_report',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ التَّحْضِينُ. انْقُرْ عَلَى الطَّبَقِ لِفَتْحِ العَدَّادِ المُكَبَّرِ، وَتَحَقَّقْ مِنَ اللَّوْنِ وَالنَّقَاءِ وَعَدَدِ المُسْتَعْمَرَاتِ، ثُمَّ احْسِبِ التَّعْدَادَ وَأَصْدِرِ التَّقْرِيرَ السَّرِيرِيَّ.',
      en: 'Incubation is complete. Tap the CLED plate to open the magnified colony counter, evaluate color, purity, and count, calculate CFU per milliliter, and issue your clinical report.',
    },
  },
  verdict_urine_cled_pass: {
    id: 'verdict_urine_cled_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ سَرِيرِيٌّ مُتْقَنٌ. أَتْمَمْتَ زَرْعَ البَوْلِ الكَمِّيَّ وَحِسَابَ التَّعْدَادِ الجُرْثُومِيِّ وَالتَّقْرِيرَ السَّرِيرِيَّ بِدِقَّةٍ عِلْمِيَّةٍ مُطَابِقَةٍ لِلْمَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Excellent clinical microbiology execution. Your calibrated-loop streaking, CFU per milliliter calculation, and clinical urine report are completely accurate.',
    },
  },
  verdict_urine_cled_fail: {
    id: 'verdict_urine_cled_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ مُعَامِلَ ضَرْبِ اللُّوبِ المُعَايَرِ وَمُورْفُولُوجْيَا وَسَطِ سِي إِلْ إِي دِي وَقَاعِدَةَ التَّلَوُّثِ المُخْتَلِطِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الفَحْصَ بِدِقَّةٍ.',
      en: 'Review your calibrated loop multiplier, CLED Agar colony morphology, and mixed contamination criteria in the clinical debrief, then try again.',
    },
  },
  'mic-plate': {
    id: 'mic-plate',
    category: 'spotlight',
    text: {
      ar: 'هَذِهِ هِيَ الصَّفِيحَةُ المُكَبَّرَةُ ذَاتُ السِّتَّةِ وَالتِّسْعِينَ بِئْرًا. عَبِّئْ مَرَقَ مِيلَر هِينْتُون المُعَدَّلِ الشَّوَارِدِ، ثُمَّ أَجْرِ التَّخْفِيفَ المُتَسَلْسِلَ الثُّنَائِيَّ مَعَ المَزْجِ ثَلَاثَ مَرَّاتٍ وَالتَّخَلُّصِ مِنْ آخِرِ خَمْسِينَ مِيكْرُولِتْرًا فِي سَلَّةِ النُّفَايَاتِ.',
      en: 'This is your magnified 96-well active row. Load cation-adjusted Mueller-Hinton broth, then execute 1-to-2 serial dilution with three mixing pumps and discard the final 50 microliters into biohazard waste.',
    },
  },
  'mic-reagents': {
    id: 'mic-reagents',
    category: 'spotlight',
    text: {
      ar: 'رَكِّبْ طَرَفًا مُعَقَّمًا قَبْلَ السَّحْبِ، وَبَدِّلْهُ فِي سَلَّةِ النُّفَايَاتِ قَبْلَ سَحْبِ مَحْلُولِ المُضَادِّ الحَيَوِيِّ المُضَاعَفِ، وَتَجَنَّبْ تَلْوِيثَ بِئْرِ شَاهِدِ النُّمُوِّ الإِيجَابِيِّ.',
      en: 'Attach a sterile tip before aspirating, eject it in the biohazard bin before aspirating the 2x antibiotic stock, and never carry drug into the Growth Control well.',
    },
  },
  'mic-mirror': {
    id: 'mic-mirror',
    category: 'spotlight',
    text: {
      ar: 'مَرِّرْ عَدَسَةَ مِرْآةِ القِرَاءَةِ السُّفْلِيَّةِ المَائِلَةِ فَوْقَ الآبَارِ لِفَحْصِ الأَزْرَارِ الجُرْثُومِيَّةِ البَيْضَاءِ، وَتَحَقَّقْ مِنْ شَاهِدِ النُّمُوِّ وَشَاهِدِ العُقْمِ قَبْلَ تَحْدِيدِ أَقَلِّ بِئْرٍ رَائِقٍ.',
      en: 'Slide the angled dark-field reading mirror across the wells to inspect opaque white bacterial buttons, validate growth and sterility controls, and locate the lowest crystal-clear MIC well.',
    },
  },
  'mic-labpad': {
    id: 'mic-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَفْتَرَ المَخْبَرِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ جَدْوَلِ التَّخْفِيفِ المُتَسَلْسِلِ، وَمُعَادَلَةِ تَحْضِيرِ اللِّقَاحِ الجُرْثُومِيِّ، وَنِقَاطِ القَطْعِ السَّرِيرِيَّةِ، وَالفَرْقِ بَيْنَ التَّرْكِيزِ المُثَبِّطِ وَالتَّرْكِيزِ القَاتِلِ.',
      en: 'Open LabPad anytime to inspect the serial dilution concentration table, 0.5 McFarland inoculum math, CLSI M100 breakpoints, and the distinction between MIC and MBC.',
    },
  },
  mic_scene1_dilute: {
    id: 'mic_scene1_dilute',
    category: 'step-complete',
    text: {
      ar: 'لِنَبْدَأْ تَحْضِيرَ التَّخْفِيفِ المِيكْرُوِيِّ. رَكِّبْ طَرَفًا مُعَقَّمًا، وَوَزِّعْ مَرَقَ مِيلَر هِينْتُون، ثُمَّ أَضِفِ المُضَادَّ الحَيَوِيَّ المُضَاعَفَ إِلَى البِئْرِ الأُولَى وَنَفِّذِ التَّخْفِيفَ الثُّنَائِيَّ حَتَّى البِئْرِ العَاشِرَةِ مَعَ التَّخَلُّصِ مِنْ آخِرِ خَمْسِينَ مِيكْرُولِتْرًا فِي النُّفَايَاتِ.',
      en: 'Begin broth microdilution setup. Attach a sterile tip, load CAMHB broth, add 2x antibiotic stock into well A1, and perform 1-to-2 serial dilution through A10, discarding the final 50 microliters to biohazard waste.',
    },
  },
  step_mic_serial_ready: {
    id: 'step_mic_serial_ready',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ تَدَرُّجُ التَّخْفِيفِ الثُّنَائِيِّ بِنَجَاحٍ وَتَسَاوَتِ الأَحْجَامُ فِي جَمِيعِ الآبَارِ مَعَ حِمَايَةِ شَاهِدِ النُّمُوِّ. انْتَقِلِ الآنَ إِلَى مَرْحَلَةِ التَّلْقِيحِ الجُرْثُومِيِّ.',
      en: 'Well done. Your two-fold serial dilution gradient is complete with equal well volumes and an uncontaminated growth control. Proceed to standardized bacterial inoculation.',
    },
  },
  mic_scene2_inoculate: {
    id: 'mic_scene2_inoculate',
    category: 'step-complete',
    text: {
      ar: 'رَكِّبْ طَرَفًا جَدِيدًا وَاسْحَبْ خَمْسِينَ مِيكْرُولِتْرًا مِنَ اللِّقَاحِ الجُرْثُومِيِّ المُعَايَرِ. لَقِّحْ شَاهِدَ النُّمُوِّ وَآبَارَ المُضَادِّ مِنْ الأَقَلِّ تَرْكِيزًا إِلَى الأَعْلَى، وَتَجَنَّبْ شَاهِدَ العُقْمِ، ثُمَّ اخْتِمِ الصَّفِيحَةَ وَاحْضُنْهَا.',
      en: 'Mount a fresh tip and aspirate 50 microliters of standardized inoculum. Dispense into the growth control and from lowest to highest drug concentration while keeping the sterility control uninoculated, then seal and incubate.',
    },
  },
  step_mic_incubated: {
    id: 'step_mic_incubated',
    category: 'step-complete',
    text: {
      ar: 'اكْتَمَلَ الحَضْنُ الهَوَائِيُّ عِنْدَ خَمْسٍ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً. انْتَقِلِ الآنَ إِلَى مِرْآةِ القِرَاءَةِ السُّفْلِيَّةِ لِتَحْدِيدِ التَّرْكِيزِ المُثَبِّطِ الأَصْغَرِ وَإِصْدَارِ التَّقْرِيرِ السَّرِيرِيِّ.',
      en: 'Ambient-air incubation at 35 degrees Celsius is complete. Advance to the dark-field reading mirror to determine the exact MIC endpoint and issue your clinical report.',
    },
  },
  mic_scene3_mirror: {
    id: 'mic_scene3_mirror',
    category: 'step-complete',
    text: {
      ar: 'اسْحَبْ مِرْآةَ القِرَاءَةِ السُّفْلِيَّةَ فَوْقَ الآبَارِ لِمُعَايَنَةِ الأَزْرَارِ الجُرْثُومِيَّةِ. تَحَقَّقْ أَوَّلًا مِنْ صَلَاحِيَةِ الشَّاهِدِ الإِيجَابِيِّ وَالسَّلْبِيِّ، ثُمَّ انْقُرْ عَلَى أَقَلِّ بِئْرٍ رَائِقٍ تَمَامًا وَأَصْدِرِ الحُكْمَ السَّرِيرِيَّ.',
      en: 'Slide the dark-field mirror over the wells to inspect bacterial buttons. First verify positive growth and negative sterility controls, then tap the lowest completely clear well and submit your CLSI M100 category.',
    },
  },
  verdict_mic_pass: {
    id: 'verdict_mic_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مَخْبَرِيٌّ سَرِيرِيٌّ مُمْتَازٌ. أَتْقَنْتَ التَّخْفِيفَ المِيكْرُوِيَّ الثُّنَائِيَّ وَضَبْطَ الشَّوَاهِدِ وَتَحْدِيدَ التَّرْكِيزِ المُثَبِّطِ الأَصْغَرِ بِدِقَّةٍ مُطَابِقَةٍ لِلْمَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Outstanding clinical microbiology performance. Your broth microdilution serial gradient, control validation, MIC endpoint reading, and CLSI M100 categorization are completely accurate.',
    },
  },
  verdict_mic_fail: {
    id: 'verdict_mic_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ صَلَاحِيَةَ شَاهِدِ النُّمُوِّ وَشَاهِدِ العُقْمِ، وَتَذَكَّرْ أَنَّ التَّرْكِيزَ المُثَبِّطَ الأَصْغَرَ هُوَ أَقَلُّ بِئْرٍ رَائِقٍ تَمَامًا قَبْلَ ظُهُورِ الأَزْرَارِ الجُرْثُومِيَّةِ، ثُمَّ أَعِدِ الفَحْصَ.',
      en: 'Review your growth and sterility control check, remember that the MIC is the lowest completely clear well rather than the highest turbid well, and review the CLSI M100 breakpoints before retrying.',
    },
  },
  // ==================== COSMETICS PRESERVATIVE EFFICACY (ISO 11930:2019) ====================
  'cosmetics-inoculate': {
    id: 'cosmetics-inoculate',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ أَغْطِيَةَ العُبُوَّاتِ بِالسَّحْبِ لِلْأَعْلَى، وَرَكِّبْ طَرَفًا مُعَقَّمًا لِإِضَافَةِ مِئَتَيْ مِيكْرُولِتْرٍ مِنْ كُلِّ سُلَالَةٍ دُونَ تَجَاوُزِ وَاحِدٍ بِالمِئَةِ، ثُمَّ جَانِسِ الكَرِيمَ بِالمِلْوَقِ أَوْ أَمِلِ الشَّامْبُو بِلُطْفٍ.',
      en: 'Swipe open each container lid, mount a sterile tip to dispense 200 microliters of each challenge strain without exceeding 1 percent, then homogenize cream with a sterile spatula or tilt shampoo gently.',
    },
  },
  'cosmetics-neutralize': {
    id: 'cosmetics-neutralize',
    category: 'spotlight',
    text: {
      ar: 'انْقُلْ غَرَامًا وَاحِدًا إِلَى أُنْبُوبِ إِيُوجُون إِلْ تِي مِئَةٍ وَرُجَّهُ جَيِّدًا بِالخَرَزِ الزُّجَاجِيِّ لِتَحْيِيدِ المَوَادِّ الحَافِظَةِ قَبْلَ الزَّرْعِ عَلَى الآغَارِ، ثُمَّ أَدِرْ قُرْصَ الحَاضِنَةِ لِثَمَانِيَةٍ وَعِشْرِينَ يَوْمًا.',
      en: 'Transfer 1 gram into the Eugon LT 100 neutralizer tube and shake vigorously with glass beads to neutralize preservatives before spread plating, then rotate the 22.5 degrees Celsius 28-day incubator dial.',
    },
  },
  'cosmetics-verdict': {
    id: 'cosmetics-verdict',
    category: 'spotlight',
    text: {
      ar: 'رَاجِعْ مُنْحَنَيَاتِ البَقَاءِ المِيكْرُوبِيِّ وَاحْسِبِ التَّخْفِيضَ اللُّوغَارِيتْمِيَّ، ثُمَّ قَارِنِ النَّتَائِجَ بِجَدْوَلِ المِعْيَارِ أَلِفْ وَالمِعْيَارِ بَاءْ لِإِصْدَارِ قَرَارِ المُطَابَقَةِ النِّهَائِيِّ.',
      en: 'Inspect the 28-day survival curves, calculate the exact Log Reduction, and compare against ISO 11930 Table 1 Criterion A and Criterion B limits to issue your final compliance verdict.',
    },
  },
  'cosmetics-labpad': {
    id: 'cosmetics-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَفْتَرَ المَخْبَرِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ السُّلَالَاتِ الخَمْسِ القِيَاسِيَّةِ وَتَحْيِيدِ المَوَادِّ الحَافِظَةِ وَالفَرْقِ بَيْنَ المِعْيَارِ أَلِفْ وَالمِعْيَارِ بَاءْ وَالتَّغْلِيفِ الخَالِي مِنَ الهَوَاءِ.',
      en: 'Open LabPad anytime to review all 5 official ATCC challenge strains, Eugon LT 100 neutralization chemistry, and ISO 11930 Criterion A versus Criterion B with Airless packaging.',
    },
  },
  cosmetics_scene1_inoculate: {
    id: 'cosmetics_scene1_inoculate',
    category: 'step-complete',
    text: {
      ar: 'لِنَبْدَأِ اخْتِبَارَ التَّحَدِّي لِمُسْتَحْضَرَاتِ التَّجْمِيلِ. افْتَحْ أَغْطِيَةَ العُبُوَّاتِ وَأَضِفْ مِئَتَيْ مِيكْرُولِتْرٍ مِنْ كُلِّ سُلَالَةٍ بِطَرَفٍ مُعَقَّمٍ مُسْتَقِلٍّ، ثُمَّ جَانِسِ العَيِّنَاتِ جَيِّدًا دُونَ تَلْوِيثٍ مُتَبَادَلٍ.',
      en: 'Begin the cosmetics preservative challenge test. Open each container, dispense 200 microliters of each strain using a fresh sterile tip, and homogenize thoroughly without cross-contamination.',
    },
  },
  step_cosmetics_homogenized: {
    id: 'step_cosmetics_homogenized',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَ تَلْقِيحُ وَتَجَانُسُ العُبُوَّاتِ الثَّلَاثِ بِدِقَّةٍ. انْتَقِلِ الآنَ إِلَى مَرْحَلَةِ التَّحْيِيدِ فِي مَرَقِ إِيُوجُون وَالعَدِّ العُمْرِيِّ لِثَمَانِيَةٍ وَعِشْرِينَ يَوْمًا.',
      en: 'Well done. All three cosmetic containers are inoculated and homogenized accurately. Advance now to Eugon LT 100 neutralization and 28-day enumeration.',
    },
  },
  cosmetics_scene2_neutralize: {
    id: 'cosmetics_scene2_neutralize',
    category: 'step-complete',
    text: {
      ar: 'تَذَكَّرْ قَاعِدَةَ الجَوْدَةِ الأَسَاسِيَّةِ. لَا تَزْرَعِ المُسْتَحْضَرَ مُبَاشَرَةً عَلَى الآغَارِ. حَيِّدْهُ أَوَّلًا فِي مَرَقِ إِيُوجُون بِالرَّجِّ مَعَ الخَرَزِ الزُّجَاجِيِّ، ثُمَّ انْشُرْهُ بِالمُوَزِّعِ وَأَدِرْ قُرْصَ الحَاضِنَةِ.',
      en: 'Remember the golden QC rule: never plate raw cosmetics directly onto agar. Neutralize first in Eugon LT 100 by shaking with glass beads, spread onto agar with the L-spreader, and rotate the incubator dial.',
    },
  },
  step_cosmetics_all_days_logged: {
    id: 'step_cosmetics_all_days_logged',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. تَمَّ تَسْجِيلُ جَمِيعِ نِقَاطِ العَدِّ حَتَّى اليَوْمِ الثَّامِنِ وَالعِشْرِينَ بِنَجَاحٍ. انْتَقِلِ الآنَ إِلَى تَحْلِيلِ مُنْحَنَيَاتِ البَقَاءِ وَحِسَابِ التَّخْفِيضِ اللُّوغَارِيتْمِيِّ.',
      en: 'Excellent. All enumeration timepoints through Day 28 are logged. Advance now to analyze survival curves, compute Log Reduction, and issue your ISO 11930 verdict.',
    },
  },
  cosmetics_scene3_verdict: {
    id: 'cosmetics_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'افْحَصْ مُنْحَنَيَاتِ البَكْتِيرْيَا وَالخَمِيرَةِ وَالعَفَنِ، وَاحْسِبْ قِيمَةَ التَّخْفِيضِ اللُّوغَارِيتْمِيِّ، ثُمَّ حَدِّدْ هَلْ يَنْجَحُ المُسْتَحْضَرُ وَفْقَ المِعْيَارِ أَلِفْ أَوِ المِعْيَارِ بَاءْ أَمْ يَحْتَاجُ إِلَى إِعَادَةِ صِيَاغَةٍ.',
      en: 'Inspect the bacterial, yeast, and mold curves, select the calculated Log Reduction, and decide whether the formulation achieves Criterion A, Criterion B with Airless packaging, or fails.',
    },
  },
  verdict_cosmetics_pass: {
    id: 'verdict_cosmetics_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مَخْبَرِيٌّ رَائِعٌ. أَتْقَنْتَ اخْتِبَارَ فَعَالِيَةِ الحِفْظِ لِمُسْتَحْضَرَاتِ التَّجْمِيلِ وَالتَّحْيِيدَ الكِيمْيَائِيَّ وَحِسَابَ التَّخْفِيضِ اللُّوغَارِيتْمِيِّ وَقَرَارَ المِعْيَارِ أَلِفْ وَبَاءْ بِدِقَّةٍ كَامِلَةٍ.',
      en: 'Outstanding cosmetics quality control execution. Your inoculation, Eugon LT 100 neutralization, Log Reduction calculation, and ISO 11930 Criterion A and B verdict are completely accurate.',
    },
  },
  verdict_cosmetics_fail: {
    id: 'verdict_cosmetics_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ جَدْوَلَ المِعْيَارِ أَلِفْ وَالمِعْيَارِ بَاءْ وَمُعَادَلَةَ التَّخْفِيضِ اللُّوغَارِيتْمِيِّ وَشَرْطَ عَدَمِ الزِّيَادَةِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ اخْتِبَارَ التَّحَدِّي بِدِقَّةٍ.',
      en: 'Review the ISO 11930 Criterion A and B limits, Log Reduction equation, and No Increase definition in the debrief, then retry the challenge test.',
    },
  },
  // ==================== CLEANROOM ENVIRONMENTAL MONITORING (USP <1116> / EU GMP ANNEX 1) ====================
  'cr-air-bench': {
    id: 'cr-air-bench',
    category: 'spotlight',
    text: {
      ar: 'افْتَحِ الرَّأْسَ الفُولَاذِيَّ المُثَقَّبَ لِسَاحِبَةِ الهَوَاءِ النَّشِطِ، وَثَبِّتْ طَبَقَ الآغَارِ وَاضْغَطْ مُطَوَّلًا لِسَحْبِ أَلْفِ لِتْرٍ، ثُمَّ ضَعِ الطَّبَقَ التَّرْسِيبِيَّ بِجِوَارِ القَوَارِيرِ دُونَ قَطْعِ الهَوَاءِ الأَوَّلِيِّ.',
      en: 'Remove the 300-hole perforated head, seat the active air TSA plate, press and hold to sample 1000 liters, and place the settle plate beside open vials without interrupting First Air.',
    },
  },
  'cr-surface-bench': {
    id: 'cr-surface-bench',
    category: 'spotlight',
    text: {
      ar: 'اضْغَطْ طَبَقَ رُودَاك المَحْدَّبَ عَمُودِيًّا بِثَبَاتٍ دُونَ تَحْرِيكِهِ جَانِبِيًّا، ثُمَّ امْسَحْ بَقَايَا الآغَارِ فَوْرًا بِكُحُولِ سَبْعِينَ بِالمِئَةِ، وَنَفِّذْ بَصْمَةَ القُفَّازَاتِ الخَمْسِ قَبْلَ المَعَقِّمِ.',
      en: 'Press the convex RODAC plate straight down steadily without sliding, immediately wipe residual agar with sterile 70 percent IPA, print all five gloved fingertips before sanitizing, and load the dual incubator.',
    },
  },
  'cr-verdict-panel': {
    id: 'cr-verdict-panel',
    category: 'spotlight',
    text: {
      ar: 'انْقُرْ عَلَى الأَطْبَاقِ الأَرْبَعَةِ لِفَتْحِ العَدَّادِ المُظْلِمِ المُكَبِّرِ، وَقَارِنِ القِيَاسَاتِ بِحُدُودِ المُلْحَقِ الأَوَّلِ وَمُعَدَّلِ الاسْتِرْدَادِ الشَّهْرِيِّ لِإِصْدَارِ قَرَارِ الإِجْرَاءِ التَّصْحِيحِيِّ.',
      en: 'Tap any incubated plate to open the dark-field colony counter, compare counts against EU GMP Annex 1 limits and monthly USP 1116 CRR percent, and issue your QA and CAPA verdict.',
    },
  },
  'cr-labpad': {
    id: 'cr-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفَكِّرَةِ المَخْبَرِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ تَصْنِيفَاتِ الغُرَفِ النَّظِيفَةِ وَمُعَادَلَةِ مُعَدَّلِ الاسْتِرْدَادِ وَقَوَاعِدِ الهَوَاءِ الأَوَّلِيِّ وَالحَضْنِ ثُنَائِيِّ الحَرَارَةِ.',
      en: 'Open LabPad anytime to inspect ISO 5 through 8 and EU GMP Grades A through D tables, CRR percent equations, First Air rules, and dual-temperature incubation guidelines.',
    },
  },
  cleanroom_scene1_air: {
    id: 'cleanroom_scene1_air',
    category: 'step-complete',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي الغُرْفَةِ النَّظِيفَةِ العَقِيمَةِ. ابْدَأْ بِفَتْحِ رَأْسِ سَاحِبَةِ الهَوَاءِ النَّشِطِ وَتَرْكِيبِ طَبَقِ الآغَارِ لِسَحْبِ مِتْرٍ مُكَعَّبٍ كَامِلٍ، ثُمَّ عَرِّضِ الطَّبَقَ التَّرْسِيبِيَّ دُونَ قَطْعِ الهَوَاءِ الأَوَّلِيِّ.',
      en: 'Welcome to the aseptic cleanroom zone. Begin by removing the perforated sampler head, seating the TSA plate to sample one cubic meter of air, and exposing the settle plate beside open vials without blocking First Air.',
    },
  },
  step_cleanroom_air_done: {
    id: 'step_cleanroom_air_done',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. اكْتَمَلَتْ مُرَاقَبَةُ الهَوَاءِ النَّشِطِ وَالطَّبَقِ التَّرْسِيبِيِّ بِدِقَّةٍ. انْتَقِلِ الآنَ إِلَى فَحْصِ الأَسْطُحِ بِطَبَقِ رُودَاك وَمَسْحِ الكُحُولِ وَبَصْمَةِ القُفَّازَاتِ.',
      en: 'Well done. Active air impaction and four-hour settle plate sampling are complete. Advance now to convex RODAC surface sampling, 70 percent IPA wiping, and five-finger glove prints.',
    },
  },
  cleanroom_scene2_surface: {
    id: 'cleanroom_scene2_surface',
    category: 'step-complete',
    text: {
      ar: 'اضْغَطْ طَبَقَ رُودَاك المَحْدَّبَ عَمُودِيًّا بِثَبَاتٍ عَلَى الفُولَاذِ دُونَ تَزَحْلُقٍ، ثُمَّ امْسَحْ بَقَايَا الآغَارِ فَوْرًا بِمَمْسَحَةِ الكُحُولِ، وَاطْبَعِ الأَصَابِعَ الخَمْسَةَ قَبْلَ المَعَقِّمِ، وَحَمِّلِ الأَطْبَاقَ الأَرْبَعَةَ فِي الحَاضِنَةِ.',
      en: 'Press the convex RODAC plate straight down steadily without smearing, wipe agar residue immediately with sterile 70 percent IPA, print all five fingertips before hand sanitization, and load all four plates into the dual incubator.',
    },
  },
  step_cleanroom_incubated: {
    id: 'step_cleanroom_incubated',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. اكْتَمَلَ الحَضْنُ المُتَسَلْسِلُ ثُنَائِيُّ الحَرَارَةِ لِلْبَكْتِيرْيَا وَالفِطْرِيَّاتِ. انْتَقِلِ الآنَ إِلَى عَدَّادِ المُسْتَعْمَرَاتِ المُظْلِمِ وَتَقْيِيمِ مُعَدَّلِ الاسْتِرْدَادِ وَقَرَارِ الجَوْدَةِ.',
      en: 'Excellent. Sequential dual-temperature incubation for bacteria and fungi is complete. Proceed to the magnified dark-field colony counter, CRR evaluation, and CAPA verdict.',
    },
  },
  cleanroom_scene3_verdict: {
    id: 'cleanroom_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'افْحَصِ الأَطْبَاقَ الأَرْبَعَةَ فِي العَدَّادِ المُظْلِمِ، وَقَارِنْ أَعْدَادَ المُسْتَعْمَرَاتِ وَمُعَدَّلَ الاسْتِرْدَادِ الشَّهْرِيَّ بِالحُدُودِ الدُّسْتُورِيَّةِ، ثُمَّ حَدِّدْ نِقَاطَ التَّجَاوُزِ وَأَصْدِرْ قَرَارَ الإِجْرَاءِ التَّصْحِيحِيِّ.',
      en: 'Inspect all four plates in the dark-field counter, compare colony counts and monthly CRR percent against compendial limits, identify any breaching sites, and issue your QA and CAPA verdict.',
    },
  },
  verdict_cleanroom_pass: {
    id: 'verdict_cleanroom_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ دَوَائِيٌّ مُتْمَيِّزٌ. أَتْقَنْتَ المُرَاقَبَةَ البِيئِيَّةَ لِلْغُرَفِ النَّظِيفَةِ وَحِمَايَةَ الهَوَاءِ الأَوَّلِيِّ وَتَطْهِيرَ بَقَايَا رُودَاك وَتَفْسِيرَ مُعَدَّلِ الاسْتِرْدَادِ وَقَرَارَ الإِجْرَاءِ التَّصْحِيحِيِّ بِدِقَّةٍ كَامِلَةٍ.',
      en: 'Outstanding pharmaceutical quality control execution. Your active air, settle plate, RODAC and IPA wiping, five-finger glove print, CRR analysis, and CAPA verdict are completely accurate.',
    },
  },
  verdict_cleanroom_fail: {
    id: 'verdict_cleanroom_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ حُدُودَ المُلْحَقِ الأَوَّلِ وَمُعَدَّلَ الاسْتِرْدَادِ الشَّهْرِيِّ وَالفَرْقَ بَيْنَ الفْلُورَا الجِلْدِيَّةِ وَالأَبْوَاغِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدْ جَوْلَةَ المُرَاقَبَةِ البِيئِيَّةِ بِدِقَّةٍ.',
      en: 'Review EU GMP Annex 1 limits, USP 1116 CRR thresholds, and skin flora versus sporeformer CAPA guidance in the scientific debrief, then retry the cleanroom shift.',
    },
  },
  // ==================== COSMETICS MICROBIAL ENUMERATION (ISO 21149 / ISO 16212 / ISO 17516) ====================
  'ce-prep-bench': {
    id: 'ce-prep-bench',
    category: 'spotlight',
    text: {
      ar: 'ضَعْ أُنْبُوبَ المُرَقِ المُحَيِّدِ ذِي الكُرَيَّاتِ الزُّجَاجِيَّةِ عَلَى المِيزَانِ التَّحْلِيلِيِّ وَصَفِّرْهُ، ثُمَّ زِنْ غِرَامًا وَاحِدًا مِنَ المُسْتَحْضَرِ وَرُجَّهُ بِقُوَّةٍ لِتَشْتِيتِ المُسْتَحْلَبِ وَتَحْيِيدِ المَوَادِّ الحَافِظَةِ.',
      en: 'Place the Eugon LT 100 glass-bead tube on the analytical balance, tare to zero, weigh one gram of cosmetic sample, shake vigorously to disperse the emulsion, and prepare the one-to-one-hundred dilution.',
    },
  },
  'ce-pour-bench': {
    id: 'ce-pour-bench',
    category: 'spotlight',
    text: {
      ar: 'انْقُلْ مِلِّلِتْرًا وَاحِدًا إِلَى الأَطْبَاقِ الأَرْبَعَةِ الفَارِغَةِ مَعَ تَبْدِيلِ طَرَفِ المَاصَّةِ بَيْنَ التَّخْفِيفَيْنِ، وَخَفِّضْ حَرَارَةَ الحَمَّامِ المَائِيِّ إِلَى خَمْسٍ وَأَرْبَعِينَ دَرَجَةً قَبْلَ صَبِّ الآغَارِ وَتَدْوِيرِهِ بِحَرَكَةِ رَقْمِ ثَمَانِيَةٍ.',
      en: 'Pipette one milliliter into all four sterile dishes with fresh tips per dilution, cool the water bath to forty-five degrees Celsius, pour molten TSA and SDA with chloramphenicol, swirl gently in figure-eights, and dual-incubate.',
    },
  },
  'ce-verdict-panel': {
    id: 'ce-verdict-panel',
    category: 'spotlight',
    text: {
      ar: 'انْقُرْ عَلَى الأَطْبَاقِ المَحْضُونَةِ لِفَتْحِ العَدَّادِ المُظْلِمِ المُكَبِّرِ، وَاحْسِبْ تَعْدَادَ الجَرَاثِيمِ الهَوَائِيَّةِ وَالخَمَائِرِ وَالأَعْفَانِ لِمُقَارَنَةِ المَجْمُوعِ بِحُدُودِ الفِئَةِ المُخْتَارَةِ.',
      en: 'Tap each incubated plate to inspect colonies in the dark-field counter, calculate bacterial and fungal counts, and compare the combined total against ISO 17516 Category 1 or Category 2 limits.',
    },
  },
  'ce-labpad': {
    id: 'ce-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفَكِّرَةِ المَخْبَرِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ حُدُودِ الفِئَةِ الأُولَى وَالثَّانِيَةِ وَمُعَادَلَةِ العَدِّ المِيكْرُوبِيِّ وَدَوْرِ الكْلُورَامْفِينِيكُول وَالمُمْرِضَاتِ الأَرْبَعِ المَمْنُوعَةِ.',
      en: 'Open LabPad anytime to review ISO 17516 Category 1 and 2 limits, pour-plate equations, chloramphenicol selectivity, and the four specified pathogens that must be absent in one gram.',
    },
  },
  cosm_enum_scene1_prep: {
    id: 'cosm_enum_scene1_prep',
    category: 'step-complete',
    text: {
      ar: 'أَهْلًا بِكَ فِي مُخْتَبَرِ ضَبْطِ جَوْدَةِ مُسْتَحْضَرَاتِ التَّجْمِيلِ. ابْدَأْ بِوَضْعِ أُنْبُوبِ التَّحْيِيدِ عَلَى المِيزَانِ وَتَصْفِيرِهِ، ثُمَّ وَزْنِ غِرَامٍ وَاحِدٍ وَتَشْتِيتِ الكَرِيمِ بِالكُرَيَّاتِ الزُّجَاجِيَّةِ وَتَحْضِيرِ التَّخْفِيفِ العُشْرِيِّ الثَّانِي.',
      en: 'Welcome to the cosmetics quality control lab. Place the Eugon LT 100 neutralizer tube on the balance, tare it, weigh one gram of cosmetic cream, shake with glass beads to neutralize preservatives, and prepare the second serial dilution.',
    },
  },
  step_cosm_enum_prep_done: {
    id: 'step_cosm_enum_prep_done',
    category: 'step-complete',
    text: {
      ar: 'أَحْسَنْتَ. تَمَّ تَحْيِيدُ المَوَادِّ الحَافِظَةِ وَتَحْضِيرُ التَّخْفِيفَيْنِ بِدِقَّةٍ. انْتَقِلِ الآنَ إِلَى طَاوِلَةِ الصَّبِّ المَصْهُورِ عِنْدَ خَمْسٍ وَأَرْبَعِينَ دَرَجَةً مِئَوِيَّةً وَالحَضْنِ المُزْدَوَجِ.',
      en: 'Well done. Preservative neutralization and serial dilutions are complete. Advance now to the forty-five degree pour-plate bench and dual-temperature incubator.',
    },
  },
  cosm_enum_scene2_pour: {
    id: 'cosm_enum_scene2_pour',
    category: 'step-complete',
    text: {
      ar: 'انْقُلْ مِلِّلِتْرًا وَاحِدًا إِلَى كُلِّ طَبَقٍ، ثُمَّ خَفِّضْ حَرَارَةَ الحَمَّامِ المَائِيِّ إِلَى خَمْسٍ وَأَرْبَعِينَ دَرَجَةً لِتَجَنُّبِ الصَّدْمَةِ الحَرَارِيَّةِ، وَصُبَّ الآغَارَ وَحَرِّكْهُ بِرِفْقٍ بِحَرَكَةِ رَقْمِ ثَمَانِيَةٍ قَبْلَ الحَضْنِ.',
      en: 'Transfer one milliliter into each sterile dish, cool the water bath into the safe forty-five degree window to avoid thermal shock, pour molten TSA and SDA with chloramphenicol, swirl gently in a figure-eight, and load each chamber.',
    },
  },
  guardrail_cosm_enum_thermal_shock: {
    id: 'guardrail_cosm_enum_thermal_shock',
    category: 'step-complete',
    text: {
      ar: 'تَحْذِيرٌ مَخْبَرِيٌّ هَامٌّ. دَرَجَةُ حَرَارَةِ الآغَارِ المَصْهُورِ مُرْتَفِعَةٌ جِدًّا وَسَتَقْتُلُ الخَلَايَا الحَيَّةَ بِالصَّدْمَةِ الحَرَارِيَّةِ. خَفِّضْ حَرَارَةَ الحَمَّامِ المَائِيِّ إِلَى خَمْسٍ وَأَرْبَعِينَ دَرَجَةً أَوَّلًا.',
      en: 'Critical laboratory alert. Molten agar above forty-six degrees Celsius causes lethal thermal shock to viable microbes. Slide the water bath temperature down to forty-five degrees before pouring.',
    },
  },
  step_cosm_enum_incubated: {
    id: 'step_cosm_enum_incubated',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. اكْتَمَلَ الحَضْنُ المُزْدَوَجُ لِلْجَرَاثِيمِ الهَوَائِيَّةِ وَالخَمَائِرِ وَالأَعْفَانِ. انْتَقِلِ الآنَ إِلَى عَدَّادِ المُسْتَعْمَرَاتِ المُظْلِمِ وَتَقْيِيمِ حُدُودِ المُطَابَقَةِ.',
      en: 'Excellent. Dual-temperature incubation for aerobic bacteria and yeast and mold is complete. Proceed to the dark-field colony counter and ISO 17516 batch evaluation.',
    },
  },
  cosm_enum_scene3_verdict: {
    id: 'cosm_enum_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'افْحَصِ الأَطْبَاقَ الأَرْبَعَةَ فِي العَدَّادِ المُظْلِمِ، وَاحْسِبْ تَعْدَادَ البَكْتِيرْيَا وَالفِطْرِيَّاتِ بِالْمُعَادَلَةِ الرَّسْمِيَّةِ، ثُمَّ أَصْدِرْ قَرَارَ الإِفْرَاجِ أَوِ الرَّفْضِ وَفْقَ حَدِّ الفِئَةِ المُخْتَارَةِ.',
      en: 'Inspect all four plates in the dark-field counter, calculate bacterial and fungal counts per gram using the official pour-plate formula, and issue your ISO 17516 release or rejection verdict.',
    },
  },
  verdict_cosm_enum_pass: {
    id: 'verdict_cosm_enum_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مِهْنِيٌّ رَائِعٌ. أَتْقَنْتَ تَحْيِيدَ المَوَادِّ الحَافِظَةِ وَالصَّبَّ المَصْهُورَ عِنْدَ خَمْسٍ وَأَرْبَعِينَ دَرَجَةً وَحِسَابَ التَّعْدَادِ المِيكْرُوبِيِّ وَقَرَارَ المُطَابَقَةِ بِدِقَّةٍ تَامَّةٍ.',
      en: 'Outstanding cosmetics quality control execution. Your preservative neutralization, forty-five degree pour-plate technique, colony calculations, and ISO 17516 verdict are completely accurate.',
    },
  },
  verdict_cosm_enum_fail: {
    id: 'verdict_cosm_enum_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ حِسَابَ التَّخْفِيفِ العُشْرِيِّ وَمَجْمُوعَ البَكْتِيرْيَا وَالخَمَائِرِ وَالفَرْقَ بَيْنَ حَدِّ الفِئَةِ الأُولَى وَالثَّانِيَةِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدْ تَقْيِيمَ الدُّفْعَةِ بِدِقَّةٍ.',
      en: 'Review the dilution factor math, combined bacterial and fungal total, and Category 1 versus Category 2 ISO 17516 thresholds in the debrief, then retry the batch evaluation.',
    },
  },
  // ==================== 5-DAY BIOCHEMICAL OXYGEN DEMAND (BOD5 — APHA 5210B / ISO 5815-1) ====================
  'bod5-prep-bench': {
    id: 'bod5-prep-bench',
    category: 'spotlight',
    text: {
      ar: 'افْحَصْ أُسَّ العَيِّنَةِ الهِيدْرُوجِينِيَّ وَعَادِلْهُ إِلَى سَبْعَةٍ تَقْرِيبًا، ثُمَّ وَزِّعْ حَجْمَ العَيِّنَةِ فِي قَارُورَةِ العَيِّنَةِ فَقَطْ، وَامْلَأِ القَارُورَتَيْنِ بِمَاءِ التَّخْفِيفِ المُهَوَّى دُونَ أَيِّ فُقَاعَةِ هَوَاءٍ.',
      en: 'Check and neutralize sample pH to 7.0, dispense the sample volume into the Sample bottle only, and fill both 300 milliliter bottles bubble-free with aerated dilution water.',
    },
  },
  'bod5-incubate-bench': {
    id: 'bod5-incubate-bench',
    category: 'spotlight',
    text: {
      ar: 'قِسِ الأُكْسُجِينَ المُذَابَ الأَوَّلِيَّ بِمِجَسِّ الأُكْسُجِينِ، وَامْلَأِ الخَتْمَ المَائِيَّ فِي الطَّوْقِ الزُّجَاجِيِّ المُتَّسِعِ، وَضَعْ غِطَاءَ مَنْعِ التَّبَخُّرِ، ثُمَّ أَغْلِقِ الحَاضِنَةَ المُظْلِمَةَ عِنْدَ عِشْرِينَ دَرَجَةً وَأَدِرِ القُرْصَ خَمْسَةَ أَيَّامٍ.',
      en: 'Lock initial dissolved oxygen with the stirring probe, fill the flared-collar water seal, seat the evaporation caps, shut the light-tight dark 20 degrees Celsius incubator door, and rotate the 5-day dial.',
    },
  },
  'bod5-verdict-panel': {
    id: 'bod5-verdict-panel',
    category: 'spotlight',
    text: {
      ar: 'قِسِ الأُكْسُجِينَ المُذَابَ النِّهَائِيَّ بَعْدَ خَمْسَةِ أَيَّامٍ فِي الشَّاهِدِ وَالعَيِّنَةِ، وَدَقِّقْ شُرُوطَ الصَّلَاحِيَةِ الثَّلَاثَةَ، وَاحْسِبْ قِيمَةَ الأُكْسُجِينِ الحَيَوِيِّ المُسْتَهْلَكِ بِالقِسْمَةِ عَلَى مُعَامِلِ التَّخْفِيفِ.',
      en: 'Measure final day-five dissolved oxygen in both Blank and Sample bottles, audit all three APHA 5210B validity gates, divide oxygen depletion by dilution fraction P, and issue your environmental compliance verdict.',
    },
  },
  'bod5-labpad': {
    id: 'bod5-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِرَةِ المَخْبَرِيَّةِ فِي أَيِّ وَقْتٍ لِمُرَاجَعَةِ شُرُوطِ صَلَاحِيَةِ المِعْيَارِ وَدَوْرِ الخَتْمِ المَائِيِّ وَالحَضْنِ المُظْلِمِ وَالقِيَمِ المَرْجِعِيَّةِ لِلْمِيَاهِ.',
      en: 'Open LabPad anytime to review APHA 5210B validity gates, flared-collar water sealing, dark incubation rationale, and environmental BOD5 reference tables.',
    },
  },
  bod5_intro: {
    id: 'bod5_intro',
    category: 'welcome',
    text: {
      ar: 'أَهْلًا بِكَ فِي مُخْتَبَرِ قِيَاسِ الطَّلَبِ البِيُوكِيمْيَائِيِّ لِلأُكْسُجِينِ لِمُدَّةِ خَمْسَةِ أَيَّامٍ. اخْتَرْ مَصْفُوفَةَ عَيِّنَةِ المِيَاهِ لِتَبْدَأَ التَّحْلِيلَ اليَدَوِيَّ وَفْقَ المَعَايِيرِ الدَّوْلِيَّةِ.',
      en: 'Welcome to the 5-day Biochemical Oxygen Demand environmental quality control lab. Select a water sample matrix to begin your hands-on APHA 5210B and ISO 5815-1 analysis.',
    },
  },
  bod5_scene1_prep: {
    id: 'bod5_scene1_prep',
    category: 'step-complete',
    text: {
      ar: 'اسْحَبْ مِجَسَّ الأُسِّ الهِيدْرُوجِينِيِّ إِلَى كَأْسِ العَيِّنَةِ وَعَادِلْهَا إِلَى سَبْعَةٍ، ثُمَّ وَزِّعِ العَيِّنَةَ فِي قَارُورَةِ العَيِّنَةِ وَامْلَأِ القَارُورَتَيْنِ بِمَاءِ التَّخْفِيفِ المُهَوَّى دُونَ فُقَاعَاتٍ.',
      en: 'Drag the pH probe into the sample beaker and neutralize to pH 7.0, dispense the aliquot into the Sample bottle, and fill both 300 milliliter bottles bubble-free using the aerated siphon.',
    },
  },
  bod5_scene2_incubate: {
    id: 'bod5_scene2_incubate',
    category: 'step-complete',
    text: {
      ar: 'افْتَحِ السَّدَادَةَ الزُّجَاجِيَّةَ وَقِسِ الأُكْسُجِينَ المُذَابَ الأَوَّلِيَّ، ثُمَّ أَعِدْهَا وَامْلَأِ الخَتْمَ المَائِيَّ فِي الطَّوْقِ المُتَّسِعِ وَضَعْ غِطَاءَ التَّبَخُّرِ، وَأَدْخِلِ القَارُورَتَيْنِ إِلَى الحَاضِنَةِ المُظْلِمَةِ.',
      en: 'Remove each glass stopper to lock initial dissolved oxygen, re-seat bubble-free, fill the flared-collar water seal, place the evaporation caps, and load both bottles into the dark 20 degrees Celsius incubator.',
    },
  },
  bod5_scene3_verdict: {
    id: 'bod5_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'انْزَعِ الغِطَاءَ وَالسَّدَادَةَ عَنْ كُلِّ قَارُورَةٍ وَاغْمُرْ مِجَسَّ الأُكْسُجِينِ لِتَسْجِيلِ قِرَاءَةِ اليَوْمِ الخَامِسِ، ثُمَّ دَقِّقْ شُرُوطَ الصَّلَاحِيَةِ الثَّلَاثَةَ وَأَصْدِرْ قَرَارَكَ البِيئِيَّ.',
      en: 'Uncap both day-five bottles and dip the dissolved oxygen probe to lock final DO5 readings, then audit the three validity gates and issue your final environmental QC verdict.',
    },
  },
  bod5_err_ph: {
    id: 'bod5_err_ph',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ مَخْبَرِيٌّ مُهِمٌّ. يَجِبُ فَحْصُ الأُسِّ الهِيدْرُوجِينِيِّ وَمُعَادَلَتُهُ إِلَى سَبْعَةٍ قَبْلَ التَّوْزِيعِ لِحِمَايَةِ البَكْتِيرْيَا الهَوَائِيَّةِ.',
      en: 'Important SOP alert. Sample pH must be checked and neutralized to 7.0 before dispensing so extreme acidity or alkalinity does not inhibit aerobic bacteria.',
    },
  },
  bod5_err_bubble: {
    id: 'bod5_err_bubble',
    category: 'step-complete',
    text: {
      ar: 'خَطَأٌ مَخْبَرِيٌّ. وُجُودُ فُقَاعَةِ هَوَاءٍ دَاخِلَ القَارُورَةِ يُمِدُّ العَيِّنَةَ بِأُكْسُجِينٍ إِضَافِيٍّ وَيُفْسِدُ القِيَاسَ. أَكْمِلِ المَلْءَ حَتَّى الحَافَّةِ دُونَ فُقَاعَاتٍ.',
      en: 'Laboratory error. A trapped air bubble supplies extra atmospheric oxygen and invalidates the test. Hold the siphon until the bottle fills completely bubble-free.',
    },
  },
  bod5_err_water_seal: {
    id: 'bod5_err_water_seal',
    category: 'step-complete',
    text: {
      ar: 'تَحْذِيرٌ هَامٌّ. غِيَابُ الخَتْمِ المَائِيِّ حَوْلَ السَّدَادَةِ يَسْمَحُ بِتَسَرُّبِ الأُكْسُجِينِ الجَوِّيِّ خِلَالَ خَمْسَةِ أَيَّامٍ. امْلَأِ الطَّوْقَ الزُّجَاجِيَّ بِالمَاءِ المُقَطَّرِ أَوَّلًا.',
      en: 'Critical warning. Without the flared-collar water seal, atmospheric oxygen leaks into the bottle during the 5-day incubation. Fill the collar with distilled water first.',
    },
  },
  bod5_complete_pass: {
    id: 'bod5_complete_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْقَنْتَ تَحْلِيلَ الأُكْسُجِينِ الحَيَوِيِّ المُسْتَهْلَكِ وَتَدْقِيقَ شُرُوطِ الصَّلَاحِيَةِ الثَّلَاثَةِ وَحِسَابَ مُعَامِلِ التَّخْفِيفِ بِدِقَّةٍ مِهَنِيَّةٍ رَائِعَةٍ.',
      en: 'Well done. You executed the 5-day BOD protocol, three-gate validity audit, dilution fraction calculation, and environmental compliance verdict with complete precision.',
    },
  },
  bod5_complete_fail: {
    id: 'bod5_complete_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ شُرُوطَ الصَّلَاحِيَةِ الثَّلَاثَةَ وَالقِسْمَةَ عَلَى مُعَامِلِ التَّخْفِيفِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ المُحَاوَلَةَ لِإِتْقَانِ البُرُوتُوكُولِ الكَامِلِ.',
      en: 'Review the three APHA 5210B validity gates and the dilution fraction calculation in the scientific debrief, then retry to master the full protocol.',
    },
  },
  // ==================== DISINFECTANT EFFICACY TESTING (EN 1276 / EN 13697 / USP <1072>) ====================
  'disinfectant-scene1': {
    id: 'disinfectant-scene1',
    category: 'spotlight',
    text: {
      ar: 'رَكِّبْ طَرَفاً مُعَقَّماً جَدِيداً، وَأَضِفِ المَادَّةَ البُرُوتِينِيَّةَ المُتَدَاخِلَةَ ثُمَّ اللِّقَاحَ المَرْجِعِيَّ إِلَى أُنْبُوبِ الِاخْتِبَارِ وَشَاهِدِ المَاءِ الصُّلْبِ، وَجَفِّفِ القُرْصَ المَعْدِنِيَّ قَبْلَ إِضَافَةِ المُطَهِّرِ.',
      en: 'Mount a sterile tip, add BSA interfering protein and ATCC inoculum to both Test and Hard Water Control, dry the stainless-steel coupon in surface mode, then apply disinfectant to Test only.',
    },
  },
  'disinfectant-scene2': {
    id: 'disinfectant-scene2',
    category: 'spotlight',
    text: {
      ar: 'رَاقِبْ مُؤَقِّتَ التَّلَامُسِ حَتَّى النَّافِذَةِ الخَضْرَاءِ عِنْدَ خَمْسِ دَقَائِقَ، ثُمَّ انْقُلِ العَيِّنَةَ أَوِ القُرْصَ فَوْراً إِلَى مَرَقِ المُعَادَلَةِ الكِيمْيَائِيَّةِ وَرُجَّهُ بِالخَرَزِ الزُّجَاجِيِّ قَبْلَ الزَّرْعِ.',
      en: 'Watch the contact timer reach the five-minute green window, then transfer the sample or coupon immediately into D/E Neutralizing Broth and shake with glass beads before plating.',
    },
  },
  'disinfectant-scene3': {
    id: 'disinfectant-scene3',
    category: 'spotlight',
    text: {
      ar: 'افْحَصْ أَطْبَاقَ الِاسْتِرْدَادِ بِالمُكَبِّرِ البَصَرِيِّ، وَدَقِّقْ شَاهِدَ سَمِّيَّةِ المُعَادِلِ، ثُمَّ احْسُبِ الخَفْضَ اللُّوغَارِيتْمِيَّ وَأَصْدِرْ قَرَارَ ضَبْطِ الجَوْدَةِ النِّهَائِيَّ.',
      en: 'Inspect recovery plates under the optical magnifier, audit the Neutralizer Toxicity Control, calculate the Log10 reduction, and issue your final quality control verdict.',
    },
  },
  'disinfectant-labpad': {
    id: 'disinfectant-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفَكِّرَةِ المَرْجِعِيَّةِ لِمُرَاجَعَةِ حُدُودِ الخَفْضِ اللُّوغَارِيتْمِيِّ الدُّسْتُورِيَّةِ وَكِيمْيَاءِ مُعَادَلَةِ اللِّيسِيثِينِ وَثِيُوسَلْفَاتِ الصُّودْيُومِ.',
      en: 'Open LabPad anytime to review official Log10 acceptance thresholds and chemical neutralization mechanisms of Lecithin, Polysorbate 80, and Sodium Thiosulfate.',
    },
  },
  disinfectant_intro: {
    id: 'disinfectant_intro',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ اخْتِبَارِ كَفَاءَةِ المُطَهِّرَاتِ وَالمُعَقِّمَاتِ. حَدِّدْ ظُرُوفَ التَّلَوُّثِ العُضْوِيِّ وَنَوْعَ المُطَهِّرِ وَالسُّلَالَةَ البَكْتِيرِيَّةَ، ثُمَّ اخْتَرِ بُرُوتُوكُولَ التَّعْلِيقِ أَوِ الأَسْطُحِ المَعْدِنِيَّةِ.',
      en: 'Welcome to the Disinfectant Efficacy Testing lab per EN 1276, EN 13697, and USP 1072. Configure soil load, disinfectant, and ATCC strain, then launch suspension or surface testing.',
    },
  },
  disinfectant_scene1_challenge: {
    id: 'disinfectant_scene1_challenge',
    category: 'step-complete',
    text: {
      ar: 'ثَبِّتْ طَرَفاً مُعَقَّماً جَدِيداً وَأَضِفِ المَادَّةَ البُرُوتِينِيَّةَ وَاللِّقَاحَ البَكْتِيرِيَّ، مَعَ تَبْدِيلِ الطَّرَفِ عِنْدَ كُلِّ كَاشِفٍ، وَإِبْقَاءِ شَاهِدِ المَاءِ الصُّلْبِ دُونَ أَيِّ مُطَهِّرٍ.',
      en: 'Mount a sterile tip, dispense BSA soil and ATCC inoculum with fresh tip changes per reagent, and keep Hard Water Control strictly untreated before applying disinfectant to Test.',
    },
  },
  disinfectant_scene2_neutralize: {
    id: 'disinfectant_scene2_neutralize',
    category: 'step-complete',
    text: {
      ar: 'انْتَظِرْ نَافِذَةَ خَمْسِ دَقَائِقَ ثُمَّ نَفِّذِ المُعَادَلَةَ الكِيمْيَائِيَّةَ الإِلْزَامِيَّةَ فِي مَرَقِ دِي إِي فَوْراً، وَرُجَّ الأُنْبُوبَ جَانِبِيّاً، ثُمَّ ازْرَعْ عَلَى الآغَارِ وَاحْضُنْهُ عِنْدَ سِتٍّ وَثَلَاثِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Hit the 5-minute contact window, immediately neutralize in D/E Broth with glass-bead shaking, spread onto TSA recovery plates, and incubate at 36 degrees Celsius.',
    },
  },
  disinfectant_scene3_verdict: {
    id: 'disinfectant_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'انْقُرْ عَلَى الأَطْبَاقِ لِتَكْبِيرِ المُسْتَعْمَرَاتِ، وَتَحَقَّقْ مِنْ سَلَامَةِ شَاهِدِ سَمِّيَّةِ المُعَادِلِ، ثُمَّ اخْتَرْ قِيمَةَ الخَفْضِ اللُّوغَارِيتْمِيِّ الصَّحِيحَةَ وَقَرَارَ الجَوْدَةِ.',
      en: 'Tap each plate to inspect colonies under 1x or 2x magnification, verify the Neutralizer Toxicity Control, select the calculated Log10 reduction, and issue your QC verdict.',
    },
  },
  disinfectant_err_carryover: {
    id: 'disinfectant_err_carryover',
    category: 'step-complete',
    text: {
      ar: 'خَطَأٌ حَرِجٌ. تَرْحِيلُ بَقَايَا المُطَهِّرِ إِلَى الطَّبَقِ يَمْنَعُ نُمُوَّ الجَرَاثِيمِ الحَيَّةِ وَيُعْطِي كَفَاءَةً كَاذِبَةً. المُعَادَلَةُ الكِيمْيَائِيَّةُ فِي مَرَقِ دِي إِي إِلْزَامِيَّةٌ.',
      en: 'Critical error. Carrying residual disinfectant directly onto agar prevents survivor growth and creates false efficacy. D/E chemical neutralization is mandatory.',
    },
  },
  disinfectant_err_overtime: {
    id: 'disinfectant_err_overtime',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ مَخْبَرِيٌّ. تَجَاوَزْتَ زَمَنَ التَّلَامُسِ المُحَدَّدَ، مِمَّا يَجْعَلُ نَتِيجَةَ القَتْلِ البَكْتِيرِيِّ مُبَالَغاً فِي فَعَّالِيَتِهَا. عَادِلِ العَيِّنَةَ فَوْراً.',
      en: 'Laboratory warning. You exceeded the specified contact time window, inflating bactericidal efficacy. Neutralize immediately.',
    },
  },
  disinfectant_complete_pass: {
    id: 'disinfectant_complete_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْقَنْتَ بُرُوتُوكُولَ كَفَاءَةِ المُطَهِّرَاتِ وَتَحَدِّي الحِمْلِ البُرُوتِينِيِّ وَالمُعَادَلَةَ الكِيمْيَائِيَّةَ وَحِسَابَ الخَفْضِ اللُّوغَارِيتْمِيِّ بِدِقَّةٍ مِهَنِيَّةٍ عَالِيَةٍ.',
      en: 'Well done. You mastered disinfectant efficacy challenge testing, chemical D/E neutralization, toxicity control auditing, and Log10 reduction scoring.',
    },
  },
  disinfectant_complete_fail: {
    id: 'disinfectant_complete_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ شَاهِدَ سَمِّيَّةِ المُعَادِلِ وَطَرْحَ اللُّوغَارِيتْمَيْنِ وَتَنْبِيهَاتِ المُعَادَلَةِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ الِاخْتِبَارَ لِإِتْقَانِ كَافَّةِ الشُّرُوطِ.',
      en: 'Review your Neutralizer Toxicity Control check, Log10 subtraction, and carryover notes in the scientific debrief, then retry the assay.',
    },
  },
  // ==================== LEGIONELLA DETECTION & ENUMERATION (ISO 11731) ====================
  'legionella-scene1': {
    id: 'legionella-scene1',
    category: 'spotlight',
    text: {
      ar: 'ثَبِّتْ غِشَاءَ التَّرْشِيحِ الدَّقِيقِ بِالمِلْقَطِ المُعَقَّمِ، وَأَقْفِلِ القُمْعَ الزُّجَاجِيَّ، ثُمَّ صُبَّ العَيِّنَةَ المَائِيَّةَ وَاضْغَطْ صِمَامَ التَّفْرِيغِ، وَانْقُلِ الغِشَاءَ إِلَى أُنْبُوبِ الإِذَابَةِ لِرَجِّهِ جَانِبِيّاً.',
      en: 'Seat the 0.2 micrometer membrane with sterile forceps, lock the funnel, pour water, hold the vacuum valve, then transfer and shake the membrane in Page’s Saline.',
    },
  },
  'legionella-scene2': {
    id: 'legionella-scene2',
    category: 'spotlight',
    text: {
      ar: 'وَزِّعِ المُسْتَخْلَصَ بِأَطْرَافٍ مُعَقَّمَةٍ جَدِيدَةٍ، وَنَفِّذِ المُعَالَجَةَ الحَرَارِيَّةَ عِنْدَ خَمْسِينَ دَرَجَةً مِئَوِيَّةً وَالصَّدْمَةَ الحَمْضِيَّةَ لِمُدَّةِ خَمْسِ دَقَائِقَ، ثُمَّ افْرِدْ عَلَى الأَوْسَاطِ الفَحْمِيَّةِ وَاحْضُنْهَا رَطْبَةً.',
      en: 'Aliquot eluate with fresh sterile tips, run 50 degree Celsius heat and 5-minute pH 2.2 acid pretreatments, spread on BCYE and GVPC charcoal agar, and incubate in a humid 36 degree box.',
    },
  },
  'legionella-scene3': {
    id: 'legionella-scene3',
    category: 'spotlight',
    text: {
      ar: 'شَغِّلِ الإِضَاءَةَ المَائِلَةَ لِفَحْصِ مُسْتَعْمَرَاتِ الزُّجَاجِ المُصَنْفَرِ، وَخَطِّطْ بِالعُرْوَةِ نِصْفَيِ الطَّبَقِ المَقْسُومِ لِتَأْكِيدِ اعْتِمَادِيَّةِ الحِمْضِ الأَمِينِيِّ، ثُمَّ احْسُبِ التَّرْكِيزَ النِّهَائِيَّ وَأَصْدِرِ القَرَارَ.',
      en: 'Toggle oblique light to inspect ground-glass colonies, streak both BCYE+Cys and BCYE-Cys halves with the loop, calculate confirmed CFU per liter, and issue your public health verdict.',
    },
  },
  'legionella-labpad': {
    id: 'legionella-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفَكِّرَةِ المَرْجِعِيَّةِ لِمُرَاجَعَةِ حُدُودِ مِيَاهِ المُسْتَشْفَيَاتِ وَأَبْرَاجِ التَّبْرِيدِ، وَأَسْرَارِ الفَحْمِ الأَسْوَدِ وَالمُعَالَجَةِ الحَرَارِيَّةِ وَمُعَادَلَةِ الحِسَابِ القِيَاسِيَّةِ.',
      en: 'Open LabPad anytime to inspect Matrix B hospital vs. Matrix C cooling tower action limits, charcoal agar chemistry, and the ISO 11731 CFU per liter equation.',
    },
  },
  legionella_intro: {
    id: 'legionella_intro',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ الكَشْفِ وَالعَدِّ الكَمِّيِّ لِبَكْتِيرْيَا اللِّيجْيُونِيلَا فِي المِيَاهِ. اخْتَرْ مَصْفُوفَةَ مِيَاهِ المُسْتَشْفَى أَوْ بُرْجِ التَّبْرِيدِ الصِّنَاعِيِّ، لِبَدْءِ التَّرْشِيحِ الغِشَائِيِّ.',
      en: 'Welcome to the ISO 11731 Legionella Water QC Lab. Select Hospital Hot Water Matrix B or Industrial Cooling Tower Matrix C to start membrane filtration.',
    },
  },
  legionella_scene1_elution: {
    id: 'legionella_scene1_elution',
    category: 'step-complete',
    text: {
      ar: 'ثَبِّتْ غِشَاءَ المِيكْرُونَاتِ الدَّقِيقَةِ بِالمِلْقَطِ ثُمَّ أَقْفِلِ القُمْعَ وَرَشِّحِ المَاءَ بِالتَّفْرِيغِ، وَبَعْدَ ذَلِكَ انْقُلِ الغِشَاءَ إِلَى المَحْلُولِ المِلْحِيِّ وَرُجَّهُ جَيِّدًا لِفَصْلِ البَكْتِيرْيَا.',
      en: 'Mount the 0.2 micrometer filter, lock the funnel, pour water, vacuum filter to 100 percent, then transfer the membrane to Page’s Saline and shake to elute cells.',
    },
  },
  legionella_scene2_pretreat: {
    id: 'legionella_scene2_pretreat',
    category: 'step-complete',
    text: {
      ar: 'رَكِّبْ طَرَفًا مُعَقَّمًا جَدِيدًا لِتَوْزِيعِ المُسْتَخْلَصِ عَلَى الأَنَابِيبِ الثَّلَاثَةِ، مَعَ الحِرْصِ عَلَى ضَبْطِ الحَمَّامِ المَائِيِّ عِنْدَ خَمْسِينَ دَرَجَةً مِئَوِيَّةً، وَاحْتِرَامِ نَافِذَةِ الخَمْسِ دَقَائِقَ لِلْحَمْضِ.',
      en: 'Aliquot eluate with sterile tips, keep the water bath at 50 degrees Celsius, complete the 5-minute acid shock, spread charcoal plates with the L-spreader, and incubate in the humidified 36 degree box.',
    },
  },
  legionella_scene3_verdict: {
    id: 'legionella_scene3_verdict',
    category: 'step-complete',
    text: {
      ar: 'تَفَحَّصِ الأَطْبَاقَ الفَحْمِيَّةَ السَّوْدَاءَ بِالإِضَاءَةِ المَائِلَةِ، وَخَطِّطِ العَزْلَةَ عَلَى الطَّبَقِ المَقْسُومِ لِاخْتِبَارِ الحَاجَةِ الإِلْزَامِيَّةِ لِلْحِمْضِ الأَمِينِيِّ، ثُمَّ احْسُبِ النَّتِيجَةَ النِّهَائِيَّةَ.',
      en: 'Inspect the black charcoal plates with oblique illumination, streak the split BCYE+Cys and BCYE-Cys plate with your loop, calculate confirmed CFU per liter, and submit your verdict.',
    },
  },
  legionella_err_overheat: {
    id: 'legionella_err_overheat',
    category: 'step-complete',
    text: {
      ar: 'تَحْذِيرٌ مَخْبَرِيٌّ. رَفْعُ دَرَجَةِ حَرَارَةِ الحَمَّامِ المَائِيِّ فَوْقَ خَمْسٍ وَخَمْسِينَ دَرَجَةً مِئَوِيَّةً يَقْتُلُ بَكْتِيرْيَا اللِّيجْيُونِيلَا نَفْسَهَا وَيُعْطِي نَتِيجَةً سَلْبِيَّةً كَاذِبَةً.',
      en: 'Laboratory warning. Heating above 55 degrees Celsius destroys Legionella itself and causes false-negative results.',
    },
  },
  legionella_err_acid: {
    id: 'legionella_err_acid',
    category: 'step-complete',
    text: {
      ar: 'تَنْبِيهٌ دَقِيقٌ. تَجَاوُزُ زَمَنِ الصَّدْمَةِ الحَمْضِيَّةِ بَعْدَ خَمْسِ دَقَائِقَ يَبْدَأُ بِإِضْعَافِ خَلَايَا اللِّيجْيُونِيلَا وَتَقْلِيلِ فُرْصَةِ اسْتِرْدَادِهَا عَلَى الآغَارِ.',
      en: 'Timing warning. Exceeding the 5-minute acid buffer shock reduces Legionella viability on selective agar.',
    },
  },
  legionella_complete_pass: {
    id: 'legionella_complete_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْقَنْتَ بُرُوتُوكُولَ الكَشْفِ عَنِ اللِّيجْيُونِيلَا وَالمُعَالَجَةَ الحَرَارِيَّةَ وَالحَمْضِيَّةَ وَالتَّأْكِيدَ بِالْحِمْضِ الأَمِينِيِّ وَحِسَابَ التَّرْكِيزِ بِكُلِّ احْتِرَافِيَّةٍ.',
      en: 'Well done. You mastered ISO 11731 membrane filtration, selective heat and acid pretreatments, L-cysteine split confirmation, and CFU per liter risk auditing.',
    },
  },
  legionella_complete_fail: {
    id: 'legionella_complete_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ نَتِيجَةَ الطَّبَقِ المَقْسُومِ وَمُعَامِلَاتِ التَّرْكِيزِ فِي المَاءِ فِي التَّقْرِيرِ العِلْمِيِّ، ثُمَّ أَعِدِ التَّجْرِبَةَ لِإِتْقَانِ كَافَّةِ المَعَايِيرِ الدُّسْتُورِيَّةِ.',
      en: 'Review your split-plate cysteine confirmation and concentration volume factors in the scientific report, then retry the assay.',
    },
  },
  'chem-std-weigh': {
    id: 'chem-std-weigh',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ حَاجِزَ الهَوَاءِ الزُّجَاجِيَّ وَضَعْ قَارِبَ الوَزْنِ عَلَى الكَفَّةِ، ثُمَّ اضْغَطْ زِرَّ التَّصْفِيرِ وَزِنِ البَلُّورَاتِ الزَّرْقَاءَ بِدِقَّةٍ قَبْلَ إِغْلَاقِ الحَاجِزِ.',
      en: 'Open the glass draft shield, place the weighing boat on the pan, press TARE to zero, weigh 6.2420 grams with the spatula, and close the shield.',
    },
  },
  'chem-std-rinse': {
    id: 'chem-std-rinse',
    category: 'spotlight',
    text: {
      ar: 'أَذِبِ البَلُّورَاتِ فِي البِيكَرِ بِالكَامِلِ، ثُمَّ اسْكُبِ المَحْلُولَ عَبْرَ القُمْعِ فِي الدَّوْرَقِ الحَجْمِيِّ وَاشْطُفِ الجُدْرَانَ مَرَّتَيْنِ بِالمَاءِ المُقَطَّرِ.',
      en: 'Dissolve the crystals completely in the beaker, pour through the funnel into the 250 milliliter volumetric flask, and rinse twice quantitatively.',
    },
  },
  'chem-std-meniscus': {
    id: 'chem-std-meniscus',
    category: 'spotlight',
    text: {
      ar: 'اضْبُطْ زَاوِيَةَ النَّظَرِ عَلَى مُسْتَوَى العَيْنِ الصِّفْرِيِّ وَأَكْمِلْ بِالقَطَّارَةِ حَتَّى يَلْمَسَ قَاعُ التَّقَعُّرِ الخَطَّ، ثُمَّ سُدَّ الدَّوْرَقَ وَاقْلِبْهُ عَشْرَ مَرَّاتٍ.',
      en: 'Align the eye-level angle to zero degrees, top up drop-by-drop with the Pasteur dropper to the mark, cap the flask, and invert ten times.',
    },
  },
  'chem-std-labpad': {
    id: 'chem-std-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَلِيلَ المِفْكِّرَةِ المَخْبَرِيَّةِ لِمُرَاجَعَةِ مُعَادَلَةِ التَّخْفِيفِ الكَمِّيِّ وَالْكُتْلَةِ المُولِيَّةِ وَحُدُودِ الجَوْدَةِ وَسِجِلِّ الدِّقَّةِ التَّحْلِيلِيَّةِ.',
      en: 'Open LabPad anytime to review stoichiometry mass formulas, quantitative dilution equations, and the one point five percent acceptance criteria.',
    },
  },
  welcome_standard_solution: {
    id: 'welcome_standard_solution',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ تَحْضِيرِ المَحَالِيلِ القِيَاسِيَّةِ وَالتَّخْفِيفِ الكَمِّيِّ. ابْدَأْ بِحِسَابِ الكُتْلَةِ وَتَصْفِيرِ المِيزَانِ التَّحْلِيلِيِّ لِتَحْضِيرِ المَحْلُولِ الأُمِّ.',
      en: 'Welcome to the Standard Solutions Preparation and Quantitative Dilution laboratory. Calculate and weigh your primary standard cleanly to prepare the stock solution.',
    },
  },
  verdict_standard_solution_pass: {
    id: 'verdict_standard_solution_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. أَتْمَمْتَ التَّوْزِينَ الدَّقِيقَ وَالشَّطْفَ الكَمِّيَّ وَضَبْطَ التَّقَعُّرِ وَالتَّخْفِيفَ القِيَاسِيَّ ضِمْنَ حُدُودِ الجَوْدَةِ العِلْمِيَّةِ.',
      en: 'Excellent work! You completed primary standard weighing, quantitative rinsing, meniscus leveling, and volumetric dilution well within quality control tolerance.',
    },
  },
  verdict_standard_solution_fail: {
    id: 'verdict_standard_solution_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ تَقْرِيرَ التَّشْرِيحِ التَّحْلِيلِيِّ لِلْأَخْطَاءِ فِي الوَزْنِ أَوِ الشَّطْفِ أَوِ اخْتِلَافِ المَنْظَرِ، ثُمَّ أَعِدِ التَّجْرِبَةَ بِدِقَّةٍ مَخْبَرِيَّةٍ.',
      en: 'Review the quantitative stoichiometry autopsy for weighing, rinsing, parallax, or homogenization errors, then retry the preparation carefully.',
    },
  },
  'thermo-nest-calibrate': {
    id: 'thermo-nest-calibrate',
    category: 'spotlight',
    text: {
      ar: 'ادْمِجِ الكُوبَ الثَّانِيَ دَاخِلَ الأَوَّلِ لِلْعَزْلِ الحَرَارِيِّ، ثُمَّ اسْكُبِ المَاءَ البَارِدَ وَالسَّاخِنَ وَأَغْلِقِ الغِطَاءَ وَأَدْخِلِ المَجَسَّ فِي مُنْتَصَفِ السَّائِلِ لِمُعَايَرَةِ السَّعَةِ الحَرَارِيَّةِ.',
      en: 'Nest the inner polystyrene cup for insulation, pour cold and warm water, cap the lid, and insert the probe mid-depth to calibrate the calorimeter constant.',
    },
  },
  'thermo-exothermic': {
    id: 'thermo-exothermic',
    category: 'spotlight',
    text: {
      ar: 'اسْكُبْ مَحْلُولَ حِمْضِ الهِيدْرُوكْلُورِيكِ ثُمَّ هِيدْرُوكْسِيدَ الصُّودِيُومِ، وَأَغْلِقِ الغِطَاءَ وَحَرِّكِ السِّلْكَ لِرَصْدِ ارْتِفَاعِ الحَرَارَةِ فِي تَفَاعُلِ التَّعَادُلِ الطَّارِدِ.',
      en: 'Pour hydrochloric acid then sodium hydroxide, cap the lid, and stir smoothly to track the temperature rise of the exothermic neutralization.',
    },
  },
  'thermo-endothermic': {
    id: 'thermo-endothermic',
    category: 'spotlight',
    text: {
      ar: 'صَفِّرْ قَارِبَ الوَزْنِ ثُمَّ زِنْ ثَمَانِيَةً فَاصِلَةً صِفْرَ صِفْرَ أَرْبَعَةَ صِفْرَ غِرَامَاتٍ مِنْ نِتْرَاتِ الأَمُونِيُومِ وَأَذِبْهَا فِي المَسْعَرِ لِمُشَاهَدَةِ التَّبْرِيدِ المَاصِّ لِلْحَرَارَةِ.',
      en: 'Tare the weighing boat, weigh eight point zero zero four zero grams of ammonium nitrate, and dissolve it in the cup to observe endothermic cooling.',
    },
  },
  'thermo-labpad': {
    id: 'thermo-labpad',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ نُقْطَتَيِ المُنْحَنَى لِتَمْدِيدِ خَطِّ التَّبْرِيدِ عَكْسِيًّا نَحْوَ لَحْظَةِ الخَلْطِ، ثُمَّ افْتَحِ المِفْكِّرَةَ المَخْبَرِيَّةَ لِمُرَاجَعَةِ مُعَادَلَاتِ المُحْتَوَى الحَرَارِيِّ.',
      en: 'Drag the tail anchor dots to back-extrapolate to mixing time, and open LabPad anytime for First Law equations and acceptance tolerances.',
    },
  },
  welcome_calorimetry: {
    id: 'welcome_calorimetry',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ المَسْعَرَاتِ وَالكِيمِيَاءِ الحَرَارِيَّةِ. ابْدَأْ بِتَجْمِيعِ الأَكْوَابِ المُزْدَوَجَةِ وَمُعَايَرَةِ السَّعَةِ الحَرَارِيَّةِ لِلْمَسْعَرِ.',
      en: 'Welcome to the Calorimetry and Thermochemistry laboratory. Begin by nesting the double insulating cups and calibrating the calorimeter heat capacity.',
    },
  },
  verdict_calorimetry_pass: {
    id: 'verdict_calorimetry_pass',
    category: 'verdict',
    text: {
      ar: 'مُمْتَازٌ. لَقَدْ قِسْتَ حَرَارَةَ التَّعَادُلِ الطَّارِدَةِ وَحَرَارَةَ الإِذَابَةِ المَاصَّةِ مَعَ الاسْتِيفَاءِ العَكْسِيِّ ضِمْنَ حُدُودِ الجَوْدَةِ.',
      en: 'Excellent work! You quantified both exothermic neutralization and endothermic dissolution enthalpies accurately within quality control tolerance.',
    },
  },
  verdict_calorimetry_fail: {
    id: 'verdict_calorimetry_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ تَقْرِيرَ التَّشْرِيحِ الحَرَارِيِّ لِلْأَخْطَاءِ فِي العَزْلِ أَوِ التَّصْفِيرِ أَوِ الإِشَارَاتِ، ثُمَّ أَعِدِ التَّجْرِبَةَ بِدِقَّةٍ مَخْبَرِيَّةٍ.',
      en: 'Review the quantitative thermochemistry autopsy for insulation, tare, calibration, or sign errors, then repeat the experiment carefully.',
    },
  },
  'spotlight-lab-mode-toggle': {
    id: 'spotlight-lab-mode-toggle',
    category: 'spotlight',
    text: {
      ar: 'تَعَلَّمِ الخُطُوَاتِ بِأَمَانٍ فِي وَضْعِ التَّدْرِيبِ، وَعِنْدَمَا تَكُونُ مُسْتَعِدًّا انْتَقِلْ إِلَى وَضْعِ الامْتِحَانِ لِلتَّطْبِيقِ بِحُرِّيَّةٍ تَامَّةٍ دُونَ تَنْبِيهَاتٍ مُسْبَقَةٍ، حَيْثُ يُؤَثِّرُ كُلُّ قَرَارٍ فِي التَّقْرِيرِ النِّهَائِيِّ.',
      en: "Learn step-by-step in Training Mode. When you're ready, switch to Exam Mode for full freedom with no hand-holding, where every decision shapes your final diagnostic report.",
    },
  },
  welcome_kinetics: {
    id: 'welcome_kinetics',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ تَفَاعُلِ سَاعَةِ اليُودِ وَحَرَكِيَّةِ التَّفَاعُلِ الكِيمِيَائِيِّ. ابْدَأْ بِتَحْضِيرِ التَّشْغِيلِ الأَسَاسِيِّ وَقِيَاسِ زَمَنِ الوَمِيضِ بِدِقَّةٍ.',
      en: 'Welcome to the Iodine Clock Reaction and Chemical Kinetics laboratory. Begin by preparing Run 1 and timing the sharp blue-black flash.',
    },
  },
  'kinetics-baseline': {
    id: 'kinetics-baseline',
    category: 'spotlight',
    text: {
      ar: 'عَبِّئِ الدَّوْرَقَيْنِ بِمَقَادِيرِ التَّشْغِيلِ الأَوَّلِ بِحَجْمٍ كُلِّيٍّ خَمْسِينَ مِلِّيلِتْرًا، ثُمَّ اسْكُبْ وَاضْغَطْ ابْدَأْ وَتَوَقَّفْ عِنْدَ الوَمِيضِ الأَزْرَقِ.',
      en: 'Dispense Run 1 reagents to fifty milliliters total, pour Flask B into Flask A, start the stopwatch, swirl, and stop on the blue-black flash.',
    },
  },
  'kinetics-orders': {
    id: 'kinetics-orders',
    category: 'spotlight',
    text: {
      ar: 'ضَاعِفْ تَرْكِيزَ كُلِّ مُتَفَاعِلٍ عَلَى حِدَةٍ مَعَ إِنْقَاصِ المَاءِ إِلَى ثَلَاثَةَ عَشَرَ مِلِّيلِتْرًا لِثَبَاتِ الحَجْمِ الكُلِّيِّ.',
      en: 'Double iodide and persulfate separately while lowering water to thirteen milliliters to keep total volume constant.',
    },
  },
  'kinetics-bath': {
    id: 'kinetics-bath',
    category: 'spotlight',
    text: {
      ar: 'ضَعِ الدَّوْرَقَيْنِ فِي الحَمَّامِ المَائِيِّ عِنْدَ خَمْسٍ وَثَلَاثِينَ وَخَمْسٍ وَأَرْبَعِينَ دَرَجَةً مِئَوِيَّةً وَانْتَظِرِ الاتِّزَانَ الحَرَارِيَّ قَبْلَ المَزْجِ.',
      en: 'Dock both flasks in the thermostatic water bath at thirty-five and forty-five degrees Celsius until equilibrated before mixing.',
    },
  },
  'kinetics-labpad': {
    id: 'kinetics-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ دَفْتَرَ المَخْبَرِ لِمُرَاجَعَةِ قَانُونِ السُّرْعَةِ وَمُعَادَلَةِ أَرِينْيُوسْ وَحُدُودِ الجَوْدَةِ.',
      en: 'Open LabPad anytime to review the rate law, Arrhenius equation, and six percent quality tolerances.',
    },
  },
  verdict_kinetics_pass: {
    id: 'verdict_kinetics_pass',
    category: 'verdict',
    text: {
      ar: 'أَحْسَنْتَ. لَقَدْ حَدَّدْتَ رُتَبَ التَّفَاعُلِ وَثَابِتَ السُّرْعَةِ وَطَاقَةَ التَّنْشِيطِ ضِمْنَ حُدُودِ ضَبْطِ الجَوْدَةِ.',
      en: 'Excellent work! You determined the reaction orders, rate constant, and activation energy within quality control tolerance.',
    },
  },
  verdict_kinetics_fail: {
    id: 'verdict_kinetics_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ تَقْرِيرَ التَّشْرِيحِ الكَمِّيِّ لِلْأَخْطَاءِ فِي الحَجْمِ الكُلِّيِّ أَوِ التَّوْقِيتِ أَوِ الحَرَارَةِ ثُمَّ أَعِدِ التَّجْرِبَةَ.',
      en: 'Review the quantitative autopsy report for total volume, timing, indicator, or equilibration errors, then retry the experiment.',
    },
  },
  welcome_equilibrium: {
    id: 'welcome_equilibrium',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مَخْبَرِ الاتِّزَانِ الكِيمْيَائِيِّ وَالتَّحْلِيلِ النَّوْعِيِّ. اسْحَبِ القَطَّارَاتِ وَالأَنَابِيبَ مُبَاشَرَةً فَوْقَ المِنَصَّةِ لِاسْتِكْشَافِ مَبْدَأِ لُو شَاتِيلْيِه وَفَصْلِ الكَاتْيُونَاتِ.',
      en: 'Welcome to the Chemical Equilibrium and Qualitative Analysis lab. Drag droppers and test tubes directly on the bench to explore Le Chatelier shifts and identify unknown cations.',
    },
  },
  'eq-le-chatelier': {
    id: 'eq-le-chatelier',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ قَطَّارَاتِ الحَمْضِ وَالمَاءِ وَنَتْرَاتِ الفِضَّةِ فَوْقَ الأُنْبُوبِ الأَوَّلِ، وَضَعِ الثَّانِيَ فِي الحَمَّامِ السَّاخِنِ وَالثَّلْجِيِّ.',
      en: 'Drag acid, water, and silver nitrate droppers over Tube 1, and move Tube 2 between the hot and ice baths.',
    },
  },
  'eq-group1-ksp': {
    id: 'eq-group1-ksp',
    category: 'spotlight',
    text: {
      ar: 'رَسِّبِ المَجْمُوعَةَ الأُولَى بِحَمْضِ الهِيدْرُوكلُورِيكِ، وَوَازِنِ الأُنْبُوبَ دَاخِلَ جِهَازِ الطَّرْدِ المَرْكَزِيِّ قَبْلَ التَّسْخِينِ.',
      en: 'Precipitate Group I with hydrochloric acid and balance the centrifuge rotor with the water tube before heating.',
    },
  },
  'eq-group2-ph': {
    id: 'eq-group2-ph',
    category: 'spotlight',
    text: {
      ar: 'قِسْ دَرَجَةَ الحُمُوضَةِ بِالشَّرِيطِ، ثُمَّ افْصِلِ النُّحَاسَ بِفَائِضِ الأَمُونْيَا وَأَكِّدِ الحَدِيدَ بِثَيُوسِيَانَاتِ البُوتَاسْيُومِ.',
      en: 'Check pH with the indicator strip, separate copper with excess ammonia, and confirm iron using thiocyanate.',
    },
  },
  'eq-labpad': {
    id: 'eq-labpad',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ سِجِلَّ المُلَاحَظَاتِ أَوْ دَفْتَرَ المَخْبَرِ لِمُرَاجَعَةِ مُخَطَّطِ الفَصْلِ النَّوْعِيِّ وَقِيَمِ ثَابِتِ الذَّائِبِيَّةِ.',
      en: 'Open the Observation Log or LabPad anytime to review the qualitative separation flowchart and Ksp criteria.',
    },
  },
  verdict_equilibrium_pass: {
    id: 'verdict_equilibrium_pass',
    category: 'verdict',
    text: {
      ar: 'عَمَلٌ مُمْتَازٌ. لَقَدْ شَخَّصْتَ جَمِيعَ الكَاتْيُونَاتِ المَجْهُولَةِ وَأَتْقَنْتَ الفَصْلَ الانْتِقَائِيَّ وَاتِّزَانَ الكُوبَالْتِ.',
      en: 'Excellent work! You correctly identified every unknown cation and mastered selective separation and cobalt equilibrium.',
    },
  },
  verdict_equilibrium_fail: {
    id: 'verdict_equilibrium_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ تَقْرِيرَ التَّشْرِيحِ لِتَعْرِفَ سَبَبَ اخْتِلَافِ النَّتِيجَةِ أَوْ خَطَإِ الطَّرْدِ المَرْكَزِيِّ ثُمَّ أَعِدِ المُحَاوَلَةَ.',
      en: 'Review the autopsy report to check centrifuge balance, separation order, or cation identification, then retry.',
    },
  },
  welcome_redox_titration: {
    id: 'welcome_redox_titration',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مَخْبَرِ مُعَايَرَةِ الأَكْسَدَةِ وَالِاخْتِزَالِ. امْلَأِ السَّحَّاحَةَ، أَخْرِجْ فُقَّاعَةَ الهَوَاءِ، وَأَدِرِ الصُّنْبُورَ بِيَدِكَ لِضَبْطِ نُقْطَةِ التَّكَافُؤِ.',
      en: 'Welcome to the Redox Titration lab. Fill the burette, bleed the air bubble, and rotate the stopcock by hand to capture the exact equivalence point.',
    },
  },
  'redox-burette-prep': {
    id: 'redox-burette-prep',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ قَارُورَةَ المَحْلُولِ القِيَاسِيِّ فَوْقَ قُمْعِ السَّحَّاحَةِ، ثُمَّ أَخْرِجِ الفُقَّاعَةَ دَاخِلَ كَأْسِ النُّفَايَاتِ وَاقْرَأِ التَّدْرِيجَ عِنْدَ مُسْتَوَى العَيْنِ.',
      en: 'Drag the titrant bottle onto the burette funnel, bleed the tip bubble into the waste beaker, and read at eye level.',
    },
  },
  'redox-permang-endpoint': {
    id: 'redox-permang-endpoint',
    category: 'spotlight',
    text: {
      ar: 'أَضِفْ حَمْضَ الكِبْرِيتِيكِ الحَقِيقِيَّ وَلَيْسَ الهِيدْرُوكلُورِيكَ، ثُمَّ سَخِّنْ مَحْلُولَ الأُوكْسَالَاتِ إِلَى خَمْسٍ وَسِتِّينَ دَرَجَةً قَبْلَ المُعَايَرَةِ.',
      en: 'Acidify with sulfuric acid rather than hydrochloric acid, and heat oxalate to sixty-five degrees before titrating.',
    },
  },
  'redox-iodometry-starch': {
    id: 'redox-iodometry-starch',
    category: 'spotlight',
    text: {
      ar: 'فِي اليُودُومِتْرِيَّةِ، عَايِرِ اليُودَ حَتَّى يَصْبِحَ أَصْفَرَ بَاهِتًا ثُمَّ أَضِفِ النَّشَا وَأَكْمِلْ نُقْطَةً بِنُقْطَةٍ حَتَّى يَخْتَفِيَ اللَّوْنُ الأَزْرَقُ.',
      en: 'In iodometry, titrate until pale straw yellow before adding starch, then continue dropwise until colorless.',
    },
  },
  verdict_redox_pass: {
    id: 'verdict_redox_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مُتْقَنٌ. لَقَدْ حَسَبْتَ تَرَاكِيزَ الأَكْسَدَةِ وَالِاخْتِزَالِ ضِمْنَ حَدِّ الدِّقَّةِ القِيَاسِيِّ.',
      en: 'Excellent work! You determined all redox concentrations within the analytical quality-control tolerance.',
    },
  },
  verdict_redox_fail: {
    id: 'verdict_redox_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ تَقْرِيرَ التَّشْرِيحِ لِلْتَّحَقُّقِ مِنْ فُقَّاعَةِ السَّحَّاحَةِ أَوْ نَوْعِ الحَمْضِ أَوْ تَوْقِيتِ النَّشَا أَوْ زَاوِيَةِ القِرَاءَةِ.',
      en: 'Review the autopsy report to check for tip air bubbles, acid choice, starch timing, or parallax error, then retry.',
    },
  },
  // ==================== ANATOMY & CARDIAC ECG ====================
  welcome_cardiac_ecg: {
    id: 'welcome_cardiac_ecg',
    category: 'welcome',
    text: {
      ar: 'مَرْحَبًا بِكَ فِي مُخْتَبَرِ فِسْيُولُوجِيَا القَلْبِ وَتَخْطِيطِ القَلْبِ الكَهْرَبَائِيّ. ثَبِّتِ الأَقْطَابَ وَحَلِّلْ مَوْجَاتِ التَّخْطِيطِ بِدِقَّةٍ.',
      en: 'Welcome to the Cardiovascular Physiology and ECG Tracing lab. Place the electrodes and analyze the waveform accurately.',
    },
  },
  'ecg-leads': {
    id: 'ecg-leads',
    category: 'spotlight',
    text: {
      ar: 'ثَبِّتْ أَقْطَابَ الأَطْرَافِ القِيَاسِيَّةِ فِي مَوَاضِعِهَا التَّشْرِيحِيَّةِ الصَّحِيحَةِ لِلحُصُولِ عَلَى إِشَارَةٍ نَقِيَّةٍ.',
      en: 'Attach the standard limb electrodes to their anatomical sites to obtain a clean ECG signal.',
    },
  },
  'ecg-monitor': {
    id: 'ecg-monitor',
    category: 'spotlight',
    text: {
      ar: 'رَاقِبْ شَاشَةَ التَّخْطِيطِ لِقِيَاسِ فَتْرَةِ بِي آر وَعَرْضِ كِيُو آر إِس بِالمِلِّي ثَانِيَةِ وَالسِّعَةِ بِالمِلِّي فُولْت.',
      en: 'Monitor the live trace to measure PR interval and QRS duration in milliseconds and amplitude in millivolts.',
    },
  },
  'ecg-workload': {
    id: 'ecg-workload',
    category: 'spotlight',
    text: {
      ar: 'فَعِّلْ وَضْعَ الجُهْدِ لِمُقَارَنَةِ مُعَدَّلِ النَّبْضِ وَالنِّتَاجِ القَلْبِيّ مَعَ حَالَةِ الرَّاحَةِ.',
      en: 'Switch on the exercise workload to compare heart rate and cardiac output against resting values.',
    },
  },
  step_ecg_placed: {
    id: 'step_ecg_placed',
    category: 'step-complete',
    text: {
      ar: 'مُمْتَازٌ. تَمَّ تَوْصِيلُ الأَقْطَابِ وَيُمْكِنُكَ الآنَ تَحْلِيلُ المَوْجَاتِ القَلْبِيَّةِ.',
      en: 'Great job! Electrodes are connected and the cardiac waveform is ready for analysis.',
    },
  },
  verdict_ecg_pass: {
    id: 'verdict_ecg_pass',
    category: 'verdict',
    text: {
      ar: 'أَدَاءٌ مُتَمَيِّزٌ. لَقَدْ فَسَّرْتَ مَوْجَاتِ تَخْطِيطِ القَلْبِ وَفُتُرَاتِهِ بِدِقَّةٍ فِسْيُولُوجِيَّةٍ عَالِيَةٍ.',
      en: 'Excellent work! You accurately interpreted the ECG waves, intervals, and cardiac output response.',
    },
  },
  verdict_ecg_fail: {
    id: 'verdict_ecg_fail',
    category: 'verdict',
    text: {
      ar: 'رَاجِعْ مَوَاضِعَ الأَقْطَابِ وَقِيَمَ الفَتَرَاتِ الطَّبِيعِيَّةِ ثُمَّ أَعِدِ التَّقْيِيمَ.',
      en: 'Review the electrode placements and normal interval bounds, then try the assessment again.',
    },
  },
  // Clinical PCR & Agarose Gel Electrophoresis (Batch 3)
  'clinical-pcr-intro': {
    id: 'clinical-pcr-intro',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ أُنْبُوبَ إِي دِي تِي إِيه البَنَفْسَجِيَّ لِاسْتِخْلَاصِ الحَمْضِ النَّوَوِيِّ، ثُمَّ اضْبُطِ المَبْرَمِجَ الحَرَارِيَّ عَلَى ثَمَانٍ وَخَمْسِينَ دَرَجَةً مِئَوِيَّةً.',
      en: 'Draw the Purple EDTA tube for DNA extraction, then dial the thermal cycler annealing temperature to 58 degrees Celsius.',
    },
  },
  'clinical-pcr-gel': {
    id: 'clinical-pcr-gel',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ المِشْطَ لِلْأَعْلَى، وَصِلِ القَابِسَ الأَسْوَدَ بِالأَعْلَى وَالأَحْمَرَ بِالأَسْفَلِ، ثُمَّ قِسِ الحُزَمَ بِالمِسْطَرَةِ تَحْتَ الأَشِعَّةِ فَوْقَ البَنَفْسَجِيَّةِ.',
      en: 'Pull the gel comb up, connect the Black plug at the top and Red plug at the bottom, then measure bands under UV light.',
    },
  },

  // ==================== WAVE-1 CHEMISTRY LABS (VOICE SCRIPTS) ====================
  'standard-solution-dilution': {
    id: 'standard-solution-dilution',
    category: 'spotlight',
    text: {
      ar: 'افْتَحْ حَاجِزَ الهَوَاءِ، ضَعْ قَارِبَ الوَزْنِ وَاضْغَطْ تَصْفِيرَ، ثُمَّ زِنْ سِتَّةً وَمِئَتَيْنِ وَاثْنَيْنِ وَأَرْبَعِينَ جُزْءًا مِنَ الأَلْفِ غِرَامًا مِنْ كِبْرِيتَاتِ النُّحَاسِ المَائِيَّةِ. أَذِبِ البَلُّورَاتِ وَاشْطُفِ الكَأْسَ مَرَّتَيْنِ فِي دَوْرَقِ مِئَتَيْنِ وَخَمْسِينَ مِلِّيلِتْرًا، ثُمَّ اضْبُطِ التَّقَعُّرَ عِنْدَ صِفْرِ دَرَجَةٍ وَاقْلِبْهُ عَشْرَ مَرَّاتٍ قَبْلَ تَخْفِيفِ عِشْرِينَ مِلِّيلِتْرًا إِلَى مِئَةِ مِلِّيلِتْرٍ.',
      en: 'Open the draft shield, seat the weighing boat, press TARE, and weigh 6.2420 grams of copper sulfate pentahydrate. Dissolve and rinse twice into the 250 mL flask, level the meniscus at 0 degrees, invert 10 times, then pipette 20.00 mL into the 100 mL flask and mix 10 times.',
    },
  },
  'calorimetry-thermochemistry': {
    id: 'calorimetry-thermochemistry',
    category: 'spotlight',
    text: {
      ar: 'أَدْخِلِ الكُوبَ الثَّانِيَ لِلْعَزْلِ الحَرَارِيِّ وَعَايِرِ السَّعَةَ الحَرَارِيَّةَ لِلْمُسَعِّرِ بِالمَاءِ البَارِدِ وَالسَّاخِنِ. بَعْدَ ذَلِكَ قِسْ حَرَارَةَ تَعَادُلِ الحِمْضِ وَالقَاعِدَةِ الطَّارِدَةِ بِإِشَارَةٍ سَالِبَةٍ، وَحَرَارَةَ إِذَابَةِ نِتْرَاتِ الأَمُونْيُومِ المَاصَّةِ بِإِشَارَةٍ مُوجَبَةٍ، ثُمَّ نَفِّذِ الاسْتِيفَاءَ العَكْسِيَّ لِمَنْحَنَى التَّبْرِيدِ.',
      en: 'Nest the inner polystyrene cup for insulation and calibrate the calorimeter heat capacity with cold and warm water. Measure exothermic acid-base neutralization with a negative sign and endothermic ammonium nitrate dissolution with a positive sign, then back-extrapolate both cooling curves to zero time.',
    },
  },
  'iodine-clock-kinetics': {
    id: 'iodine-clock-kinetics',
    category: 'spotlight',
    text: {
      ar: 'حَضِّرْ مَحَالِيلَ الدَّوْرَقَيْنِ أَلِفٍ وَبَاءٍ بِثَبَاتِ الحَجْمِ الكُلِّيِّ عِنْدَ خَمْسِينَ مِلِّيلِتْرًا، ثُمَّ اسْكُبْ بَاءً فِي أَلِفٍ وَقِسْ زَمَنَ الوَمِيضِ الأَزْرَقِ الدَّاكِنِ. كَرِّرِ القِيَاسَ عِنْدَ خَمْسَةٍ وَثَلَاثِينَ وَخَمْسَةٍ وَأَرْبَعِينَ دَرَجَةً مِئَوِيَّةً، وَحَوِّلِ الحَرَارَةَ إِلَى كَلْفِن لِحِسَابِ طَاقَةِ التَّنْشِيطِ.',
      en: 'Prepare flasks A and B keeping total volume constant at 50.0 mL, pour B into A, and time the blue-black flash. Repeat in the water bath at 35 and 45 degrees Celsius, convert temperatures to Kelvin, and solve the orders, rate constant, and activation energy.',
    },
  },
  'equilibrium-ksp-qualitative': {
    id: 'equilibrium-ksp-qualitative',
    category: 'spotlight',
    text: {
      ar: 'رَاقِبْ تَحَوُّلَ مُعَقَّدِ الكُوبَالْتِ بَيْنَ الوَرْدِيِّ وَالأَزْرَقِ وِفْقَ مَبْدَأِ لُو شَاتِيلْيِه. بَعْدَ ذَلِكَ افْصِلِ الكَاتِيُونَاتِ بِإِضَافَةِ حِمْضِ الهِيدْرُوكْلُورِيكِ، وَوَازِنْ جِهَازَ الطَّرْدِ المَرْكَزِيِّ بِأُنْبُوبِ المَاءِ، ثُمَّ أَكِّدْ وُجُودَ الرَّصَاصِ وَالفِضَّةِ وَالنُّحَاسِ وَالحَدِيدِ بِالقَطَّارَاتِ التَّأْكِيدِيَّةِ.',
      en: 'Observe pink-to-blue shifts of the cobalt complex under Le Chatelier stress. Then add 6 M HCl, balance the centrifuge with the water counterbalance tube, decant cleanly, and confirm lead, silver, copper, and iron ions sequentially.',
    },
  },
  'redox-titration': {
    id: 'redox-titration',
    category: 'spotlight',
    text: {
      ar: 'امْلَأِ السَّحَاحَةَ بِمَحْلُولِ البَرْمَنْغَنَاتِ وَأَخْرِجْ فَقَّاعَةَ الهَوَاءِ مِنَ الطَّرَفِ. حَمِّضْ بِحِمْضِ الكِبْرِيتِيكِ فَقَطْ، وَسَخِّنِ الأُوكْسَالَاتِ قَبْلَ المُعَايَرَةِ حَتَّى اللَّوْنِ الوَرْدِيِّ البَاهِتِ، وَاقْرَأِ الحَافَّةَ العُلْيَا لِلْهَلَالَةِ المُعْتِمَةِ. فِي المُعَايَرَةِ اليُودِيَّةِ أَخِّرْ إِضَافَةَ النَّشَا حَتَّى اللَّوْنِ الأَصْفَرِ القَشِّيِّ البَاهِتِ.',
      en: 'Fill the burette with permanganate and bleed the air bubble from the tip. Acidify exclusively with sulfuric acid, heat oxalate before titrating to faint pink, and read the top edge of the opaque meniscus. In iodometry, delay starch until pale straw yellow.',
    },
  },
  'uv-vis-beer-lambert': {
    id: 'uv-vis-beer-lambert',
    category: 'spotlight',
    text: {
      ar: 'امْسَحِ الوَجْهَ الشَّفَّافَ لِلْكُوفِيتِ بِوَرَقِ العَدَسَاتِ، وَأَخْرِجْ فَقَّاعَاتِ الهَوَاءِ، ثُمَّ وَجِّهِ الوَجْهَ الصَّافِيَ فِي اتِّجَاهِ الحُزْمَةِ الضَّوْئِيَّةِ. أَغْلِقِ الغِطَاءَ وَصَفِّرِ الجِهَازَ بِالمَاءِ المُقَطَّرِ، وَحَرِّكْ مُؤَشِّرَ الطُّولِ المَوْجِيِّ حَتَّى خَمْسِمِئَةٍ وَخَمْسَةٍ وَعِشْرِينَ نَانُومِتْرًا. قِسِ المَحَالِيلَ القِيَاسِيَّةَ وَالمَجْهُولَيْنِ، وَخَفِّفِ العَيِّنَةَ بَاءَ بِنِسْبَةِ وَاحِدٍ إِلَى اثْنَيْنِ إِذَا تَجَاوَزَتِ الامْتِصَاصِيَّةُ وَاحِدًا صَحِيحًا.',
      en: 'Wipe the clear cuvette faces with lens tissue, remove air bubbles, and orient the optical windows along the light beam. Close the lid and zero with distilled water, then sweep the wavelength dial to 525 nanometers. Measure all standards and both unknowns, and dilute Unknown B one-to-two when absorbance exceeds 1.0.',
    },
  },
  'biomolecules-qualitative-tests': {
    id: 'biomolecules-qualitative-tests',
    category: 'spotlight',
    text: {
      ar: 'اسْكُبْ مَلِيْلِتْرَيْنِ مِنَ العَيِّنَةِ المَجْهُولَةِ فِي كُلِّ أُنْبُوبٍ، ثُمَّ أَضِفْ كُلَّ كَاشِفٍ إِلَى أُنْبُوبِهِ المُخَصَّصِ. ثَبِّتِ المِلْقَطَ الخَشَبِيَّ عَلَى أُنْبُوبِ بِنْدِكْت وَسَخِّنْهُ فِي الحَمَّامِ المَائِيِّ ثَلَاثَ دَقَائِقَ. دَوِّرْ بِيُورِيت وَلُوغُول عِنْدَ حَرَارَةِ الغُرْفَةِ دُونَ تَسْخِينٍ، وَرُجَّ سُودَان ثَلَاثَةً بِقُوَّةٍ، ثُمَّ حَدِّدْ هُوِيَّةَ العَيِّنَةِ المَجْهُولَةِ.',
      en: 'Pour 2 milliliters of unknown sample into each tube and dispense each reagent into its matching tube. Clamp the Benedict tube and boil it at 95 degrees Celsius for 3 minutes. Swirl Biuret and Lugol at room temperature without heating, shake stoppered Sudan III vigorously, and identify the unknown specimen.',
    },
  },
  'bradford-protein-assay': {
    id: 'bradford-protein-assay',
    category: 'spotlight',
    text: {
      ar: 'انْقُلْ مِئَةَ مَايْكْرُولِتْرٍ مِنْ كُلِّ قِيَاسِيٍّ مَعَ تَبْدِيلِ رَأْسِ المَاصَّةِ بَيْنَ العَيِّنَاتِ، ثُمَّ اسْكُبْ وَاحِدًا وَنِصْفَ مَلِيْلِتْرٍ مِنْ كَاشِفِ كُومَاسِي وَامْزِجْ بِلُطْفٍ. انْتَظِرِ احْتِضَانَ خَمْسِ دَقَائِقَ، اضْبُطِ الطُّولَ المَوْجِيَّ عَلَى خَمْسِمِئَةٍ وَخَمْسَةٍ وَتِسْعِينَ نَانُومِتْرًا، صَفِّرْ عَلَى فَرَاغِ الكَاشِفِ، وَخَفِّفِ المَجْهُولَ الثَّانِي وَاحِدًا إِلَى اثْنَيْنِ عِنْدَ تَجَاوُزِ الحَدِّ الخَطِّيِّ.',
      en: 'Pipette 100 microliters of each BSA standard changing tips between samples, pour 1.50 milliliters of Coomassie G-250, mix gently, and incubate for 5 minutes. Tune to 595 nanometers, zero on the S0 reagent blank, read matched 1.00 centimeter cuvettes, and dilute over-range Unknown B one to two before multiplying by DF equals 2.',
    },
  },
  'plasmid-genetic-circuits': {
    id: 'plasmid-genetic-circuits',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبْ أَجْزَاءَ الحَمْضِ النَّوَوِيِّ إِلَى حَلْقَةِ البِلَازْمِيدِ وَتَأَكَّدْ مِنَ اتِّجَاهِ النَّسْخِ مِنْ خَمْسَةٍ إِلَى ثَلَاثَةٍ، ثُمَّ أَغْلِقِ الشُّقُوقَ بِإِنْزِيمِ لَايْغِيز. اخْتَبِرِ الخَلِيَّةَ الحَيَّةَ بِقَطَّارَاتِ التَّحْفِيزِ، وَازْرَعْ عَلَى وَسَطِ الأَمْبِيسِيلِين وَافْحَصِ التَّوَهُّجَ الأَخْضَرَ تَحْتَ الأَشِعَّةِ فَوْقَ البَنَفْسَجِيَّةِ.',
      en: 'Drag each DNA part onto the plasmid ring facing five-prime to three-prime, then seal all nicks with T4 DNA ligase. Dose the live E. coli wells with chemical inducers, plate 100 microliters on selective LB plus Ampicillin agar, spread back and forth, incubate at 37 degrees Celsius, and verify glowing green colonies under 365 nanometer UV.',
    },
  },

  // ==================== CLINICAL MOLECULAR & CYTOGENETICS (VOICE SCRIPTS) ====================
  'clinical-elisa-diagnostics': {
    id: 'clinical-elisa-diagnostics',
    category: 'spotlight',
    text: {
      ar: 'تَحَقَّقْ مِنْ بَارْكُودِ المَرِيضِ، ثُمَّ طَبِّقِ الرِّبَاطَ الضَّاغِطَ وَعَقِّمْ بِالكُحُولِ السَّبْعِينِيِّ. اسْحَبِ الدَّمَ فِي أُنْبُوبِ إِس إِس تِي الذَّهَبِيِّ الأَصْفَرِ لِفَصْلِ المَصْلِ، وَاقْلِبْهُ بِلُطْفٍ دُونَ رَجٍّ لِتَفَادِي الانْحِلَالِ الدَّمَوِيِّ. وَازِنِ الطَّارِدَ المَرْكَزِيَّ، ثُمَّ نَفِّذْ مَقَايَسَةَ إِلَايْزَا بِأَطْرَافٍ جَدِيدَةٍ، وَاغْسِلْ ثَلَاثَ مَرَّاتٍ، وَأَوْقِفِ التَّفَاعُلَ قَبْلَ قِرَاءَةِ أَرْبَعِمِئَةٍ وَخَمْسِينَ نَانُومِتْرًا.',
      en: 'Verify the patient barcode, apply the tourniquet, and wipe in circles with 70 percent alcohol. Draw into the Gold Yellow SST tube for serum separation, invert gently without shaking to prevent hemolysis, balance the centrifuge, then run ELISA with fresh tips, 3 washes, H2SO4 stop solution, and read at 450 nanometers.',
    },
  },
  'clinical-pcr-electrophoresis': {
    id: 'clinical-pcr-electrophoresis',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ الدَّمَ فِي أُنْبُوبِ إِي دِي تِي إِيه البَنَفْسَجِيِّ وَاسْتَخْلِصِ الحَمْضَ النَّوَوِيَّ مَعَ قِيَاسِ نَقَاوَةِ الجِهَازِ الضَّوْئِيِّ. أَضِفْ خَلِيطَ التَّفَاعُلِ وَاضْبُطْ حَرَارَةَ الالْتِحَامِ عَلَى ثَمَانٍ وَخَمْسِينَ دَرَجَةً مِئَوِيَّةً. بَعْدَ الرَّحَلَانِ مِنَ القُطْبِ الأَسْوَدِ السَّالِبِ إِلَى الأَحْمَرِ المُوجَبِ، تَحَقَّقْ مِنْ خُلُوِّ الشَّاهِدِ السَّلْبِيِّ وَقِسْ أَحْجَامَ الحُزَمِ تَحْتَ الأَشِعَّةِ فَوْقَ البَنَفْسَجِيَّةِ.',
      en: 'Draw whole blood into the Purple EDTA tube, extract DNA, and verify purity on the Micro-UV spectrophotometer. Load reaction reagents, dial annealing to 58 degrees Celsius, migrate DNA from Black negative to Red positive on 1.5 percent agarose gel, confirm a clean NTC, and size bands under UV light.',
    },
  },
  'clinical-karyotyping-cytogenetics': {
    id: 'clinical-karyotyping-cytogenetics',
    category: 'spotlight',
    text: {
      ar: 'اسْحَبِ الدَّمَ فِي أُنْبُوبِ الهِيبَارِينِ الأَخْضَرِ لِزِرَاعَةِ الخَلَايَا اللِّمْفَاوِيَّةِ فِي وَسَطِ آر بِي إِم آي مَعَ مُحَفِّزِ بِي إِتْش إِيه. أَوْقِفِ الانْقِسَامَ بِالكُولْسِيمِيد، وَعَالِجْ بِكْلُورِيدِ البُوتَاسْيُومِ وَمُثَبِّتِ كَارْنُوي، ثُمَّ أَسْقِطِ المَعْلَّقَ مِنِ ارْتِفَاعِ أَرْبَعِينَ إِلَى سِتِّينَ سَنْتِمِتْرًا وَلَوِّنْ بِالتِّرِبْسِينِ وَجِيمْزَا. رَتِّبِ الصَّبْغِيَّاتِ فِي المَجْمُوعَاتِ الثَّمَانِي مَعَ تَوْجِيهِ الذِّرَاعِ القَصِيرِ لِلْأَعْلَى، وَأَصْدِرْ صِيغَةَ آي إِس سِي إِنْ النِّهَائِيَّةَ.',
      en: 'Collect live lymphocytes in Green Sodium Heparin and culture in RPMI-1640 with PHA. Arrest metaphase with Colcemid, swell in 0.075 M KCl, fix in Carnoy solution, drop from 40 to 60 centimeters, and G-band with Trypsin and Giemsa. Pair all eight chromosome groups with short p-arms facing up and submit the ISCN formula.',
    },
  },
  'full-patient-diagnostic-journey': {
    id: 'full-patient-diagnostic-journey',
    category: 'spotlight',
    text: {
      ar: 'ابْدَأْ بِسَحْبٍ وَرِيدِيٍّ وَاحِدٍ وِفْقَ تَرْتِيبِ سِي إِلْ إِس آي القِيَاسِيِّ: الأُنْبُوبُ الأَصْفَرُ إِس إِس تِي أَوَّلًا، ثُمَّ الأَخْضَرُ هِيبَارِين، ثُمَّ البَنَفْسَجِيُّ إِي دِي تِي إِيه، وَاقْلِبْ كُلَّ أُنْبُوبٍ بِلُطْفٍ. وَجِّهْ كُلَّ عَيِّنَةٍ إِلَى غُرْفَتِهَا الصَّحِيحَةِ، وَأَكْمِلْ إِلَايْزَا وَالتَّفَاعُلَ المُتَسَلْسِلَ وَالتَّنْمِيطَ النَّوَوِيَّ، ثُمَّ ارْبِطِ النَّتَائِجَ الثَّلَاثَ فِي قَرَارٍ سَرِيرِيٍّ مُوَحَّدٍ.',
      en: 'Begin with a single CLSI GP41 venipuncture in exact order: Yellow SST first, Green Heparin second, and Purple EDTA third, inverting each tube gently. Route each specimen to its matching room, complete ELISA, PCR and gel electrophoresis, and karyotyping, then synthesize all three findings into one unified clinical decision.',
    },
  },
} as const satisfies Record<string, VoiceScriptEntry>;

export type VoiceCueId = keyof typeof VOICE_SCRIPTS;

export const ALL_VOICE_CUE_IDS: readonly VoiceCueId[] = Object.keys(
  VOICE_SCRIPTS
) as VoiceCueId[];

export function getVoiceScript(cueId: string): VoiceScriptEntry | null {
  if (cueId in VOICE_SCRIPTS) {
    return VOICE_SCRIPTS[cueId as VoiceCueId];
  }
  return null;
}

export function getVoiceAudioUrl(cueId: string, lang: Language): string {
  return `/audio/${lang}/${cueId}.mp3`;
}

export interface VoiceManifestItem {
  cueId: VoiceCueId;
  category: VoiceCueCategory;
  ar: string;
  en: string;
  audioPaths: {
    ar: string;
    en: string;
  };
}

/**
 * Exports a clean JSON-ready manifest of all bilingual voiceover scripts and
 * their expected `/public/audio/{ar,en}/{cueId}.mp3` output paths for offline
 * batch AI voice generation.
 */
export function exportVoiceScriptsManifest(): VoiceManifestItem[] {
  return ALL_VOICE_CUE_IDS.map((cueId) => {
    const entry = VOICE_SCRIPTS[cueId];
    return {
      cueId,
      category: entry.category,
      ar: entry.text.ar,
      en: entry.text.en,
      audioPaths: {
        ar: `/public${getVoiceAudioUrl(cueId, 'ar')}`,
        en: `/public${getVoiceAudioUrl(cueId, 'en')}`,
      },
    };
  });
}
