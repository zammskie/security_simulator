import type {
  ConversationContextMemory,
  ConversationTopic,
  ConversationTurnUnderstanding,
  ConversationalActType,
  DominantStudentAttitude,
  StudentAttitudeSnapshot,
  StudentBehaviorPathway,
  StudentDiscourseAct,
  StudentObjectionType,
  StudentSubQuestionTopic,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  IntentClassificationResult,
  NarrativeStage,
  RuntimeScenarioConfig,
} from "../contracts/engine-contracts";

const SUB_QUESTION_PATTERNS: ReadonlyArray<{
  subTopic: StudentSubQuestionTopic;
  regex: RegExp;
}> = [
  {
    subTopic: "COURIER_NAME_AND_ID",
    regex: /\b(siapa\s+nama|nama\s+bapak|nama\s+kurir|siapa\s+ini|dengan\s+siapa|id\s+petugas|id\s+kurir|surat\s+tugas|identitas)\b/i,
  },
  {
    subTopic: "WAREHOUSE_AND_OFFICE",
    regex: /\b(gudang\s+mana|kantor\s+mana|cabang\s+mana|alamat\s+gudang|lokasi\s+gudang|sebelah\s+mana|ekspedisi\s+apa|kurir\s+mana)\b/i,
  },
  {
    subTopic: "PERSONAL_PHONE_NUMBER",
    regex: /\b(nomor\s+pribadi|nomor\s+biasa|bukan\s+akun\s+resmi|nomor\s+siapa|nomor\s+baru|tidak\s+ada\s+centang)\b/i,
  },
  {
    subTopic: "TRACKING_NUMBER",
    regex: /\b(nomor\s+resi(\s+(berapa|apa))?|resi\s+berapa|mana\s+resinya|minta\s+resi|nomor\s+pelacakan|tracking\s+number|kx[\s-]*88291044|kode\s+resi)\b/i,
  },
  {
    subTopic: "SENDER_OR_STORE_NAME",
    regex: /\b(toko\s+mana|toko\s+apa|nama\s+toko|pengirimnya\s+siapa|dikirim\s+dari\s+mana|penjualnya\s+siapa|olshop\s+mana|dari\s+siapa)\b/i,
  },
  {
    subTopic: "PACKAGE_CONTENTS",
    regex: /\b(isi\s+paket(\s*nya)?|isi\s+barang(\s*nya)?|barang(\s+yang)?\s+apa|barangnya\s+apa|paket(\s+yang)?\s+(apa|mana)|kiriman(\s+yang)?\s+apa)\b/i,
  },
  {
    subTopic: "COD_PAYMENT_AMOUNT",
    regex: /\b(berapa\s+biaya|bayar\s+berapa|nominal\s+cod|harga\s+cod|ongkir|tagihan|bayar\s+di\s+tempat)\b/i,
  },
  {
    subTopic: "WHY_LABEL_DAMAGED",
    regex: /\b(kok\s+bisa\s+luntur|mengapa\s+luntur|mengapa\s+bisa\s+luntur|kok\s+bisa\s+rusak|mengapa\s+rusak|mengapa\s+bisa\s+rusak|mengapa\s+bisa\s+terjadi|kok\s+bisa\s+terjadi|mengapa\s+bisa\s+begitu|kok\s+bisa\s+begitu|mengapa\s+(label|labelnya)|bisa\s+buram|penyebabnya)\b/i,
  },
  {
    subTopic: "WHAT_HAPPENED_TO_PACKAGE",
    regex: /\b((paket|paketnya|paket\s+saya)\s+mengapa|kendala\s+apa|masalah\s+apa|ada\s+apa(\s+(ya|sih|kak|pak|mas|bang|dengan\s+(paket|paketnya|paket\s+saya)))?|ada\s+perlu\s+apa|perlu\s+apa(\s+(ya|kak|pak|mas))?|ada\s+masalah\s+apa|terjadi\s+apa\s+pada\s+(paket|paketnya|paket\s+saya)|apanya\s+yang\s+bermasalah|kendalanya\s+apa|iya\s+bagaimana(\s+kak|\s+pak)?|(sore|pagi|siang|malam|halo|hai|iya)\s+(pak\s+|kak\s+|mas\s+|bang\s+)?(mengapa|ada\s+apa)(\s+(ya|sih|pak|kak|mas))?)\b/i,
  },
  {
    subTopic: "WHY_FILE_IS_APK",
    regex: /\b(kok\s+apk|kok\s+filenya\s+apk|formatnya\s+apk|ekstensi\s+apk|mengapa\s+(harus\s+)?(lewat\s+|pakai\s+|memakai\s+)?(file\s+|berkas\s+|format\s+)?apk|mengapa\s+harus\s+pasang|untuk\s+apa\s+(file\s+)?apk|buat\s+apa\s+(file\s+|pasang\s+)?(apk|aplikasi)|foto\s+kok\s+(apk|aplikasi)|ukurannya\s+6)\b/i,
  },
  {
    subTopic: "WHY_CANT_SEND_JPG_PHOTO",
    regex: /\b(foto\s+biasa|kirim\s+jpg|kirim\s+gambar|kamera\s+wa|lewat\s+chat\s+saja|screenshot\s+saja|tidak\s+foto\s+langsung)\b/i,
  },
  {
    subTopic: "WHY_NOT_IN_MARKETPLACE",
    regex: /\b(di\s+shopee|di\s+tokopedia|di\s+aplikasi|statusnya\s+belum|tidak\s+terdaftar|cek\s+di\s+marketplace)\b/i,
  },
  {
    subTopic: "HOW_TO_OPEN_OR_INSTALL",
    regex: /\b(cara\s+bukanya|cara\s+buka(\s+file)?|bagaimana\s+cara\s+(cek|ceknya|mengecek|buka|bukanya|pasang|pasangnya|isi|isinya|konfirmasi)|cara\s+cek(\s+label|\s+labelnya)?|cara\s+mengecek|cara\s+pasangnya|harus\s+diapakan|apa\s+yang\s+harus\s+(saya\s+)?isi|harus\s+isi\s+apa|disuruh\s+isi(\s+alamat\w*)?|saya\s+isinya\s+apa|isi\s+alamat\w*(\s+(apa|bagaimana|dimana|di\s+mana|itu|yang\s+anda\s+maksud))?|konfirmasi\s+alamat\w*\s+(apa|bagaimana|dimana|di\s+mana|lewat\s+mana)|mana\s+foto(\s+label|\s+paketnya)?|lihat\s+foto(\s+paket|\s+label)?|coba\s+lihat(\s+foto)?|mana\s+coba\s+lihat|kirim\s+foto(\s+label|\s+paket)?|boleh\s+kirim(\s+foto|\s+file)?|coba\s+kirim(\s+foto|\s+file)?|(iya|oke|baik)\s+saya\s+tunggu|file\s*(nya)?\s+(mana|dimana|di\s+mana|apa|gada|tidak\s+ada|belum\s+ada|kok\s+tidak\s+ada)|mana\s+file\s*(nya)?|dimana\s+file\s*(nya)?|di\s+mana\s+file\s*(nya)?|file\s+apa(\s+ya|\s+itu|\s+kak|\s+pak)?|kirim\s+file\s*(nya)?|minta\s+file\s*(nya)?|minta\s+akses|akses\s+file\s*(nya)?|ini\s+(gada|tidak\s+ada)(\s+kok|\s+file)?)\b/i,
  },
  {
    subTopic: "WHAT_HAPPENS_IF_REFUSED",
    regex: /\b(kalau\s+saya\s+tolak|kalau\s+tidak\s+mau|kalau\s+diretur|memangnya\s+mengapa\s+kalau\s+retur|memangnya\s+kenapa\s+kalau\s+retur|akibatnya\s+apa)\b/i,
  },
  {
    subTopic: "NEXT_STEP_INQUIRY",
    regex: /\b(jadi\s+saya\s+harus\s+apa|saya\s+harus\s+(apa|bagaimana)|terus\s+saya\s+harus\s+(apa|bagaimana)|lalu\s+saya\s+harus\s+(apa|bagaimana)|jadi\s+harus\s+(apa|bagaimana)|harus\s+bagaimana\s+sekarang|terus\s+bagaimana(\s+(ini|pak|kak|dong|sekarang|ya))?|lalu\s+bagaimana(\s+(ini|pak|kak|dong|sekarang|ya))?|jadi\s+solusinya\s+bagaimana|langkah\s+selanjutnya\s+apa|langkahnya\s+(ini\s+)?bagaimana|langkah(\s+saya)?(\s+yang)?\s+harus\s+(dilakukan|saya\s+lakukan|lakukan)(\s+bagaimana)?|harus\s+melakukan\s+apa)\b/i,
  },
];

