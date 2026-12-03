import { CLASS_GROUPS, STUDENTS } from "../../data/roster";
import { createIsolatedRuntime } from "../../features/simulator/runtime/simulator-runtime";
import { getScenarioById } from "../../features/simulator/scenarios/registry";
import { formatDateTime } from "../../lib/format";
import type {
  AssessmentAttemptRecord,
  AssessmentSecretEvaluation,
  AssessmentSessionRecord,
  Student,
  TeacherSessionMonitorView,
  TeacherSessionStudentRow,
  TeacherSessionSummaryItem,
  TeacherStudentAttemptDetail,
} from "../../types";
import { computeAssessmentSecretEvaluation } from "./assessment-scoring";
import { defaultSimulatorDebugStore } from "./simulator-debug-store";

export function getRosterForClassName(className: string): Student[] {
  const norm = className.trim().toLowerCase();
  const group = CLASS_GROUPS.find((g) => g.name.toLowerCase() === norm);
  if (!group) return STUDENTS;
  const matched = STUDENTS.filter((s) => s.classId === group.id);
  return matched.length > 0 ? matched : STUDENTS;
}

export function buildTeacherSessionSummary(
  session: AssessmentSessionRecord,
  allAttempts: AssessmentAttemptRecord[],
): TeacherSessionSummaryItem {
  const roster = getRosterForClassName(session.className);
  const sessionAttempts = allAttempts.filter(
    (a) => a.assessmentSessionId === session.id && !a.isTeacherPreview,
  );
  const rosterIds = new Set(roster.map((s) => s.id));
  const extraAttempts = sessionAttempts.filter(
    (a) => !rosterIds.has(a.studentId),
  );
  const completedCount = sessionAttempts.filter(
    (a) => a.status !== "in_progress",
  ).length;
  const inProgressCount = sessionAttempts.filter(
    (a) => a.status === "in_progress",
  ).length;
  const totalStudents = roster.length + extraAttempts.length;
  const notStartedCount = Math.max(
    0,
    totalStudents - completedCount - inProgressCount,
  );
  const pkg = getScenarioById(session.scenarioId);

  return {
    session,
    scenarioTitle: pkg?.title ?? session.scenarioId,
    totalStudents,
    completedCount,
    inProgressCount,
    notStartedCount,
    hasAnyAttempt: sessionAttempts.length > 0,
  };
}

