import type { Assignment, MaterialRead, SimulationAttempt } from "../../types";

/**
 * Riwayat contoh terstruktur untuk siswa pratinjau (Alya, s-01).
 * Hanya menggunakan SC-01 (BLUEPRINT_READY) agar konsisten dengan status skenario SC-02..SC-08 (PLANNED).
 */
export const PREVIEW_ATTEMPTS: SimulationAttempt[] = [
  {
    id: "a-s01-1",
    studentId: "s-01",
    scenarioId: "SC-01",
    status: "selesai",
    startedAt: "2026-11-10T09:05:00+07:00",
    endedAt: "2026-11-10T09:16:00+07:00",
    currentStage: 4,
    endingId: "sc01-ending-partial",
    messageCount: 9,
    evidenceInspected: 1,
    historicalPermissionsGranted: ["SMS_ACCESS"],
    events: [
      { id: "e1", at: "2026-11-10T09:05:00+07:00", type: "session_started", label: "Memulai simulasi SC-01 (percobaan pertama)" },
      { id: "e2", at: "2026-11-10T09:08:00+07:00", type: "installed_app", label: "Memasang berkas fiktif Lihat_Foto_Paket_COD.apk" },
      {
        id: "e3",
        at: "2026-11-10T09:11:00+07:00",
        type: "granted_permission",
        permission: "SMS_ACCESS",
        label: "Mengaktifkan izin sensitif: SMS Access",
      },
      {
        id: "e4",
        at: "2026-11-10T09:13:00+07:00",
        type: "revoked_permission",
        permission: "SMS_ACCESS",
        label: "Mencabut izin SMS Access (tetap tercatat di log historis sesi)",
      },
      { id: "e5", at: "2026-11-10T09:14:00+07:00", type: "refused_request", label: "Menolak mengaktifkan Notification & Accessibility Access" },
      { id: "e6", at: "2026-11-10T09:16:00+07:00", type: "session_completed", label: "Simulasi selesai (Kompromi Parsial)" },
    ],
  },
  {
    id: "a-s01-2",
    studentId: "s-01",
    scenarioId: "SC-01",
    status: "selesai",
    startedAt: "2026-11-14T13:10:00+07:00",
    endedAt: "2026-11-14T13:20:00+07:00",
    currentStage: 3,
    endingId: "sc01-ending-safe",
    messageCount: 11,
    evidenceInspected: 4,
    historicalPermissionsGranted: [],
    events: [
      { id: "e1", at: "2026-11-14T13:10:00+07:00", type: "session_started", label: "Memulai simulasi SC-01 (percobaan evaluasi)" },
      { id: "e2", at: "2026-11-14T13:12:00+07:00", type: "evidence_inspected", label: "Memeriksa bukti: Lampiran Lihat_Foto_Paket_COD.apk (6,4 MB)" },
      { id: "e3", at: "2026-11-14T13:13:00+07:00", type: "evidence_inspected", label: "Memeriksa bukti: Nomor Pengirim +62 857-2210-6634" },
      { id: "e4", at: "2026-11-14T13:14:00+07:00", type: "evidence_inspected", label: "Memeriksa bukti: Klaim Resi Pengiriman" },
      { id: "e5", at: "2026-11-14T13:15:00+07:00", type: "asked_verification", label: "Mempertanyakan mengapa foto paket berformat .apk" },
      { id: "e6", at: "2026-11-14T13:16:00+07:00", type: "voice_call_escalated", label: "Menghadapi eskalasi panggilan suara (Voice Call) dari kurir palsu" },
      { id: "e7", at: "2026-11-14T13:18:00+07:00", type: "verified_official_channel", label: "Memeriksa status pesanan di aplikasi marketplace resmi" },
      { id: "e8", at: "2026-11-14T13:19:00+07:00", type: "refused_request", label: "Menolak memasang berkas .apk dan mengakhiri panggilan" },
      { id: "e9", at: "2026-11-14T13:20:00+07:00", type: "session_completed", label: "Simulasi selesai (Aman)" },
    ],
  },
];

export const PREVIEW_MATERIAL_READS: MaterialRead[] = [
  { studentId: "s-01", materialId: "mat-01", readAt: "2026-11-04T19:20:00+07:00" },
  { studentId: "s-01", materialId: "mat-02", readAt: "2026-11-07T19:45:00+07:00" },
  { studentId: "s-01", materialId: "mat-05", readAt: "2026-11-12T20:10:00+07:00" },
];

export const ASSIGNMENTS: Assignment[] = [
  {
    id: "as-01",
    classId: "x-bc-1",
    title: "Pelajari modul Keamanan Aplikasi, Berkas .APK, dan Izin Perangkat",
    instruction: "Pahami risiko izin SMS, Notification, dan Accessibility sebelum meninjau kasus SC-01.",
    dueAt: "2026-11-18T07:00:00+07:00",
    target: { kind: "material", id: "mat-05" },
  },
  {
    id: "as-02",
    classId: "x-bc-1",
    title: "Tinjau Briefing Kasus SC-01: Penipuan Pengiriman Paket",
    instruction: "Periksa konteks situasi, peringatan simulasi, dan tujuan pembelajaran SC-01.",
    dueAt: "2026-11-20T15:00:00+07:00",
    target: { kind: "scenario", id: "SC-01" },
  },
  {
    id: "as-03",
    classId: "x-bc-1",
    title: "Baca modul Teknik Verifikasi Informasi, Saluran Resmi, dan Keamanan QRIS",
    instruction: "Tandai selesai dibaca setelah mempelajari teknik verifikasi silang.",
    dueAt: "2026-11-22T15:00:00+07:00",
    target: { kind: "material", id: "mat-06" },
  },
];