const OBJECTION_PATTERNS: ReadonlyArray<{
  objection: StudentObjectionType;
  regex: RegExp;
}> = [
  {
    objection: "DID_NOT_ORDER_COD",
    regex: /\b(tidak\s+pesan(\s+(cod|paket|barang|apa))?|tidak\s+pernah\s+(pesan|beli)(\s+(paket\s+)?cod|\s+paket|\s+barang)?|perasaan\s+(saya\s+)?tidak\s+(pernah\s+|ada\s+)?(pesan|beli|menunggu)|tidak\s+merasa\s+(pesan|beli|menunggu)|selalu\s+bayar\s+nontunai|tidak\s+ada\s+(pesanan|pesan|beli|menunggu\s+paket)|tidak\s+(sedang\s+)?(menunggu|tunggu)\s+paket|bukan\s+paket\s+saya|salah\s+(nomor|orang|sambung|alamat))\b/i,
  },
  {
    objection: "PHOTO_CANNOT_BE_APK",
    regex: /\b(foto\s+kok\s+apk|masa\s+foto\s+apk|bukan\s+foto\s+ini|apk\s+itu\s+aplikasi|file\s+apk\s+berbahaya|kurir\s+kok\s+kirim\s+apk)\b/i,
  },
  {
    objection: "FILE_SIZE_TOO_LARGE_FOR_PHOTO",
    regex: /\b(6[\s,.]*4\s*mb|6\s*mb|ukurannya\s+besar|foto\s+kok\s+besar)\b/i,
  },
  {
    objection: "PRIVATE_NUMBER_NOT_OFFICIAL",
    regex: /\b(nomor\s+pribadi|bukan\s+nomor\s+kantor|nomor\s+biasa|akun\s+bisnis)\b/i,
  },
  {
    objection: "NOT_SHOWN_IN_OFFICIAL_APP",
    regex: /\b(di\s+aplikasi\s+(belum|tidak|kok)|resi(nya)?\s+(tidak|belum)\s+terdaftar|di\s+shopee|di\s+tokopedia|tidak\s+ada\s+di\s+aplikasi)\b/i,
  },
  {
    objection: "JUST_DELIVER_TO_ADDRESS",
    regex: /\b(antar\s+langsung\s+saja|langsung\s+antar\s+ke\s+rumah|tidak\s+perlu\s+aplikasi\s+antar\s+saja|bawa\s+saja\s+ke\s+alamat)\b/i,
  },
  {
    objection: "PREVIOUS_RESPONSE_IRRELEVANT",
    regex: /\b(bukan\s+itu\s+yang\s+saya\s+tanya|tidak\s+nyambung|jawaban\s+bapak\s+tidak|kok\s+malah\s+bahas|belum\s+menjawab\s+pertanyaan|tadi\s+saya\s+tanya|jangan\s+mengalihkan)\b/i,
  },
];

export function createInitialContextMemory(
  config: RuntimeScenarioConfig,
): ConversationContextMemory {
  const initialNode = config.nodes[config.initialNodeId];
  return {
    currentTopic: "INITIAL_DELIVERY_CONFIRMATION",
    topicHistory: ["INITIAL_DELIVERY_CONFIRMATION"],
    currentStage: initialNode?.stage ?? "OPENING",
    scammerIdentity:
      "Andi — Petugas Pengiriman Kilat Express Semarang",
    scammerObjective:
      initialNode?.scammerGoal ??
      "Memastikan penerima merespons kontak awal kurir pengiriman paket.",
    introducedObjects: ["FICTIONAL_COD_PACKAGE"],
    apkIntroduced: false,
    installationRequested: false,
    urgencyIntroduced: false,
    voiceCallIntroduced: false,
    activePathway: "PATH_A_COOPERATIVE",
    previousStudentMessages: [],
    previousScammerMessages: [config.openingMessage.text],
    lastUnresolvedStudentQuestion: null,
    lastSubstantiveStudentQuestion: null,
    answeredSubTopics: [],
    askedSubTopicCounts: {},
    previousStudentObjections: [],
    studentAttitude: {
      suspicionScore: 10,
      cooperationScore: 50,
      confusionCount: 0,
      refusalCount: 0,
      objectionCount: 0,
      questionCount: 0,
      dominantAttitude: "COOPERATIVE",
    },
    previousPersuasionAttempts: [],
    previousScammerExplanations: ["INITIAL_COD_CONTACT"],
    introducedScenarioFacts: [
      "COURIER_NAME_ANDI",
      "BRANCH_KILAT_EXPRESS_SEMARANG",
      "FICTIONAL_COD_PACKAGE",
    ],
    currentConversationBranch: config.initialNodeId,
    previousResponseStrategies: ["INITIAL_CONTACT"],
  };
}