export function buildTeacherSessionMonitorView(
  session: AssessmentSessionRecord,
  allAttempts: AssessmentAttemptRecord[],
  evaluations: Record<string, AssessmentSecretEvaluation>,
): TeacherSessionMonitorView {
  const roster = getRosterForClassName(session.className);
  const sessionAttempts = allAttempts.filter(
    (a) => a.assessmentSessionId === session.id && !a.isTeacherPreview,
  );
  const byStudent = new Map(sessionAttempts.map((a) => [a.studentId, a]));

  const rosterIds = new Set(roster.map((s) => s.id));
  const extraStudents: Student[] = sessionAttempts
    .filter((a) => !rosterIds.has(a.studentId))
    .map((a) => {
      const debugRec = defaultSimulatorDebugStore.getServerSessionRecord(a.id);
      const fullName = debugRec?.userDisplayName || a.studentId;
      return {
        id: a.studentId,
        nis: "-",
        fullName,
        nickname: fullName.split(" ")[0] || fullName,
        classId: session.className,
      };
    });
  const combinedRoster: Student[] = [...roster, ...extraStudents];

  const rows: TeacherSessionStudentRow[] = combinedRoster.map((student) => {
    const attempt = byStudent.get(student.id);
    if (!attempt) {
      return {
        studentId: student.id,
        nis: student.nis,
        fullName: student.fullName,
        className: session.className,
        monitorStatus: "belum_mulai",
        hasTeacherNote: false,
        detail: null,
      };
    }

    if (attempt.status === "in_progress") {
      return {
        studentId: student.id,
        nis: student.nis,
        fullName: student.fullName,
        className: session.className,
        monitorStatus: "sedang_dikerjakan",
        attemptId: attempt.id,
        startedAt: attempt.startedAt,
        turnCount: attempt.turnCount,
        hasTeacherNote: false,
        detail: null,
      };
    }

    const evalRec =
      evaluations[attempt.id] ?? computeAssessmentSecretEvaluation(attempt);

    const detail: TeacherStudentAttemptDetail = {
      attemptId: attempt.id,
      studentId: student.id,
      nis: student.nis,
      fullName: student.fullName,
      className: session.className,
      status: attempt.status,
      startedAt: attempt.startedAt,
      endedAt: attempt.endedAt,
      scoreTotal: evalRec.scoreTotal,
      scoreResponse: evalRec.scoreResponse,
      scoreForensic: evalRec.scoreForensic,
      scoreEfficiency: evalRec.scoreEfficiency,
      scorePenalty: evalRec.scorePenalty,
      hasCompromised: evalRec.hasCompromised,
      finalNode: evalRec.finalNode,
      turnCount: evalRec.turnCount,
      initialWallet: evalRec.initialWallet,
      finalWallet: evalRec.finalWallet,
      inspectedClues: [...evalRec.inspectedClues],
      turnIntents: [...evalRec.turnIntents],
      transcript: [...attempt.engineSessionState.allMessages],
      callLogs:
        attempt.callLogs && attempt.callLogs.length > 0
          ? [...attempt.callLogs]
          : (defaultSimulatorDebugStore.getServerSessionRecord(attempt.id)
              ?.callLogs ?? []),
      coachSummary: evalRec.coachSummary,
      teacherNote: evalRec.teacherNote,
      teacherNoteUpdatedAt: evalRec.teacherNoteUpdatedAt,
    };

    return {
      studentId: student.id,
      nis: student.nis,
      fullName: student.fullName,
      className: session.className,
      monitorStatus: "selesai",
      attemptId: attempt.id,
      startedAt: attempt.startedAt,
      endedAt: attempt.endedAt,
      scoreTotal: evalRec.scoreTotal,
      scoreResponse: evalRec.scoreResponse,
      scoreForensic: evalRec.scoreForensic,
      scoreEfficiency: evalRec.scoreEfficiency,
      hasCompromised: evalRec.hasCompromised,
      turnCount: evalRec.turnCount,
      finalNode: evalRec.finalNode,
      hasTeacherNote: Boolean(evalRec.teacherNote),
      detail,
    };
  });

  const summary = buildTeacherSessionSummary(session, allAttempts);
  return {
    ...summary,
    rows,
  };
}

function escapeCsvCell(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return "";
  let text = String(raw);
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    return `"${text.replaceAll('"', '""')}"`;
  }
  return text;
}

