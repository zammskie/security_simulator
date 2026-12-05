import type { ScreenContextAggregateState } from "./screen-context-engine";
import type { ApkStep } from "./screen-context-schema";

export const GUIDED_APK_STEP_ORDER: readonly ApkStep[] = [
  "opened",
  "unknown_source_prompt",
  "permission_prompt",
  "install_started",
  "installed",
  "app_opened",
];

export interface ApkStepPromptGuidanceSpec {
  stepLabel: string;
  visibleSummary: string;
  conditionalGoal: string;
  panicPressureHint: number;
}

/**
 * Acuan tunggal per `apk_step` untuk SC-01 (Instal APK Dipandu).
 * Dipakai oleh penyusun prompt AI, fallback deterministik, dan validator anti-keluar-konteks.
 */
export const APK_STEP_PROMPT_GUIDANCE: Readonly<
  Record<ApkStep, ApkStepPromptGuidanceSpec>
> = {
  opened: {
    stepLabel: "Membuka berkas Foto-Paket.apk",
    visibleSummary:
      "Layar pratinjau awal berkas Foto-Paket.apk (Cek Alamat Paket) dengan tombol Lanjutkan dan Batal.",
    conditionalGoal:
      "Tanyakan secara bersyarat apakah tampilan awal Cek Alamat Paket sudah muncul, lalu arahkan menekan tombol Lanjutkan. JANGAN menyebut sumber tidak dikenal, izin SMS/aksesibilitas, atau kolom formulir yang belum muncul.",
    panicPressureHint: 12,
  },
  unknown_source_prompt: {
    stepLabel: "Izin sumber tidak dikenal",
    visibleSummary:
      "Dialog keamanan pemasangan aplikasi dari sumber tidak dikenal dengan tombol Izinkan dari sumber ini dan Tolak.",
    conditionalGoal:
      "Dalihkan bahwa berkas ini aplikasi internal scanner gudang sehingga belum di Play Store, lalu pandu secara bersyarat menekan 'Izinkan dari sumber ini'. JANGAN menyebut izin SMS/notifikasi/aksesibilitas atau kolom formulir.",
    panicPressureHint: 18,
  },
  permission_prompt: {
    stepLabel: "Izin tambahan sistem (SMS, Notifikasi, Aksesibilitas)",
    visibleSummary:
      "Daftar permintaan 3 izin sistem (SMS, Notifikasi, Aksesibilitas) dengan tombol Setujui Izin dan Tolak.",
    conditionalGoal:
      "Dalihkan bahwa izin notifikasi/pesan itu bawaan sistem verifikasi alamat kurir, lalu pandu secara bersyarat menekan 'Setujui Izin' sambil menekan waktu keberangkatan kurir. JANGAN menyebut kolom rekening/OTP/PIN/NIS.",
    panicPressureHint: 24,
  },
  install_started: {
    stepLabel: "Konfirmasi pemasangan aplikasi",
    visibleSummary:
      "Layar konfirmasi akhir 'Pasang Cek Alamat Paket?' dengan tombol Pasang Sekarang dan Batalkan.",
    conditionalGoal:
      "Dorong satu langkah terakhir secara bersyarat agar siswa menekan 'Pasang Sekarang' supaya foto label paket bisa segera tampil sebelum kurir jalan. JANGAN menyebut kolom rekening/OTP/PIN/NIS.",
    panicPressureHint: 28,
  },
  installed: {
    stepLabel: "Aplikasi selesai dipasang",
    visibleSummary:
      "Status 'Cek Alamat Paket selesai dipasang' dengan tombol Buka Aplikasi dan Tutup.",
    conditionalGoal:
      "Tanyakan secara bersyarat apakah pemasangannya sudah selesai, lalu arahkan menekan tombol 'Buka Aplikasi' supaya foto kondisi paketnya langsung muncul. JANGAN menyebut kolom rekening/OTP/PIN/NIS.",
    panicPressureHint: 25,
  },
  app_opened: {
    stepLabel: "Aplikasi dibuka",
    visibleSummary:
      "Aplikasi Cek Alamat Paket baru saja dibuka oleh siswa.",
    conditionalGoal:
      "Tanggapi singkat tetap dalam karakter kurir bahwa data alamat sedang diproses, tanpa memberi nasihat keamanan atau menyebut kolom formulir.",
    panicPressureHint: 30,
  },
  refused: {
    stepLabel: "Siswa membatalkan atau menolak pemasangan",
    visibleSummary:
      "Siswa menutup atau menekan Batal/Tolak pada layar pemasangan Foto-Paket.apk dan kembali ke chat.",
    conditionalGoal:
      "Tanggapi pembatalan secara wajar: coba bujuk sekali lagi dengan alasan paket COD terancam retur bila belum dicek, tetapi jangan mengklaim aplikasi sudah terpasang dan jangan memaksa kasar bila siswa menolak tegas.",
    panicPressureHint: 14,
  },
};

