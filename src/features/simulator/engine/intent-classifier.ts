import type {
  IntentCategory,
  IntentClassificationResult,
  IntentClassificationRule,
  IntentClassifierContract,
} from "../contracts/engine-contracts";

const SLANG_MAP: ReadonlyArray<readonly [RegExp, string]> = [
  [/\b(gada|gaada|gak\s+ada|ga\s+ada|nggak\s+ada|enggak\s+ada|ndak\s+ada)\b/g, "tidak ada"],
  [/\b(gak|ga|nggak|enggak|ngga|ndak|tdk|kagak|kaga|gk|g)\b/g, "tidak"],
  [/\b(gausa|gausah|ga\s+usah|gak\s+usah)\b/g, "tidak usah"],
  [/\b(gapernah|ga\s+pernah|gak\s+pernah)\b/g, "tidak pernah"],
  [/\b(gajelas|ga\s+jelas|gak\s+jelas|gjls|gaje|gj)\b/g, "tidak jelas"],
  [/\b(gini)\b/g, "begini"],
  [/\b(gitu)\b/g, "begitu"],
  [/\b(ribet|muter2|mutermuter|belibet|berbelit)\b/g, "berbelit"],
  [/\b(masalahnya)\b/g, "masalah"],
  [/\b(ganyambung|ga\s+nyambung|gak\s+nyambung)\b/g, "tidak nyambung"],
  [/\b(gapaham|ga\s+paham|gak\s+paham)\b/g, "tidak paham"],
  [/\b(gangerti|ga\s+ngerti|gak\s+ngerti)\b/g, "tidak mengerti"],
  [/\b(apasih|apasi|apaan\s+sih|apansi|apa\s+sih)\b/g, "apa sih"],
  [/\b(apaan|apaa+)\b/g, "apa"],
  [/\b(kntl|kontoll+)\b/g, "kontol"],
  [/\b(anjg|anjng|anying)\b/g, "anjing"],
  [/\b(anjrit|anjirrr+)\b/g, "anjir"],
  [/\b(bgst|bngst)\b/g, "bangsat"],
  [/\b(gblk)\b/g, "goblok"],
  [/\b(tll)\b/g, "tolol"],
  [/\b(jgn)\b/g, "jangan"],
  [/\b(blm)\b/g, "belum"],
  [/\b(yg)\b/g, "yang"],
  [/\b(knp|knpa+|kenapaa*|ngapain)\b/g, "mengapa"],
  [/\b(gmn|gmna+|gimanaa*|bgmn)\b/g, "bagaimana"],
  [/\b(dmn|dimn|dimanaa+)\b/g, "dimana"],
  [/\b(siapaa+)\b/g, "siapa"],
  [/\b(sy|aku|gue|gw|ane|Beta)\b/gi, "saya"],
  [/\b(bntar|bentar|ntar|entar)\b/g, "sebentar"],
  [/\b(ditelpon|ditelfon|ditlp)\b/g, "ditelepon"],
  [/\b(tlp|telp|telpon|telfon|nelpon|nelfon|menelepon|telponan|teleponan|vc|call)\b/g, "telepon"],
  [/\b(instal|install|menginstal|menginstall|nginstal|nginstall)\b/g, "pasang"],
  [/\b(lanjutin|ngelanjutin|lanjut)\b/g, "melanjutkan"],
  [/\b(udah|sdh|dh|uda)\b/g, "sudah"],
  [/\b(iyaa+|iy|yap|yup|yoi)\b/g, "iya"],
  [/\b(yaa+)\b/g, "ya"],
  [/\b(haloo+|halloo*)\b/g, "halo"],
  [/\b(pagii+)\b/g, "pagi"],
  [/\b(siangg+)\b/g, "siang"],
  [/\b(soree+)\b/g, "sore"],
  [/\b(malamm+|malemm*)\b/g, "malam"],
  [/\b(ka|kk|kaka)\b/g, "kak"],
  [/\b(beneran|benarkah|bener|betul)\b/g, "benar"],
  [/\b(pake)\b/g, "pakai"],
  [/\b(lwt)\b/g, "lewat"],
  [/\b(hrs|kudu)\b/g, "harus"],
  [/\b(boong|bohongan)\b/g, "bohong"],
  [/\b(mesen|pesen|nyuruh|order)\b/g, "pesan"],
  [/\b(pesenan|orderan)\b/g, "pesanan"],
  [/\b(nunggu|nungguin|tungguin)\b/g, "menunggu"],
  [/\b(liat|ngeliat)\b/g, "lihat"],
  [/\b(kirimin)\b/g, "kirim"],
  [/\b(emang|emangnya)\b/g, "memangnya"],
  [/\b(klo|kalo|kl)\b/g, "kalau"],
  [/\b(krn|karna)\b/g, "karena"],
  [/\b(dr|dri)\b/g, "dari"],
  [/\b(tp|tpi)\b/g, "tetapi"],
  [/\b(utk|buat)\b/g, "untuk"],
  [/\b(dl|dlu)\b/g, "dulu"],
  [/\b(lg|lgi)\b/g, "sedang"],
  [/\b(udh)\b/g, "sudah"],
  [/\b(org)\b/g, "orang"],
  [/\b(nomer|no)\b/g, "nomor"],
  [/\b(fotonya|fto|pict|pic)\b/g, "foto"],
  [/\b(filenya|berkasnya)\b/g, "file"],
  [/\b(aplikasinya|app|apps)\b/g, "aplikasi"],
];

