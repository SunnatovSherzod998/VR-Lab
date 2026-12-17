import { PresetExperiment } from './types';

export const PRESET_EXPERIMENTS: PresetExperiment[] = [
  {
    id: 'cuoh2_thermal',
    titleUz: "Cu(OH)₂ cho'kmasi va termik parchalanishi",
    subtitleUz: "Harorat ta'sirida och ko'k cho'kmaning qora CuO ga aylanishi",
    categoryUz: "Cho'kma · Termik parchalanish",
    recommendedVessel: 'beaker',
    initialThermalMode: 'ambient',
    initialBurnerPower: 65,
    reagents: [
      { speciesId: 'CuSO4', moles: 0.15 },
      { speciesId: 'NaOH', moles: 0.3 },
    ],
    instructionsUz:
      "Avval CuSO₄ va NaOH dan och ko'k Cu(OH)₂ cho'kmasi tushishini kuzating. So'ngra pastki paneldan 'Gorelkada qizdirish'ni yoqing: 80 °C dan oshganda cho'kma qora CuO ga parchalanadi!",
    expectedLawUz: "Erimaydigan asoslar qizdirilganda tegishli oksid va suvga parchalanadi (T > 80 °C).",
  },
  {
    id: 'golden_rain',
    titleUz: "Oltin yomg'ir (PbI₂) — Harorat muvozanati",
    subtitleUz: "Qizdirishda erish va muz hammomida qayta kristallanish",
    categoryUz: "Le Shatelye · Eruvchanlik",
    recommendedVessel: 'flask',
    initialThermalMode: 'ambient',
    initialBurnerPower: 70,
    reagents: [
      { speciesId: 'Pb(NO3)2', moles: 0.08 },
      { speciesId: 'KI', moles: 0.16 },
    ],
    instructionsUz:
      "Sariq PbI₂ cho'kmasi hosil bo'lgach, gorelkani yoqib 80 °C gacha qizdiring — cho'kma erib ketadi! Keyin 'Muz hammomi'ni yoqib soviting — oltin kristallar qaytadan cho'kadi.",
    expectedLawUz: "Le Shatelye prinsipi: endotermik erish jarayoni harorat ortishi bilan o'ngga siljiydi.",
  },
  {
    id: 'na_water_blast',
    titleUz: "Natriy + Suv (Ekzotermik shiddatli reaksiya)",
    subtitleUz: "Vodorod ajralishi, uchqunlar va pH ko'tarilishi",
    categoryUz: "Ekzotermik · Ishqoriy metall",
    recommendedVessel: 'beaker',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'H2O', moles: 10 },
      { speciesId: 'Phenolphthalein', moles: 0.01 },
      { speciesId: 'Na', moles: 0.2 },
    ],
    instructionsUz:
      "Fenolftalein tomizilgan suvga natriy tushirilganda shiddatli H₂ gazi va issiqlik ajraladi, eritma esa hosil bo'lgan NaOH hisobiga malina-pushti rangga kiradi!",
    expectedLawUz: "ΔH = -368 kJ/mol issiqlik chiqadi; muz hammomida reaksiya tezligi sekinlashadi.",
  },
  {
    id: 'endothermic_freeze',
    titleUz: "Endotermik sovutish: Ba(OH)₂ + NH₄Cl",
    subtitleUz: "Isitishsiz haroratning 0 °C dan pastga tushishi",
    categoryUz: "Endotermik · Entropiya",
    recommendedVessel: 'beaker',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'Ba(OH)2', moles: 0.25 },
      { speciesId: 'NH4Cl', moles: 0.5 },
    ],
    instructionsUz:
      "Ikkita quruq kristall modda aralashganda tashqi muzlatgichsiz harorat keskin pasayib, -10 °C gacha tushadi va NH₃ gazi chiqadi.",
    expectedLawUz: "Gibbs energiyasi ΔG = ΔH - TΔS < 0: ijobiy entropiya (ΔS > 0) endotermik jarayonni boshqaradi.",
  },
  {
    id: 'h2o2_catalysis',
    titleUz: "Katalitik parchalanish: H₂O₂ + MnO₂",
    subtitleUz: "Katalizatorning aktivlanish energiyasiga ta'siri",
    categoryUz: "Kataliz · Kinetika",
    recommendedVessel: 'flask',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'H2O2', moles: 0.8 },
      { speciesId: 'MnO2', moles: 0.1 },
    ],
    instructionsUz:
      "MnO₂ katalizatori qo'shilganda vodorod peroksid shiddatli O₂ gazi va bug' chiqarib parchalanadi. MnO₂ sarflanmaydi!",
    expectedLawUz: "Katalizator aktivlanish energiyasini (Ea: 75 → 26 kJ/mol) pasaytirib reaksiya tezligini keskin oshiradi.",
  },
  {
    id: 'cobalt_thermochromism',
    titleUz: "Kobalt xlorid termoxrom muvozanati",
    subtitleUz: "Harorat o'zgarishi bilan pushti ↔ ko'k rang almashishi",
    categoryUz: "Muvozanat · Termoxromizm",
    recommendedVessel: 'testTube',
    initialThermalMode: 'burner',
    initialBurnerPower: 65,
    reagents: [{ speciesId: 'CoCl2', moles: 0.15 }],
    instructionsUz:
      "Pushti [Co(H₂O)₆]²⁺ eritmasini gorelkada qizdiring — 55 °C dan oshganda to'q ko'k [CoCl₄]²⁻ rangga o'tadi. Muz hammomida esa yana pushtiga qaytadi!",
    expectedLawUz: "Qaytar kompleks hosil bo'lishi: issiqlik berilganda muvozanat endotermik tomonga siljiydi.",
  },
  {
    id: 'cu_hno3_brown_gas',
    titleUz: "Mis + Konsentrlangan HNO₃ (NO₂ gazi)",
    subtitleUz: "Qo'ng'ir azot dioksid gazi ajralishi",
    categoryUz: "Oksidlanish-qaytarilish",
    recommendedVessel: 'flask',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'Cu', moles: 0.25 },
      { speciesId: 'HNO3', moles: 1.0 },
    ],
    instructionsUz:
      "Passiv mis HCl da erimaydi, ammo konsentrlangan nitrat kislotada erib ko'k-yashil eritma va qo'ng'ir NO₂ gazini ajratadi.",
    expectedLawUz: "Kuchli oksidlovchi kislota metallarni vodorod ajratmasdan oksidlaydi.",
  },
  {
    id: 'fe_s_synthesis',
    titleUz: "Temir + Oltingugurt sintezi (T > 180 °C)",
    subtitleUz: "Qattiq fazali reaksiya boshlanishi uchun harorat sharti",
    categoryUz: "Yuqori haroratli sintez",
    recommendedVessel: 'testTube',
    initialThermalMode: 'burner',
    initialBurnerPower: 80,
    reagents: [
      { speciesId: 'Fe', moles: 0.3 },
      { speciesId: 'S', moles: 0.3 },
    ],
    instructionsUz:
      "Xona haroratida Fe va S aralashmaydi. Gorelkani yoqib 180 °C dan oshiring — aralashma cho'g'lanib qora FeS ga birikadi!",
    expectedLawUz: "Aktivlanish energiyasi yuqori bo'lgan qattiq moddalar faqat ma'lum harorat chegara (180 °C) sidan so'ng reaksiyaga kirishadi.",
  },
  {
    id: 'cuo_h2so4_heat',
    titleUz: "CuO + H₂SO₄ (Qizdirish ta'siri)",
    subtitleUz: "Qora mis oksidining qizdirilganda erib ko'k eritma berishi",
    categoryUz: "Kinetika · Oksid + Kislota",
    recommendedVessel: 'beaker',
    initialThermalMode: 'burner',
    initialBurnerPower: 60,
    reagents: [
      { speciesId: 'CuO', moles: 0.18 },
      { speciesId: 'H2SO4', moles: 0.2 },
    ],
    instructionsUz:
      "Sovuqda qora CuO tubda yotadi. Gorelkani yoqib 50 °C dan yuqori qizdiring — kukun erib tiniq ko'k CuSO₄ eritmasi hosil qiladi.",
    expectedLawUz: "Harorat oshishi bilan molekulalarning faol to'qnashuvlari soni ortadi (Arrenius qonuni).",
  },
  {
    id: 'acid_base_titration',
    titleUz: "Kislota-ishqor titrlash (Metiloranj + HCl + NaOH)",
    subtitleUz: "pH o'zgarishi va indikator rangi almashishi",
    categoryUz: "Neytrallashish · Indikator",
    recommendedVessel: 'flask',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'HCl', moles: 0.2 },
      { speciesId: 'MethylOrange', moles: 0.01 },
    ],
    instructionsUz:
      "Qizil rangli kislotali eritmaga (pH ≈ 0.7) chap paneldan bosqichma-bosqich 0.1 mol dan NaOH qo'shing: ekvivalent nuqtada (0.2 mol) rang zarg'aldoq-sariqqa o'tadi!",
    expectedLawUz: "Stexiometriya 1:1 — ekvivalent nuqtada [H⁺] = [OH⁻] va pH = 7.0 bo'ladi.",
  },
  {
    id: 'mg_s_explosion',
    titleUz: "Magniy + Oltingugurt (Yonish va Stakan sinishi)",
    subtitleUz: "120 °C dan oshganda ko'zni qamashtiruvchi alanga va portlash",
    categoryUz: "Portlash · Kuchli Ekzotermik",
    recommendedVessel: 'beaker',
    initialThermalMode: 'burner',
    initialBurnerPower: 85,
    reagents: [
      { speciesId: 'Mg', moles: 0.3 },
      { speciesId: 'S', moles: 0.3 },
    ],
    instructionsUz:
      "Gorelka aralashmani 120 °C gacha qizdirishi bilan Mg + S → MgS reaksiyasi keskin chaqnab portlaydi va borosilikat stakanni chil-chil sindiradi! (Kamroq miqdor 0.1 mol bilan stakan sinmasdan yonishini ham kuzatishingiz mumkin.)",
    expectedLawUz: "ΔH = -346 kJ/mol issiqlik lahzada ajralib, shishada keskin termik va bosim zarbasi hosil qiladi.",
  },
  {
    id: 'na_hcl_shatter',
    titleUz: "Natriy + Xlorid kislota (Portlash xavfi)",
    subtitleUz: "Kuchli kislota va ishqoriy metall reaksiyasi",
    categoryUz: "Portlash · Ekzotermik",
    recommendedVessel: 'beaker',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'HCl', moles: 0.5 },
      { speciesId: 'Na', moles: 0.35 },
    ],
    instructionsUz:
      "2M HCl eritmasiga yuqori dozada Na qo'shilganda vodorod lahzada alangalanib, idishni portlatib yuboradi.",
    expectedLawUz: "Tezlik va ekzotermik energiya (ΔH = -480 kJ/mol) idishning mexanik bardoshligidan oshadi.",
  },
  {
    id: 'kmno4_hcl_gas',
    titleUz: "Xlor gazi olish (KMnO₄ + HCl)",
    subtitleUz: "Sarg'ish-yashil Cl₂ gazining ajralishi",
    categoryUz: "Oksidlanish-qaytarilish · Gaz",
    recommendedVessel: 'flask',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'KMnO4', moles: 0.08 },
      { speciesId: 'HCl', moles: 0.6 },
    ],
    instructionsUz:
      "Binafsha kaliy permanganat xlorid kislota bilan reaksiyaga kirishib sarg'ish-yashil xlor (Cl₂) gazini ajratadi.",
    expectedLawUz: "2KMnO₄ + 16HCl → 2KCl + 2MnCl₂ + 5Cl₂↑ + 8H₂O.",
  },
  {
    id: 'cuso4_ammonia',
    titleUz: "Shveyser reaktivi (CuSO₄ + NH₃)",
    subtitleUz: "To'q ko'k-binafsha kompleks hosil bo'lishi",
    categoryUz: "Kompleks · Rang o'zgarishi",
    recommendedVessel: 'beaker',
    initialThermalMode: 'ambient',
    initialBurnerPower: 0,
    reagents: [
      { speciesId: 'CuSO4', moles: 0.1 },
      { speciesId: 'NH3', moles: 0.4 },
    ],
    instructionsUz:
      "Och ko'k mis sulfat eritmasiga ammiak qo'shilganda bir zumda to'q qirollik-ko'k [Cu(NH₃)₄]²⁺ kompleksi hosil bo'ladi.",
    expectedLawUz: "Koordinatsion bog'lanish natijasida ligandlar almashinuvi.",
  },
];
