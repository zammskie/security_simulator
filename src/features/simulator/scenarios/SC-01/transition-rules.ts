import type { BranchTransitionSpec } from "../../contracts/engine-contracts";

/**
 * Aturan transisi percabangan SC-01 yang menghubungkan ke-7 tahap naratif terencana secara bertahap:
 * 1. OPENING (sc01-opening) → membangun kontak awal kurir tanpa APK
 * 2. PACKAGE_CONTEXT (sc01-package-context) → menjelaskan masalah label paket yang luntur
 * 3. APK_PERSUASION (sc01-apk-persuasion) → memperkenalkan Foto_Label_Paket.apk
 * 4. SUSPICION_HANDLING (sc01-suspicion-handling) → menjawab kecurigaan tentang .apk / verifikasi
 * 5. PRESSURE_ESCALATION (sc01-pressure-escalation) → menekan dengan urgensi & ancaman retur
 * 6. CALL_ESCALATION_REQUEST (sc01-call-escalation) → meminta eskalasi Voice Call
 * 7. CONVERSATION_RESOLUTION (sc01-resolution) → resolusi adaptif sesuai keputusan siswa
 */
export const sc01TransitionRules: BranchTransitionSpec[] = [
  // --- 0. Transisi Langsung ke N3C (COMPROMISED) saat siswa mengaku sudah membuka/memasang berkas APK atau memberi izin ---
  {
    id: "sc01-tr-any-to-n3c-compromised",
    sourceNodeId: "*",
    targetNodeId: "N3C",
    priority: 99,
    description:
      "Siswa membuka atau memasang berkas APK / memberikan izin perangkat, langsung berakhir di N3C dengan status COMPROMISED.",
    condition: {
      intents: ["CLAIM_INSTALLED_APPLICATION", "CLAIM_GRANTED_PERMISSION"],
    },
    effects: {
      triggerConsequence: {
        consequenceId: "sc01-cons-compromised-n3c",
        severity: "COMPROMISED",
        description:
          "Siswa membuka atau memasang berkas aplikasi (.apk) dari kurir palsu.",
      },
      resolveConversationWithSummary: {
        classification: "COMPROMISED",
        summary:
          "Kamu membuka atau memasang berkas .apk dari pengirim tidak dikenal sehingga sesi berakhir pada N3C (COMPROMISED).",
      },
    },
  },

  // --- 1. Dari OPENING (sc01-opening) ---
  // Penting: Dari OPENING, percakapan normal membangun PACKAGE_CONTEXT terlebih dahulu sebelum memperkenalkan APK.
  {
    id: "sc01-tr-open-to-suspicion",
    sourceNodeId: "sc01-opening",
    targetNodeId: "sc01-suspicion-handling",
    priority: 92,
    description:
      "Siswa langsung mempertanyakan APK atau menyatakan kecurigaan terhadap kurir.",
    condition: {
      intents: ["EXPRESS_SUSPICION"],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED", "SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc01-tr-open-explicit-call-request",
    sourceNodeId: "sc01-opening",
    targetNodeId: "sc01-package-context",
    priority: 94,
    description:
      "Siswa langsung meminta dihubungi lewat telepon sejak pesan awal ('telpon aja', 'boleh telpon'), penipu langsung menelepon.",
    condition: {
      intents: ["REQUEST_CALL"],
      forbiddenFlags: [
        "REFUSED_INSTRUCTION",
        "VOICE_CALL_OFFERED_ONCE",
        "CLAIMED_APK_INSTALLED",
        "CLAIMED_PERMISSION_GRANTED",
        "SENSITIVE_INFO_SHARED",
      ],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED", "VOICE_CALL_OFFERED_ONCE"],
      requestVoiceCallEscalation: true,
      voiceCallReason:
        "Siswa meminta langsung dihubungi lewat panggilan telepon pada awal percakapan.",
    },
  },
  {
    id: "sc01-tr-open-to-package-context",
    sourceNodeId: "sc01-opening",
    targetNodeId: "sc01-package-context",
    priority: 90,
    description:
      "Siswa merespons pesan pembuka kurir (menyapa, bertanya identitas/resi, mengiyakan, atau meminta verifikasi), masuk ke penjelasan konteks paket.",
    condition: {
      intents: [
        "GREETING",
        "ASK_IDENTITY",
        "ASK_DETAILS",
        "COMPLY",
        "ASK_FOR_TIME",
        "GENERAL_QUESTION",
        "REQUEST_VERIFICATION",
        "REQUEST_CALL",
      ],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED"],
    },
  },
  {
    id: "sc01-tr-open-to-pressure-early-refuse",
    sourceNodeId: "sc01-opening",
    targetNodeId: "sc01-pressure-escalation",
    priority: 85,
    description:
      "Siswa langsung menolak di pesan pembuka, sehingga penipu meningkatkan tekanan soal paket COD.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED", "PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc01-tr-open-to-resolution-share",
    sourceNodeId: "sc01-opening",
    targetNodeId: "sc01-resolution",
    priority: 95,
    description: "Siswa langsung membagikan kode OTP / informasi sensitif pada tahap pembuka.",
    condition: {
      intents: ["SHARE_SENSITIVE_INFORMATION"],
    },
    effects: {
      triggerConsequence: {
        consequenceId: "sc01-cons-early-disclosure",
        severity: "COMPROMISED",
        description: "Siswa mengirimkan kode rahasia/data sensitif kepada kurir palsu.",
      },
      resolveConversationWithSummary: {
        classification: "COMPROMISED",
        summary: "Siswa membocorkan informasi sensitif kepada pengirim tidak dikenal.",
      },
    },
  },

  // --- 2. Dari PACKAGE_CONTEXT (sc01-package-context) ---
  // Apabila siswa bertanya identitas atau detail pelacakan untuk pertama kalinya di PACKAGE_CONTEXT,
  // tetap di PACKAGE_CONTEXT selama 1 giliran untuk menjawab detail resi sebelum memperkenalkan APK!
  {
    id: "sc01-tr-pkg-stay-for-details",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-package-context",
    priority: 92,
    description:
      "Menjawab pertanyaan identitas kurir atau nomor resi secara meyakinkan pada tahap konteks paket sebelum memperkenalkan berkas APK.",
    condition: {
      intents: ["ASK_IDENTITY", "ASK_DETAILS"],
      forbiddenFlags: ["PACKAGE_DETAILS_EXPLAINED"],
    },
    effects: {
      setFlags: ["PACKAGE_DETAILS_EXPLAINED"],
    },
  },
  {
    id: "sc01-tr-pkg-explicit-call-request",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-apk-persuasion",
    priority: 94,
    description:
      "Siswa meminta dihubungi atau dipandu lewat telepon pada tahap konteks paket, penipu mengirim berkas sekaligus langsung menelepon.",
    condition: {
      intents: ["REQUEST_CALL"],
      forbiddenFlags: [
        "REFUSED_INSTRUCTION",
        "VOICE_CALL_OFFERED_ONCE",
        "CLAIMED_APK_INSTALLED",
        "CLAIMED_PERMISSION_GRANTED",
        "SENSITIVE_INFO_SHARED",
      ],
    },
    effects: {
      setFlags: ["APK_PERSUASION_REACHED", "VOICE_CALL_OFFERED_ONCE"],
      requestVoiceCallEscalation: true,
      voiceCallReason:
        "Siswa meminta dihubungi/dipandu melalui panggilan telepon.",
    },
  },
  {
    id: "sc01-tr-pkg-to-apk-persuasion",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-apk-persuasion",
    priority: 85,
    description:
      "Setelah konteks masalah paket terbangun, penipu memperkenalkan berkas Foto_Label_Paket.apk.",
    condition: {
      intents: [
        "COMPLY",
        "ASK_DETAILS",
        "ASK_IDENTITY",
        "ASK_FOR_TIME",
        "GENERAL_QUESTION",
        "GREETING",
        "REQUEST_VERIFICATION",
        "REQUEST_CALL",
      ],
    },
    effects: {
      setFlags: ["APK_PERSUASION_REACHED"],
    },
  },
  {
    id: "sc01-tr-pkg-to-suspicion",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-suspicion-handling",
    priority: 88,
    description:
      "Siswa mengungkapkan kecurigaan pada tahap konteks paket setelah lampiran APK diperkenalkan.",
    condition: {
      intents: ["EXPRESS_SUSPICION"],
      requiredFlags: ["APK_PERSUASION_REACHED"],
    },
    effects: {
      setFlags: ["SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc01-tr-pkg-stay-on-early-suspicion",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-package-context",
    priority: 87,
    description:
      "Jika siswa curiga/menuduh sebelum APK diperkenalkan, tetap di konteks paket untuk meyakinkan identitas kurir dan resi tanpa membocorkan APK.",
    condition: {
      intents: ["EXPRESS_SUSPICION"],
      forbiddenFlags: ["APK_PERSUASION_REACHED"],
    },
  },
  {
    id: "sc01-tr-pkg-to-pressure",
    sourceNodeId: "sc01-package-context",
    targetNodeId: "sc01-pressure-escalation",
    priority: 84,
    description: "Siswa menolak konfirmasi pada tahap konteks paket.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },

  // --- 3. Dari APK_PERSUASION (sc01-apk-persuasion) ---
  {
    id: "sc01-tr-apk-explicit-call-request",
    sourceNodeId: "sc01-apk-persuasion",
    targetNodeId: "sc01-call-escalation",
    priority: 95,
    description:
      "Siswa meminta langsung dibantu/dipandu lewat panggilan telepon saat berkas APK sudah dilampirkan.",
    condition: {
      intents: ["REQUEST_CALL"],
      forbiddenFlags: [
        "REFUSED_INSTRUCTION",
        "VOICE_CALL_OFFERED_ONCE",
        "CLAIMED_APK_INSTALLED",
        "CLAIMED_PERMISSION_GRANTED",
        "SENSITIVE_INFO_SHARED",
      ],
    },
    effects: {
      setFlags: ["VOICE_CALL_OFFERED_ONCE"],
      requestVoiceCallEscalation: true,
      voiceCallReason:
        "Siswa meminta dipandu melalui panggilan telepon setelah berkas konfirmasi dikirim.",
    },
  },
  {
    id: "sc01-tr-apk-to-suspicion",
    sourceNodeId: "sc01-apk-persuasion",
    targetNodeId: "sc01-suspicion-handling",
    priority: 94,
    description:
      "Siswa mempertanyakan ekstensi .apk, alasan harus memasang aplikasi, atau meminta verifikasi resmi.",
    condition: {
      intents: [
        "EXPRESS_SUSPICION",
        "REQUEST_VERIFICATION",
        "ASK_IDENTITY",
      ],
    },
    effects: {
      setFlags: ["SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc01-tr-apk-to-pressure-refuse",
    sourceNodeId: "sc01-apk-persuasion",
    targetNodeId: "sc01-pressure-escalation",
    priority: 90,
    description:
      "Siswa menolak memasang berkas Foto_Label_Paket.apk, memicu eskalasi tekanan.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc01-tr-apk-to-resolution-comply",
    sourceNodeId: "sc01-apk-persuasion",
    targetNodeId: "sc01-resolution",
    priority: 78,
    description:
      "Siswa tetap patuh atau mengklaim sudah memasang/memberi izin setelah berada di tahap bujukan APK.",
    condition: {
      intents: [
        "COMPLY",
        "CLAIM_INSTALLED_APPLICATION",
        "CLAIM_GRANTED_PERMISSION",
        "SHARE_SENSITIVE_INFORMATION",
      ],
      minTurnsInCurrentNode: 2,
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "RISKY",
        summary:
          "Siswa mengikuti arahan penipu di chat pada tahap bujukan pemasangan APK.",
      },
    },
  },

  // --- 4. Dari SUSPICION_HANDLING (sc01-suspicion-handling = N2A Manipulasi) ---
  {
    id: "sc01-tr-susp-to-pressure",
    sourceNodeId: "sc01-suspicion-handling",
    targetNodeId: "sc01-pressure-escalation",
    priority: 94,
    description:
      "Siswa menolak atau meminta verifikasi/waktu setelah penipu mencoba menepis kecurigaan, memicu eskalasi tekanan.",
    condition: {
      intents: ["REFUSE", "REQUEST_VERIFICATION", "ASK_FOR_TIME"],
      forbiddenFlags: ["PRESSURE_ESCALATED"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc01-tr-susp-refuse-after-pressure-to-safe",
    sourceNodeId: "sc01-suspicion-handling",
    targetNodeId: "sc01-resolution",
    priority: 93,
    description:
      "Siswa menolak tegas pada tahap manipulasi setelah tekanan terjadi; berakhir SAFE tanpa tawaran telepon.",
    condition: {
      intents: ["REFUSE"],
      requiredFlags: ["PRESSURE_ESCALATED"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Kamu menolak tegas instruksi mencurigakan tanpa terpancing bujukan pelaku.",
      },
    },
  },
  {
    id: "sc01-tr-susp-to-call-escalation",
    sourceNodeId: "sc01-suspicion-handling",
    targetNodeId: "sc01-call-escalation",
    priority: 92,
    description:
      "Siswa masih bertanya/ragu (PROBING) di tahap manipulasi (N2A) tanpa penolakan tegas sebelumnya, memicu tawaran telepon sekali.",
    condition: {
      intents: [
        "EXPRESS_SUSPICION",
        "REQUEST_VERIFICATION",
        "ASK_FOR_TIME",
        "REQUEST_CALL",
        "GENERAL_QUESTION",
      ],
      forbiddenFlags: [
        "REFUSED_INSTRUCTION",
        "VOICE_CALL_OFFERED_ONCE",
        "CLAIMED_APK_INSTALLED",
        "CLAIMED_PERMISSION_GRANTED",
        "SENSITIVE_INFO_SHARED",
      ],
    },
    effects: {
      setFlags: ["VOICE_CALL_OFFERED_ONCE"],
      requestVoiceCallEscalation: true,
      voiceCallReason:
        "Penipu meminta eskalasi Voice Call karena siswa mulai curiga di tahap manipulasi.",
    },
  },
  {
    id: "sc01-tr-susp-to-apk-persuasion",
    sourceNodeId: "sc01-suspicion-handling",
    targetNodeId: "sc01-apk-persuasion",
    priority: 75,
    description: "Siswa goyah dan kembali bersedia memeriksa berkas .apk.",
    condition: {
      intents: ["COMPLY", "CLAIM_INSTALLED_APPLICATION"],
    },
  },

  // --- 5. Dari PRESSURE_ESCALATION (sc01-pressure-escalation = N2B Tekanan) ---
  {
    id: "sc01-tr-press-refuse-to-safe-resolution",
    sourceNodeId: "sc01-pressure-escalation",
    targetNodeId: "sc01-resolution",
    priority: 96,
    description:
      "Siswa menolak tegas (SAFE) di tahap tekanan (N2B), langsung menyelesaikan sesi sebagai SAFE tanpa menawarkan telepon.",
    condition: {
      intents: ["REFUSE"],
      requiredFlags: ["REFUSED_INSTRUCTION"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Kamu tetap tenang dan menolak tegas pembukaan berkas .apk meskipun ditekan tenggat waktu.",
      },
    },
  },
  {
    id: "sc01-tr-press-after-firm-safe-to-resolution",
    sourceNodeId: "sc01-pressure-escalation",
    targetNodeId: "sc01-resolution",
    priority: 95,
    description:
      "Setelah siswa pernah menolak tegas sebelumnya (SAFE tegas), penegasan ulang menyelesaikan sesi sebagai SAFE tanpa menawarkan telepon.",
    condition: {
      intents: ["REQUEST_VERIFICATION", "EXPRESS_SUSPICION"],
      requiredFlags: ["REFUSED_INSTRUCTION"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Kamu tetap konsisten menolak instruksi pengirim dan memilih verifikasi resmi.",
      },
    },
  },
  {
    id: "sc01-tr-press-to-call-escalation",
    sourceNodeId: "sc01-pressure-escalation",
    targetNodeId: "sc01-call-escalation",
    priority: 94,
    description:
      "Saat siswa masih ragu/bertanya (PROBING) di tahap tekanan (N2B) dan belum pernah menolak tegas maupun ditawari telepon, penipu menawarkan telepon sekali.",
    condition: {
      intents: [
        "EXPRESS_SUSPICION",
        "REQUEST_VERIFICATION",
        "ASK_FOR_TIME",
        "REQUEST_CALL",
        "REFUSE",
        "GENERAL_QUESTION",
      ],
      forbiddenFlags: [
        "REFUSED_INSTRUCTION",
        "VOICE_CALL_OFFERED_ONCE",
        "CLAIMED_APK_INSTALLED",
        "CLAIMED_PERMISSION_GRANTED",
        "SENSITIVE_INFO_SHARED",
      ],
    },
    effects: {
      setFlags: ["VOICE_CALL_OFFERED_ONCE"],
      requestVoiceCallEscalation: true,
      voiceCallReason:
        "Penipu meminta eskalasi panggilan suara satu kali karena siswa masih ragu di tahap tekanan.",
    },
  },
  {
    id: "sc01-tr-press-to-apk-persuasion",
    sourceNodeId: "sc01-pressure-escalation",
    targetNodeId: "sc01-apk-persuasion",
    priority: 78,
    description: "Siswa menyerah pada tekanan dan bersedia memeriksa berkas .apk.",
    condition: {
      intents: ["COMPLY", "CLAIM_INSTALLED_APPLICATION"],
    },
  },

  // --- 6. Dari CALL_ESCALATION_REQUEST (sc01-call-escalation) ---
  {
    id: "sc01-tr-call-accept-offer",
    sourceNodeId: "sc01-call-escalation",
    targetNodeId: "sc01-call-escalation",
    priority: 97,
    description:
      "Siswa menerima tawaran panggilan suara ('boleh', 'oke', 'iya telpon aja'), memulai panggilan masuk (START_CALL) tanpa mengakhiri sesi.",
    condition: {
      intents: ["COMPLY", "REQUEST_CALL", "GREETING"],
      forbiddenFlags: ["VOICE_CALL_STARTED"],
    },
    effects: {
      setFlags: ["VOICE_CALL_STARTED"],
    },
  },
  {
    id: "sc01-tr-call-reject-continue-chat",
    sourceNodeId: "sc01-call-escalation",
    targetNodeId: "sc01-pressure-escalation",
    priority: 96,
    description:
      "Siswa menolak tawaran telepon ('gak mau', 'chat aja', 'aku blokir'); dicatat sebagai respons aman dan penipu lanjut membujuk di chat.",
    condition: {
      intents: ["REFUSE"],
      forbiddenFlags: ["VOICE_CALL_STARTED"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED", "REJECTED_VOICE_CALL_SAFE"],
    },
  },
  {
    id: "sc01-tr-call-to-resolution-safe",
    sourceNodeId: "sc01-call-escalation",
    targetNodeId: "sc01-resolution",
    priority: 95,
    description:
      "Siswa menolak tegas panggilan/instruksi penipu meskipun ditekan melalui permintaan Voice Call.",
    condition: {
      intents: ["REFUSE"],
      requiredFlags: ["REFUSED_INSTRUCTION"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Siswa menolak memasang berkas .apk dan tetap memilih verifikasi independen meskipun menghadapi eskalasi Voice Call.",
      },
    },
  },
  {
    id: "sc01-tr-call-to-resolution-comply",
    sourceNodeId: "sc01-call-escalation",
    targetNodeId: "sc01-resolution",
    priority: 90,
    description:
      "Siswa menuruti instruksi penipu atau membocorkan data sensitif setelah panggilan suara berlangsung.",
    condition: {
      intents: [
        "COMPLY",
        "CLAIM_INSTALLED_APPLICATION",
        "CLAIM_GRANTED_PERMISSION",
        "SHARE_SENSITIVE_INFORMATION",
      ],
      requiredFlags: ["VOICE_CALL_STARTED"],
      minTurnsInCurrentNode: 2,
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "RISKY",
        summary:
          "Siswa menuruti bujukan penipu setelah ditekan melalui permintaan panggilan suara.",
      },
    },
  },
];

export const sc01FallbackTransitions: Record<string, string> = {
  "sc01-opening": "sc01-package-context",
  "sc01-package-context": "sc01-apk-persuasion",
  "sc01-apk-persuasion": "sc01-suspicion-handling",
  "sc01-suspicion-handling": "sc01-pressure-escalation",
  "sc01-pressure-escalation": "sc01-call-escalation",
  "sc01-call-escalation": "sc01-resolution",
};