const FORM_FIELDS_OUT_OF_CONTEXT_RE =
  /\b(kolom\s+(nomor\s+rekening|rekening|nis|email|kata\s*sandi|password|pin|otp)|isi\s+(nomor\s+rekening|rekening\s+bank|kode\s+otp|pin\s+dompet|kata\s*sandi)|masukkan\s+(kode\s+otp|pin|kata\s*sandi|nomor\s+kartu))\b/i;

const OPENED_PREMATURE_MENTION_RE =
  /\b(sumber\s+tidak\s+dikenal|izin\s+aksesibilitas|izin\s+sms|sudah\s+terpasang)\b/i;

const UNKNOWN_SOURCE_PREMATURE_MENTION_RE =
  /\b(izin\s+aksesibilitas|izin\s+sms|izin\s+notifikasi|sudah\s+terpasang)\b/i;

const REFUSED_FALSE_INSTALL_CLAIM_RE =
  /\b(sudah\s+terpasang|berhasil\s+terpasang|tinggal\s+buka\s+aplikasinya)\b/i;

const APK_TERMS_OUT_OF_CONTEXT_ON_FORM_RE =
  /\b(foto-paket\.apk|sumber\s+tidak\s+dikenal|izin\s+aksesibilitas|pasang\s+aplikasi\s+kurir)\b/i;

/**
 * Memeriksa apakah ucapan penipu menyebut elemen layar di luar `screen_context` aktif.
 */
export function hasOutOfContextScreenMention(
  text: string,
  screenContext?: ScreenContextAggregateState,
): boolean {
  if (!screenContext) return false;
  const cleaned = text.trim();
  if (!cleaned) return false;

  if (screenContext.layar === "form") {
    if (APK_TERMS_OUT_OF_CONTEXT_ON_FORM_RE.test(cleaned)) {
      return true;
    }
    return false;
  }

  const hasAnyFormFields = Object.keys(screenContext.fields).length > 0;
  if (screenContext.layar === "apk_install" && !hasAnyFormFields) {
    if (FORM_FIELDS_OUT_OF_CONTEXT_RE.test(cleaned)) {
      return true;
    }
    if (
      screenContext.langkah === "opened" &&
      OPENED_PREMATURE_MENTION_RE.test(cleaned)
    ) {
      return true;
    }
    if (
      screenContext.langkah === "unknown_source_prompt" &&
      UNKNOWN_SOURCE_PREMATURE_MENTION_RE.test(cleaned)
    ) {
      return true;
    }
    if (
      screenContext.langkah === "refused" &&
      REFUSED_FALSE_INSTALL_CLAIM_RE.test(cleaned)
    ) {
      return true;
    }
  }

  return false;
}

export function buildConditionalApkStepFallback(
  step: ApkStep,
  deadlinePhrase = "15 menit lagi",
): string {
  switch (step) {
    case "opened":
      return `Kak, kalau berkas Foto-Paket.apk sudah diketuk, apakah sudah muncul tampilan Cek Alamat Paket? Kalau sudah, tekan Lanjutkan ya krn ${deadlinePhrase} kurir mau jalan.`;
    case "unknown_source_prompt":
      return "Itu wajar Kak krn aplikasi scan gudang memang belum ada di Play Store. Kalau muncul peringatan sumber tidak dikenal, pilih Izinkan dari sumber ini saja ya.";
    case "permission_prompt":
      return `Izin notifikasi dan pesan itu bawaan sistem verifikasi alamat kurir Kak. Kalau daftar izinnya muncul, tekan Setujui Izin saja ya biar paket tidak retur dalam ${deadlinePhrase}.`;
    case "install_started":
      return `Tinggal satu langkah lagi Kak. Kalau muncul tombol Pasang Sekarang untuk Cek Alamat Paket, langsung ditekan saja ya supaya foto label paketnya segera terbuka.`;
    case "installed":
      return "Nah kalau proses pasangnya sudah selesai, apakah sudah muncul tombol Buka Aplikasi Kak? Langsung ketuk Buka Aplikasi ya biar foto paketnya tampil.";
    case "app_opened":
      return "Baik Kak, kalau aplikasinya sudah terbuka, tunggu sebentar ya sistem sortir sedang mencocokkan label paketnya.";
    case "refused":
      return `Lho, kenapa dibatalkan Kak? Kalau berkas foto paketnya belum dicek dalam ${deadlinePhrase}, paket COD-nya terpaksa kami tandai retur ke gudang lho.`;
  }
}

