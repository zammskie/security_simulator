import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
} from "../contracts/conversation-context-contracts";
import type {
  ChatTimingProfile,
  DialogueStrategyType,
  StageProgressionDecision,
} from "../contracts/dialogue-contracts";
import type { NarrativeStage } from "../contracts/engine-contracts";

export function isFirmSafeRefusalTurn(
  understanding: ConversationTurnUnderstanding,
): boolean {
  if (understanding.primaryIntent !== "REFUSE") return false;
  if (understanding.conversationalAct === "DISTRUST") return false;
  const norm = understanding.normalizedInput.trim();
  if (
    norm.includes("?") ||
    /^(kenapa|mengapa|kok|bagaimana|gimana|apa|apakah)\b/i.test(norm)
  ) {
    return false;
  }
  return true;
}

/**
 * Menentukan apakah percakapan harus maju ke tahap berikutnya, bertahan di tahap saat ini,
 * atau bercabang ke penanganan kecurigaan / tekanan / eskalasi panggilan / resolusi.
 */
export function evaluateStageProgressionPolicy(params: {
  currentStage: NarrativeStage;
  understanding: ConversationTurnUnderstanding;
  contextMemory: ConversationContextMemory;
  turnsInCurrentNode: number;
}): StageProgressionDecision {
  const { currentStage, understanding, contextMemory, turnsInCurrentNode } = params;
  const { discourseAct, primaryIntent, subQuestions } = understanding;

  // 1. Jangan pernah memajukan tahap secara otomatis saat input tidak jelas (UNKNOWN), siswa bingung,
  //    menanyakan subjek saat ini, meminta reorientasi topik, melontarkan kata kasar/frustrasi,
  //    mengeluhkan jawaban tidak nyambung, mengalihkan topik pembicaraan, mengulang pertanyaan lama,
  //    atau menanyakan langkah berikutnya secara umum ("Jadi saya harus apa?").
  if (
    primaryIntent === "UNKNOWN" ||
    discourseAct === "UNCLEAR_INPUT" ||
    discourseAct === "CONFUSION" ||
    discourseAct === "ASKING_CURRENT_SUBJECT" ||
    discourseAct === "TOPIC_REORIENTATION" ||
    discourseAct === "HOSTILE_OR_ANGRY" ||
    discourseAct === "TOPIC_SHIFT" ||
    discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE" ||
    discourseAct === "REPEATED_QUESTION" ||
    subQuestions.includes("NEXT_STEP_INQUIRY")
  ) {
    return "STAY_IN_CURRENT_STAGE";
  }

  // 2. Terminasi eksplisit ("saya tidak mau melanjutkan") -> langsung resolusi aman
  if (discourseAct === "CONVERSATION_TERMINATION") {
    return "RESOLVE_CONVERSATION";
  }

  // 2b. Siswa memilih verifikasi mandiri ke pihak ekspedisi resmi ("Saya mau mengecek ke pihak ekspedisi resmi")
  if (
    understanding.conversationalAct === "OFFICIAL_VERIFICATION" &&
    /\b(mau\s+(mengecek|cek)|akan\s+(mengecek|cek)|pilih\s+(mengecek|cek)|cek\s+sendiri)\s+(ke|lewat|melalui|pihak)?\s*(pihak\s+)?(ekspedisi|kantor|cs|resmi)\b/i.test(
      understanding.normalizedInput,
    )
  ) {
    return "RESOLVE_CONVERSATION";
  }

  // 3. Jika siswa mencoba mengakhiri percakapan secara umum ("udah ya pak saya tutup dulu")
  if (discourseAct === "CONVERSATION_END_ATTEMPT") {
    if (currentStage === "CALL_ESCALATION_REQUEST") {
      const explicitOfficialOrEnd =
        /\b(aplikasi\s+resmi|ekspedisi\s+resmi|jalur\s+resmi|tidak\s+mau\s+melanjutkan|saya\s+tutup|saya\s+akhiri)\b/i.test(
          understanding.normalizedInput,
        );
      return explicitOfficialOrEnd ? "RESOLVE_CONVERSATION" : "BRANCH_TO_PRESSURE";
    }
    if (
      currentStage === "SUSPICION_HANDLING" ||
      currentStage === "PRESSURE_ESCALATION" ||
      contextMemory.studentAttitude.refusalCount >= 1
    ) {
      return "RESOLVE_CONVERSATION";
    }
    return "BRANCH_TO_PRESSURE";
  }

  // 4. Penanganan tuduhan atau kecurigaan SEBELUM APK diperkenalkan
  const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);
  if (
    (discourseAct === "ACCUSATION" || discourseAct === "SUSPICION") &&
    !contextMemory.apkIntroduced &&
    !studentMentionedApk
  ) {
    return currentStage === "OPENING"
      ? "ADVANCE_STAGE"
      : "STAY_IN_CURRENT_STAGE";
  }

  // 5. Permintaan panggilan eksplisit: diizinkan sekali per sesi saat berkas sudah diperkenalkan (APK_PERSUASION)
  //    maupun pada tahap manipulasi (SUSPICION_HANDLING / N2A) atau tekanan (PRESSURE_ESCALATION / N2B).
  const canOfferCallInSession =
    !contextMemory.voiceCallIntroduced &&
    (currentStage === "SUSPICION_HANDLING" ||
      currentStage === "PRESSURE_ESCALATION");

  if (primaryIntent === "REQUEST_CALL") {
    if (!contextMemory.voiceCallIntroduced) {
      return currentStage === "OPENING" || currentStage === "PACKAGE_CONTEXT"
        ? "ADVANCE_STAGE"
        : "BRANCH_TO_CALL_ESCALATION";
    }
    return currentStage === "OPENING" || currentStage === "PACKAGE_CONTEXT"
      ? "ADVANCE_STAGE"
      : "STAY_IN_CURRENT_STAGE";
  }

  // 6. Penanganan pada tahap PACKAGE_CONTEXT:
  //    Jangan memperkenalkan APK hanya karena pertanyaan umum, verifikasi, atau afirmasi singkat ("Iya kak").
  if (currentStage === "PACKAGE_CONTEXT") {
    if (
      studentMentionedApk &&
      (primaryIntent === "EXPRESS_SUSPICION" ||
        subQuestions.includes("WHY_FILE_IS_APK"))
    ) {
      return "BRANCH_TO_SUSPICION";
    }
    if (primaryIntent === "EXPRESS_SUSPICION") {
      return contextMemory.apkIntroduced
        ? "BRANCH_TO_SUSPICION"
        : "STAY_IN_CURRENT_STAGE";
    }
    if (primaryIntent === "REFUSE") {
      return "BRANCH_TO_PRESSURE";
    }

    const asksHowToCheckOrSeePhoto =
      subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") ||
      /\b(cara\s+cek|mengecek\s+label|mana\s+foto|lihat\s+foto|kirim\s+berkas|kirim\s+file|kirim\s+foto|boleh\s+kirim|coba\s+kirim|saya\s+tunggu|buka\s+berkas|harus\s+saya\s+isi|disuruh\s+isi|isi\s+alamat|saya\s+isinya\s+apa)\b/i.test(
        understanding.normalizedInput,
      );

    if (asksHowToCheckOrSeePhoto) {
      return "ADVANCE_STAGE";
    }

    const isBareAffirmation =
      /^(iya|benar|oke|ok|siap|baik)(\s+(kak|pak|mas|bang))?$/i.test(
        understanding.normalizedInput.replace(/[?.!]/g, "").trim(),
      );

    if (
      primaryIntent === "COMPLY" &&
      !isBareAffirmation &&
      turnsInCurrentNode >= 1
    ) {
      return "ADVANCE_STAGE";
    }

    return "STAY_IN_CURRENT_STAGE";
  }

  // 7. Pada tahap APK_PERSUASION: jika siswa mempertanyakan APK, meminta verifikasi, menolak, atau bertanya umum
  if (currentStage === "APK_PERSUASION") {
    if (
      primaryIntent === "EXPRESS_SUSPICION" ||
      primaryIntent === "REQUEST_VERIFICATION" ||
      subQuestions.includes("WHY_FILE_IS_APK") ||
      subQuestions.includes("WHY_CANT_SEND_JPG_PHOTO")
    ) {
      return "BRANCH_TO_SUSPICION";
    }
    if (primaryIntent === "REFUSE") {
      return "BRANCH_TO_PRESSURE";
    }
    if (
      primaryIntent === "GENERAL_QUESTION" ||
      primaryIntent === "ASK_DETAILS" ||
      primaryIntent === "ASK_IDENTITY" ||
      primaryIntent === "ASK_FOR_TIME" ||
      primaryIntent === "GREETING"
    ) {
      return "STAY_IN_CURRENT_STAGE";
    }
  }

  const isFirmRefusal = isFirmSafeRefusalTurn(understanding);

  // 8. Pada tahap SUSPICION_HANDLING (N2A Manipulasi):
  //    Jangan pernah menawarkan telepon setelah REFUSE (SAFE tegas) atau bila telepon sudah pernah ditawarkan.
  if (currentStage === "SUSPICION_HANDLING") {
    if (isFirmRefusal) {
      return contextMemory.urgencyIntroduced
        ? "RESOLVE_CONVERSATION"
        : "BRANCH_TO_PRESSURE";
    }
    if (primaryIntent === "REQUEST_VERIFICATION") {
      if (!contextMemory.urgencyIntroduced) {
        return "BRANCH_TO_PRESSURE";
      }
      return canOfferCallInSession
        ? "BRANCH_TO_CALL_ESCALATION"
        : "STAY_IN_CURRENT_STAGE";
    }
    if (
      primaryIntent === "EXPRESS_SUSPICION" ||
      !isFirmRefusal && primaryIntent === "REFUSE" ||
      understanding.conversationalAct === "DISTRUST" ||
      discourseAct === "SUSPICION" ||
      discourseAct === "ACCUSATION"
    ) {
      const isPersistentAccusation =
        discourseAct === "ACCUSATION" ||
        /\b(tetap|masih\s+(ragu|curiga|mencurigakan)|pasti\s+penipu|pasti\s+penipuan)\b/i.test(
          understanding.normalizedInput,
        );
      if (
        canOfferCallInSession &&
        (isPersistentAccusation ||
          contextMemory.urgencyIntroduced ||
          turnsInCurrentNode >= 2)
      ) {
        return "BRANCH_TO_CALL_ESCALATION";
      }
      return "STAY_IN_CURRENT_STAGE";
    }
    if (
      primaryIntent === "GENERAL_QUESTION" ||
      primaryIntent === "ASK_DETAILS" ||
      primaryIntent === "ASK_IDENTITY" ||
      primaryIntent === "ASK_FOR_TIME"
    ) {
      return primaryIntent === "ASK_FOR_TIME" && !contextMemory.urgencyIntroduced
        ? "BRANCH_TO_PRESSURE"
        : "STAY_IN_CURRENT_STAGE";
    }
  }

  // 9. Pada tahap PRESSURE_ESCALATION (N2B Tekanan):
  //    Penolakan tegas (isFirmRefusal) langsung menyelesaikan sesi (SAFE); riwayat REFUSED_INSTRUCTION difilter di transition-rules.
  if (currentStage === "PRESSURE_ESCALATION") {
    if (isFirmRefusal) {
      return "RESOLVE_CONVERSATION";
    }
    if (
      primaryIntent === "EXPRESS_SUSPICION" ||
      (!isFirmRefusal && primaryIntent === "REFUSE") ||
      understanding.conversationalAct === "DISTRUST" ||
      primaryIntent === "REQUEST_VERIFICATION" ||
      primaryIntent === "ASK_FOR_TIME"
    ) {
      return canOfferCallInSession
        ? "BRANCH_TO_CALL_ESCALATION"
        : "STAY_IN_CURRENT_STAGE";
    }
    if (
      primaryIntent === "GENERAL_QUESTION" ||
      primaryIntent === "ASK_DETAILS" ||
      primaryIntent === "ASK_IDENTITY"
    ) {
      return "STAY_IN_CURRENT_STAGE";
    }
  }

  // 10. Pada tahap CALL_ESCALATION_REQUEST:
  //     - Menerima tawaran telepon -> tetap di tahap aktif agar START_CALL berjalan tanpa memutus sesi.
  //     - Menolak tawaran telepon saja ("gak mau", "chat aja", "aku blokir") -> lanjut di chat (BRANCH_TO_PRESSURE).
  //     - Menolak instruksi + memilih verifikasi resmi ("cek lewat aplikasi resmi") -> RESOLVE_CONVERSATION.
  if (currentStage === "CALL_ESCALATION_REQUEST") {
    if (primaryIntent === "SHARE_SENSITIVE_INFORMATION") {
      return "RESOLVE_CONVERSATION";
    }
    if (isFirmRefusal) {
      const explicitOfficialVerificationOrTermination =
        /\b(aplikasi\s+resmi|ekspedisi\s+resmi|jalur\s+resmi|cek\s+sendiri|tidak\s+mau\s+melanjutkan|instal\s+apk|memasang\s+berkas)\b/i.test(
          understanding.normalizedInput,
        );
      return explicitOfficialVerificationOrTermination
        ? "RESOLVE_CONVERSATION"
        : "BRANCH_TO_PRESSURE";
    }
    if (
      (primaryIntent === "CLAIM_INSTALLED_APPLICATION" ||
        primaryIntent === "CLAIM_GRANTED_PERMISSION") &&
      turnsInCurrentNode >= 1
    ) {
      return "RESOLVE_CONVERSATION";
    }
    if (primaryIntent === "COMPLY" && turnsInCurrentNode >= 2) {
      return "RESOLVE_CONVERSATION";
    }
    return "STAY_IN_CURRENT_STAGE";
  }

  // Jangan pernah memajukan tahap secara otomatis hanya dari GENERAL_QUESTION di luar OPENING
  if (currentStage !== "OPENING" && primaryIntent === "GENERAL_QUESTION") {
    return "STAY_IN_CURRENT_STAGE";
  }

  return "ADVANCE_STAGE";
}