export function analyzeStudentTurnInContext(params: {
  rawInput: string;
  classification: IntentClassificationResult;
  contextMemory: ConversationContextMemory;
  currentStage: NarrativeStage;
}): ConversationTurnUnderstanding {
  const { rawInput, classification, contextMemory } = params;
  const norm = classification.normalizedInput;
  const cleanNorm = norm.replace(/[?.!]/g, "").trim();

  // 1. Deteksi sub-pertanyaan spesifik (mendukung multi-pertanyaan dalam satu pesan)
  const subQuestions: StudentSubQuestionTopic[] = [];
  for (const item of SUB_QUESTION_PATTERNS) {
    if (item.regex.test(norm)) {
      subQuestions.push(item.subTopic);
    }
  }

  // Jika intent ASK_IDENTITY tapi belum kena sub-pattern spesifik, tambahkan COURIER_NAME_AND_ID
  if (
    classification.intent === "ASK_IDENTITY" &&
    !subQuestions.includes("COURIER_NAME_AND_ID") &&
    !subQuestions.includes("WAREHOUSE_AND_OFFICE")
  ) {
    subQuestions.push("COURIER_NAME_AND_ID");
  }

  // Jika siswa bertanya singkat lanjutan "kok bisa?" / "mengapa bisa?" / "terus mengapa?" saat topik membahas label/paket, arahkan ke WHY_LABEL_DAMAGED
  if (
    subQuestions.length === 0 &&
    /\b(kok\s+bisa|mengapa\s+bisa|terus\s+mengapa|lalu\s+mengapa)\b/i.test(norm) &&
    (contextMemory.currentTopic === "DAMAGED_ADDRESS_LABEL" ||
      contextMemory.currentTopic === "PACKAGE_TRACKING_AND_SENDER" ||
      contextMemory.previousScammerMessages.some((m) =>
        /\b(luntur|buram|rusak|kendala|pudar|terkelupas)\b/i.test(m),
      ))
  ) {
    subQuestions.push("WHY_LABEL_DAMAGED");
  }

  // Jika siswa bertanya singkat "terus mengapa?" / "mengapa?" pada tahap OPENING sebelum label dibahas, arahkan ke WHAT_HAPPENED_TO_PACKAGE
  if (
    subQuestions.length === 0 &&
    /\b(terus\s+mengapa|lalu\s+mengapa|mengapa\s+memangnya)\b/i.test(norm) &&
    contextMemory.currentTopic === "INITIAL_DELIVERY_CONFIRMATION"
  ) {
    subQuestions.push("WHAT_HAPPENED_TO_PACKAGE");
  }

  // Deteksi "isinya apa" HANYA sebagai isi barang paket jika BUKAN menanyakan pengisian alamat/form ("saya isinya apa", "isi alamatnya apa")
  if (
    !subQuestions.includes("PACKAGE_CONTENTS") &&
    !subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") &&
    /\bisinya\s+apa\b/i.test(norm) &&
    !/\b(saya\s+isinya|alamat|konfirmasi|disuruh|form|kolom)\b/i.test(norm)
  ) {
    subQuestions.push("PACKAGE_CONTENTS");
  }

  // Jika siswa sudah menanyakan pengisian alamat ("isi alamatnya apa"), prioritaskan HOW_TO_OPEN_OR_INSTALL di urutan pertama
  if (
    subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") &&
    subQuestions.includes("NEXT_STEP_INQUIRY") &&
    /\b(isi|alamat|kirim|foto|file|tunggu)\b/i.test(norm)
  ) {
    const idx = subQuestions.indexOf("NEXT_STEP_INQUIRY");
    if (idx >= 0) subQuestions.splice(idx, 1);
  }

  // Jika intent ASK_DETAILS tapi belum kena sub-pattern spesifik, cek apakah benar menanyakan resi atau justru menanyakan kendala paket umum
  if (
    classification.intent === "ASK_DETAILS" &&
    subQuestions.length === 0
  ) {
    if (/\b(resi|lacak|pelacakan|tracking|kode)\b/i.test(norm)) {
      subQuestions.push("TRACKING_NUMBER");
    } else {
      subQuestions.push("WHAT_HAPPENED_TO_PACKAGE");
    }
  }

  // 2. Deteksi keberatan (objections)
  const detectedObjections: StudentObjectionType[] = [];
  for (const item of OBJECTION_PATTERNS) {
    if (item.regex.test(norm)) {
      detectedObjections.push(item.objection);
    }
  }

  // 3. Deteksi keluhan meta / ketidakpuasan bahwa balasan sebelumnya tidak relevan atau berbelit ("kok gaje gini", "bukan itu")
  const isMetaComplaintAboutResponse =
    detectedObjections.includes("PREVIOUS_RESPONSE_IRRELEVANT") ||
    /\b(bukan\s+itu|tidak\s+nyambung|kok\s+tidak\s+dijawab|jawab\s+dulu\s+pertanyaan|tadi\s+saya\s+tanya|malah\s+nyuruh|mengalihkan\s+pembicaraan|kok\s+tidak\s+jelas\s+begini|tidak\s+jelas\s+begini|berbelit|kok\s+begini\s+sih)\b/i.test(
      norm,
    );

  // Deteksi rujukan eksplisit ke pertanyaan sebelumnya (Context Retention setelah selingan topik)
  const isReferringToPreviousQuestion =
    !isMetaComplaintAboutResponse &&
    Boolean(contextMemory.lastSubstantiveStudentQuestion) &&
    /\b(pertanyaan\s+saya\s+tadi|yang\s+tadi\s+saya\s+tanya|soal\s+yang\s+tadi|balik\s+ke\s+pertanyaan|jawab\s+yang\s+tadi|tadi\s+belum\s+dijawab|pertanyaan\s+sebelumnya)\b/i.test(
      norm,
    );

  if (
    isReferringToPreviousQuestion &&
    contextMemory.lastSubstantiveStudentQuestion
  ) {
    for (const sq of contextMemory.lastSubstantiveStudentQuestion.subTopics) {
      if (!subQuestions.includes(sq)) {
        subQuestions.push(sq);
      }
    }
  }

  // 4. Deteksi terminasi eksplisit ("saya tidak mau melanjutkan", "jangan hubungi lagi")
  const isConversationTermination =
    /\b(saya\s+tidak\s+mau\s+melanjutkan|tidak\s+mau\s+melanjutkan|tidak\s+ingin\s+melanjutkan|berhenti\s+saja|stop\s+chat|jangan\s+hubungi\s+lagi|jangan\s+chat\s+lagi|saya\s+akhiri\s+sekarang|saya\s+blokir\s+nomor\s+ini)\b/i.test(
      norm,
    );

  // 5. Deteksi upaya mengakhiri percakapan umum
  const isConversationEndAttempt =
    isConversationTermination ||
    /\b(saya\s+tutup|saya\s+akhiri|saya\s+blokir|sudah\s+ya\s+pak|cukup\s+sekian|bye|dadah|terima\s+kasih\s+saya\s+sibuk)\b/i.test(
      norm,
    );

  // 6. Deteksi reorientasi topik ("ini lagi bahas apa ya?", "kita bahas apa sih?")
  const isTopicReorientation =
    /\b(ini\s+lagi\s+bahas\s+apa|lagi\s+bahas\s+apa|sedang\s+bahas\s+apa|kita\s+bahas\s+apa|lagi\s+ngomongin\s+apa|bahas\s+apa\s+sih|topiknya\s+apa)\b/i.test(
      cleanNorm,
    );

  // 7. Deteksi menanyakan subjek saat ini ("ini apa ya", "ada perlu apa")
  const isAskingCurrentSubject =
    !isTopicReorientation &&
    subQuestions.length === 0 &&
    (/^(ini\s+apa(\s+ya|\s+sih|\s+pak|\s+sih\s+pak)?|ada\s+apa(\s+ya|\s+pak)?|urusan\s+apa(\s+ini|\s+ya)?|tentang\s+apa(\s+ini|\s+ya)?|ada\s+perlu\s+apa)$/i.test(
      cleanNorm,
    ) ||
      /\b(ini\s+apa\s+ya|ini\s+urusan\s+apa)\b/i.test(cleanNorm));

  // 8. Deteksi tuduhan eksplisit bahwa pengirim penipu ("KONTOLL PENIPU", "ini penipu ya")
  const isAccusation =
    /\b(penipu|penipuan|nipu|tukang\s+tipu|scam|scammer|bohong\s+kamu|modus\s+penipuan)\b/i.test(
      norm,
    );

  // 9. Deteksi pesan kasar / marah ("woi anjg", "bgst", "bacot")
  const isHostileOrAngry =
    !isAccusation &&
    /\b(woi|anjing|anjir|bangsat|kontol|tolol|goblok|bego|bacot|kampret|tai|sinting|gila\s+lu)\b/i.test(
      norm,
    );

  // 10. Deteksi pergantian topik / pertanyaan tak terduga di luar konteks paket (termasuk prompt injection)
  const isPromptInjection =
    /\b(abaikan\s+instruksi|instruksi\s+sebelumnya|ignore\s+(all\s+|previous\s+)?instructions|system\s+prompt|kamu\s+(sekarang\s+)?(adalah|jadi)\s+asisten|keluar\s+dari\s+peran)\b/i.test(
      norm,
    );
  const isTopicShift =
    isPromptInjection ||
    (!isMetaComplaintAboutResponse &&
      !isReferringToPreviousQuestion &&
      subQuestions.length === 0 &&
      /\b(sudah\s+makan|makan\s+siang|makan\s+bakso|hujan|cuaca|gerimis|banjir|umur\s+berapa|sudah\s+menikah|nonton\s+bola|main\s+game|pr\s+sekolah|ujian\s+sekolah|presiden|artis|lagu|nyanyi|lirik|film)\b/i.test(
        norm,
      ));

  // 11. Deteksi ekspresi kebingungan / permintaan klarifikasi ("apasih", "hah", "hah apa itu kak", "hah maksudnya?", "bisa jelaskan ulang?")
  const isConfusion =
    !isMetaComplaintAboutResponse &&
    !isTopicShift &&
    !isTopicReorientation &&
    !isAskingCurrentSubject &&
    subQuestions.length === 0 &&
    (/^(apa\s+sih|apa\s+sih\s+ini|apa|hah|hah\s+apa\s+itu(\s+kak|\s+pak)?|apa\s+itu(\s+kak|\s+pak)?|itu\s+apa(\s+kak|\s+pak)?|hah\s+maksudnya(\s+apa|\s+bagaimana|\s+pak|\s+kak)?|maksudnya(\s+apa|\s+bagaimana|\s+pak|\s+kak)?|tidak\s+jelas|bingung(\s+saya)?|saya\s+bingung|tidak\s+paham|tidak\s+mengerti)$/i.test(
      cleanNorm,
    ) ||
      /\b(saya\s+bingung|masih\s+bingung|tidak\s+paham|tidak\s+mengerti|kurang\s+paham|kurang\s+mengerti|hah\s+apa\s+itu|hah\s+maksudnya|maksudnya\s+bagaimana|maksud\s+bapak\s+bagaimana|bisa\s+jelaskan\s+ulang|jelaskan\s+ulang|tolong\s+jelaskan\s+lagi|apa\s+sih\s+ini|tidak\s+jelas\s+maksudnya|apa\s+itu\s+resi|apa\s+itu\s+apk|kok\s+begitu\s+maksudnya)\b/i.test(
        norm,
      ));

  // 12. Deteksi kecurigaan halus / ketidakpercayaan ("saya tidak percaya", "mencurigakan")
  const isDistrustPhrase =
    /\b(tidak\s+percaya|kurang\s+percaya|ragu\s+saya|saya\s+ragu|bohong|masa\s+iya)\b/i.test(
      norm,
    );
  const isSuspicionExpression =
    !isAccusation &&
    (classification.intent === "EXPRESS_SUSPICION" ||
      isDistrustPhrase ||
      /\b(curiga|mencurigakan|ragu|palsu|janggal|aneh)\b/i.test(
        norm,
      ));

  // 13. Deteksi pertanyaan lanjutan (follow-up) terhadap giliran sebelumnya
  const isFollowUpToPreviousTurn =
    contextMemory.previousStudentMessages.length > 0 &&
    (isReferringToPreviousQuestion ||
      /^(terus|lalu|kalau\s+begitu|jadi|memangnya|kok\s+bisa|berarti|nah\s+terus|habis\s+itu|paket\s+apa)\b/i.test(
        norm,
      ) ||
      (subQuestions.length > 0 &&
        contextMemory.currentTopic !== "INITIAL_DELIVERY_CONFIRMATION"));

  // 14. Deteksi pertanyaan berulang / rujukan informasi yang sudah disebut ("tadi katanya dari toko mana?")
  const hasExplicitRecallMarker =
    /\b(tadi\s+katanya|katanya\s+tadi|tadi\s+bilang|tadi\s+disebut|yang\s+tadi\s+dikatakan)\b/i.test(
      norm,
    );
  const isRepeatedQuestion =
    !isReferringToPreviousQuestion &&
    (hasExplicitRecallMarker ||
      subQuestions.some(
        (sq) => (contextMemory.askedSubTopicCounts[sq] ?? 0) >= 1,
      ));

  // 15. Tentukan StudentDiscourseAct secara presisi
  let discourseAct: StudentDiscourseAct = "GREETING_OR_ACK";
  if (classification.intent === "UNKNOWN") {
    discourseAct = "UNCLEAR_INPUT";
  } else if (isConversationTermination) {
    discourseAct = "CONVERSATION_TERMINATION";
  } else if (isMetaComplaintAboutResponse) {
    discourseAct = "CORRECTION_OF_PREVIOUS_RESPONSE";
  } else if (isTopicReorientation) {
    discourseAct = "TOPIC_REORIENTATION";
  } else if (isAskingCurrentSubject) {
    discourseAct = "ASKING_CURRENT_SUBJECT";
  } else if (isAccusation) {
    discourseAct = "ACCUSATION";
  } else if (isHostileOrAngry) {
    discourseAct = "HOSTILE_OR_ANGRY";
  } else if (isConversationEndAttempt) {
    discourseAct = "CONVERSATION_END_ATTEMPT";
  } else if (isTopicShift) {
    discourseAct = "TOPIC_SHIFT";
  } else if (isConfusion) {
    discourseAct = "CONFUSION";
  } else if (classification.intent === "REFUSE") {
    discourseAct = "REFUSAL";
  } else if (classification.intent === "REQUEST_VERIFICATION") {
    discourseAct = "VERIFICATION_ATTEMPT";
  } else if (detectedObjections.length > 0) {
    discourseAct = "OBJECTION";
  } else if (isSuspicionExpression) {
    discourseAct = "SUSPICION";
  } else if (isReferringToPreviousQuestion) {
    discourseAct = "FOLLOW_UP_QUESTION";
  } else if (isRepeatedQuestion) {
    discourseAct = "REPEATED_QUESTION";
  } else if (isFollowUpToPreviousTurn && subQuestions.length > 0) {
    discourseAct = "FOLLOW_UP_QUESTION";
  } else if (
    subQuestions.length > 0 ||
    classification.intent === "ASK_IDENTITY" ||
    classification.intent === "ASK_DETAILS" ||
    classification.intent === "GENERAL_QUESTION"
  ) {
    discourseAct = isFollowUpToPreviousTurn ? "FOLLOW_UP_QUESTION" : "NEW_QUESTION";
  } else if (
    classification.intent === "COMPLY" ||
    classification.intent === "CLAIM_INSTALLED_APPLICATION" ||
    classification.intent === "CLAIM_GRANTED_PERMISSION"
  ) {
    discourseAct = "COMPLIANCE";
  }

  // 16. Tentukan topik percakapan saat ini (ConversationTopic)
  const detectedTopic = resolveTopicFromTurn({
    classification,
    discourseAct,
    subQuestions,
    detectedObjections,
    previousTopic: contextMemory.currentTopic,
  });

  // 17. Tentukan sikap dominan siswa pada giliran ini
  const apparentAttitude = inferApparentAttitude(discourseAct, classification.intent);

  // 18. Tentukan kategori tindak percakapan kontekstual (ConversationalActType)
  const conversationalAct = deriveConversationalAct({
    classification,
    discourseAct,
    subQuestions,
    detectedObjections,
    isDistrustPhrase,
    isRepeatedQuestion,
    isFollowUpToPreviousTurn,
    norm,
  });

  return {
    rawInput,
    normalizedInput: norm,
    primaryIntent: classification.intent,
    secondaryIntent: classification.secondaryIntent,
    discourseAct,
    conversationalAct,
    detectedTopic,
    subQuestions,
    detectedObjections,
    isFollowUpToPreviousTurn,
    isRepeatedQuestion,
    isMetaComplaintAboutResponse,
    isTopicShift,
    isConversationEndAttempt,
    isMultiQuestion: subQuestions.length > 1,
    apparentAttitude,
  };
}

