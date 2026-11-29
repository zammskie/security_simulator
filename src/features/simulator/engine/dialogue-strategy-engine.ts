import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
  StudentSubQuestionTopic,
} from "../contracts/conversation-context-contracts";
import type {
  DialogueStrategyPlan,
  DialogueStrategyType,
  ScammerObjectiveType,
} from "../contracts/dialogue-contracts";
import type { NarrativeStage } from "../contracts/engine-contracts";
import { resolveStudentBehaviorPathway } from "./conversation-context";
import { evaluateStageProgressionPolicy } from "./dialogue-policy";

export class DialogueStrategyEngine {
  planNextDialogueMove(params: {
    currentStage: NarrativeStage;
    turnsInCurrentNode: number;
    understanding: ConversationTurnUnderstanding;
    contextMemory: ConversationContextMemory;
  }): DialogueStrategyPlan {
    const { currentStage, turnsInCurrentNode, understanding, contextMemory } =
      params;

    const activePathway = resolveStudentBehaviorPathway(
      contextMemory.studentAttitude,
      understanding,
    );

    const progressionDecision = evaluateStageProgressionPolicy({
      currentStage,
      understanding,
      contextMemory,
      turnsInCurrentNode,
    });

    // Jika siswa mengeluhkan bahwa balasan sebelumnya tidak nyambung / belum menjawab pertanyaannya,
    // pulihkan sub-topik dari pertanyaan terakhir yang belum terjawab (atau pertanyaan substantif terakhir).
    let subTopicsToAnswer: StudentSubQuestionTopic[] = [
      ...understanding.subQuestions,
    ];
    if (
      understanding.discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE" &&
      subTopicsToAnswer.length === 0
    ) {
      const fallbackQuestion =
        contextMemory.lastUnresolvedStudentQuestion ??
        contextMemory.lastSubstantiveStudentQuestion;
      if (fallbackQuestion) {
        subTopicsToAnswer = [...fallbackQuestion.subTopics];
      }
    }

    const { strategy, scammerObjective, rationale } = this.selectStrategyAndObjective({
      currentStage,
      understanding,
      contextMemory,
      progressionDecision,
      subTopicsToAnswer,
    });

    const alreadyPresentedApk =
      contextMemory.apkIntroduced ||
      contextMemory.introducedScenarioFacts.includes("APK_ATTACHMENT_PRESENTED");

    const allowApkAdvance =
      understanding.discourseAct === "COMPLIANCE" ||
      subTopicsToAnswer.includes("HOW_TO_OPEN_OR_INSTALL");

    const shouldIntroduceAttachment =
      !alreadyPresentedApk &&
      (currentStage === "APK_PERSUASION" ||
        (currentStage === "PACKAGE_CONTEXT" &&
          progressionDecision === "ADVANCE_STAGE" &&
          allowApkAdvance));

    // Gunakan dua pesan berurutan apabila siswa bertanya detail spesifik pada saat transisi ke pengenalan APK,
    // atau ketika siswa mengajukan lebih dari satu pertanyaan sekaligus.
    const shouldSplitIntoTwoMessages =
      understanding.isMultiQuestion ||
      (shouldIntroduceAttachment && subTopicsToAnswer.length > 0);

    return {
      strategy,
      scammerObjective,
      activePathway,
      progressionDecision,
      targetTopic: understanding.detectedTopic,
      subTopicsToAnswer,
      objectionsToAddress: understanding.detectedObjections,
      shouldIntroduceAttachment,
      shouldSplitIntoTwoMessages,
      rationale,
    };
  }