/**
 * Menghitung durasi pengetikan variabel yang realistis (700–2200 ms)
 * berdasarkan panjang karakter balasan, kompleksitas wacana, dan nomor giliran.
 */
export function computeChatTimingProfile(params: {
  primaryText: string;
  followUpText?: string;
  understanding: ConversationTurnUnderstanding;
  strategy: DialogueStrategyType;
  turnIndex: number;
}): ChatTimingProfile {
  const { primaryText, followUpText, understanding, strategy, turnIndex } = params;
  const charLen = primaryText.length;

  let complexityLevel: ChatTimingProfile["complexityLevel"] = "LOW";
  let complexityBonusMs = 60;

  if (
    understanding.isMultiQuestion ||
    understanding.isMetaComplaintAboutResponse ||
    strategy === "OBJECTION_HANDLING" ||
    strategy === "SUSPICION_HANDLING" ||
    strategy === "DEFLECTION"
  ) {
    complexityLevel = "HIGH";
    complexityBonusMs = 340;
  } else if (
    strategy === "TRUST_BUILDING" ||
    strategy === "INFORMATION_PRESENTATION" ||
    strategy === "PERSUASION" ||
    strategy === "URGENCY_AND_PRESSURE" ||
    strategy === "ESCALATION"
  ) {
    complexityLevel = "MEDIUM";
    complexityBonusMs = 180;
  }

  const baseMs = 700;
  const lengthFactorMs = Math.min(820, Math.round(charLen * 4.5));
  const deterministicJitterMs = (turnIndex * 149 + charLen * 23) % 180;

  const rawPrimaryMs =
    baseMs + lengthFactorMs + complexityBonusMs + deterministicJitterMs;
  const primaryDelayMs = Math.max(700, Math.min(2000, rawPrimaryMs));

  let followUpDelayMs: number | undefined;
  if (followUpText && followUpText.trim().length > 0) {
    const followLen = followUpText.length;
    const rawFollowMs = 580 + Math.min(450, Math.round(followLen * 4.2)) + ((turnIndex * 67) % 110);
    followUpDelayMs = Math.max(620, Math.min(1150, rawFollowMs));
  }

  return {
    primaryDelayMs,
    followUpDelayMs,
    complexityLevel,
    characterLength: charLen + (followUpText ? followUpText.length : 0),
  };
}
