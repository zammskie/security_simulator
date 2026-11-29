import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC02: ScenarioPackage = {
  scenarioId: "SC-02",
  slug: "penyamaran-guru-atau-pihak-sekolah",
  title: "Penyamaran Guru atau Pihak Sekolah",
  description:
    "Pesan yang mengatasnamakan guru atau staf sekolah untuk meminta data siswa atau tindakan mendesak dengan memanfaatkan rasa hormat pada otoritas.",
  category: "AUTHORITY_IMPERSONATION",
  difficulty: "dasar",
  status: "PLANNED",
  estimatedMinutes: 8,
  iconKey: "graduation_cap",
  learningObjectives: [
    "Mengenali teknik penyamaran identitas (impersonation) yang mencatut nama guru atau pihak sekolah.",
    "Memahami bagaimana penipu memanfaatkan kepatuhan terhadap otoritas sekolah.",
    "Melakukan verifikasi silang melalui kanal resmi sekolah atau wali kelas sebelum menindaklanjuti permintaan.",
  ],
  scammerPersona: {
    displayName: "Staf Kesiswaan / Guru Pengampu (Tiruan)",
    contactLabel: "+62 813-8801-4429",
    claimedIdentity: "Perwakilan pihak sekolah",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Kamu menerima pesan dari nomor baru yang menggunakan nama dan foto profil menyerupai staf sekolah. Pengirim menyampaikan informasi mendesak terkait administrasi kegiatan kelas dan meminta konfirmasi data segera.",
    studentRole:
      "Kamu berperan sebagai siswa kelas X BC 1 yang menerima pesan tersebut dan harus menilai keaslian instruksi yang mengatasnamakan pihak sekolah.",
    importantWarnings: [
      "Skenario SC-02 saat ini berstatus PLANNED (Terjadwal). Ikhtisar, tujuan pembelajaran, dan struktur bukti telah terdaftar pada Scenario Registry.",
      "Alur percakapan interaktif rinci untuk skenario ini sedang dalam tahap pengembangan dan belum diaktifkan.",
    ],
    simulationInstructions: [
      "Pelajari tujuan pembelajaran dan materi pendukung tentang Social Engineering serta Verifikasi Informasi Digital.",
      "Saat simulasi diaktifkan pada tahap berikutnya, kamu akan diuji dalam memverifikasi identitas pengirim melalui jalur resmi sekolah.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc02-node-1",
      order: 1,
      title: "Klaim Otoritas Sekolah (Kerangka)",
      scammerGoal: "Membangun kepercayaan dengan mencatut nama guru/staf sekolah dan konteks kegiatan resmi.",
      pressureTactic: "Meminta respons cepat dengan alasan batas waktu pendataan sekolah.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc02-ev-sender",
      kind: "sender",
      label: "Nomor Pengirim Baru di Luar Kontak Kelas",
      surfaceValue: "+62 813-8801-4429",
      inspectionFinding:
        "Nomor tidak pernah diumumkan di grup resmi kelas maupun melalui wali kelas.",
    },
    {
      id: "sc02-ev-context",
      kind: "message",
      label: "Instruksi Mendesak Tanpa Surat/Pengumuman Resmi",
      surfaceValue: "Permintaan konfirmasi mendadak via chat pribadi",
      inspectionFinding:
        "Pengumuman resmi sekolah selalu disampaikan melalui saluran resmi sekolah atau wali kelas, bukan chat pribadi mendadak.",
    },
  ],
  voiceCallConfiguration: {
    mode: "disabled",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "AUTHORITY_VERIFICATION_CHECK",
    moduleTitle: "Modul Verifikasi Saluran Resmi Sekolah",
    moduleDescription:
      "Simulasi pemeriksaan silang informasi terhadap pengumuman resmi sekolah dan daftar kontak wali kelas.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc02-cons-1",
      triggerCondition: "Memverifikasi ke wali kelas atau menolak permintaan sebelum ada konfirmasi resmi.",
      consequenceDescription: "Terhindar dari manipulasi pencatutan nama pihak sekolah.",
      severity: "SAFE",
    },
    {
      id: "sc02-cons-2",
      triggerCondition: "Menyerahkan data sensitif atau mengikuti instruksi tanpa verifikasi.",
      consequenceDescription: "Data atau keputusan dimanfaatkan oleh penipu yang menyamar sebagai pihak sekolah.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc02-end-safe",
      classification: "SAFE",
      title: "Verifikasi Silang ke Wali Kelas / Saluran Resmi",
      conditionSummary: "Menunda tindakan dan memastikan kebenaran informasi ke pihak sekolah resmi.",
      coachNote:
        "Menghormati guru bukan berarti langsung menuruti pesan dari nomor yang belum terverifikasi. Memastikan lewat grup kelas atau bertemu langsung adalah langkah yang benar.",
    },
    {
      id: "sc02-end-compromised",
      classification: "COMPROMISED",
      title: "Memenuhi Permintaan Tanpa Verifikasi",
      conditionSummary: "Langsung mempercayai klaim otoritas dan mengirimkan data yang diminta.",
      coachNote:
        "Nama dan foto profil sangat mudah ditiru. Selalu konfirmasi melalui saluran resmi sekolah apabila menerima permintaan mendadak.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-02: Penyamaran Guru atau Pihak Sekolah",
    keyTakeaways: [
      "Foto profil dan nama tampilan di aplikasi chat bukan bukti identitas resmi.",
      "Penipu sering memanfaatkan rasa sungkan siswa terhadap guru atau pihak sekolah.",
    ],
    preventionSteps: [
      "Tanyakan kebenaran pesan melalui grup kelas resmi atau hubungi wali kelas pada nomor yang sudah tersimpan.",
      "Jangan membagikan data pribadi atau keluarga hanya karena pesan terdengar mendesak.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu berhasil memisahkan rasa hormat pada guru dari kewaspadaan terhadap nomor yang belum dikenal.",
      RISKY: "Kamu sempat menanggapi permintaan sebelum memeriksa keaslian nomor pengirim.",
      PARTIAL_COMPROMISE: "Sebagian informasi non-publik sempat dibagikan sebelum kamu menghentikan percakapan.",
      COMPROMISED: "Kamu terpancing oleh pencatutan nama sekolah. Biasakan konfirmasi silang ke wali kelas.",
    },
  },
  testCases: [
    {
      id: "sc02-tc-1",
      title: "Verifikasi ke saluran resmi sekolah",
      simulatedActions: ["VERIFY_OFFICIAL_CHANNEL"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-02", "mat-06"],
};