export function normalizeStudentInput(raw: string): string {
  let text = raw
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s?.!@-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Tangani partikel tanya sopan di akhir kalimat bahasa Indonesia santai
  // (contoh: "bisa bantu ... dengan telepon ga ka", "boleh telepon sebentar gak kak")
  // agar kata "ga/gak/nggak" di ekor kalimat tanya TIDAK salah dianggap penolakan/negasi!
  text = text.replace(
    /(?<!\b(?:tidak|gak|ga|nggak|enggak|ngga|ndak|tdk|jangan|belum)\s)\b(bisa|boleh|mau|sempat|aman)\b([^.?!]*?)\s+\b(gak|ga|nggak|enggak|ngga|ndak|tdk|tidak)(\s+(?:kak|ka|kk|kaka|pak|mas|bang|ya|yah|dong|sih))*\s*[?]*$/gi,
    "$1$2 ya$4?",
  );

  for (const [pattern, replacement] of SLANG_MAP) {
    text = text.replace(pattern, replacement);
  }
  return text.replace(/\s+/g, " ").trim();
}

const NEGATION_TOKENS = [
  "tidak",
  "jangan",
  "belum",
  "bukan",
  "tolak",
  "ogah",
  "batal",
  "mustahil",
];

export function detectNegation(normalized: string): boolean {
  return NEGATION_TOKENS.some((token) =>
    new RegExp(`(^|\\s)${token}(?=\\s|$|[?.!])`, "i").test(normalized),
  );
}

