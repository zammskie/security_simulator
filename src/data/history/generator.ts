import type { InteractionEvent, MaterialRead, Scenario, ScenarioEnding, SimulationAttempt } from "../../types";
import { MOCK_NOW } from "../clock";
import { MATERIALS } from "../materials";
import { STUDENTS } from "../roster";
import { SCENARIOS } from "../scenarios";

/**
 * Generator deterministik untuk data contoh kelas X BC 1.
 * Hanya menghasilkan sesi contoh pada skenario yang sudah berstatus BLUEPRINT_READY (`SC-01`).
 */

const MINUTE = 60_000;
const DAY = 86_400_000;
const TERM_START = Date.parse("2026-10-19T07:30:00+07:00");
const NOW_MS = Date.parse(MOCK_NOW);

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rand = () => number;

const between = (rand: Rand, min: number, max: number) => min + Math.floor(rand() * (max - min + 1));

function schoolTime(schoolDay: number, rand: Rand): number {
  const week = Math.floor(schoolDay / 5);
  const weekday = schoolDay % 5;
  return TERM_START + (week * 7 + weekday) * DAY + between(rand, 0, 420) * MINUTE;
}

const toIso = (ms: number) => new Date(ms).toISOString();

function pickEnding(scenario: Scenario, rand: Rand, skill: number): ScenarioEnding {
  const factor = {
    aman: 0.6 + skill,
    kompromi_parsial: 1,
    berisiko: 0.9,
    terkompromi: 1.4 - skill,
  } as const;
  const weighted = scenario.endings.map((ending) => ({
    ending,
    w: ending.mockWeight * factor[ending.outcome],
  }));
  const total = weighted.reduce((sum, item) => sum + item.w, 0);
  let roll = rand() * total;
  for (const item of weighted) {
    roll -= item.w;
    if (roll <= 0) return item.ending;
  }
  return scenario.endings[0]!;
}

function evidenceCount(outcome: ScenarioEnding["outcome"], total: number, rand: Rand): number {
  if (outcome === "aman") return between(rand, Math.min(2, total), total);
  if (outcome === "kompromi_parsial" || outcome === "berisiko") {
    return between(rand, 0, Math.min(2, total));
  }
  return between(rand, 0, 1);
}

function buildAttempt(
  studentId: string,
  scenario: Scenario,
  startMs: number,
  seq: number,
  rand: Rand,
  kind: { status: "selesai"; ending: ScenarioEnding } | { status: "berjalan" | "ditinggalkan" },
): SimulationAttempt {
  const events: InteractionEvent[] = [];
  let cursor = startMs;
  const push = (type: InteractionEvent["type"], label: string) => {
    events.push({ id: `e${events.length + 1}`, at: toIso(cursor), type, label });
    cursor += between(rand, 2, 4) * MINUTE;
  };

  push("session_started", "Memulai simulasi");
  const inspected =
    kind.status === "selesai"
      ? evidenceCount(kind.ending.outcome, scenario.evidence.length, rand)
      : between(rand, 0, 1);
  scenario.evidence
    .slice(0, inspected)
    .forEach((item) => push("evidence_inspected", `Memeriksa bukti: ${item.label}`));

  const base = {
    id: `a-${studentId}-${seq}`,
    studentId,
    scenarioId: scenario.id,
    startedAt: toIso(startMs),
    messageCount: between(rand, 7, 18),
    evidenceInspected: inspected,
  };

  if (kind.status === "selesai") {
    kind.ending.keyEvents.forEach((event) => push(event.type, event.label));
    push("session_completed", "Simulasi selesai");
    return {
      ...base,
      status: "selesai",
      endedAt: events.at(-1)!.at,
      currentStage: between(rand, 2, scenario.stages.length),
      endingId: kind.ending.id,
      historicalPermissionsGranted:
        kind.ending.classification === "PARTIAL_COMPROMISE"
          ? ["SMS_ACCESS"]
          : kind.ending.classification === "COMPROMISED"
            ? ["SMS_ACCESS", "NOTIFICATION_ACCESS", "ACCESSIBILITY_ACCESS"]
            : [],
      events,
    };
  }
  const stage = between(rand, 1, 2);
  if (kind.status === "ditinggalkan") {
    push("session_abandoned", `Meninggalkan simulasi pada tahap ${stage}`);
  }
  return {
    ...base,
    status: kind.status,
    currentStage: stage,
    historicalPermissionsGranted: [],
    events,
  };
}

function generateForStudent(studentId: string, index: number) {
  const rand = mulberry32(7919 + index * 104729);
  const readyScenarios = SCENARIOS.filter((s) => s.developmentStatus !== "PLANNED");
  const engagement = rand();
  const skill = rand();

  const attempts: SimulationAttempt[] = [];
  let day = between(rand, 3, 12);
  let seq = 1;

  for (const scenario of readyScenarios) {
    if (engagement > 0.22) {
      const start = Math.min(schoolTime(day, rand), NOW_MS - 2 * DAY);
      const ending = pickEnding(scenario, rand, skill);
      attempts.push(
        buildAttempt(studentId, scenario, start, seq++, rand, { status: "selesai", ending }),
      );
      day += between(rand, 1, 3);
    } else if (engagement > 0.1) {
      const start = Math.min(schoolTime(day, rand), NOW_MS - 4 * 60 * MINUTE);
      attempts.push(buildAttempt(studentId, scenario, start, seq++, rand, { status: "berjalan" }));
    }
  }

  const publishedMaterials = MATERIALS.filter((m) => m.status === "published");
  const readCount = between(rand, 1, publishedMaterials.length);
  const reads: MaterialRead[] = publishedMaterials.slice(0, readCount).map((material, i) => ({
    studentId,
    materialId: material.id,
    readAt: toIso(Math.min(schoolTime(i * 2, rand) + 8 * 60 * MINUTE, NOW_MS - 12 * 60 * MINUTE)),
  }));

  return { attempts, reads };
}

const generated = STUDENTS.slice(1).map((student, i) => generateForStudent(student.id, i + 1));

export const GENERATED_ATTEMPTS: SimulationAttempt[] = generated.flatMap((g) => g.attempts);
export const GENERATED_MATERIAL_READS: MaterialRead[] = generated.flatMap((g) => g.reads);
