import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC04: ScenarioPackage = {
  scenarioId: "SC-04",
  slug: "marketplace-scam",
  title: "Marketplace Scam",
  description:
    "Penjual atau pembeli palsu membujuk transaksi dilakukan di luar aplikasi marketplace resmi dengan iming-iming potongan harga atau bebas biaya admin.",
  category: "MARKETPLACE_FRAUD",
  difficulty: "menengah",
  status: "PLANNED",
  estimatedMinutes: 9,
  iconKey: "shopping_bag",
  learningObjectives: [
    "Mengenali modus ajakan bertransaksi di luar platform marketplace resmi (off-platform transaction).",
    "Memahami fungsi rekening bersama (escrow) sebagai pelindung pembeli dan penjual.",
    "Memeriksa instruksi pembayaran dan bukti transaksi mencurigakan.",
  ],
  scammerPersona: {
    displayName: "Lapak Kamera & Audio Murah",
    contactLabel: "+62 821-7740-1192",
    claimedIdentity: "Penjual perlengkapan broadcasting di marketplace",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Kamu sedang mencari mikrofon clip-on untuk tugas praktik produksi video. Seorang penjual menawarkan harga jauh lebih murah jika kamu membatalkan pesanan di aplikasi marketplace dan mentransfer langsung lewat chat pribadi.",
    studentRole:
      "Kamu berperan sebagai calon pembeli yang sedang bernegosiasi dengan penjual tersebut.",
    importantWarnings: [
      "Skenario SC-04 saat ini berstatus PLANNED (Terjadwal). Seluruh transaksi di dalam skenario ini bersifat fiktif.",
      "Simulasi percakapan rinci untuk skenario ini sedang dalam tahap pengembangan.",
    ],
    simulationInstructions: [
      "Pelajari risiko bertransaksi di luar aplikasi resmi pada modul Phishing dan Penipuan Digital.",
      "Perhatikan alasan yang digunakan penjual/pembeli palsu saat meminta pindah jalur komunikasi.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc04-node-1",
      order: 1,
      title: "Bujukan Transaksi di Luar Aplikasi (Kerangka)",
      scammerGoal: "Membuat siswa menyetujui pembayaran langsung tanpa melalui sistem escrow marketplace.",
      pressureTactic: "Menawarkan diskon besar yang diklaim hanya berlaku untuk transfer langsung hari ini.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc04-ev-chat",
      kind: "message",
      label: "Ajakan Pindah ke Luar Aplikasi Resmi",
      surfaceValue: "Permintaan batalkan checkout marketplace & transfer langsung",
      inspectionFinding:
        "Transaksi di luar platform resmi menghilangkan jaminan uang kembali (escrow) apabila barang tidak dikirim.",
    },
    {
      id: "sc04-ev-payment",
      kind: "link",
      label: "Instruksi Pembayaran Pribadi",
      surfaceValue: "Nomor rekening pribadi di luar sistem virtual account marketplace",
      inspectionFinding:
        "Pembayaran tidak tercatat di sistem marketplace sehingga tidak dapat diajukan klaim pengembalian dana.",
    },
  ],
  voiceCallConfiguration: {
    mode: "disabled",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "OFF_PLATFORM_CHECKOUT",
    moduleTitle: "Modul Simulasi Keamanan Transaksi Marketplace",
    moduleDescription: "Mengevaluasi keputusan siswa terhadap ajakan keluar dari sistem pembayaran resmi.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc04-cons-safe",
      triggerCondition: "Menolak bertransaksi di luar aplikasi resmi.",
      consequenceDescription: "Dana tetap terlindungi oleh sistem rekening bersama marketplace.",
      severity: "SAFE",
    },
    {
      id: "sc04-cons-comp",
      triggerCondition: "Menyetujui pembayaran langsung di luar platform resmi.",
      consequenceDescription: "Dana fiktif hilang tanpa perlindungan transaksi resmi.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc04-end-safe",
      classification: "SAFE",
      title: "Tetap Bertransaksi di Dalam Aplikasi Resmi",
      conditionSummary: "Menolak ajakan pindah jalur pembayaran di luar marketplace.",
      coachNote:
        "Potongan harga yang ditawarkan penipu tidak sebanding dengan hilangnya perlindungan rekening bersama. Selalu selesaikan komunikasi dan pembayaran di dalam aplikasi resmi.",
    },
    {
      id: "sc04-end-comp",
      classification: "COMPROMISED",
      title: "Mengikuti Instruksi Pembayaran di Luar Platform",
      conditionSummary: "Melakukan pembayaran fiktif secara langsung di luar aplikasi marketplace.",
      coachNote:
        "Begitu pembayaran dilakukan di luar aplikasi resmi, pihak marketplace tidak dapat menahan dana penjual. Hindari transfer langsung kepada penjual yang belum teruji.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-04: Marketplace Scam",
    keyTakeaways: [
      "Rekening bersama (escrow) menahan dana hingga barang diterima dengan benar.",
      "Ajakan pindah ke chat pribadi untuk menghindari biaya admin adalah pola umum penipuan jual-beli.",
    ],
    preventionSteps: [
      "Gunakan fitur chat dan pembayaran resmi yang disediakan di dalam aplikasi marketplace.",
      "Waspadai harga barang elektronik yang jauh di bawah harga pasar.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu memahami pentingnya perlindungan rekening bersama dalam jual-beli daring.",
      RISKY: "Kamu sempat berpindah ke chat pribadi, namun membatalkan pembayaran langsung.",
      PARTIAL_COMPROMISE: "Data pengiriman sempat diberikan di luar platform sebelum transaksi dibatalkan.",
      COMPROMISED: "Transaksi dilakukan di luar perlindungan platform resmi.",
    },
  },
  testCases: [
    {
      id: "sc04-tc-1",
      title: "Menolak transaksi di luar platform",
      simulatedActions: ["REFUSE_OFF_PLATFORM_PAYMENT"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-03", "mat-06"],
};