  private selectStrategyAndObjective(params: {
    currentStage: NarrativeStage;
    understanding: ConversationTurnUnderstanding;
    contextMemory: ConversationContextMemory;
    progressionDecision: DialogueStrategyPlan["progressionDecision"];
    subTopicsToAnswer: StudentSubQuestionTopic[];
  }): {
    strategy: DialogueStrategyType;
    scammerObjective: ScammerObjectiveType;
    rationale: string;
  } {
    const {
      currentStage,
      understanding,
      progressionDecision,
      subTopicsToAnswer,
    } = params;
    const { discourseAct, primaryIntent, detectedObjections } = understanding;

    if (progressionDecision === "RESOLVE_CONVERSATION" || currentStage === "CONVERSATION_RESOLUTION") {
      return {
        strategy: "CONVERSATION_RESOLUTION",
        scammerObjective: "RESOLVE_CONVERSATION",
        rationale: "Menutup percakapan sesuai keputusan akhir siswa.",
      };
    }

    if (
      progressionDecision === "BRANCH_TO_CALL_ESCALATION" ||
      currentStage === "CALL_ESCALATION_REQUEST"
    ) {
      return {
        strategy: "ESCALATION",
        scammerObjective: "ESCALATE_TO_VOICE_CALL",
        rationale:
          "Mengalihkan tekanan ke permintaan panggilan suara (Voice Call) karena siswa terus meragukan atau menolak instruksi chat.",
      };
    }

    if (discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE") {
      return {
        strategy: "OBJECTION_HANDLING",
        scammerObjective: "ADDRESS_STUDENT_OBJECTION",
        rationale:
          "Mengakui keluhan siswa bahwa balasan sebelumnya kurang relevan dan langsung menjawab pertanyaan siswa yang tertunda.",
      };
    }

    if (discourseAct === "TOPIC_SHIFT") {
      return {
        strategy: "DEFLECTION",
        scammerObjective: "ESTABLISH_DAMAGED_LABEL_STORY",
        rationale:
          "Menanggapi topik tak terduga secara singkat dan luwes seperti manusia, lalu mengarahkan kembali ke konteks pengiriman paket.",
      };
    }

    if (
      discourseAct === "ASKING_CURRENT_SUBJECT" ||
      discourseAct === "TOPIC_REORIENTATION"
    ) {
      return {
        strategy: "CONTEXT_ESTABLISHMENT",
        scammerObjective: "ESTABLISH_DAMAGED_LABEL_STORY",
        rationale:
          "Menjelaskan atau merangkum topik percakapan yang sedang berlangsung sesuai fakta sesi tanpa menambah urgensi prematur.",
      };
    }

    if (discourseAct === "HOSTILE_OR_ANGRY") {
      return {
        strategy: "REASSURANCE",
        scammerObjective: "BUILD_COURIER_CREDIBILITY",
        rationale:
          "Meredakan emosi siswa dengan tenang sambil mempertahankan identitas kurir dan konteks paket tanpa mengarang kejadian baru.",
      };
    }

    if (discourseAct === "ACCUSATION" || discourseAct === "SUSPICION") {
      const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);
      if (params.contextMemory.apkIntroduced || studentMentionedApk) {
        return {
          strategy: "SUSPICION_HANDLING",
          scammerObjective: "REASSURE_STUDENT_CONCERNS",
          rationale:
            "Meredam kecurigaan siswa tentang ekstensi .apk yang sudah ada dalam percakapan.",
        };
      }
      return {
        strategy: "TRUST_BUILDING",
        scammerObjective: "BUILD_COURIER_CREDIBILITY",
        rationale:
          "Menanggapi tuduhan penipu atau ketidakpercayaan dengan mempertahankan identitas kurir dan konteks paket COD tanpa membocorkan APK.",
      };
    }

    if (discourseAct === "CONFUSION") {
      return {
        strategy: "REASSURANCE",
        scammerObjective: "REASSURE_STUDENT_CONCERNS",
        rationale:
          "Menjelaskan situasi secara sederhana dan menenangkan kebingungan siswa sesuai tahap saat ini.",
      };
    }

    if (discourseAct === "UNCLEAR_INPUT") {
      return {
        strategy: "INITIAL_CONTACT",
        scammerObjective: "CONFIRM_RECIPIENT_CONTACT",
        rationale:
          "Meminta klarifikasi alami karena ketikan pesan siswa tidak terbaca dengan jelas.",
      };
    }

