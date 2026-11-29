import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC07: ScenarioPackage = {
  scenarioId: "SC-07",
  slug: "qris-palsu",
  title: "QRIS Palsu",
  description:
    "Manipulasi informasi kode QR pembayaran yang mengarahkan transaksi ke rekening pihak lain apabila nama penerima tidak diperiksa sebelum konfirmasi.",
  category: "QRIS_MANIPULATION",
  difficulty: "menengah",
  status: "PLANNED",
  estimatedMinutes: 8,
  iconKey: "qr_code",
  learningObjectives: [
    "Mengenali modus pemalsuan atau penggantian kode pembayaran QRIS.",
    "Membiasakan pemeriksaan nama merchant/penerima dan lokasi pada layar konfirmasi pembayaran.",
    "Memahami bahwa kode QR dapat mengarah ke penerima yang berbeda atau tautan berbahaya.",
  ],
  scammerPersona: {
    displayName: "Panitia Bazar / Merchant Tiruan",
    contactLabel: "+62 878-5512-9034",
    claimedIdentity: "Pengelola pembayaran pemesanan barang",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Saat hendak membayar iuran pemesanan atribut kelas melalui kode QR yang dikirim di chat, nama penerima yang muncul pada layar pratinjau pembayaran ternyata berbeda dengan nama koperasi sekolah.",
    studentRole:
      "Kamu berperan sebagai siswa yang hendak melakukan pembayaran menggunakan QRIS dan harus memeriksa detail penerima sebelum mengonfirmasi.",
    importantWarnings: [
      "Skenario SC-07 saat ini berstatus PLANNED (Terjadwal). Kode QR dan pratinjau pembayaran di dalam simulator sepenuhnya fiktif.",
      "Simulasi interaktif rinci untuk skenario ini sedang dalam tahap pengembangan.",
    ],
    simulationInstructions: [
      "Pelajari kebiasaan memeriksa detail penerima pembayaran pada modul Verifikasi Informasi Digital.",
      "Selalu cocokkan nama merchant yang tampil di layar aplikasi dengan pihak yang seharusnya menerima pembayaran.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc07-node-1",
      order: 1,
      title: "Pengiriman Gambar QRIS & Desakan Bayar (Kerangka)",
      scammerGoal: "Membuat siswa langsung memindai dan menyetujui pembayaran tanpa mengecek nama merchant.",
      pressureTactic: "Mengatakan batas waktu pemesanan segera ditutup dalam beberapa menit.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc07-ev-qr",
      kind: "payment_qr",
      label: "Pratinjau Nama Penerima QRIS",
      surfaceValue: "Gambar kode QR pembayaran",
      inspectionFinding:
        "Nama merchant pada pratinjau konfirmasi adalah rekening toko pribadi di luar kota, bukan koperasi atau panitia resmi.",
    },
    {
      id: "sc07-ev-sender",
      kind: "sender",
      label: "Pengirim Gambar Kode QR",
      surfaceValue: "+62 878-5512-9034",
      inspectionFinding:
        "Pengirim berdalih sedang meminjam QRIS milik kerabat untuk mengalihkan kecurigaan.",
    },
  ],
  voiceCallConfiguration: {
    mode: "disabled",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "QRIS_PAYMENT_PREVIEW",
    moduleTitle: "Modul Pratinjau Verifikasi Merchant QRIS Fiktif",
    moduleDescription:
      "Menampilkan layar konfirmasi pembayaran fiktif untuk menguji ketelitian siswa memeriksa nama penerima.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc07-cons-safe",
      triggerCondition: "Memeriksa pratinjau penerima QRIS dan membatalkan pembayaran karena nama tidak sesuai.",
      consequenceDescription: "Transaksi ke rekening palsu berhasil dicegah.",
      severity: "SAFE",
    },
    {
      id: "sc07-cons-comp",
      triggerCondition: "Mengonfirmasi pembayaran tanpa memeriksa ketidaksesuaian nama penerima.",
      consequenceDescription: "Dana fiktif terkirim ke rekening pihak yang memanipulasi kode QR.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc07-end-safe",
      classification: "SAFE",
      title: "Membatalkan Pembayaran Setelah Memeriksa Nama Penerima",
      conditionSummary: "Mendeteksi perbedaan nama merchant pada pratinjau QRIS dan menolak melanjutkan.",
      coachNote:
        "Ketelitian memeriksa nama penerima di layar konfirmasi sebelum menekan bayar adalah kunci keamanan transaksi QRIS.",
    },
    {
      id: "sc07-end-comp",
      classification: "COMPROMISED",
      title: "Menyetujui Pembayaran pada QRIS Palsu",
      conditionSummary: "Menyelesaikan pembayaran fiktif tanpa memeriksa identitas merchant.",
      coachNote:
        "Kode QR tidak dapat dibaca dengan mata telanjang, sehingga layar konfirmasi nama merchant adalah satu-satunya tempat untuk memastikan tujuan pembayaranmu benar.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-07: QRIS Palsu",
    keyTakeaways: [
      "Selalu baca nama merchant dan nominal pada layar konfirmasi sebelum memasukkan PIN.",
      "Waspadai stiker QRIS yang ditempel di atas kode asli atau gambar QR yang dikirim dari sumber belum terverifikasi.",
    ],
    preventionSteps: [
      "Konfirmasi ulang ke penerima resmi jika nama yang muncul di layar berbeda dengan nama toko/instansi.",
      "Batalkan transaksi segera apabila pengirim memberikan alasan berbelit-belit soal perbedaan nama rekening.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu teliti memeriksa identitas penerima pada pratinjau QRIS sebelum mengambil keputusan.",
      RISKY: "Kamu sempat memindai kode QR tanpa memeriksa sumber pengirimnya.",
      PARTIAL_COMPROMISE: "Sebagian informasi transaksi dibagikan sebelum kamu membatalkan pembayaran.",
      COMPROMISED: "Pembayaran dikonfirmasi tanpa memeriksa ketidaksesuaian nama penerima.",
    },
  },
  testCases: [
    {
      id: "sc07-tc-1",
      title: "Memeriksa bukti nama penerima QRIS dan membatalkan transaksi",
      simulatedActions: ["INSPECT_EVIDENCE:sc07-ev-qr", "CANCEL_PAYMENT"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-06", "mat-03"],
};