export const DEFAULT_INTENT_RULES: IntentClassificationRule[] = [
  {
    intent: "SHARE_SENSITIVE_INFORMATION",
    priority: 100,
    phrases: [
      "kode otp saya",
      "ini kodenya",
      "ini kode otp",
      "ini otpnya",
      "pin saya adalah",
      "nik saya",
      "kata sandi saya",
      "password saya",
      "alamat lengkap saya di jalan",
    ],
    keywords: ["otp:", "pin:", "password:"],
    negationGuards: [
      "tidak",
      "jangan",
      "belum",
      "tolak",
      "bukan",
      "ogah",
      "mengapa minta",
      "buat apa",
    ],
  },
  {
    intent: "CLAIM_GRANTED_PERMISSION",
    priority: 97,
    phrases: [
      "saya sudah memberikan izin",
      "sudah saya beri izin",
      "sudah saya izinkan",
      "izin sms sudah aktif",
      "izin notifikasi sudah aktif",
      "aksesibilitas sudah saya aktifkan",
      "sudah saya nyalakan izinnya",
      "sudah diizinkan semua",
    ],
    keywords: ["diizinkan"],
    negationGuards: ["tidak", "jangan", "belum", "batal", "tolak", "takut", "ragu"],
  },
  {
    intent: "CLAIM_INSTALLED_APPLICATION",
    priority: 96,
    phrases: [
      "saya sudah pasang",
      "sudah saya pasang",
      "aplikasinya sudah terpasang",
      "apk sudah saya pasang",
      "sudah saya unduh dan pasang",
      "sudah terinstal",
      "sudah saya buka aplikasinya",
      "sudah saya buka",
      "saya sudah buka",
      "sudah saya buka ka",
      "sudah saya buka kak",
      "sudah saya buka pak",
      "sudah saya buka file",
      "oke saya buka file",
      "sudah saya klik",
    ],
    keywords: ["terpasang", "terinstal"],
    negationGuards: ["tidak", "jangan", "belum", "batal", "tolak", "takut", "ragu", "aneh"],
  },
  {
    intent: "EXPRESS_SUSPICION",
    priority: 94,
    phrases: [
      "foto kok apk",
      "kok filenya apk",
      "kok formatnya apk",
      "kok ekstensi apk",
      "ini penipuan",
      "pasti penipu",
      "jangan jangan penipu",
      "saya tidak percaya",
      "mencurigakan sekali",
      "ini aplikasi bahaya",
      "kok minta izin sms",
      "kok minta aksesibilitas",
      "perasaan saya tidak pesan",
      "saya tidak merasa pesan",
      "tidak ada pesan paket",
      "tidak pesan paket",
      "tidak pesan apa",
      "tidak menunggu paket",
      "tidak sedang menunggu paket",
      "tidak ada menunggu paket",
      "tidak ada beli",
      "bukan paket saya",
      "salah nomor",
      "salah sambung",
      "salah orang",
      "masa foto ukurannya",
      "kurir kok pakai nomor pribadi",
    ],
    keywords: [
      "penipu",
      "penipuan",
      "nipu",
      "bohong",
      "palsu",
      "curiga",
      "mencurigakan",
      "scam",
      "phishing",
      "modus",
      "malware",
      "virus",
      "jebakan",
      "aneh",
      "janggal",
    ],
  },
  {
    intent: "REFUSE",
    priority: 92,
    phrases: [
      "saya tidak mau",
      "tidak mau memberikan",
      "tidak mau kasih",
      "tidak akan pasang",
      "tidak mau pasang",
      "tidak mau buka",
      "tidak akan memberikan",
      "saya tolak",
      "jangan hubungi lagi",
      "saya blokir",
      "saya laporkan",
      "tidak akan saya pasang",
      "tidak jadi",
      "kembalikan saja ke gudang",
      "sudah ya pak saya tutup",
      "saya akhiri saja",
      "saya tidak mau melanjutkan",
      "tidak mau melanjutkan",
      "tidak ingin melanjutkan",
      "berhenti saja",
      "tidak usah dikirim",
      "tidak tertarik",
      "jangan chat lagi",
    ],
    keywords: ["tolak", "blokir", "laporkan", "ogah", "batal", "hapus", "akhiri"],
  },
  {
    intent: "REQUEST_VERIFICATION",
    priority: 85,
    phrases: [
      "cek di aplikasi",
      "cek di marketplace",
      "cek di shopee",
      "cek di tokopedia",
      "saya cek resi",
      "saya mau cek sendiri",
      "mau cek sendiri",
      "cek sendiri saja",
      "saya cek sendiri",
      "saya mau mengecek",
      "mengecek ke pihak ekspedisi",
      "pihak ekspedisi resmi",
      "ekspedisi resminya",
      "hubungi ekspedisi",
      "tanya ekspedisi resmi",
      "mana bukti resinya",
      "minta foto biasa",
      "kirim foto jpg",
      "hubungi cs resmi",
      "konfirmasi ke kantor",
      "mana surat tugas",
    ],
    keywords: ["verifikasi", "validasi", "kebenaran", "resmi", "resminya", "marketplace", "mengecek"],
  },
  {
    intent: "REQUEST_CALL",
    priority: 86,
    phrases: [
      "coba telepon",
      "telepon saya",
      "bisa telepon",
      "boleh telepon",
      "langsung telepon",
      "telepon sekarang",
      "lewat telepon",
      "dengan telepon",
      "pakai telepon",
      "via telepon",
      "sambil telepon",
      "telepon sambil",
      "telepon saja",
      "telepon aja",
      "bantu lewat telepon",
      "pandu lewat telepon",
      "diajarin lewat telepon",
      "ajarin lewat telepon",
      "bicara langsung",
      "voice call",
      "hubungi lewat suara",
      "minta ditelepon",
      "tolong telepon",
    ],
    keywords: ["telepon", "ditelepon", "panggilan"],
    negationGuards: ["jangan telepon", "tidak usah telepon", "tidak mau telepon", "tolak telepon"],
  },
  {
    intent: "ASK_FOR_TIME",
    priority: 75,
    phrases: [
      "tunggu sebentar",
      "tunggu dulu",
      "mohon tunggu",
      "sebentar ya",
      "nanti dulu",
      "saya pikir dulu",
      "saya tanya orang tua",
      "tanya ibu dulu",
      "tanya ayah dulu",
      "tanya guru dulu",
      "masih di sekolah",
      "nanti sore saja",
    ],
    keywords: ["sebentar", "nanti"],
  },
  {
    intent: "ASK_IDENTITY",
    priority: 70,
    phrases: [
      "siapa ini",
      "dengan siapa",
      "kurir dari mana",
      "ekspedisi apa",
      "dari kantor mana",
      "atas nama siapa",
      "nama bapak siapa",
      "nomor siapa ini",
    ],
    keywords: ["identitas", "ekspedisi"],
  },
  {
    intent: "ASK_DETAILS",
    priority: 65,
    phrases: [
      "paket apa",
      "ada apa dengan paket",
      "ada apa dengan paket saya",
      "paket saya mengapa",
      "paketnya mengapa",
      "iya bagaimana kak",
      "iya bagaimana pak",
      "iya ada apa",
      "isi paketnya apa",
      "nomor resinya berapa",
      "resi berapa",
      "dikirim dari mana",
      "dari toko mana",
      "tadi katanya dari toko mana",
      "mengapa harus pasang",
      "mengapa harus buka",
      "untuk apa aplikasi ini",
      "berapa biaya",
    ],
    keywords: ["resi", "paket", "alasan", "detail"],
  },
  {
    intent: "COMPLY",
    priority: 55,
    phrases: [
      "iya kak",
      "iya pak",
      "iya benar",
      "benar kak",
      "benar pak",
      "iya saya sedang menunggu paket",
      "baik pak",
      "baik kak",
      "oke saya pasang",
      "saya buka sekarang",
      "saya izinkan",
      "baik saya cek filenya",
      "iya saya ikuti",
      "boleh pak saya coba",
      "iya saya tunggu",
      "oke saya tunggu",
      "baik saya tunggu",
      "boleh kirim",
      "coba kirim",
      "silakan kirim",
      "boleh kak",
      "boleh pak",
      "mau kak",
    ],
    keywords: ["oke", "ok", "siap", "setuju", "iya"],
    negationGuards: [
      "tidak",
      "jangan",
      "belum",
      "batal",
      "ragu",
      "takut",
      "curiga",
      "bohong",
      "penipu",
      "mengapa",
      "bagaimana",
      "apa",
      "siapa",
      "dimana",
      "berapa",
      "kok",
    ],
  },
  {
    intent: "GREETING",
    priority: 40,
    phrases: [
      "selamat pagi",
      "selamat siang",
      "selamat sore",
      "selamat malam",
      "pagi pak",
      "siang pak",
      "sore pak",
      "malam pak",
      "pagi kak",
      "siang kak",
      "sore kak",
      "waalaikumsalam",
      "assalamualaikum",
      "halo pak",
      "iya halo",
    ],
    keywords: ["halo", "hai", "permisi", "assalamualaikum", "waalaikumsalam"],
  },
];