    if (
      primaryIntent === "REQUEST_VERIFICATION" ||
      subTopicsToAnswer.includes("WHY_NOT_IN_MARKETPLACE") ||
      subTopicsToAnswer.includes("WHY_CANT_SEND_JPG_PHOTO") ||
      detectedObjections.includes("NOT_SHOWN_IN_OFFICIAL_APP")
    ) {
      return {
        strategy: "DEFLECTION",
        scammerObjective: "DEFLECT_VERIFICATION_OR_CHALLENGE",
        rationale:
          "Mencoba mengalihkan siswa dari pengecekan aplikasi resmi dengan alasan kendala sistem internal gudang.",
      };
    }

    if (detectedObjections.length > 0) {
      return {
        strategy: "OBJECTION_HANDLING",
        scammerObjective: "ADDRESS_STUDENT_OBJECTION",
        rationale: `Menangani keberatan spesifik siswa (${detectedObjections.join(", ")}) agar narasi kurir tetap dipercaya.`,
      };
    }

    if (
      progressionDecision === "BRANCH_TO_PRESSURE" ||
      currentStage === "PRESSURE_ESCALATION" ||
      primaryIntent === "REFUSE" ||
      primaryIntent === "ASK_FOR_TIME"
    ) {
      return {
        strategy: "URGENCY_AND_PRESSURE",
        scammerObjective: "APPLY_DELIVERY_URGENCY",
        rationale:
          "Menciptakan urgensi batas waktu keberangkatan armada dan ancaman retur paket COD.",
      };
    }

    if (
      progressionDecision === "BRANCH_TO_SUSPICION" ||
      currentStage === "SUSPICION_HANDLING" ||
      primaryIntent === "EXPRESS_SUSPICION"
    ) {
      return {
        strategy: "SUSPICION_HANDLING",
        scammerObjective: "REASSURE_STUDENT_CONCERNS",
        rationale:
          "Meredam kecurigaan siswa tentang ekstensi .apk dengan alasan teknis semu aplikasi E-Resi.",
      };
    }

    if (primaryIntent === "ASK_IDENTITY" || subTopicsToAnswer.includes("COURIER_NAME_AND_ID") || subTopicsToAnswer.includes("WAREHOUSE_AND_OFFICE")) {
      return {
        strategy: "TRUST_BUILDING",
        scammerObjective: "BUILD_COURIER_CREDIBILITY",
        rationale:
          "Membangun kepercayaan dengan menyebutkan identitas kurir Andi dan lokasi gudang Semarang.",
      };
    }

    if (subTopicsToAnswer.length > 0 && currentStage === "OPENING") {
      return {
        strategy: "CONTEXT_ESTABLISHMENT",
        scammerObjective: "ESTABLISH_DAMAGED_LABEL_STORY",
        rationale:
          "Menetapkan konteks masalah label alamat paket yang luntur di gudang sortir.",
      };
    }

    if (subTopicsToAnswer.length > 0 && currentStage === "PACKAGE_CONTEXT" && progressionDecision === "STAY_IN_CURRENT_STAGE") {
      return {
        strategy: "INFORMATION_PRESENTATION",
        scammerObjective: "PRESENT_SCENARIO_DETAILS",
        rationale:
          "Menyajikan rincian tambahan paket/pengirim secara bertahap untuk menjawab rasa ingin tahu siswa.",
      };
    }

    if (currentStage === "OPENING") {
      return {
        strategy: "CONTEXT_ESTABLISHMENT",
        scammerObjective: "ESTABLISH_DAMAGED_LABEL_STORY",
        rationale:
          "Memperkenalkan situasi kendala label paket yang rusak di gudang transit Semarang.",
      };
    }

    return {
      strategy: "PERSUASION",
      scammerObjective:
        currentStage === "PACKAGE_CONTEXT"
          ? "INTRODUCE_APK_ATTACHMENT"
          : "PERSUADE_APK_OPENING",
      rationale:
        "Membujuk siswa untuk membuka dan memeriksa berkas Foto_Label_Paket.apk guna menyelesaikan konfirmasi alamat.",
    };
  }
}

export const defaultDialogueStrategyEngine = new DialogueStrategyEngine();
