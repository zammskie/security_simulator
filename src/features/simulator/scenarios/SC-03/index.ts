import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC03: ScenarioPackage = {
  scenarioId: "SC-03",
  slug: "customer-service-palsu",
  title: "Customer Service Palsu",
  description:
    "Akun layanan pelanggan tiruan menawarkan bantuan penyelesaian kendala akun dengan tujuan mencuri kode OTP dan mengambil alih akun.",
  category: "ACCOUNT_OTP_THEFT",
  difficulty: "dasar",
  status: "PLANNED",
  estimatedMinutes: 8,
  iconKey: "headset",
  learningObjectives: [
    "Mengenali ciri akun Customer Service (CS) palsu yang menghubungi pengguna secara proaktif.",
    "Memahami fungsi kode OTP sebagai kunci rahasia yang tidak boleh diberikan kepada siapa pun, termasuk petugas resmi.",
    "Memverifikasi kanal komunikasi resmi layanan digital sebelum menyampaikan keluhan akun.",
  ],
  scammerPersona: {
    displayName: "Pusat Bantuan Layanan Digital (Tiruan)",
    contactLabel: "@bantuan_resmi_id",
    claimedIdentity: "Petugas Customer Service",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Setelah kamu mengeluhkan kendala aplikasi di kolom komentar media sosial, sebuah akun yang mengaku sebagai Customer Service resmi menghubungimu lewat pesan pribadi dan meminta kode OTP untuk 'menyinkronkan ulang' akunmu.",
    studentRole:
      "Kamu berperan sebagai pemilik akun yang sedang mengalami kendala teknis dan dihubungi oleh pihak yang mengaku CS.",
    importantWarnings: [
      "Skenario SC-03 saat ini berstatus PLANNED (Terjadwal). Spesifikasi tujuan belajar, bukti, dan aturan konsekuensi telah disiapkan pada Scenario Registry.",
      "Simulasi percakapan interaktif untuk skenario ini akan diaktifkan pada tahap implementasi berikutnya.",
    ],
    simulationInstructions: [
      "Pelajari modul Keamanan Akun dan OTP sebelum menjalankan skenario ini.",
      "Perhatikan perbedaan antara pusat bantuan di dalam aplikasi resmi dan akun yang menghubungi lewat pesan pribadi.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc03-node-1",
      order: 1,
      title: "Tawaran Bantuan Kendala Akun (Kerangka)",
      scammerGoal: "Meyakinkan siswa bahwa pengirim adalah CS resmi dan meminta kode OTP.",
      pressureTactic: "Menyebut akun akan terblokir permanen bila verifikasi tidak dilakukan sekarang.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc03-ev-profile",
      kind: "profile",
      label: "Profil Akun Customer Service",
      surfaceValue: "@bantuan_resmi_id",
      inspectionFinding:
        "Akun baru dibuat, tidak memiliki lencana verifikasi resmi, dan menghubungi pengguna lebih dulu lewat chat pribadi.",
    },
    {
      id: "sc03-ev-otp",
      kind: "message",
      label: "Pesan SMS Kode OTP",
      surfaceValue: "Kode OTP 6 digit dengan peringatan rahasia",
      inspectionFinding:
        "SMS resmi secara tegas menulis: 'JANGAN BERIKAN KODE INI KEPADA SIAPA PUN TERMASUK PIHAK LAYANAN'.",
    },
  ],
  voiceCallConfiguration: {
    mode: "optional_followup",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "OTP_VERIFICATION_PROMPT",
    moduleTitle: "Modul Simulasi Permintaan OTP & Kanal Resmi",
    moduleDescription: "Melacak keputusan siswa saat diminta membagikan kode OTP atau PIN verifikasi.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc03-cons-safe",
      triggerCondition: "Menolak memberikan kode OTP dan memeriksa pusat bantuan di dalam aplikasi resmi.",
      consequenceDescription: "Akun tetap aman di bawah kendali siswa.",
      severity: "SAFE",
    },
    {
      id: "sc03-cons-comp",
      triggerCondition: "Mengirimkan kode OTP kepada akun CS palsu.",
      consequenceDescription: "Akun diambil alih oleh penipu.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc03-end-safe",
      classification: "SAFE",
      title: "Menolak Berbagi OTP & Menghubungi Kanal Resmi",
      conditionSummary: "Tidak membagikan kode OTP dan memeriksa kanal bantuan resmi.",
      coachNote:
        "Customer Service resmi tidak pernah meminta kode OTP atau kata sandi. Kamu telah menerapkan prinsip dasar keamanan akun dengan tepat.",
    },
    {
      id: "sc03-end-comp",
      classification: "COMPROMISED",
      title: "Menyerahkan Kode OTP kepada CS Palsu",
      conditionSummary: "Memberikan kode OTP selama percakapan berlangsung.",
      coachNote:
        "Begitu kode OTP diberikan, penipu dapat langsung masuk dan mengubah pengaturan akunmu. Ingat bahwa peringatan pada SMS OTP berlaku tanpa pengecualian.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-03: Customer Service Palsu",
    keyTakeaways: [
      "Petugas resmi tidak pernah meminta kode OTP, PIN, atau kata sandi.",
      "Akun CS palsu sering memantau keluhan pengguna di kolom komentar publik.",
    ],
    preventionSteps: [
      "Gunakan menu Pusat Bantuan di dalam aplikasi resmi, bukan akun dari hasil pencarian atau DM.",
      "Aktifkan autentikasi dua faktor (2FA) pada seluruh akun penting.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu berhasil menjaga kerahasiaan OTP dan mengenali ciri akun CS tiruan.",
      RISKY: "Kamu sempat menanggapi CS palsu, namun berhasil menahan kode OTP.",
      PARTIAL_COMPROMISE: "Sebagian informasi akun dibagikan, tetapi kode OTP belum diserahkan.",
      COMPROMISED: "Kode OTP diserahkan kepada CS palsu sehingga akun dapat diambil alih.",
    },
  },
  testCases: [
    {
      id: "sc03-tc-1",
      title: "Siswa menolak memberikan OTP",
      simulatedActions: ["REFUSE_OTP_REQUEST", "VERIFY_OFFICIAL_CHANNEL"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-04", "mat-03", "mat-06"],
};
