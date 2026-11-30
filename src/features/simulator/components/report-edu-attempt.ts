import type { SimulatorSessionState } from "../contracts/engine-contracts";

export interface EduAttemptReportPayload {
  sessionId: string;
  scenarioId: string;
  status: "in_progress" | "completed" | "abandoned";
  turnCount: number;
  evidenceInspected: number;
  outcome?: "aman" | "terjebak";
  startedAt?: string;
  coachNotes?: string[];
}

/** Menyusun laporan ringkas dari state sesi. Mengembalikan null bila status belum dikenali. */
export function buildEduAttemptReport(
  session: SimulatorSessionState,
): EduAttemptReportPayload | null {
  let status: EduAttemptReportPayload["status"];
  if (session.status === "IN_PROGRESS") status = "in_progress";
  else if (session.status === "COMPLETED") status = "completed";
  else if (session.status === "ABANDONED") status = "abandoned";
  else return null;

  return {
    sessionId: session.sessionId,
    scenarioId: session.scenarioId,
    status,
    turnCount: session.studentMessages.length,
    evidenceInspected: Math.min(
      10,
      new Set(session.evidenceInspectionHistory).size,
    ),
    outcome:
      status === "completed"
        ? session.endingStatus?.classification === "COMPROMISED"
          ? "terjebak"
          : "aman"
        : undefined,
    startedAt: session.allMessages[0]?.timestamp,
  };
}

/** Kirim laporan tanpa menunggu; kegagalan jaringan tidak mengganggu simulasi. */
export function reportEduAttempt(payload: EduAttemptReportPayload): void {
  void fetch("/api/simulation/edu-attempts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => undefined);
}
