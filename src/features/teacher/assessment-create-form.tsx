"use client";

import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Circle,
  Clock,
  Eye,
} from "lucide-react";
import {
  Button,
  PageHeader,
  SelectField,
  SurfaceCard,
  TextInput,
} from "../../components/ui";
import { TEACHER_ASSESSMENT_BRIEFING_STATEMENT } from "../assessments/student-assessment-workspace";
import { formatDeadlineDotClock } from "../assessments/student-teacher-tasks-section";
import type { AssessmentSessionLabel, ScenarioId } from "../../types";

export interface ActiveScenarioOption {
  id: ScenarioId;
  code: ScenarioId;
  teacherTitle: string;
  neutralStudentTitle: string;
}

const LABEL_OPTIONS: { value: "" | AssessmentSessionLabel; text: string }[] = [
  { value: "", text: "Tanpa label" },
  { value: "pretest", text: "Pretest" },
  { value: "posttest", text: "Posttest" },
  { value: "latihan nilai", text: "Latihan nilai" },
];

const LABEL_BADGE_TEXT: Record<AssessmentSessionLabel, string> = {
  pretest: "Pretest",
  posttest: "Posttest",
  "latihan nilai": "Latihan nilai",
};

export function AssessmentCreateForm({
  activeScenarios,
  defaultOpensLocal,
  defaultClosesLocal,
  onNavigateSession,
}: {
  activeScenarios: ActiveScenarioOption[];
  defaultOpensLocal: string;
  defaultClosesLocal: string;
  onNavigateSession?: (sessionId: string) => void;
}) {
  const [title, setTitle] = useState("Evaluasi Tanggap Pesan Masuk");
  const [scenarioId, setScenarioId] = useState<ScenarioId>(
    activeScenarios[0]?.id ?? "SC-01",
  );
  const [className, setClassName] = useState("X BC 1");
  const [opensAtLocal, setOpensAtLocal] = useState(defaultOpensLocal);
  const [closesAtLocal, setClosesAtLocal] = useState(defaultClosesLocal);
  const [label, setLabel] = useState<"" | AssessmentSessionLabel>("pretest");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedScenario =
    activeScenarios.find((s) => s.id === scenarioId) ?? activeScenarios[0];

  const previewDeadline = (() => {
    const parsed = Date.parse(closesAtLocal);
    if (Number.isNaN(parsed)) return "Ditutup --.--";
    return `Ditutup ${formatDeadlineDotClock(new Date(parsed).toISOString())}`;
  })();

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      const res = await fetch("/api/teacher/assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          scenarioId,
          className,
          opensAt: new Date(opensAtLocal).toISOString(),
          closesAt: new Date(closesAtLocal).toISOString(),
          label: label || null,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        session?: { id: string };
      };
      if (!res.ok || !data.ok || !data.session) {
        setErrorMessage(data.error ?? "Gagal membuka sesi asesmen.");
        setIsSubmitting(false);
        return;
      }
      if (onNavigateSession) {
        onNavigateSession(data.session.id);
      }
    } catch {
      setErrorMessage("Koneksi ke server terputus. Coba tekan Buka sesi kembali.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        backHref="/teacher"
        backLabel="Kembali ke Daftar Sesi"
        title="Buat Sesi Asesmen Baru"
        description="Buka sesi satu kali pengerjaan tanpa petunjuk untuk kelas Anda. Hasil dikunci hingga Anda merilisnya."
      />

      <div className="grid items-start gap-6 lg:grid-cols-12">
        {/* Form Pembuatan Sesi */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          data-assessment-create-form="true"
          className="lg:col-span-7"
        >
          <SurfaceCard className="space-y-4 p-5 sm:p-6">
            <div>
              <label
                htmlFor="session-title-input"
                className="block text-xs font-bold text-fg"
              >
                Judul sesi asesmen
              </label>
              <TextInput
                id="session-title-input"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Posttest Keamanan Pesan Masuk"
                className="mt-1.5"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="session-scenario-select"
                  className="block text-xs font-bold text-fg"
                >
                  Skenario aktif
                </label>
                <SelectField
                  id="session-scenario-select"
                  value={scenarioId}
                  onChange={(e) => setScenarioId(e.target.value as ScenarioId)}
                  className="mt-1.5"
                >
                  {activeScenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.code} · {sc.teacherTitle}
                    </option>
                  ))}
                </SelectField>
              </div>

              <div>
                <label
                  htmlFor="session-class-input"
                  className="block text-xs font-bold text-fg"
                >
                  Kelas sasaran
                </label>
                <TextInput
                  id="session-class-input"
                  required
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="session-opens-input"
                  className="block text-xs font-bold text-fg"
                >
                  Waktu buka
                </label>
                <TextInput
                  id="session-opens-input"
                  type="datetime-local"
                  required
                  value={opensAtLocal}
                  onChange={(e) => setOpensAtLocal(e.target.value)}
                  className="num-tabular mt-1.5"
                />
              </div>

              <div>
                <label
                  htmlFor="session-closes-input"
                  className="block text-xs font-bold text-fg"
                >
                  Waktu tutup
                </label>
                <TextInput
                  id="session-closes-input"
                  type="datetime-local"
                  required
                  value={closesAtLocal}
                  onChange={(e) => setClosesAtLocal(e.target.value)}
                  className="num-tabular mt-1.5"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="session-label-select"
                className="block text-xs font-bold text-fg"
              >
                Label sesi (opsional)
              </label>
              <SelectField
                id="session-label-select"
                value={label}
                onChange={(e) =>
                  setLabel(e.target.value as "" | AssessmentSessionLabel)
                }
                className="mt-1.5"
              >
                {LABEL_OPTIONS.map((opt) => (
                  <option key={opt.value || "none"} value={opt.value}>
                    {opt.text}
                  </option>
                ))}
              </SelectField>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-danger-fg/35 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-fg"
              >
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="border-t border-line pt-4">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={isSubmitting || title.trim().length === 0}
                data-submit-open-session="true"
                className="min-h-12"
              >
                <span>{isSubmitting ? "Membuka sesi..." : "Buka sesi"}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </SurfaceCard>
        </form>

        {/* Pratinjau Teks yang Akan Dilihat Siswa */}
        <aside
          data-student-preview-panel="true"
          className="space-y-4 lg:col-span-5"
        >
          <SurfaceCard variant="subtle" className="space-y-3.5 p-5">
            <div className="flex items-center gap-2 text-xs font-bold text-brand">
              <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Pratinjau Tampilan di Layar Siswa ({className || "X BC 1"})</span>
            </div>

            {/* Pratinjau Kartu "Tugas dari guru" */}
            <div className="rounded-2xl border-2 border-[#0E1330]/15 bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {label && (
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-warn-fg">
                      {LABEL_BADGE_TEXT[label]}
                    </span>
                  )}
                  <span className="rounded-md border border-line bg-canvas px-2 py-0.5 text-xs font-medium text-fg-muted">
                    {selectedScenario?.neutralStudentTitle ?? "Pesan dari kurir"}
                  </span>
                </div>

                <span className="num-tabular inline-flex items-center gap-1 text-xs font-semibold text-warn-fg">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{previewDeadline}</span>
                </span>
              </div>

              <p className="type-h2 mt-3 text-fg">
                {title.trim() || "Judul sesi asesmen"}
              </p>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
                  <Circle className="h-3.5 w-3.5 text-fg-subtle" aria-hidden="true" />
                  <span>Belum dikerjakan</span>
                </span>
                <span className="inline-flex min-h-9 items-center gap-1 rounded-xl bg-brand px-3.5 py-1.5 text-xs font-semibold text-brand-ink">
                  <span>Mulai</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
            </div>

            {/* Pratinjau Pernyataan Kartu Pengantar */}
            <div className="rounded-xl border border-line bg-surface p-3.5 text-xs leading-relaxed text-fg-muted">
              <p className="font-bold text-fg">
                Teks pada Kartu Pengantar sebelum siswa menekan Mulai:
              </p>
              <p className="mt-1">{TEACHER_ASSESSMENT_BRIEFING_STATEMENT}</p>
            </div>
          </SurfaceCard>
        </aside>
      </div>
    </div>
  );
}

export function AssessmentCreateFormWithRouter(
  props: Omit<
    Parameters<typeof AssessmentCreateForm>[0],
    "onNavigateSession"
  >,
) {
  const router = useRouter();
  return (
    <AssessmentCreateForm
      {...props}
      onNavigateSession={(sessionId) =>
        router.push(`/teacher/assessments/${sessionId}`)
      }
    />
  );
}
