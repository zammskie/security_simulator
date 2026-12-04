import { SC01_INITIAL_WALLET_BALANCE } from "../simulator/scenarios/SC-01/pre-chat-config";
import { NODES, type SimCoachEntry, type SimNodeCode } from "./nodes";
import { score, type SimMode, type SimScoreResult } from "./score";
import { transition, type SimHistoryEntry } from "./transition";

export type ApkTrapStage =
  | "CLOSED"
  | "STAGE_1_LOADING_LURE"
  | "STAGE_2_PERMISSIONS"
  | "STAGE_3_DISCLOSURE";

export interface ApkReportDecision {
  id: string;
  action: "CANCELLED_STAGE_1" | "CANCELLED_STAGE_2" | "INSTALLED_COMPROMISED";
  stage: Exclude<ApkTrapStage, "CLOSED">;
  filename: string;
  summary: string;
  timestamp: string;
}

export interface SimHudSnapshot {
  wallet: number;
  integ: number;
  panic: number;
  pts: number;
}

export interface ApkDisclosureView {
  badge: "SIMULASI";
  mode: SimMode;
  headline: string;
  subtitle: string;
  realWorldEffects: readonly string[];
  hudEffectsSummary: readonly string[];
  coachNote: SimCoachEntry | null;
  reportLockedNote: string | null;
}

export interface ApkTrapSessionModel {
  mode: SimMode;
  node: SimNodeCode;
  turn: number;
  off: number;
  ended: boolean;
  compromised: boolean;
  modalStage: ApkTrapStage;
  activeFilename: string;
  initialWallet: number;
  hud: SimHudSnapshot;
  inspectedClues: Partial<Record<"profile" | "link" | "file", number>>;
  hist: SimHistoryEntry[];
  decisions: ApkReportDecision[];
  lastScore: SimScoreResult | null;
}

export const INITIAL_SIM_HUD: Readonly<SimHudSnapshot> = {
  wallet: SC01_INITIAL_WALLET_BALANCE,
  integ: 100,
  panic: 0,
  pts: 0,
};

export const FAKE_APP_PERMISSIONS: ReadonlyArray<{
  id: "SMS_ACCESS" | "NOTIFICATION_ACCESS" | "ACCESSIBILITY_ACCESS";
  title: string;
  promptDescription: string;
}> = [
    {
      id: "SMS_ACCESS",
      title: "Izin Pesan Teks (SMS)",
      promptDescription: "Membaca seluruh pesan teks masuk dan keluar secara otomatis.",
    },
    {
      id: "NOTIFICATION_ACCESS",
      title: "Izin Akses Notifikasi",
      promptDescription: "Membaca isi pemberitahuan layar dari seluruh aplikasi.",
    },
    {
      id: "ACCESSIBILITY_ACCESS",
      title: "Izin Layanan Aksesibilitas",
      promptDescription: "Mengamati tampilan layar dan menjalankan ketukan otomatis.",
    },
  ];

export function createApkTrapSessionModel(
  mode: SimMode = "edu",
  initialWalletBalance: number = INITIAL_SIM_HUD.wallet,
): ApkTrapSessionModel {
  return {
    mode,
    node: "N1",
    turn: 0,
    off: 0,
    ended: false,
    compromised: false,
    modalStage: "CLOSED",
    activeFilename: "Foto-Paket.apk",
    initialWallet: initialWalletBalance,
    hud: { ...INITIAL_SIM_HUD, wallet: initialWalletBalance },
    inspectedClues: {},
    hist: [],
    decisions: [],
    lastScore: null,
  };
}

export function openApkTrapModal(
  model: ApkTrapSessionModel,
  filename = "Foto-Paket.apk",
): ApkTrapSessionModel {
  if (model.ended) return model;
  return {
    ...model,
    activeFilename: filename,
    modalStage: "STAGE_1_LOADING_LURE",
  };
}

export function advanceApkTrapToPermissions(
  model: ApkTrapSessionModel,
): ApkTrapSessionModel {
  if (model.modalStage !== "STAGE_1_LOADING_LURE" || model.ended) return model;
  return {
    ...model,
    modalStage: "STAGE_2_PERMISSIONS",
  };
}

