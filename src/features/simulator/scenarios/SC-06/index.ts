import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC06: ScenarioPackage = {
  scenarioId: "SC-06",
  slug: "investment-scam",
  title: "Investment Scam",
  description:
    "Penawaran investasi dengan klaim keuntungan tinggi pasti dalam waktu singkat, disertai pencatutan kredibilitas palsu dan tekanan waktu.",
  category: "INVESTMENT_SCAM",
  difficulty: "lanjut",
  status: "PLANNED",
  estimatedMinutes: 10,
  iconKey: "trending_up",
  learningObjectives: [
    "Mengenali ciri penipuan investasi (imbal hasil tinggi tidak wajar dan klaim bebas risiko).",
    "Memeriksa klaim kredibilitas dan legalitas penawaran investasi secara kritis.",
    "Menghindari keputusan finansial di bawah tekanan waktu atau bukti keuntungan palsu.",
  ],
  scammerPersona: {
    displayName: "Mentor Finansial Muda — Nusantara Profit",
    contactLabel: "@nusantaraprofit_id",
    claimedIdentity: "Pengelola program titip dana pelajar",
    initialChannel: "telegram",
  },
  scenarioFacts: {
    backgroundSituation:
      "Sebuah akun mengajakmu bergabung dalam program 'titip modal pelajar' yang menjanjikan uang Rp100.000 menjadi Rp500.000 dalam 24 jam tanpa risiko rugi.",
    studentRole:
      "Kamu berperan sebagai siswa yang menerima ajakan investasi tersebut dan harus menilai keabsahannya.",
    importantWarnings: [
      "Skenario SC-06 saat ini berstatus PLANNED (Terjadwal). Seluruh angka dan penawaran di dalam skenario bersifat fiktif.",
      "Simulasi percakapan rinci untuk skenario ini sedang dalam tahap pengembangan.",
    ],
    simulationInstructions: [
      "Pelajari cara memverifikasi klaim informasi digital pada modul Verifikasi Informasi Digital.",
      "Gunakan prinsip 'logis dan legal' saat menilai tawaran keuntungan finansial.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc06-node-1",
      order: 1,
      title: "Janji Imbal Hasil Pasti & Tekanan Kuota (Kerangka)",
      scammerGoal: "Meyakinkan siswa bahwa keuntungan dijamin pasti dan kuota segera habis.",
      pressureTactic: "Menunjukkan tangkapan layar testimoni keuntungan palsu.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc06-ev-claim",
      kind: "message",
      label: "Klaim Keuntungan 400% dalam 24 Jam",
      surfaceValue: "Janji profit tetap 400% tanpa risiko",
      inspectionFinding:
        "Imbal hasil tinggi yang dijanjikan pasti dalam waktu singkat adalah indikator utama investasi bodong.",
    },
    {
      id: "sc06-ev-license",
      kind: "profile",
      label: "Klaim Legalitas Penyelenggara",
      surfaceValue: "Pencatutan logo lembaga keuangan tanpa izin resmi",
      inspectionFinding:
        "Entitas tidak terdaftar sebagai penyelenggara jasa keuangan resmi yang berizin.",
    },
  ],
  voiceCallConfiguration: {
    mode: "optional_followup",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "INVESTMENT_CLAIM_CHECK",
    moduleTitle: "Modul Pemeriksaan Klaim & Legalitas Investasi",
    moduleDescription: "Melatih siswa memverifikasi kewajaran imbal hasil dan izin penyelenggara.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc06-cons-safe",
      triggerCondition: "Menolak tawaran investasi tidak logis dan memeriksa legalitas.",
      consequenceDescription: "Dana tetap aman dari skema investasi ilegal.",
      severity: "SAFE",
    },
    {
      id: "sc06-cons-comp",
      triggerCondition: "Menyetorkan modal fiktif ke penyelenggara ilegal.",
      consequenceDescription: "Modal hilang dibawa kabur oleh pengelola skema palsu.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc06-end-safe",
      classification: "SAFE",
      title: "Menolak Tawaran Investasi Tidak Masuk Akal",
      conditionSummary: "Mengenali ketidakwajaran imbal hasil dan menolak menyetor dana.",
      coachNote:
        "Setiap investasi yang sah selalu memiliki risiko sebanding dengan potensi imbal hasilnya. Menolak janji keuntungan instan adalah keputusan bijak.",
    },
    {
      id: "sc06-end-comp",
      classification: "COMPROMISED",
      title: "Tergiur Imbal Hasil Instan",
      conditionSummary: "Menyetujui pengiriman dana ke program titip modal palsu.",
      coachNote:
        "Tangkapan layar bukti keuntungan sangat mudah direkayasa. Selalu periksa kewajaran (logis) dan izin resmi (legal) sebelum percaya.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-06: Investment Scam",
    keyTakeaways: [
      "Tidak ada investasi sah yang menjamin keuntungan ratusan persen dalam hitungan jam.",
      "Pencatutan logo lembaga resmi sering digunakan untuk memalsukan kredibilitas.",
    ],
    preventionSteps: [
      "Pegang prinsip 2L: pastikan penawaran bersifat Logis dan Legal.",
      "Periksa status izin entitas keuangan hanya melalui saluran informasi regulator resmi.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu berpikir kritis dan tidak tertipu oleh janji keuntungan instan.",
      RISKY: "Kamu sempat menanggapi bujukan penipu sebelum akhirnya menolak.",
      PARTIAL_COMPROMISE: "Data identitas sempat dibagikan pada formulir pendaftaran investasi palsu.",
      COMPROMISED: "Kamu terpancing klaim keuntungan tidak realistis tanpa verifikasi legalitas.",
    },
  },
  testCases: [
    {
      id: "sc06-tc-1",
      title: "Menolak tawaran investasi bodong",
      simulatedActions: ["VERIFY_LEGALITY", "REFUSE_INVESTMENT"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-06", "mat-02"],
};