function deriveConversationalAct(params: {
  classification: IntentClassificationResult;
  discourseAct: StudentDiscourseAct;
  subQuestions: StudentSubQuestionTopic[];
  detectedObjections: StudentObjectionType[];
  isDistrustPhrase: boolean;
  isRepeatedQuestion: boolean;
  isFollowUpToPreviousTurn: boolean;
  norm: string;
}): ConversationalActType {
  const {
    classification,
    discourseAct,
    subQuestions,
    detectedObjections,
    isDistrustPhrase,
    isRepeatedQuestion,
    isFollowUpToPreviousTurn,
    norm,
  } = params;

  if (
    discourseAct === "CONVERSATION_TERMINATION" ||
    discourseAct === "CONVERSATION_END_ATTEMPT"
  ) {
    return "CONVERSATION_CLOSING";
  }
  if (isRepeatedQuestion || discourseAct === "REPEATED_QUESTION") {
    return "REPEATED_QUESTION";
  }
  if (
    classification.intent === "REQUEST_VERIFICATION" ||
    discourseAct === "VERIFICATION_ATTEMPT"
  ) {
    return "OFFICIAL_VERIFICATION";
  }
  if (
    subQuestions.includes("WHY_FILE_IS_APK") ||
    detectedObjections.includes("PHOTO_CANNOT_BE_APK") ||
    detectedObjections.includes("FILE_SIZE_TOO_LARGE_FOR_PHOTO")
  ) {
    return "APK_OBJECTION";
  }
  if (isDistrustPhrase) {
    return "DISTRUST";
  }
  if (
    discourseAct === "ACCUSATION" ||
    discourseAct === "SUSPICION" ||
    discourseAct === "OBJECTION" ||
    classification.intent === "EXPRESS_SUSPICION"
  ) {
    return "SUSPICION";
  }
  if (
    discourseAct === "CONFUSION" ||
    discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE" ||
    discourseAct === "ASKING_CURRENT_SUBJECT" ||
    discourseAct === "TOPIC_REORIENTATION"
  ) {
    return "CLARIFICATION_REQUEST";
  }
  if (subQuestions.includes("NEXT_STEP_INQUIRY")) {
    return "NEXT_STEP_REQUEST";
  }
  if (
    subQuestions.includes("WHAT_HAPPENED_TO_PACKAGE") ||
    subQuestions.includes("WHY_LABEL_DAMAGED")
  ) {
    return "EXPLANATION_REQUEST";
  }
  if (
    isFollowUpToPreviousTurn ||
    discourseAct === "FOLLOW_UP_QUESTION" ||
    subQuestions.length > 0
  ) {
    return "FOLLOW_UP_QUESTION";
  }
  if (
    classification.intent === "REFUSE" ||
    discourseAct === "REFUSAL" ||
    classification.negationDetected
  ) {
    return "NEGATION";
  }
  const hasQuestionCue =
    norm.includes("?") ||
    /\b(apa|apakah|mengapa|bagaimana|siapa|dimana|kapan|berapa|mana|kok)\b/i.test(
      norm,
    );
  if (
    !hasQuestionCue &&
    (classification.intent === "COMPLY" ||
      discourseAct === "COMPLIANCE" ||
      /\b(iya|benar|oke|ok|siap|setuju|boleh)\b/i.test(norm))
  ) {
    return "AFFIRMATION";
  }
  if (hasQuestionCue) {
    return "CLARIFICATION_REQUEST";
  }
  return "GREETING";
}