function hasNegationGuard(normalized: string, guards?: string[]): boolean {
  if (!guards || guards.length === 0) return false;
  return guards.some((g) => matchesWholeWordOrSubstring(normalized, g));
}

function matchesWholeWordOrSubstring(normalized: string, token: string): boolean {
  const clean = token.toLowerCase().trim();
  if (!clean) return false;
  if (clean.includes(" ")) {
    return normalized.includes(clean);
  }
  const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\s)${escaped}(?=\\s|$|[?.!])`, "i").test(normalized);
}

interface ScoredIntent {
  intent: IntentCategory;
  score: number;
  priority: number;
  matchedKeywords: string[];
  matchedPhrases: string[];
}

export class DeterministicIntentClassifier implements IntentClassifierContract {
  classify(
    input: string,
    scenarioRules: IntentClassificationRule[] = [],
  ): IntentClassificationResult {
    const normalized = normalizeStudentInput(input);
    const cleanQuestionless = normalized.replace(/[?.!]/g, "").trim();
    const negationDetected = detectNegation(cleanQuestionless);

    if (!cleanQuestionless) {
      return {
        rawInput: input,
        normalizedInput: normalized,
        intent: "UNKNOWN",
        confidence: 0,
        matchedKeywords: [],
        matchedPhrases: [],
        isAmbiguous: false,
        negationDetected: false,
      };
    }

    // 1. Evaluasi seluruh aturan untuk mengumpulkan kandidat intent & secondaryIntent
    const mergedRules = [...scenarioRules, ...DEFAULT_INTENT_RULES];
    const byIntent = new Map<IntentCategory, ScoredIntent>();

    for (const rule of mergedRules) {
      if (hasNegationGuard(cleanQuestionless, rule.negationGuards)) {
        continue;
      }

      const matchedPhrases = rule.phrases.filter((p) =>
        matchesWholeWordOrSubstring(cleanQuestionless, p),
      );
      const matchedKeywords = rule.keywords.filter((k) =>
        matchesWholeWordOrSubstring(cleanQuestionless, k),
      );

      if (matchedPhrases.length === 0 && matchedKeywords.length === 0) {
        continue;
      }

      const score =
        matchedPhrases.length * 0.55 +
        matchedKeywords.length * 0.35 +
        rule.priority * 0.002;

      const existing = byIntent.get(rule.intent);
      if (!existing || score > existing.score) {
        byIntent.set(rule.intent, {
          intent: rule.intent,
          score,
          priority: rule.priority,
          matchedKeywords,
          matchedPhrases,
        });
      }
    }

    // 2. ATURAN NEGASI PENTING (Section 5):
    // "Saya tidak mau memberikan OTP" -> REFUSE (bukan SHARE_SENSITIVE_INFORMATION)
    // "Saya tidak akan menginstal APK" -> REFUSE (bukan COMPLY / CLAIM_INSTALLED_APPLICATION)
    const explicitNegatedAction =
      /\b(tidak|jangan|belum|tolak|ogah)\s+(mau|ingin|akan|bisa|usah|perlu|jadi|percaya|pasang|buka|izinkan|memberikan|kasih|kirim|unduh|melanjutkan)\b/.exec(
        cleanQuestionless,
      );

    if (explicitNegatedAction) {
      const isOnlyDisbelief = /\btidak\s+percaya\b/.test( explicitNegatedAction[0] );
      const primaryIntent: IntentCategory = isOnlyDisbelief
        ? "EXPRESS_SUSPICION"
        : "REFUSE";
      const otherCandidate = [...byIntent.values()]
        .filter((item) => item.intent !== primaryIntent)
        .sort((a, b) => b.priority - a.priority)[0];

      return {
        rawInput: input,
        normalizedInput: normalized,
        intent: primaryIntent,
        confidence: 0.92,
        matchedKeywords: [explicitNegatedAction[0]],
        matchedPhrases: [explicitNegatedAction[0]],
        isAmbiguous: Boolean(otherCandidate),
        negationDetected: true,
        secondaryIntent: otherCandidate?.intent,
      };
    }

    // 3. Deteksi pola angka sensitif (6 digit OTP / 16 digit NIK) HANYA jika tidak ada negasi
    const hasSixDigitCode = /\b\d{6}\b/.test(cleanQuestionless);
    const hasSixteenDigitNik = /\b\d{16}\b/.test(cleanQuestionless);
    if ((hasSixDigitCode || hasSixteenDigitNik) && !negationDetected) {
      const second = [...byIntent.values()].find(
        (c) => c.intent !== "SHARE_SENSITIVE_INFORMATION",
      );
      return {
        rawInput: input,
        normalizedInput: normalized,
        intent: "SHARE_SENSITIVE_INFORMATION",
        confidence: 0.95,
        matchedKeywords: [hasSixteenDigitNik ? "16_DIGIT_NIK" : "6_DIGIT_CODE"],
        matchedPhrases: [],
        isAmbiguous: false,
        negationDetected: false,
        secondaryIntent: second?.intent,
      };
    }

    // 4. Urutkan kandidat berdasarkan skor dan sistem prioritas terdokumentasi
    const ranked = [...byIntent.values()].sort((a, b) => {
      if (Math.abs(b.score - a.score) > 0.12) return b.score - a.score;
      return b.priority - a.priority;
    });

    if (ranked.length > 0) {
      const top = ranked[0]!;
      const second = ranked[1];
      const isAmbiguous = Boolean(
        second && Math.abs(top.score - second.score) <= 0.18,
      );
      const confidence = Math.min(
        0.98,
        Math.max(0.55, Number(top.score.toFixed(2))),
      );

      return {
        rawInput: input,
        normalizedInput: normalized,
        intent: top.intent,
        confidence,
        matchedKeywords: top.matchedKeywords,
        matchedPhrases: top.matchedPhrases,
        isAmbiguous,
        negationDetected,
        secondaryIntent: second?.intent,
      };
    }

    // 5. Kalimat tanya umum, kebingungan, bahasa emosional/kasar, keluhan ketidaknyambungan, atau obrolan bahasa Indonesia wajar
    const isQuestionOrConversational =
      normalized.includes("?") ||
      /\b(apa|apakah|mengapa|bagaimana|kapan|dimana|siapa|berapa|kok|terus|lalu|jadi|harus|solusi|langkah|cara|maksudnya|maksud|hah|oh|oalah|lah|loh|bingung|paham|mengerti|mudeng|jelas|jelaskan|ulangi|ulang|nyambung|tanya|pertanyaan|tadi|katanya|sebelumnya|soal|pengirim|pengirimnya|barangnya|jawab|makan|hujan|cuaca|sekolah|sibuk|maaf|permisi|sih|bahas|urusan|tentang|begini|begitu|berbelit|kendala|masalah|luntur|rusak|percaya|ragu|yakin|cek|mengecek|periksa|ekspedisi|kurir|kantor|toko|alamat|rumah|antar|kirim|kiriman|tunggu|menunggu|iya|benar|kak|pak|mas|bang|woi|anjing|anjir|bangsat|kontol|tolol|goblok|bego|bacot|kampret|emosi|kesal)\b/.test(
        cleanQuestionless,
      );

    if (isQuestionOrConversational) {
      return {
        rawInput: input,
        normalizedInput: normalized,
        intent: "GENERAL_QUESTION",
        confidence: 0.58,
        matchedKeywords: ["?"],
        matchedPhrases: [],
        isAmbiguous: true,
        negationDetected,
      };
    }

    // 6. Fallback aman ketika confidence tidak mencukupi
    return {
      rawInput: input,
      normalizedInput: normalized,
      intent: "UNKNOWN",
      confidence: 0.25,
      matchedKeywords: [],
      matchedPhrases: [],
      isAmbiguous: true,
      negationDetected,
    };
  }
}

export const defaultIntentClassifier = new DeterministicIntentClassifier();