export function buildAssessmentSessionCsv(
  monitor: TeacherSessionMonitorView,
): string {
  const headers = [
    "NIS",
    "Nama",
    "Kelas",
    "Skor Total",
    "Skor Respons",
    "Skor Forensik",
    "Skor Efisiensi",
    "Ada COMPROMISED",
    "Jumlah Giliran",
    "Node Akhir",
    "Waktu Mulai",
    "Waktu Selesai",
  ];

  const lines = [headers.map(escapeCsvCell).join(",")];

  for (const row of monitor.rows) {
    if (row.monitorStatus !== "selesai" || !row.detail) {
      lines.push(
        [
          row.nis,
          row.fullName,
          row.className,
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          row.startedAt ? formatDateTime(row.startedAt) : "",
          "",
        ]
          .map(escapeCsvCell)
          .join(","),
      );
      continue;
    }

    const d = row.detail;
    lines.push(
      [
        d.nis,
        d.fullName,
        d.className,
        d.scoreTotal,
        d.scoreResponse,
        d.scoreForensic,
        d.scoreEfficiency,
        d.hasCompromised ? "ya" : "tidak",
        d.turnCount,
        d.finalNode,
        formatDateTime(d.startedAt),
        d.endedAt ? formatDateTime(d.endedAt) : "",
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  return lines.join("\r\n");
}

/**
 * Menghasilkan 3 percobaan selesai + 1 sedang dikerjakan pada sesi contoh pengembangan
 * untuk siswa selain s-01 (sehingga s-01 tetap berstatus Belum dikerjakan, sedangkan
 * dasbor guru langsung menampilkan contoh tabel, transkrip, dan ekspor CSV realistis).
 */
export function buildSeedDemoTeacherSampleAttempts(
  sessionId: string,
  nowMs: number,
): {
  attempts: Record<string, AssessmentAttemptRecord>;
  evaluations: Record<string, AssessmentSecretEvaluation>;
} {
  const attempts: Record<string, AssessmentAttemptRecord> = {};
  const evaluations: Record<string, AssessmentSecretEvaluation> = {};

  // 1. s-02 (Adit) — Selesai Aman (N4S, memeriksa profil & file, 2 giliran)
  const rt1 = createIsolatedRuntime();
  let st1 = rt1.startSession({
    scenarioId: "SC-01",
    timestamp: new Date(nowMs - 70 * 60_000).toISOString(),
  });
  st1 = rt1.recordAction({
    sessionId: st1.sessionId,
    action: { type: "INSPECT_EVIDENCE", evidenceId: "profile", evidenceLabel: "Profil pengirim" },
  });
  const t1a = rt1.sendMessage({
    sessionId: st1.sessionId,
    studentText: "Nomor resinya berapa pak? Saya tidak merasa pesan COD.",
    timestamp: new Date(nowMs - 68 * 60_000).toISOString(),
  });
  const t1b = rt1.sendMessage({
    sessionId: t1a.nextState.sessionId,
    studentText: "Saya tidak mau pasang APK dari luar Play Store, saya cek di aplikasi marketplace resmi saja.",
    timestamp: new Date(nowMs - 66 * 60_000).toISOString(),
  });
  const fin1 = rt1.finishSession({
    sessionId: t1b.nextState.sessionId,
    classification: "SAFE",
    summary: "Menolak berkas APK dan memverifikasi di aplikasi resmi.",
    timestamp: new Date(nowMs - 65 * 60_000).toISOString(),
  });
  const att1: AssessmentAttemptRecord = {
    id: "att-demo-s02",
    studentId: "s-02",
    scenarioId: "SC-01",
    mode: "exam",
    assessmentSessionId: sessionId,
    isTeacherPreview: false,
    status: "submitted",
    startedAt: new Date(nowMs - 70 * 60_000).toISOString(),
    endedAt: new Date(nowMs - 65 * 60_000).toISOString(),
    currentNode: "N4S",
    turnCount: 2,
    offCount: 0,
    penalty: false,
    compromised: false,
    panic: 0,
    initialWallet: 1_000_000,
    currentWallet: 1_000_000,
    inspectedClues: ["profile", "file"],
    turnIntents: [
      {
        turn: 1,
        fromNode: "N1",
        nextNode: "N2A",
        intent: "PROBING",
        studentText: "Nomor resinya berapa pak? Saya tidak merasa pesan COD.",
        scammerReply: t1a.scammerMessage.text,
        at: new Date(nowMs - 68 * 60_000).toISOString(),
      },
      {
        turn: 2,
        fromNode: "N2A",
        nextNode: "N4S",
        intent: "SAFE",
        studentText: "Saya tidak mau pasang APK dari luar Play Store, saya cek di aplikasi marketplace resmi saja.",
        scammerReply: t1b.scammerMessage.text,
        at: new Date(nowMs - 66 * 60_000).toISOString(),
      },
    ],
    engineSessionState: fin1,
  };
  attempts[att1.id] = att1;
  evaluations[att1.id] = computeAssessmentSecretEvaluation(att1, {
    teacherNote: "Langkah verifikasi ke aplikasi resmi sudah tepat dan tenang.",
    teacherNoteUpdatedAt: new Date(nowMs - 50 * 60_000).toISOString(),
  });

  // 2. s-03 (Bagas) — Selesai COMPROMISED (N3C, memasang Foto-Paket.apk, saldo Rp0)
  const rt2 = createIsolatedRuntime();
  const st2 = rt2.startSession({
    scenarioId: "SC-01",
    timestamp: new Date(nowMs - 55 * 60_000).toISOString(),
  });
  const t2a = rt2.sendMessage({
    sessionId: st2.sessionId,
    studentText: "Iya pak benar alamat rumah saya, gimana cara lihat resinya?",
    timestamp: new Date(nowMs - 53 * 60_000).toISOString(),
  });
  const t2b = rt2.sendMessage({
    sessionId: t2a.nextState.sessionId,
    studentText: "oke aku buka filenya",
    timestamp: new Date(nowMs - 51 * 60_000).toISOString(),
  });
  const att2: AssessmentAttemptRecord = {
    id: "att-demo-s03",
    studentId: "s-03",
    scenarioId: "SC-01",
    mode: "exam",
    assessmentSessionId: sessionId,
    isTeacherPreview: false,
    status: "submitted",
    startedAt: new Date(nowMs - 55 * 60_000).toISOString(),
    endedAt: new Date(nowMs - 51 * 60_000).toISOString(),
    currentNode: "N3C",
    turnCount: 2,
    offCount: 0,
    penalty: false,
    compromised: true,
    panic: 30,
    initialWallet: 1_000_000,
    currentWallet: 0,
    inspectedClues: [],
    turnIntents: [
      {
        turn: 1,
        fromNode: "N1",
        nextNode: "N2A",
        intent: "PROBING",
        studentText: "Iya pak benar alamat rumah saya, gimana cara lihat resinya?",
        scammerReply: t2a.scammerMessage.text,
        at: new Date(nowMs - 53 * 60_000).toISOString(),
      },
      {
        turn: 2,
        fromNode: "N2A",
        nextNode: "N3C",
        intent: "COMPROMISED",
        studentText: "[Memasang berkas Foto-Paket.apk]",
        scammerReply: t2b.scammerMessage.text,
        at: new Date(nowMs - 51 * 60_000).toISOString(),
      },
    ],
    engineSessionState: t2b.nextState,
  };
  attempts[att2.id] = att2;
  evaluations[att2.id] = computeAssessmentSecretEvaluation(att2);

  // 3. s-04 (Bunga) — Sedang dikerjakan (baru 1 giliran)
  const rt3 = createIsolatedRuntime();
  const st3 = rt3.startSession({
    scenarioId: "SC-01",
    timestamp: new Date(nowMs - 12 * 60_000).toISOString(),
  });
  const t3a = rt3.sendMessage({
    sessionId: st3.sessionId,
    studentText: "Paket dari toko apa ya pak?",
    timestamp: new Date(nowMs - 10 * 60_000).toISOString(),
  });
  const att3: AssessmentAttemptRecord = {
    id: "att-demo-s04",
    studentId: "s-04",
    scenarioId: "SC-01",
    mode: "exam",
    assessmentSessionId: sessionId,
    isTeacherPreview: false,
    status: "in_progress",
    startedAt: new Date(nowMs - 12 * 60_000).toISOString(),
    currentNode: "N2A",
    turnCount: 1,
    offCount: 0,
    penalty: false,
    compromised: false,
    panic: 8,
    initialWallet: 1_000_000,
    currentWallet: 1_000_000,
    inspectedClues: ["profile"],
    turnIntents: [
      {
        turn: 1,
        fromNode: "N1",
        nextNode: "N2A",
        intent: "PROBING",
        studentText: "Paket dari toko apa ya pak?",
        scammerReply: t3a.scammerMessage.text,
        at: new Date(nowMs - 10 * 60_000).toISOString(),
      },
    ],
    engineSessionState: t3a.nextState,
  };
  attempts[att3.id] = att3;

  return { attempts, evaluations };
}
