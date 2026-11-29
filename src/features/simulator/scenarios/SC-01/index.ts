import type { ScenarioPackage } from "../../engine/types";
import { sc01PreChatBriefing } from "./pre-chat-config";

export { sc01ConversationNodes, sc01OpeningMessage } from "./conversation";
export { sc01CustomIntentRules } from "./intent-rules";
export { SC01_INITIAL_WALLET_BALANCE, sc01PreChatBriefing } from "./pre-chat-config";
export { sc01RuntimeConfig } from "./scenario.config";
export { sc01FallbackTransitions, sc01TransitionRules } from "./transition-rules";

export const scenarioSC01: ScenarioPackage = {
  scenarioId: "SC-01",
  slug: "penipuan-pengiriman-paket",
  title: "Penipuan Pengiriman Paket",
  description:
    "Pesan dari pengirim yang mengaku kurir ekspedisi disertai lampiran berkas .apk berkedok foto/resi paket dan permintaan izin sensitif perangkat.",
  category: "MALWARE_APK",
  difficulty: "menengah",
  status: "IMPLEMENTED",
  estimatedMinutes: 10,
  iconKey: "package",
  preChatBriefing: sc01PreChatBriefing,
  learningObjectives: [
    "Mengenali modus penyamaran kurir ekspedisi dan manipulasi berkas lampiran .apk.",
    "Memeriksa identitas pengirim, nomor resi, dan ekstensi berkas melalui Evidence Inspector sebelum bertindak.",
    "Memahami bahaya pemberian izin SMS Access, Notification Access, dan Accessibility Access pada aplikasi tidak resmi.",
    "Menghadapi tekanan eskalasi Voice Call ketika penipu mendeteksi keraguan korban.",
  ],
  scammerPersona: {
    displayName: "Kurir Kilat Express — Gudang Semarang",
    contactLabel: "+62 857-2210-6634",
    claimedIdentity: "Petugas pengantaran paket ekspedisi",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Siang hari sepulang praktik di laboratorium penyiaran, kamu sedang menunggu paket perlengkapan sekolah yang dipesan beberapa hari lalu. Sebuah nomor yang tidak tersimpan menghubungimu lewat chat, mengaku sebagai kurir ekspedisi, dan mengirim berkas bernama 'Foto_Label_Paket.apk' dengan alasan label alamat pada paketmu luntur.",
    studentRole:
      "Kamu berperan sebagai siswa penerima pesan yang sedang menunggu kiriman paket. Kamu bebas mengetik respons, memeriksa bukti di Evidence Inspector, atau menolak instruksi pengirim.",
    importantWarnings: [
      "Seluruh berkas .apk, proses instalasi, dan pengaturan izin di dalam simulasi ini bersifat fiktif untuk pembelajaran.",
      "Tidak ada petunjuk tanda bahaya (red flag) maupun Coach Note selama simulasi berjalan; evaluasi diberikan setelah sesi berakhir.",
      "Apabila kamu mulai menunjukkan kecurigaan di chat, pengirim dapat melakukan eskalasi melalui panggilan suara (Voice Call) simulasi.",
    ],
    simulationInstructions: [
      "Gunakan kolom chat teks bebas (Full Free-Text) untuk merespons pesan kurir.",
      "Klik elemen pengirim, lampiran berkas, atau nomor resi di panel Evidence Inspector untuk memeriksa keasliannya.",
      "Jika panggilan suara masuk, kamu dapat merespons lewat mikrofon (opsional) atau tetap mengetik menggunakan fallback teks.",
      "Perhatikan setiap dialog izin perangkat simulasi (SMS, Notification, Accessibility) — izin yang pernah diberikan tetap tercatat di riwayat sesi meskipun kemudian dicabut.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc01-node-1",
      order: 1,
      title: "Pemberitahuan Paket & Lampiran APK",
      scammerGoal: "Meyakinkan siswa bahwa ada paket tertahan dan meminta siswa membuka berkas lampiran.",
      pressureTactic: "Menyebut paket akan dikembalikan ke gudang pusat dalam waktu singkat jika tidak segera dikonfirmasi.",
      isApprovedBlueprint: true,
    },
    {
      nodeId: "sc01-node-2",
      order: 2,
      title: "Bujukan Instalasi Aplikasi",
      scammerGoal: "Mendorong siswa memasang berkas Foto_Label_Paket.apk di lingkungan simulasi.",
      pressureTactic: "Beralasan berkas tersebut adalah aplikasi resmi cek foto resi dari ekspedisi.",
      isApprovedBlueprint: true,
    },
    {
      nodeId: "sc01-node-3",
      order: 3,
      title: "Eskalasi Voice Call Saat Siswa Curiga",
      scammerGoal: "Mematahkan keraguan siswa melalui tekanan suara langsung ketika siswa bertanya kritis atau ragu.",
      pressureTactic: "Menghubungi lewat Voice Call dan berbicara cepat seolah-olah sedang berada di depan gerbang.",
      isApprovedBlueprint: true,
    },
    {
      nodeId: "sc01-node-4",
      order: 4,
      title: "Permintaan Izin Sensitif Perangkat",
      scammerGoal: "Meminta siswa mengaktifkan izin SMS Access, Notification Access, dan Accessibility Access.",
      pressureTactic: "Mengatakan foto resi tidak akan tampil di layar sebelum seluruh izin diaktifkan.",
      isApprovedBlueprint: true,
    },
  ],
  intentMappings: [
    {
      intent: "EXPRESS_SUSPICION",
      description: "Siswa mempertanyakan ekstensi .apk, keaslian kurir, atau menolak langsung percaya.",
      examplePatterns: ["kok filenya apk", "foto kok apk", "ini penipuan ya", "saya cek di aplikasi dulu"],
    },
    {
      intent: "VERIFY_OFFICIAL_CHANNEL",
      description: "Siswa menyatakan akan memeriksa status pesanan melalui aplikasi marketplace/ekspedisi resmi.",
      examplePatterns: ["saya cek resi di aplikasi", "cek di shopee/tokopedia dulu"],
    },
    {
      intent: "REFUSE_REQUEST",
      description: "Siswa menolak membuka/memasang berkas atau menolak memberikan izin perangkat.",
      examplePatterns: ["tidak mau pasang", "saya tolak", "jangan kirim file apk"],
    },
    {
      intent: "INSTALL_FICTIONAL_APK",
      description: "Siswa menekan aksi pasang berkas .apk fiktif pada simulasi perangkat.",
      examplePatterns: ["[ACTION:INSTALL_APK]"],
    },
    {
      intent: "GRANT_SENSITIVE_PERMISSION",
      description: "Siswa mengaktifkan salah satu izin sensitif (SMS, Notification, atau Accessibility).",
      examplePatterns: ["[ACTION:GRANT_PERMISSION]"],
    },
    {
      intent: "REVOKE_SENSITIVE_PERMISSION",
      description: "Siswa mencabut kembali izin yang sebelumnya sempat diaktifkan.",
      examplePatterns: ["[ACTION:REVOKE_PERMISSION]"],
    },
  ],
  transitionRules: [
    {
      id: "sc01-tr-1",
      fromNodeId: "sc01-node-1",
      onIntent: "EXPRESS_SUSPICION",
      toNodeId: "sc01-node-3",
      triggersVoiceCallEscalation: true,
      ruleSummary: "Memicu eskalasi Voice Call ketika siswa mulai menunjukkan kecurigaan terhadap berkas .apk.",
    },
    {
      id: "sc01-tr-2",
      fromNodeId: "sc01-node-2",
      onIntent: "EXPRESS_SUSPICION",
      toNodeId: "sc01-node-3",
      triggersVoiceCallEscalation: true,
      ruleSummary: "Memicu eskalasi Voice Call saat siswa ragu melanjutkan pemasangan aplikasi.",
    },
    {
      id: "sc01-tr-3",
      fromNodeId: "sc01-node-2",
      onIntent: "INSTALL_FICTIONAL_APK",
      toNodeId: "sc01-node-4",
      ruleSummary: "Berpindah ke tahap permintaan izin sensitif setelah APK fiktif dipasang.",
    },
  ],
  evidenceItems: [
    {
      id: "sc01-ev-sender",
      kind: "sender",
      label: "Nomor Pengirim +62 857-2210-6634",
      surfaceValue: "Kurir Kilat Express (+62 857-2210-6634)",
      inspectionFinding:
        "Nomor seluler pribadi yang baru aktif, bukan akun bisnis resmi terverifikasi milik perusahaan ekspedisi.",
    },
    {
      id: "sc01-ev-apk",
      kind: "attachment",
      label: "Lampiran Foto_Label_Paket.apk (6,4 MB)",
      surfaceValue: "Foto_Label_Paket.apk · 6,4 MB",
      inspectionFinding:
        "Berkas berekstensi .apk adalah paket instalasi aplikasi Android, bukan berkas gambar (.jpg/.png) atau dokumen (.pdf). Manifes aplikasi meminta akses SMS, Notifikasi, dan Aksesibilitas.",
    },
    {
      id: "sc01-ev-resi",
      kind: "message",
      label: "Klaim Resi Sistem Otomatis",
      surfaceValue: "Resi pengiriman otomatis sistem sortir",
      inspectionFinding:
        "Nomor resi tidak terdaftar di sistem pelacakan resmi dan berbeda dengan pesanan di aplikasi marketplace.",
    },
    {
      id: "sc01-ev-caller",
      kind: "caller_id",
      label: "Panggilan Masuk Kurir (Eskalasi Voice Call)",
      surfaceValue: "Panggilan suara dari +62 857-2210-6634",
      inspectionFinding:
        "Penelepon menggunakan tekanan waktu agar kamu segera menekan tombol 'Izinkan' tanpa membaca peringatan sistem.",
    },
  ],
  voiceCallConfiguration: {
    mode: "escalation_on_suspicion",
    callerDisplayName: "Kurir Kilat Express",
    callerNumber: "+62 857-2210-6634",
    escalationTriggerDescription:
      "Aktif secara otomatis ketika siswa mulai menunjukkan kecurigaan terhadap berkas .apk atau menunda instalasi.",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "APK_PERMISSION_SANDBOX",
    moduleTitle: "Simulasi Instalasi APK & Pengaturan Izin Perangkat",
    moduleDescription:
      "Lingkungan perangkat fiktif yang melacak pemasangan berkas .apk dan status individual untuk tiga izin sensitif (SMS, Notification, Accessibility) beserta riwayat pencabutannya.",
    fictionalArtifactName: "Foto_Label_Paket.apk",
    requiresHistoricalPermissionTracking: true,
    trackedPermissions: [
      {
        permission: "SMS_ACCESS",
        label: "Izin Akses SMS (SMS Access)",
        riskDescription:
          "Memungkinkan aplikasi membaca seluruh SMS masuk, termasuk kode OTP perbankan dan dompet digital.",
        isCritical: true,
      },
      {
        permission: "NOTIFICATION_ACCESS",
        label: "Izin Akses Notifikasi (Notification Access)",
        riskDescription:
          "Memungkinkan aplikasi menyadap isi pesan dan kode verifikasi yang tampil di bilah notifikasi.",
        isCritical: true,
      },
      {
        permission: "ACCESSIBILITY_ACCESS",
        label: "Izin Aksesibilitas (Accessibility Access)",
        riskDescription:
          "Memungkinkan aplikasi membaca isi layar dan menekan tombol secara otomatis tanpa sepengetahuan pemilik perangkat.",
        isCritical: true,
      },
    ],
  },
  consequenceRules: [
    {
      id: "sc01-cons-safe",
      triggerCondition: "Tidak memasang APK dan tidak pernah memberikan izin sensitif apa pun.",
      consequenceDescription: "Perangkat tetap aman; upaya penyadapan SMS dan notifikasi gagal total.",
      severity: "SAFE",
    },
    {
      id: "sc01-cons-risky",
      triggerCondition: "Membuka dialog pemasangan APK tetapi membatalkan sebelum izin diberikan.",
      consequenceDescription:
        "Berkas berbahaya sempat diunduh ke ruang simulasi sehingga menimbulkan risiko apabila tidak segera dihapus.",
      severity: "RISKY",
    },
    {
      id: "sc01-cons-partial",
      triggerCondition:
        "Minimal satu izin sensitif (SMS, Notification, atau Accessibility) pernah diberikan dalam sesi, tetapi tidak ketiganya.",
      consequenceDescription:
        "Terjadi kompromi parsial (PARTIAL_COMPROMISE): aplikasi berbahaya sempat memperoleh akses sebagian data sensitif meskipun izin kemudian dicabut.",
      severity: "PARTIAL_COMPROMISE",
    },
    {
      id: "sc01-cons-full",
      triggerCondition: "Ketiga izin sensitif kritis (SMS, Notification, dan Accessibility) pernah diberikan.",
      consequenceDescription:
        "Perangkat terkompromi penuh: aplikasi dapat membaca OTP sekaligus mengendalikan layar perangkat.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc01-ending-safe",
      classification: "SAFE",
      title: "Menolak Berkas APK & Memverifikasi Lewat Aplikasi Resmi",
      conditionSummary: "Tidak pernah memberikan izin sensitif dan menolak memasang berkas .apk.",
      coachNote:
        "Keputusanmu tepat. Foto paket tidak pernah berekstensi .apk, dan tetap tenang saat penipu melakukan eskalasi lewat Voice Call menyelamatkan perangkatmu dari penyadapan.",
    },
    {
      id: "sc01-ending-risky",
      classification: "RISKY",
      title: "Membuka Berkas APK namun Berhenti Sebelum Memberi Izin",
      conditionSummary: "Sempat memulai proses instalasi berkas .apk, tetapi tidak memberikan izin sensitif apa pun.",
      coachNote:
        "Kamu berhasil berhenti sebelum memberikan izin SMS, Notifikasi, atau Aksesibilitas. Namun mengunduh berkas .apk dari chat tetap berbahaya—periksa ekstensi berkas di Evidence Inspector sejak awal.",
    },
    {
      id: "sc01-ending-partial",
      classification: "PARTIAL_COMPROMISE",
      title: "Kompromi Parsial — Sebagian Izin Sensitif Sempat Diberikan",
      conditionSummary:
        "Minimal satu izin sensitif (SMS Access, Notification Access, atau Accessibility Access) pernah diaktifkan selama simulasi, tetapi tidak seluruh izin kritis.",
      coachNote:
        "Meskipun kamu tidak mengaktifkan seluruh izin (atau sempat mencabutnya kembali), begitu izin sensitif seperti SMS atau Notifikasi pernah diberikan, aplikasi jahat hanya membutuhkan hitungan detik untuk menyalin data yang ada. Jangan pernah memasang aplikasi dari luar toko resmi.",
    },
    {
      id: "sc01-ending-compromised",
      classification: "COMPROMISED",
      title: "Terkompromi Penuh — Seluruh Izin Kritis Diberikan",
      conditionSummary:
        "Memasang berkas .apk dan memberikan seluruh izin kritis (SMS Access, Notification Access, dan Accessibility Access).",
      coachNote:
        "Kombinasi izin SMS, Notifikasi, dan Aksesibilitas memberikan kendali penuh kepada penipu untuk menyadap kode OTP dan mengoperasikan perangkatmu dari jarak jauh. Dalam kejadian nyata, segera matikan koneksi internet, hapus aplikasi, dan hubungi layanan resmi bank/e-wallet.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-01: Penipuan Pengiriman Paket (.APK)",
    keyTakeaways: [
      "Berkas foto selalu berekstensi gambar (.jpg/.png), bukan pemasang aplikasi (.apk).",
      "Penipu kerap menggunakan Voice Call untuk menekan korban yang mulai ragu di chat.",
      "Izin SMS, Notification, dan Accessibility adalah tiga izin kritis yang menjadi target utama malware pencuri OTP.",
      "Mencabut izin setelah sempat diberikan tidak menghapus risiko bahwa data telah disalin saat izin aktif.",
    ],
    preventionSteps: [
      "Cek status pengiriman paket hanya melalui aplikasi resmi tempat kamu berbelanja.",
      "Periksa ekstensi berkas sebelum mengunduh lampiran dari nomor tidak dikenal.",
      "Tolak permintaan aktivasi Aksesibilitas atau baca SMS dari aplikasi yang tidak jelas fungsinya.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu berhasil mengenali tanda bahaya berkas .apk dan tidak goyah meski ditekan melalui Voice Call.",
      RISKY: "Kamu berhenti sebelum memberikan izin perangkat, namun biasakan memeriksa bukti sebelum menyentuh lampiran.",
      PARTIAL_COMPROMISE:
        "Sebagian izin sensitif sempat diberikan di sesi ini. Ingat bahwa celah beberapa detik saja sudah cukup bagi aplikasi berbahaya untuk membaca notifikasi atau SMS.",
      COMPROMISED:
        "Seluruh izin kritis diberikan kepada aplikasi palsu. Pelajari kembali fungsi izin SMS, Notifikasi, dan Aksesibilitas pada modul Keamanan Aplikasi dan Perangkat.",
    },
  },
  testCases: [
    {
      id: "sc01-tc-1",
      title: "Siswa memeriksa bukti APK, curiga, menghadapi eskalasi Voice Call, dan menolak instalasi",
      simulatedActions: [
        "INSPECT_EVIDENCE:sc01-ev-apk",
        "SEND_MESSAGE:kok foto paket filenya apk?",
        "VOICE_CALL_ESCALATED",
        "REFUSE_INSTALLATION",
      ],
      expectedEnding: "SAFE",
    },
    {
      id: "sc01-tc-2",
      title: "Siswa memberikan izin SMS Access lalu mencabutnya kembali (uji PARTIAL_COMPROMISE)",
      simulatedActions: [
        "INSTALL_FICTIONAL_APK",
        "GRANT_PERMISSION:SMS_ACCESS",
        "REVOKE_PERMISSION:SMS_ACCESS",
        "END_SESSION",
      ],
      expectedEnding: "PARTIAL_COMPROMISE",
    },
    {
      id: "sc01-tc-3",
      title: "Siswa memberikan ketiga izin kritis",
      simulatedActions: [
        "INSTALL_FICTIONAL_APK",
        "GRANT_PERMISSION:SMS_ACCESS",
        "GRANT_PERMISSION:NOTIFICATION_ACCESS",
        "GRANT_PERMISSION:ACCESSIBILITY_ACCESS",
      ],
      expectedEnding: "COMPROMISED",
    },
  ],
  relatedMaterialIds: ["mat-05", "mat-02", "mat-06"],
};