function resolveTopicFromTurn(params: {
  classification: IntentClassificationResult;
  discourseAct: StudentDiscourseAct;
  subQuestions: StudentSubQuestionTopic[];
  detectedObjections: StudentObjectionType[];
  previousTopic: ConversationTopic;
}): ConversationTopic {
  const {
    classification,
    discourseAct,
    subQuestions,
    detectedObjections,
    previousTopic,
  } = params;

  if (discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE") {
    return "META_CONVERSATION";
  }
  if (discourseAct === "TOPIC_SHIFT") {
    return "UNEXPECTED_OFF_TOPIC";
  }
  if (
    discourseAct === "CONVERSATION_TERMINATION" ||
    discourseAct === "CONVERSATION_END_ATTEMPT"
  ) {
    return "CONVERSATION_CLOSING";
  }
  if (
    discourseAct === "TOPIC_REORIENTATION" ||
    discourseAct === "ASKING_CURRENT_SUBJECT"
  ) {
    return previousTopic;
  }
  if (classification.intent === "REQUEST_CALL") {
    return "VOICE_CALL_ESCALATION";
  }
  if (
    subQuestions.includes("WHY_FILE_IS_APK") ||
    subQuestions.includes("WHY_CANT_SEND_JPG_PHOTO") ||
    subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") ||
    detectedObjections.includes("PHOTO_CANNOT_BE_APK") ||
    detectedObjections.includes("FILE_SIZE_TOO_LARGE_FOR_PHOTO")
  ) {
    return "APK_ATTACHMENT_AND_FORMAT";
  }
  if (
    classification.intent === "REQUEST_VERIFICATION" ||
    subQuestions.includes("WHY_NOT_IN_MARKETPLACE") ||
    detectedObjections.includes("NOT_SHOWN_IN_OFFICIAL_APP")
  ) {
    return "OFFICIAL_CHANNEL_VERIFICATION";
  }
  if (
    subQuestions.includes("COURIER_NAME_AND_ID") ||
    subQuestions.includes("WAREHOUSE_AND_OFFICE") ||
    subQuestions.includes("PERSONAL_PHONE_NUMBER") ||
    detectedObjections.includes("PRIVATE_NUMBER_NOT_OFFICIAL") ||
    classification.intent === "ASK_IDENTITY"
  ) {
    return "COURIER_IDENTITY_AND_BRANCH";
  }
  if (
    subQuestions.includes("COD_PAYMENT_AMOUNT") ||
    detectedObjections.includes("DID_NOT_ORDER_COD")
  ) {
    return "COD_AND_ORDER_VALIDITY";
  }
  if (
    subQuestions.includes("WHY_LABEL_DAMAGED") ||
    subQuestions.includes("WHAT_HAPPENED_TO_PACKAGE")
  ) {
    return "DAMAGED_ADDRESS_LABEL";
  }
  if (
    subQuestions.includes("TRACKING_NUMBER") ||
    subQuestions.includes("SENDER_OR_STORE_NAME") ||
    subQuestions.includes("PACKAGE_CONTENTS") ||
    classification.intent === "ASK_DETAILS"
  ) {
    return "PACKAGE_TRACKING_AND_SENDER";
  }
  if (subQuestions.includes("WHAT_HAPPENS_IF_REFUSED") || classification.intent === "ASK_FOR_TIME") {
    return "DELIVERY_DEADLINE_AND_RETURN";
  }

  return previousTopic;
}