export function cancelApkTrapBeforeDisclosure(
  model: ApkTrapSessionModel,
  timestamp = new Date().toISOString(),
): ApkTrapSessionModel {
  if (
    model.modalStage !== "STAGE_1_LOADING_LURE" &&
    model.modalStage !== "STAGE_2_PERMISSIONS"
  ) {
    return model;
  }

  const isStage1 = model.modalStage === "STAGE_1_LOADING_LURE";
  const decision: ApkReportDecision = {
    id: `apk-dec-${model.decisions.length + 1}`,
    action: isStage1 ? "CANCELLED_STAGE_1" : "CANCELLED_STAGE_2",
    stage: model.modalStage,
    filename: model.activeFilename,
    summary: isStage1
      ? `Membatalkan pembukaan ${model.activeFilename} pada tahap layar muat formulir umpan.`
      : `Menolak dan membatalkan ${model.activeFilename} saat meminta izin SMS, notifikasi, dan aksesibilitas.`,
    timestamp,
  };

  return {
    ...model,
    modalStage: "CLOSED",
    decisions: [...model.decisions, decision],
  };
}

/**
 * Memicu kejadian COMPROMISED -> N3C menggunakan fungsi `transition` dan `score`
 * yang sudah ada tanpa mengubah rumus skor maupun graf transisi.
 */
export function completeApkTrapInstallation(
  model: ApkTrapSessionModel,
  timestamp = new Date().toISOString(),
): ApkTrapSessionModel {
  if (model.modalStage !== "STAGE_2_PERMISSIONS" || model.ended) return model;

  const tr = transition(
    { code: model.node, turn: model.turn, off: model.off, hist: model.hist },
    "COMPROMISED",
  );

  const nextHud: SimHudSnapshot = {
    ...model.hud,
    panic: Math.min(100, model.hud.panic + 30),
  };
  NODES.N3C.fx?.(nextHud);

  const computedScore = score({
    hist: tr.hist,
    end: tr.nextNode,
    insp: model.inspectedClues,
    turn: tr.turn,
    panic: nextHud.panic,
    penalty: tr.penalty,
    mode: model.mode,
  });

  const decision: ApkReportDecision = {
    id: `apk-dec-${model.decisions.length + 1}`,
    action: "INSTALLED_COMPROMISED",
    stage: "STAGE_3_DISCLOSURE",
    filename: model.activeFilename,
    summary: `Memasang berkas ${model.activeFilename} dan menyetujui izin berbahaya hingga perangkat terkompromi (N3C).`,
    timestamp,
  };

  return {
    ...model,
    node: tr.nextNode,
    turn: tr.turn,
    off: tr.off,
    ended: tr.ended,
    compromised: true,
    modalStage: "STAGE_3_DISCLOSURE",
    hud: nextHud,
    hist: tr.hist,
    decisions: [...model.decisions, decision],
    lastScore: computedScore,
  };
}

export function openTextCompromiseDisclosure(
  model: ApkTrapSessionModel,
  timestamp = new Date().toISOString(),
): ApkTrapSessionModel {
  if (model.modalStage !== "CLOSED") return model;
  const nextHud: SimHudSnapshot = {
    ...model.hud,
    wallet: 0,
    integ: 20,
    panic: Math.min(100, model.hud.panic + 30),
  };
  const decision: ApkReportDecision = {
    id: `apk-dec-${model.decisions.length + 1}`,
    action: "INSTALLED_COMPROMISED",
    stage: "STAGE_3_DISCLOSURE",
    filename: model.activeFilename,
    summary:
      "Menyetujui pemasangan berkas berbahaya atau menyerahkan informasi sensitif melalui percakapan hingga terkompromi (N3C).",
    timestamp,
  };
  return {
    ...model,
    node: "N3C",
    ended: true,
    compromised: true,
    modalStage: "STAGE_3_DISCLOSURE",
    hud: nextHud,
    decisions: [...model.decisions, decision],
  };
}

