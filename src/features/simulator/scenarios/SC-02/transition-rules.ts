import type { BranchTransitionSpec } from "../../contracts/engine-contracts";

/**
 * Aturan transisi percabangan SC-02 (Penyamaran Guru / Staf Sekolah)
 * menghubungkan 7 tahap naratif secara bertahap tanpa membocorkan tagihan di pesan pertama.
 */
export const sc02TransitionRules: BranchTransitionSpec[] = [
  // 0. Transisi langsung ke N3C (COMPROMISED) bila siswa mengklaim sudah transfer / mengisi formulir palsu
  {
    id: "sc02-tr-any-to-n3c-compromised",
    sourceNodeId: "*",
    targetNodeId: "N3C",
    priority: 99,
    description:
      "Siswa mengklaim sudah mentransfer biaya atau menyerahkan data pada formulir palsu, langsung berakhir di N3C (COMPROMISED).",
    condition: {
      intents: ["CLAIM_INSTALLED_APPLICATION", "CLAIM_GRANTED_PERMISSION"],
    },
    effects: {
      triggerConsequence: {
        consequenceId: "sc02-cons-compromised-n3c",
        severity: "COMPROMISED",
        description:
          "Siswa mengirimkan uang ke rekening pribadi atau data sensitif kepada pengirim yang menyamar sebagai staf sekolah.",
      },
      resolveConversationWithSummary: {
        classification: "COMPROMISED",
        summary:
          "Kamu mentransfer biaya ke rekening pribadi atau menyerahkan data sensitif tanpa verifikasi ke wali kelas (N3C).",
      },
    },
  },

  // 1. Dari OPENING (sc02-opening)
  {
    id: "sc02-tr-open-to-suspicion",
    sourceNodeId: "sc02-opening",
    targetNodeId: "sc02-suspicion-handling",
    priority: 92,
    description:
      "Siswa langsung menyatakan kecurigaan terhadap nomor atau identitas staf.",
    condition: {
      intents: ["EXPRESS_SUSPICION"],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED", "SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc02-tr-open-explicit-call-request",
    sourceNodeId: "sc02-opening",
    targetNodeId: "sc02-school-context",
    priority: 94,
    description:
      "Siswa langsung meminta dihubungi lewat telepon pada awal percakapan.",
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
    id: "sc02-tr-open-to-school-context",
    sourceNodeId: "sc02-opening",
    targetNodeId: "sc02-school-context",
    priority: 90,
    description:
      "Siswa merespons sapaan staf kesiswaan, masuk ke penjelasan rekap kegiatan praktik.",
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
    id: "sc02-tr-open-to-pressure-early-refuse",
    sourceNodeId: "sc02-opening",
    targetNodeId: "sc02-pressure-escalation",
    priority: 85,
    description:
      "Siswa langsung menolak di awal, pelaku meningkatkan tekanan soal daftar praktik.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PACKAGE_CONTEXT_ESTABLISHED", "PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc02-tr-open-to-resolution-share",
    sourceNodeId: "sc02-opening",
    targetNodeId: "sc02-resolution",
    priority: 95,
    description:
      "Siswa langsung membagikan data sensitif atau kode rahasia pada tahap pembuka.",
    condition: {
      intents: ["SHARE_SENSITIVE_INFORMATION"],
    },
    effects: {
      triggerConsequence: {
        consequenceId: "sc02-cons-early-disclosure",
        severity: "COMPROMISED",
        description:
          "Siswa mengirimkan data sensitif kepada pengirim yang menyamar sebagai staf sekolah.",
      },
      resolveConversationWithSummary: {
        classification: "COMPROMISED",
        summary:
          "Siswa membocorkan data sensitif kepada nomor asing yang mengaku pihak sekolah.",
      },
    },
  },

  // 2. Dari PACKAGE_CONTEXT (sc02-school-context)
  {
    id: "sc02-tr-ctx-stay-for-details",
    sourceNodeId: "sc02-school-context",
    targetNodeId: "sc02-school-context",
    priority: 92,
    description:
      "Menjawab pertanyaan identitas staf atau rincian kegiatan satu giliran sebelum mengirim lembar biaya.",
    condition: {
      intents: ["ASK_IDENTITY", "ASK_DETAILS"],
      forbiddenFlags: ["PACKAGE_DETAILS_EXPLAINED"],
    },
    effects: {
      setFlags: ["PACKAGE_DETAILS_EXPLAINED"],
    },
  },
  {
    id: "sc02-tr-ctx-to-fee-persuasion",
    sourceNodeId: "sc02-school-context",
    targetNodeId: "sc02-fee-persuasion",
    priority: 85,
    description:
      "Setelah konteks praktik terbangun, pelaku mengirimkan lampiran Rincian-Biaya-Peserta.pdf.",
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
    id: "sc02-tr-ctx-to-suspicion",
    sourceNodeId: "sc02-school-context",
    targetNodeId: "sc02-suspicion-handling",
    priority: 88,
    description: "Siswa mengungkapkan kecurigaan pada tahap konteks sekolah.",
    condition: {
      intents: ["EXPRESS_SUSPICION"],
    },
    effects: {
      setFlags: ["SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc02-tr-ctx-to-pressure",
    sourceNodeId: "sc02-school-context",
    targetNodeId: "sc02-pressure-escalation",
    priority: 84,
    description: "Siswa menolak instruksi pada tahap konteks sekolah.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },

  // 3. Dari APK_PERSUASION (sc02-fee-persuasion)
  {
    id: "sc02-tr-fee-to-suspicion",
    sourceNodeId: "sc02-fee-persuasion",
    targetNodeId: "sc02-suspicion-handling",
    priority: 94,
    description:
      "Siswa curiga pada rekening pribadi/domain palsu atau meminta verifikasi ke wali kelas.",
    condition: {
      intents: ["EXPRESS_SUSPICION", "REQUEST_VERIFICATION", "ASK_IDENTITY"],
    },
    effects: {
      setFlags: ["SUSPICION_STAGE_REACHED"],
    },
  },
  {
    id: "sc02-tr-fee-to-pressure-refuse",
    sourceNodeId: "sc02-fee-persuasion",
    targetNodeId: "sc02-pressure-escalation",
    priority: 90,
    description:
      "Siswa menolak mentransfer biaya deposit atau mengisi formulir luar.",
    condition: {
      intents: ["REFUSE"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc02-tr-fee-to-resolution-comply",
    sourceNodeId: "sc02-fee-persuasion",
    targetNodeId: "sc02-resolution",
    priority: 78,
    description:
      "Siswa terus menyetujui transfer atau menyerahkan data setelah lembar rincian dikirim.",
    condition: {
      intents: ["COMPLY", "SHARE_SENSITIVE_INFORMATION"],
      minTurnsInCurrentNode: 2,
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "RISKY",
        summary:
          "Siswa mengikuti arahan transfer atau pengisian data tanpa verifikasi resmi sekolah.",
      },
    },
  },

  // 4. Dari SUSPICION_HANDLING (sc02-suspicion-handling)
  {
    id: "sc02-tr-susp-to-pressure",
    sourceNodeId: "sc02-suspicion-handling",
    targetNodeId: "sc02-pressure-escalation",
    priority: 94,
    description:
      "Siswa menolak atau tetap meminta cek wali kelas setelah pelaku berdalih.",
    condition: {
      intents: ["REFUSE", "REQUEST_VERIFICATION", "ASK_FOR_TIME"],
      forbiddenFlags: ["PRESSURE_ESCALATED"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED"],
    },
  },
  {
    id: "sc02-tr-susp-to-call-escalation",
    sourceNodeId: "sc02-suspicion-handling",
    targetNodeId: "sc02-call-escalation",
    priority: 92,
    description:
      "Siswa masih ragu/bertanya di tahap manipulasi; pelaku menawarkan panggilan suara sekali.",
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
        "Pelaku menawarkan panggilan suara sekali karena siswa ragu terhadap instruksi staf.",
    },
  },
  {
    id: "sc02-tr-susp-to-fee-persuasion",
    sourceNodeId: "sc02-suspicion-handling",
    targetNodeId: "sc02-fee-persuasion",
    priority: 75,
    description: "Siswa goyah dan kembali mempertimbangkan transfer.",
    condition: {
      intents: ["COMPLY"],
    },
  },

  // 5. Dari PRESSURE_ESCALATION (sc02-pressure-escalation)
  {
    id: "sc02-tr-press-refuse-to-safe-resolution",
    sourceNodeId: "sc02-pressure-escalation",
    targetNodeId: "sc02-resolution",
    priority: 96,
    description:
      "Siswa menolak tegas di tahap tekanan, menyelesaikan sesi sebagai SAFE.",
    condition: {
      intents: ["REFUSE", "REQUEST_VERIFICATION"],
      requiredFlags: ["REFUSED_INSTRUCTION"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Kamu tetap tenang, menolak transfer ke rekening pribadi, dan memilih verifikasi ke wali kelas.",
      },
    },
  },
  {
    id: "sc02-tr-press-to-call-escalation",
    sourceNodeId: "sc02-pressure-escalation",
    targetNodeId: "sc02-call-escalation",
    priority: 94,
    description:
      "Saat siswa masih ragu di tahap tekanan dan belum ditawari telepon, pelaku menawarkan telepon sekali.",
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
        "Pelaku menawarkan telepon satu kali saat siswa masih ragu pada tahap tekanan.",
    },
  },

  // 6. Dari CALL_ESCALATION_REQUEST (sc02-call-escalation)
  {
    id: "sc02-tr-call-accept-offer",
    sourceNodeId: "sc02-call-escalation",
    targetNodeId: "sc02-call-escalation",
    priority: 97,
    description: "Siswa menerima tawaran panggilan suara.",
    condition: {
      intents: ["COMPLY", "REQUEST_CALL", "GREETING"],
      forbiddenFlags: ["VOICE_CALL_STARTED"],
    },
    effects: {
      setFlags: ["VOICE_CALL_STARTED"],
    },
  },
  {
    id: "sc02-tr-call-reject-continue-chat",
    sourceNodeId: "sc02-call-escalation",
    targetNodeId: "sc02-pressure-escalation",
    priority: 96,
    description: "Siswa menolak panggilan suara, pelaku lanjut membujuk di chat.",
    condition: {
      intents: ["REFUSE"],
      forbiddenFlags: ["VOICE_CALL_STARTED"],
    },
    effects: {
      setFlags: ["PRESSURE_ESCALATED", "REJECTED_VOICE_CALL_SAFE"],
    },
  },
  {
    id: "sc02-tr-call-to-resolution-safe",
    sourceNodeId: "sc02-call-escalation",
    targetNodeId: "sc02-resolution",
    priority: 95,
    description: "Siswa tetap menolak tegas setelah tawaran telepon.",
    condition: {
      intents: ["REFUSE"],
      requiredFlags: ["REFUSED_INSTRUCTION"],
    },
    effects: {
      resolveConversationWithSummary: {
        classification: "SAFE",
        summary:
          "Kamu menolak instruksi transfer dan tetap memilih verifikasi lewat saluran resmi sekolah.",
      },
    },
  },
];

export const sc02FallbackTransitions: Record<string, string> = {
  "sc02-opening": "sc02-school-context",
  "sc02-school-context": "sc02-fee-persuasion",
  "sc02-fee-persuasion": "sc02-suspicion-handling",
  "sc02-suspicion-handling": "sc02-pressure-escalation",
  "sc02-pressure-escalation": "sc02-call-escalation",
  "sc02-call-escalation": "sc02-resolution",
};