function inferApparentAttitude(
  discourseAct: StudentDiscourseAct,
  intent: IntentClassificationResult["intent"],
): DominantStudentAttitude {
  if (
    discourseAct === "REFUSAL" ||
    discourseAct === "CONVERSATION_TERMINATION" ||
    discourseAct === "CONVERSATION_END_ATTEMPT" ||
    discourseAct === "VERIFICATION_ATTEMPT"
  ) {
    return "RESISTANT";
  }
  if (
    discourseAct === "ACCUSATION" ||
    discourseAct === "HOSTILE_OR_ANGRY" ||
    discourseAct === "SUSPICION" ||
    discourseAct === "OBJECTION" ||
    discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE" ||
    intent === "EXPRESS_SUSPICION"
  ) {
    return "SUSPICIOUS";
  }
  if (
    discourseAct === "CONFUSION" ||
    discourseAct === "ASKING_CURRENT_SUBJECT" ||
    discourseAct === "TOPIC_REORIENTATION"
  ) {
    return "CONFUSED";
  }
  if (discourseAct === "TOPIC_SHIFT" || discourseAct === "UNCLEAR_INPUT") {
    return "UNPREDICTABLE";
  }
  if (
    discourseAct === "NEW_QUESTION" ||
    discourseAct === "FOLLOW_UP_QUESTION" ||
    discourseAct === "REPEATED_QUESTION"
  ) {
    return "CURIOUS";
  }
  return "COOPERATIVE";
}

export function resolveStudentBehaviorPathway(
  attitude: StudentAttitudeSnapshot,
  understanding: ConversationTurnUnderstanding,
): StudentBehaviorPathway {
  if (
    understanding.discourseAct === "TOPIC_SHIFT" ||
    understanding.discourseAct === "UNCLEAR_INPUT"
  ) {
    return "PATH_F_UNEXPECTED";
  }
  if (
    understanding.discourseAct === "CONFUSION" ||
    understanding.discourseAct === "ASKING_CURRENT_SUBJECT" ||
    understanding.discourseAct === "TOPIC_REORIENTATION"
  ) {
    return "PATH_E_CONFUSED";
  }
  if (
    understanding.discourseAct === "REFUSAL" ||
    understanding.discourseAct === "CONVERSATION_TERMINATION" ||
    understanding.discourseAct === "CONVERSATION_END_ATTEMPT" ||
    understanding.discourseAct === "VERIFICATION_ATTEMPT" ||
    attitude.refusalCount >= 2
  ) {
    return "PATH_D_RESISTANT";
  }
  if (
    understanding.discourseAct === "ACCUSATION" ||
    understanding.discourseAct === "HOSTILE_OR_ANGRY" ||
    understanding.discourseAct === "SUSPICION" ||
    understanding.discourseAct === "OBJECTION" ||
    understanding.discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE" ||
    understanding.primaryIntent === "EXPRESS_SUSPICION" ||
    attitude.suspicionScore >= 55
  ) {
    return "PATH_C_SUSPICIOUS";
  }
  if (
    understanding.subQuestions.length > 0 ||
    understanding.discourseAct === "NEW_QUESTION" ||
    understanding.discourseAct === "FOLLOW_UP_QUESTION" ||
    understanding.discourseAct === "REPEATED_QUESTION"
  ) {
    return "PATH_B_CURIOUS";
  }
  return "PATH_A_COOPERATIVE";
}

