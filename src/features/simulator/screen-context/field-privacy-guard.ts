import type {
  FieldRiskIndo,
  FieldStatusIndo,
  SafeFieldMetadata,
} from "./screen-context-schema";

/**
 * Penjaga Privasi Kolom Formulir — berjalan HANYA di memori (RAM) peramban siswa.
 * Nilai mentah yang diketik siswa TIDAK PERNAH dikembalikan pada metadata, tidak dikirim
 * ke server, tidak masuk prompt AI, dan tidak tersimpan ke DB/log.
 */

export const REAL_DATA_WARNING_MESSAGE =
  "Terdeteksi pola yang mirip data asli. Jangan isi data pribadimu; pakai Kartu Data Simulasi.";

const SIMULATION_EMAIL_DOMAINS = [
  "@simulasi.id",
  "@siswa-simulasi.id",
  "@simulasi.example",
  "@example.invalid",
];

function normalizeComparable(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function digitsOnly(raw: string): string {
  return raw.replace(/\D/g, "");
}

function isMatchingSimCardValue(
  rawValue: string,
  simCardValue?: string,
): boolean {
  const trimmed = rawValue.trim();
  const simTrimmed = simCardValue?.trim() ?? "";
  if (!trimmed || !simTrimmed) return false;
  if (normalizeComparable(trimmed) === normalizeComparable(simTrimmed)) {
    return true;
  }
  const rawDigits = digitsOnly(trimmed);
  const simDigits = digitsOnly(simTrimmed);
  if (rawDigits.length >= 4 && rawDigits === simDigits) {
    return true;
  }
  return false;
}

export function detectLooksLikeRealStudentData(params: {
  fieldId: string;
  rawValue: string;
  simCardValue?: string;
  risk: FieldRiskIndo;
}): { looksLikeRealData: boolean; warningMessage: string | null } {
  const trimmed = params.rawValue.trim();
  if (!trimmed) {
    return { looksLikeRealData: false, warningMessage: null };
  }

  if (isMatchingSimCardValue(trimmed, params.simCardValue)) {
    return { looksLikeRealData: false, warningMessage: null };
  }

  const digits = digitsOnly(trimmed);
  const lower = trimmed.toLowerCase();

  // 1. 16 digit NIK / nomor kartu debit-kredit di luar nilai simulasi
  if (digits.length === 16) {
    return {
      looksLikeRealData: true,
      warningMessage: REAL_DATA_WARNING_MESSAGE,
    };
  }

  // 2. Nomor HP Indonesia (08... / 628...) atau nomor rekening panjang (>= 10 digit)
  if (
    (digits.length >= 10 && digits.length <= 15 && /^(08|628)/.test(digits)) ||
    (digits.length >= 10 &&
      (params.fieldId.includes("rekening") ||
        params.fieldId.includes("kartu") ||
        params.fieldId.includes("hp")))
  ) {
    return {
      looksLikeRealData: true,
      warningMessage: REAL_DATA_WARNING_MESSAGE,
    };
  }

  // 3. Alamat email dengan domain non-simulasi
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(lower)) {
    const isSimDomain = SIMULATION_EMAIL_DOMAINS.some((dom) =>
      lower.endsWith(dom),
    );
    if (!isSimDomain) {
      return {
        looksLikeRealData: true,
        warningMessage: REAL_DATA_WARNING_MESSAGE,
      };
    }
  }

  // 4. Kolom risiko tinggi (kata sandi, OTP, PIN, rekening) yang diisi bukan dari Kartu Data Simulasi
  if (params.risk === "tinggi" && trimmed.length >= 4) {
    return {
      looksLikeRealData: true,
      warningMessage: REAL_DATA_WARNING_MESSAGE,
    };
  }

  // 5. NIS numerik 5-10 digit di luar nilai simulasi
  if (params.fieldId === "nis" && digits.length >= 5 && digits.length <= 10) {
    return {
      looksLikeRealData: true,
      warningMessage: REAL_DATA_WARNING_MESSAGE,
    };
  }

  return { looksLikeRealData: false, warningMessage: null };
}

export function extractSafeFieldMetadata(params: {
  fieldId: string;
  rawValue: string;
  simCardValue?: string;
  risk: FieldRiskIndo;
  isFormatValid?: boolean;
}): { metadata: SafeFieldMetadata; warningMessage: string | null } {
  const trimmed = params.rawValue.trim();
  const matchesSimCard = isMatchingSimCardValue(trimmed, params.simCardValue);
  const realDataCheck = detectLooksLikeRealStudentData({
    fieldId: params.fieldId,
    rawValue: trimmed,
    simCardValue: params.simCardValue,
    risk: params.risk,
  });

  const status: FieldStatusIndo =
    trimmed.length === 0
      ? "kosong"
      : params.isFormatValid === false
        ? "format_tidak_valid"
        : "terisi";

  const metadata: SafeFieldMetadata = {
    fieldId: params.fieldId,
    status,
    risk: params.risk,
    matchesSimCard,
    valueLength: Math.min(256, trimmed.length),
    looksLikeRealData: realDataCheck.looksLikeRealData,
  };

  return {
    metadata,
    warningMessage: realDataCheck.warningMessage,
  };
}
