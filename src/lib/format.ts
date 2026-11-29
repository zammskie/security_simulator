import type {
  AttemptStatus,
  Channel,
  Difficulty,
  EndingClassification,
  EvidenceKind,
  MaterialCategory,
  Outcome,
  PublishStatus,
  ScenarioDevelopmentStatus,
  ScenarioProgressStatus,
  ThreatCategory,
} from "@/types";

const DATE_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Jakarta",
});

const DATE_TIME_FMT = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

const TIME_FMT = new Intl.DateTimeFormat("id-ID", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "Asia/Jakarta",
});

export function formatDate(iso: string): string {
  return DATE_FMT.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return `${DATE_TIME_FMT.format(new Date(iso))} WIB`;
}

export function formatTime(iso: string): string {
  return `${TIME_FMT.format(new Date(iso))} WIB`;
}

export const CHANNEL_LABEL: Record<Channel, string> = {
  whatsapp: "WhatsApp",
  sms: "SMS",
  instagram: "Instagram DM",
  telegram: "Telegram",
  voice: "Voice Call",
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  dasar: "Dasar",
  menengah: "Menengah",
  lanjut: "Lanjut",
};

export const OUTCOME_LABEL: Record<Outcome, string> = {
  aman: "Aman",
  kompromi_parsial: "Kompromi Parsial",
  berisiko: "Berisiko",
  terkompromi: "Terkompromi",
};

export const ENDING_CLASSIFICATION_LABEL: Record<EndingClassification, string> = {
  SAFE: "SAFE · Aman",
  PARTIAL_COMPROMISE: "PARTIAL_COMPROMISE · Kompromi Parsial",
  RISKY: "RISKY · Berisiko",
  COMPROMISED: "COMPROMISED · Terkompromi",
};

export const ATTEMPT_STATUS_LABEL: Record<AttemptStatus, string> = {
  selesai: "Selesai",
  berjalan: "Sedang berjalan",
  ditinggalkan: "Belum dilanjutkan",
};

export const PROGRESS_STATUS_LABEL: Record<ScenarioProgressStatus, string> = {
  belum: "Belum dimulai",
  berjalan: "Sedang berjalan",
  selesai: "Selesai",
};

export const PUBLISH_STATUS_LABEL: Record<PublishStatus, string> = {
  published: "Terbit",
  draft: "Draf",
};

export const SCENARIO_DEV_STATUS_LABEL: Record<ScenarioDevelopmentStatus, string> = {
  PLANNED: "PLANNED · Terjadwal",
  BLUEPRINT_READY: "BLUEPRINT_READY · Cetak Biru Siap",
  IMPLEMENTED: "IMPLEMENTED · Terimplementasi",
  TESTED: "TESTED · Teruji",
  AVAILABLE: "AVAILABLE · Siap Digunakan",
};

export const THREAT_CATEGORY_LABEL: Record<ThreatCategory, string> = {
  MALWARE_APK: "Malware & Berkas APK",
  AUTHORITY_IMPERSONATION: "Impersonasi Otoritas",
  ACCOUNT_OTP_THEFT: "Pencurian Akun & OTP",
  MARKETPLACE_FRAUD: "Penipuan Marketplace",
  TASK_SCAM: "Task Scam / Kerja Daring",
  INVESTMENT_SCAM: "Investasi Ilegal",
  QRIS_MANIPULATION: "Manipulasi QRIS",
  REMOTE_ACCESS_SCAM: "Remote Access Scam",
};

export const MATERIAL_CATEGORY_LABEL: Record<MaterialCategory, string> = {
  DASAR_KEAMANAN_DIGITAL: "Dasar Keamanan Digital",
  SOCIAL_ENGINEERING: "Social Engineering",
  PHISHING_DAN_PENIPUAN_DIGITAL: "Phishing dan Penipuan Digital",
  KEAMANAN_AKUN_DAN_OTP: "Keamanan Akun dan OTP",
  KEAMANAN_APLIKASI_DAN_PERANGKAT: "Keamanan Aplikasi dan Perangkat",
  VERIFIKASI_INFORMASI_DIGITAL: "Verifikasi Informasi Digital",
};

export const EVIDENCE_KIND_LABEL: Record<EvidenceKind, string> = {
  sender: "Nomor / Pengirim",
  link: "Tautan / Instruksi",
  attachment: "Lampiran Berkas (.APK)",
  profile: "Profil Kontak",
  message: "Detail Pesan / Resi",
  caller_id: "ID Penelepon (Voice Call)",
  payment_qr: "Pratinjau QRIS",
  remote_session: "Sesi Kendali Jarak Jauh",
};