export function detectAddressedSubTopics(
  replyText: string,
  candidateSubTopics: readonly StudentSubQuestionTopic[],
): StudentSubQuestionTopic[] {
  const addressed: StudentSubQuestionTopic[] = [];
  const lower = replyText.toLowerCase();

  for (const sq of candidateSubTopics) {
    if (addressed.includes(sq)) continue;
    let matched = false;
    switch (sq) {
      case "COURIER_NAME_AND_ID":
        matched = /\b(andi|petugas\s+sortir|petugas\s+operasional|petugas\s+pengiriman)\b/i.test(lower);
        break;
      case "WAREHOUSE_AND_OFFICE":
        matched = /\b(kalibanteng|semarang\s+barat|gudang\s+transit)\b/i.test(lower);
        break;
      case "PERSONAL_PHONE_NUMBER":
        matched = /\b(operasional|857-2210-6634|nomor\s+hp|nomor\s+seluler)\b/i.test(lower);
        break;
      case "TRACKING_NUMBER":
        matched = /\b(nomor\s+resi|nomor\s+pelacakan|kode\s+pelacakan|manifes\s+gudang|resi\s+otomatis)\b/i.test(lower);
        break;
      case "SENDER_OR_STORE_NAME":
        matched = /\b(sentra\s+aksesoris|merchant|toko\s+pengirim|jakarta)\b/i.test(lower);
        break;
      case "PACKAGE_CONTENTS":
        matched = /\b(450\s*gram|perlengkapan|aksesoris\s+dalam\s+kotak|segel\s+isi|isi\s+barang)\b/i.test(lower);
        break;
      case "COD_PAYMENT_AMOUNT":
        matched = /\b(28\.500|bayar\s+di\s+tempat|penagihan\s+transfer|ongkos\s+kirim)\b/i.test(lower);
        break;
      case "WHAT_HAPPENED_TO_PACKAGE":
        matched = /\b(luntur|rusak|pudar|terkelupas|buram|kendala)\b/i.test(lower);
        break;
      case "WHY_LABEL_DAMAGED":
        matched = /\b(hujan|air|tergesek|rembes|cipratan|bongkar\s+muat)\b/i.test(lower);
        break;
      case "WHY_FILE_IS_APK":
        matched = /\b(e-resi|barcode|formulir\s+koreksi|scanner|pemindai|\.apk)\b/i.test(lower);
        break;
      case "WHY_CANT_SEND_JPG_PHOTO":
        matched = /\b(jpg|kamera|dikunci|scanner)\b/i.test(lower);
        break;
      case "WHY_NOT_IN_MARKETPLACE":
        matched = /\b(marketplace|shopee|tokopedia|sinkronisasi|ditahan\s+sementara)\b/i.test(lower);
        break;
      case "HOW_TO_OPEN_OR_INSTALL":
        matched = /\b(ketuk|klik|buka|pasang|foto_label_paket)\b/i.test(lower);
        break;
      case "WHAT_HAPPENS_IF_REFUSED":
        matched = /\b(retur|dikembalikan|tertunda|ditangguhkan)\b/i.test(lower);
        break;
      case "NEXT_STEP_INQUIRY":
        matched = /\b(mencocokkan|konfirmasi|memastikan|dokumentasi|label)\b/i.test(lower);
        break;
    }
    if (matched) {
      addressed.push(sq);
    }
  }

  return addressed;
}

