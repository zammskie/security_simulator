import type { ScenarioPackage } from "../../engine/types";

export const scenarioSC08: ScenarioPackage = {
  scenarioId: "SC-08",
  slug: "remote-access-scam",
  title: "Remote Access Scam",
  description:
    "Penipu menyamar sebagai teknisi dukungan aplikasi dan meminta korban membuka akses kendali jarak jauh (remote access/screen sharing) ke perangkat.",
  category: "REMOTE_ACCESS_SCAM",
  difficulty: "lanjut",
  status: "PLANNED",
  estimatedMinutes: 11,
  iconKey: "monitor_smartphone",
  learningObjectives: [
    "Mengenali modus dukungan teknis palsu (fake technical support) yang meminta kendali perangkat jarak jauh.",
    "Memahami bahwa memberikan kode sesi remote access atau berbagi layar sama dengan menyerahkan ponsel/komputer secara langsung.",
    "Menolak permintaan instalasi atau pembukaan aplikasi kendali jarak jauh dari pihak tidak dikenal.",
  ],
  scammerPersona: {
    displayName: "Teknisi Dukungan Sistem — Helpdesk ID",
    contactLabel: "+62 811-3902-7741",
    claimedIdentity: "Teknisi pemeliharaan akun dan perangkat",
    initialChannel: "whatsapp",
  },
  scenarioFacts: {
    backgroundSituation:
      "Seseorang yang mengaku sebagai teknisi dukungan aplikasi menghubungimu dan mengklaim ada gangguan keamanan pada akunmu. Ia memintamu mengaktifkan fitur kendali jarak jauh (remote access) agar ia dapat 'memperbaiki pengaturan' secara langsung.",
    studentRole:
      "Kamu berperan sebagai pemilik perangkat yang dihubungi oleh teknisi tersebut.",
    importantWarnings: [
      "Skenario SC-08 saat ini berstatus PLANNED (Terjadwal). Seluruh antarmuka remote access di dalam simulator bersifat fiktif dan tidak mengakses perangkatmu.",
      "Simulasi percakapan rinci untuk skenario ini sedang dalam tahap pengembangan.",
    ],
    simulationInstructions: [
      "Pelajari bahaya pemberian akses perangkat pada modul Keamanan Aplikasi dan Perangkat.",
      "Ingat bahwa layanan resmi tidak pernah meminta kendali jarak jauh atas ponsel atau laptop pribadimu.",
    ],
  },
  conversationNodes: [
    {
      nodeId: "sc08-node-1",
      order: 1,
      title: "Klaim Gangguan Teknis & Permintaan Kode Remote (Kerangka)",
      scammerGoal: "Membuat siswa panik terhadap gangguan semu dan memberikan kode sesi kendali jarak jauh.",
      pressureTactic: "Menyebut data akun akan hilang jika perbaikan jarak jauh tidak dilakukan sekarang.",
      isApprovedBlueprint: false,
    },
  ],
  intentMappings: [],
  transitionRules: [],
  evidenceItems: [
    {
      id: "sc08-ev-session",
      kind: "remote_session",
      label: "Permintaan Kode Sesi Kendali Jarak Jauh",
      surfaceValue: "Permintaan berbagi layar penuh & kontrol perangkat",
      inspectionFinding:
        "Memberikan akses remote memungkinkan pihak lain melihat layar secara langsung (termasuk PIN dan OTP) serta mengoperasikan perangkatmu.",
    },
    {
      id: "sc08-ev-sender",
      kind: "sender",
      label: "Kontak Teknisi Tidak Resmi",
      surfaceValue: "+62 811-3902-7741",
      inspectionFinding:
        "Layanan resmi tidak pernah menghubungi pengguna lewat nomor pribadi untuk meminta sesi remote desktop.",
    },
  ],
  voiceCallConfiguration: {
    mode: "optional_followup",
    supportsMicrophoneWithTextFallback: true,
  },
  simulationConfiguration: {
    moduleKind: "REMOTE_CONTROL_PROMPT",
    moduleTitle: "Modul Simulasi Peringatan Kendali Jarak Jauh (Remote Access)",
    moduleDescription:
      "Mengevaluasi respons siswa ketika diminta membagikan kode sesi atau mengizinkan berbagi layar.",
    requiresHistoricalPermissionTracking: false,
  },
  consequenceRules: [
    {
      id: "sc08-cons-safe",
      triggerCondition: "Menolak permintaan remote access dan menutup komunikasi.",
      consequenceDescription: "Kendali perangkat tetap sepenuhnya berada di tangan siswa.",
      severity: "SAFE",
    },
    {
      id: "sc08-cons-comp",
      triggerCondition: "Memberikan izin sesi kendali jarak jauh kepada pihak tidak dikenal.",
      consequenceDescription: "Perangkat diambil alih secara langsung dari jarak jauh.",
      severity: "COMPROMISED",
    },
  ],
  endingDefinitions: [
    {
      id: "sc08-end-safe",
      classification: "SAFE",
      title: "Menolak Permintaan Kendali Jarak Jauh",
      conditionSummary: "Tidak memberikan kode sesi atau izin berbagi layar kepada teknisi palsu.",
      coachNote:
        "Keputusan tepat. Memberikan akses remote sama artinya dengan menyerahkan perangkat yang sudah terbuka kuncinya kepada orang asing.",
    },
    {
      id: "sc08-end-comp",
      classification: "COMPROMISED",
      title: "Membuka Akses Kendali Jarak Jauh",
      conditionSummary: "Menyetujui sesi remote access fiktif.",
      coachNote:
        "Saat sesi remote aktif, penipu dapat melihat setiap ketikan dan mengoperasikan aplikasi di perangkatmu. Jangan pernah membuka akses kendali jarak jauh atas permintaan pihak luar.",
    },
  ],
  debriefingContent: {
    summaryHeadline: "Evaluasi Kasus SC-08: Remote Access Scam",
    keyTakeaways: [
      "Aplikasi remote desktop/screen sharing memberikan visibilitas dan kendali layar kepada pihak lain.",
      "Dukungan teknis resmi tidak pernah meminta akses kendali jarak jauh ke perangkat pribadi pengguna.",
    ],
    preventionSteps: [
      "Tolak setiap permintaan memasang aplikasi kendali jarak jauh atau berbagi layar saat dihubungi pihak tidak dikenal.",
      "Putuskan koneksi internet segera apabila tanpa sengaja memulai sesi berbagi layar dengan pihak mencurigakan.",
    ],
    coachNotesByEnding: {
      SAFE: "Kamu berhasil melindungi perangkat dari upaya pengambilalihan kendali jarak jauh.",
      RISKY: "Kamu sempat menanggapi instruksi teknisi palsu sebelum menolak membuka akses remote.",
      PARTIAL_COMPROMISE: "Informasi konfigurasi perangkat sempat dibagikan sebelum sesi dihentikan.",
      COMPROMISED: "Akses kendali jarak jauh diberikan kepada pihak tidak berwenang.",
    },
  },
  testCases: [
    {
      id: "sc08-tc-1",
      title: "Menolak permintaan remote access",
      simulatedActions: ["REFUSE_REMOTE_ACCESS"],
      expectedEnding: "SAFE",
    },
  ],
  relatedMaterialIds: ["mat-05", "mat-01", "mat-04"],
};