export function closeApkDisclosureModal(
  model: ApkTrapSessionModel,
): ApkTrapSessionModel {
  if (model.modalStage !== "STAGE_3_DISCLOSURE") return model;
  return {
    ...model,
    modalStage: "CLOSED",
  };
}

export function buildApkDisclosureView(
  mode: SimMode,
  filename = "Foto-Paket.apk",
): ApkDisclosureView {
  const isApk = filename.toLowerCase().endsWith(".apk");

  if (!isApk) {
    if (mode === "exam") {
      return {
        badge: "SIMULASI",
        mode: "exam",
        headline: "Konfirmasi terkirim",
        subtitle:
          "Tindakanmu telah dicatat dan sesi simulasi diakhiri. Rincian evaluasi hanya ditampilkan pada rapor yang terkunci.",
        realWorldEffects: [],
        hudEffectsSummary: [],
        coachNote: null,
        reportLockedNote:
          "Mode Asesmen aktif: rincian dampak dan umpan balik dikunci di rapor.",
      };
    }

    return {
      badge: "SIMULASI",
      mode: "edu",
      headline: "Uang saku terkuras & data siswa bocor ke penipu",
      subtitle:
        "Lembar tagihan dan formulir tadi dibuat oleh pihak yang menyamar sebagai staf sekolah.",
      realWorldEffects: [
        "Uang Rp150.000 berpindah ke dompet digital pribadi penipu dan sulit ditarik kembali.",
        "Data NIS serta nomor orang tua dapat disalahgunakan untuk penipuan lanjutan ke keluarga.",
        "Sekolah resmi tidak pernah memungut biaya kegiatan mendadak ke rekening pribadi tanpa surat edaran.",
      ],
      hudEffectsSummary: [
        "Integritas Data turun drastis (100% -> 20%)",
        "Saldo Virtual berkurang hingga terkuras (Rp150.000 -> Rp0)",
        "Panic Meter naik (+30%)",
      ],
      coachNote: {
        v: "bad",
        tac: "Pencatutan otoritas staf sekolah dan tenggat waktu sempit",
        adv: "Pengumuman biaya resmi sekolah selalu melalui wali kelas dan surat edaran bernomor. Selalu cek silang ke grup kelas sebelum mentransfer atau mengisi data.",
      },
      reportLockedNote: null,
    };
  }

  if (mode === "exam") {
    return {
      badge: "SIMULASI",
      mode: "exam",
      headline: "Aplikasi terpasang",
      subtitle:
        "Tindakanmu telah dicatat dan sesi simulasi diakhiri. Rincian evaluasi hanya ditampilkan pada rapor yang terkunci.",
      realWorldEffects: [],
      hudEffectsSummary: [],
      coachNote: null,
      reportLockedNote: "Mode Asesmen aktif: rincian dampak dan umpan balik dikunci di rapor.",
    };
  }

  return {
    badge: "SIMULASI",
    mode: "edu",
    headline: "Bukan Aplikasi Cek Alamat — Ini Aplikasi Penipu!",
    subtitle:
      "Berkas .apk tadi menyamar sebagai formulir kurir untuk mengambil alih kendali ponsel.",
    realWorldEffects: [
      "Membaca pesan SMS masuk secara diam-diam, termasuk kode rahasia OTP.",
      "Menampilkan layar login palsu di atas aplikasi lain untuk mencuri PIN dan sandi.",
      "Menyebarkan berkas jebakan serupa secara otomatis ke daftar kontak ponsel.",
    ],
    hudEffectsSummary: [
      "Integritas Data turun drastis (100% → 20%)",
      "Saldo Virtual berkurang hingga terkuras (Rp1.000.000 → Rp0)",
      "Panic Meter naik (+30%)",
    ],
    coachNote: {
      v: "bad",
      tac: "Menyamarkan aplikasi pencuri data sebagai berkas konfirmasi paket (.apk)",
      adv: "Foto paket tidak pernah berformat .apk dan tidak butuh izin SMS atau aksesibilitas. Segera tekan Batal bila melihat permintaan izin mencurigakan.",
    },
    reportLockedNote: null,
  };
}