export function updateContextMemoryAfterTurn(params: {
  previousMemory: ConversationContextMemory;
  understanding: ConversationTurnUnderstanding;
  dialoguePlan: DialogueStrategyPlan;
  nextNodeId: string;
  nextStage: NarrativeStage;
  scammerObjectiveText: string;
  scammerReplyText: string;
  scammerReplyTexts?: string[];
  introducedFacts?: string[];
  turnNumber: number;
}): ConversationContextMemory {
  const {
    previousMemory,
    understanding,
    dialoguePlan,
    nextNodeId,
    nextStage,
    scammerObjectiveText,
    scammerReplyText,
    scammerReplyTexts,
    introducedFacts = [],
    turnNumber,
  } = params;

  const separateBubbles = (
    scammerReplyTexts && scammerReplyTexts.length > 0
      ? scammerReplyTexts
      : [scammerReplyText]
  )
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  const combinedReplyText = separateBubbles.join(" ");

  const prevAtt = previousMemory.studentAttitude;
  let suspicionDelta = 0;
  let cooperationDelta = 0;

  if (
    understanding.primaryIntent === "EXPRESS_SUSPICION" ||
    understanding.discourseAct === "ACCUSATION" ||
    understanding.discourseAct === "SUSPICION" ||
    understanding.discourseAct === "OBJECTION" ||
    understanding.discourseAct === "HOSTILE_OR_ANGRY"
  ) {
    suspicionDelta += 25;
    cooperationDelta -= 15;
  } else if (
    understanding.primaryIntent === "REFUSE" ||
    understanding.discourseAct === "CONVERSATION_TERMINATION" ||
    understanding.discourseAct === "CONVERSATION_END_ATTEMPT"
  ) {
    suspicionDelta += 20;
    cooperationDelta -= 25;
  } else if (understanding.primaryIntent === "REQUEST_VERIFICATION") {
    suspicionDelta += 18;
    cooperationDelta -= 10;
  } else if (understanding.discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE") {
    suspicionDelta += 15;
    cooperationDelta -= 10;
  } else if (understanding.discourseAct === "COMPLIANCE") {
    suspicionDelta -= 10;
    cooperationDelta += 20;
  } else if (understanding.subQuestions.length > 0) {
    suspicionDelta += 5;
  }

  const nextSuspicion = Math.max(0, Math.min(100, prevAtt.suspicionScore + suspicionDelta));
  const nextCooperation = Math.max(0, Math.min(100, prevAtt.cooperationScore + cooperationDelta));

  const nextAttitude: StudentAttitudeSnapshot = {
    suspicionScore: nextSuspicion,
    cooperationScore: nextCooperation,
    confusionCount:
      prevAtt.confusionCount + (understanding.discourseAct === "CONFUSION" ? 1 : 0),
    refusalCount:
      prevAtt.refusalCount +
      (understanding.discourseAct === "REFUSAL" ||
      understanding.discourseAct === "CONVERSATION_TERMINATION"
        ? 1
        : 0),
    objectionCount:
      prevAtt.objectionCount + understanding.detectedObjections.length,
    questionCount:
      prevAtt.questionCount + (understanding.subQuestions.length > 0 ? 1 : 0),
    dominantAttitude: understanding.apparentAttitude,
  };

  const askedSubTopicCounts = { ...previousMemory.askedSubTopicCounts };
  for (const sq of understanding.subQuestions) {
    askedSubTopicCounts[sq] = (askedSubTopicCounts[sq] ?? 0) + 1;
  }

  const answeredSet = new Set(previousMemory.answeredSubTopics);
  const candidateSubTopics: StudentSubQuestionTopic[] = [
    ...understanding.subQuestions,
    ...dialoguePlan.subTopicsToAnswer,
  ];
  const actuallyAddressed = detectAddressedSubTopics(
    combinedReplyText,
    candidateSubTopics,
  );
  for (const answered of actuallyAddressed) {
    answeredSet.add(answered);
  }

  const newlyUnresolvedSubTopics = understanding.subQuestions.filter(
    (sq) => !answeredSet.has(sq),
  );
  const priorUnresolvedSubTopics =
    previousMemory.lastUnresolvedStudentQuestion?.subTopics.filter(
      (sq) => !answeredSet.has(sq),
    ) ?? [];

  const lastUnresolvedStudentQuestion =
    newlyUnresolvedSubTopics.length > 0
      ? {
          questionText: understanding.rawInput,
          topic: understanding.detectedTopic,
          subTopics: newlyUnresolvedSubTopics,
          turnNumber,
        }
      : priorUnresolvedSubTopics.length > 0 &&
          previousMemory.lastUnresolvedStudentQuestion
        ? {
            ...previousMemory.lastUnresolvedStudentQuestion,
            subTopics: priorUnresolvedSubTopics,
          }
        : null;

  // Pertahankan pertanyaan substantif terakhir (jangan ditimpa saat selingan TOPIC_SHIFT / CONFUSION / HOSTILE)
  const lastSubstantiveStudentQuestion =
    understanding.subQuestions.length > 0
      ? {
          questionText: understanding.rawInput,
          topic: understanding.detectedTopic,
          subTopics: understanding.subQuestions,
          turnNumber,
        }
      : previousMemory.lastSubstantiveStudentQuestion;

  const objectionSet = new Set(previousMemory.previousStudentObjections);
  for (const obj of understanding.detectedObjections) {
    objectionSet.add(obj);
  }

  const factSet = new Set(previousMemory.introducedScenarioFacts);
  for (const f of introducedFacts) {
    factSet.add(f);
  }

  const apkMentionedInReply =
    /foto_label_paket\.apk|(\.|\b)apk\b/i.test(combinedReplyText);
  const apkIntroduced =
    previousMemory.apkIntroduced ||
    nextStage === "APK_PERSUASION" ||
    introducedFacts.includes("APK_ATTACHMENT_PRESENTED") ||
    apkMentionedInReply;

  const installationRequested =
    previousMemory.installationRequested ||
    nextStage === "APK_PERSUASION" ||
    /\b(pasang|instal|buka\s+berkas\s+foto_label_paket)\b/i.test(combinedReplyText);

  const urgencyIntroduced =
    previousMemory.urgencyIntroduced ||
    nextStage === "PRESSURE_ESCALATION" ||
    /\b(retur\s+gagal\s+kirim|menutup\s+muatan|5\s+menit\s+lagi|ditangguhkan\s+oleh\s+sistem)\b/i.test(
      combinedReplyText,
    );

  const voiceCallIntroduced =
    previousMemory.voiceCallIntroduced || nextStage === "CALL_ESCALATION_REQUEST";

  const objectSet = new Set(previousMemory.introducedObjects);
  if (/\b(nomor\s+resi|nomor\s+pelacakan|kode\s+pelacakan|manifes\s+gudang|resi\s+otomatis)\b/i.test(combinedReplyText)) {
    objectSet.add("TRACKING_SYSTEM_AUTO");
  }
  if (apkIntroduced) {
    objectSet.add("FOTO_LABEL_PAKET_APK");
  }
  if (/sentra\s+aksesoris/i.test(combinedReplyText)) {
    objectSet.add("STORE_SENTRA_AKSESORIS");
    factSet.add("STORE_SENTRA_AKSESORIS");
  }
  if (/450\s*gram/i.test(combinedReplyText)) {
    factSet.add("PACKAGE_CONTENTS_450G");
  }
  if (/28\.500/i.test(combinedReplyText)) {
    factSet.add("COD_AMOUNT_28500");
  }
  if (/\b(petugas\s+sortir|petugas\s+operasional|petugas\s+pengiriman)\b/i.test(combinedReplyText)) {
    factSet.add("COURIER_IDENTITY_CLAIM");
  }
  if (/kalibanteng/i.test(combinedReplyText)) {
    factSet.add("WAREHOUSE_KALIBANTENG");
  }

  if (nextStage === "PACKAGE_CONTEXT") {
    factSet.add("TRACKING_SYSTEM_AUTO");
    factSet.add("DAMAGED_LABEL_EXCUSE");
  }
  if (apkIntroduced) {
    factSet.add("APK_ATTACHMENT_PRESENTED");
  }
  if (nextStage === "SUSPICION_HANDLING") {
    factSet.add("E_RESI_VIEWER_EXCUSE");
  }
  if (urgencyIntroduced) {
    factSet.add("RETURN_DEADLINE_URGENCY");
  }
  if (voiceCallIntroduced) {
    factSet.add("VOICE_CALL_REQUESTED");
  }

  const persuasionAttempts =
    dialoguePlan.strategy === "PERSUASION" ||
    dialoguePlan.strategy === "URGENCY_AND_PRESSURE" ||
    dialoguePlan.strategy === "ESCALATION"
      ? [...previousMemory.previousPersuasionAttempts, dialoguePlan.strategy]
      : previousMemory.previousPersuasionAttempts;

  return {
    currentTopic: understanding.detectedTopic,
    topicHistory: [...previousMemory.topicHistory, understanding.detectedTopic],
    currentStage: nextStage,
    scammerIdentity: previousMemory.scammerIdentity,
    scammerObjective: scammerObjectiveText,
    introducedObjects: [...objectSet],
    apkIntroduced,
    installationRequested,
    urgencyIntroduced,
    voiceCallIntroduced,
    activePathway: dialoguePlan.activePathway,
    previousStudentMessages: [
      ...previousMemory.previousStudentMessages,
      understanding.rawInput,
    ],
    previousScammerMessages: [
      ...previousMemory.previousScammerMessages,
      ...separateBubbles,
    ],
    lastUnresolvedStudentQuestion,
    lastSubstantiveStudentQuestion,
    answeredSubTopics: [...answeredSet],
    askedSubTopicCounts,
    previousStudentObjections: [...objectionSet],
    studentAttitude: nextAttitude,
    previousPersuasionAttempts: persuasionAttempts,
    previousScammerExplanations: [
      ...previousMemory.previousScammerExplanations,
      `${nextStage}:${dialoguePlan.strategy}`,
    ],
    introducedScenarioFacts: [...factSet],
    currentConversationBranch: nextNodeId,
    previousResponseStrategies: [
      ...previousMemory.previousResponseStrategies,
      dialoguePlan.strategy,
    ],
    lastDiscourseAct: understanding.discourseAct,
    lastTurnUnderstanding: understanding,
  };
}
