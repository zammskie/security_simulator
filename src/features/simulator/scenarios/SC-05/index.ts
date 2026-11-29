import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC05: ScenarioPackage = {
  scenarioId: "SC-05",
  slug: "task-scam-pekerjaan-daring",
  title: "Task Scam / Pekerjaan Daring",
  description:
    "Tawaran pekerjaan paruh waktu daring dengan imbalan tidak masuk akal yang memancing korban menggunakan komisi kecil sebelum meminta deposit bertingkat.",
  category: "TASK_SCAM",
  difficulty: "menengah",
  status: "PLANNED",
  estimatedMinutes: 11,
  iconKey: "clipboard_list",
  learningObjectives: [
    "Mengenali pola penipuan kerja paruh waktu daring (task scam) yang menjanjikan bayaran mudah.",
    "Memahami taktik umpan komisi awal yang digunakan untuk membangun kepercayaan palsu.",
    "Menolak permintaan pembayaran di muka atau deposit untuk membuka tugas berikutnya.",
  ],
  scammerPersona: {
    displayName: "Melinda — Koordinator Tugas Digital",
    contactLabel: "@melinda_rekrutmen_id",
    claimedIdentity: "Perekrut pemasaran media sosial",
    initialChannel: "telegram",
  },
  scenarioFacts: {
    backgroundSituation:
      "Kamu menerima pesan di Telegram yang menawarkan pekerjaan paruh waktu menyukai konten video dengan bayaran Rp20.000 per tugas, lalu diarahkan ke skema tugas berbayar yang meminta deposit.",
    studentRole:
      "Kamu berperan sebagai pelajar yang menerima tawaran kerja paruh waktu daring tersebut.",
    importantWarnings: [
      "Skenario SC-05 saat ini berstatus PLANNED (Terjadwal). Seluruh nominal komisi dan deposit di dalam skenario bersifat fiktif.",
      "Simulasi percakapan rinci untuk skenario ini sedang dalam tahap pengembangan.",
    ],
    simulationInstructions: [
      "Pelajari ciri-ciri manipulasi finansial bertahap pada modul Social Engineering.",
      "Ingat prinsip utama: pekerjaan yang sah tidak meminta pekerja menyetorkan uang deposit.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc05-node-1",
      order: 1,
      title: "Tawaran Tugas Mudah & Umpan Komisi (Kerangka)",
      scammerGoal: "Menarik minat siswa dengan tugas sederhana lalu meminta deposit untuk naik level.",
      pressureTactic: "Menampilkan testimoni grup dan mengancam saldo komisi hangus bila tidak menyetor deposit.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc05-ev-profile",
      kind: "profile",
      label: "Profil Perekrut Tanpa Identitas Perusahaan Resmi",
      surfaceValue: "@melinda_rekrutmen_id",
      inspectionFinding:
        "Tidak mencantumkan badan usaha resmi maupun kontrak kerja yang dapat diverifikasi.",
    },
    {
      id: "sc05-ev-deposit",
      kind: "message",
      label: "Syarat Deposit Tugas VIP",
      surfaceValue: "Permintaan top-up deposit untuk mencairkan komisi",
      inspectionFinding:
        "Permintaan deposit bertingkat adalah ciri utama task scam; dana yang disetor tidak akan dapat ditarik kembali.",
    },
  ],
  voiceCallConfiguration: {
    mode: "disabled",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "TASK_DEPOSIT_LEDGER",
    moduleTitle: "Modul Simulasi Evaluasi Tawaran Tugas & Deposit",
    moduleDescription: "Melacak respons siswa terhadap umpan komisi dan permintaan deposit bertahap.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc05-cons-safe",
      triggerCondition: "Menolak menyetor deposit dan menghentikan komunikasi.",
      consequenceDescription: "Terhindar dari jebakan kerugian finansial bertingkat.",
      severity: "SAFE",
    },
    {
      id: "sc05-cons-comp",
      triggerCondition: "Menyetujui setoran deposit untuk membuka tugas berbayar.",
      consequenceDescription: "Terjebak dalam manipulasi finansial progresif.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc05-end-safe",
      classification: "SAFE",
      title: "Menolak Skema Deposit Pekerjaan Daring",
      conditionSummary: "Menghentikan keterlibatan saat diminta menyetorkan uang deposit.",
      coachNote:
        "Kamu memahami bahwa pekerjaan yang sah membayar pekerja, bukan meminta pekerja menyetorkan deposit.",
    },
    {
      id: "sc05-end-comp",
      classification: "COMPROMISED",
      title: "Menyetorkan Deposit untuk Tugas Berbayar",
      conditionSummary: "Melakukan setoran deposit fiktif karena tergiur komisi.",
      coachNote:
        "Komisi kecil di awal hanyalah umpan agar korban percaya dan menyetor nominal yang jauh lebih besar.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-05: Task Scam / Pekerjaan Daring",
    keyTakeaways: [
      "Bayaran tinggi untuk tugas sepele seperti menyukai video adalah umpan rekayasa sosial.",
      "Jangan pernah menyetor uang untuk mencairkan gaji atau komisi.",
    ],
    preventionSteps: [
      "Periksa legalitas perusahaan perekrut sebelum menerima tawaran kerja daring.",
      "Segera keluar dari grup dan blokir kontak saat muncul syarat deposit uang.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu tidak tergoda imbalan instan dan tegas menolak permintaan deposit.",
      RISKY: "Kamu sempat membagikan data akun pembayaran sebelum berhenti.",
      PARTIAL_COMPROMISE: "Data pribadi sempat diserahkan pada formulir pendaftaran kerja palsu.",
      COMPROMISED: "Kamu terjebak menyetorkan deposit pada skema task scam.",
    },
  },
  testCases: [
    {
      id: "sc05-tc-1",
      title: "Menolak permintaan deposit",
      simulatedActions: ["REFUSE_DEPOSIT_REQUEST"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-02", "mat-03"],
};
