import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import {
  Button,
  Callout,
  SelectField,
  SurfaceCard,
  ThemeToggle,
} from "@/components/ui";
import type { ClassGroup, SessionUser, Student } from "@/types";
import { clearPreviewRoleAction, selectPreviewRoleAction } from "./actions";
import {
  GoogleMarkSvg,
  IncomingNotificationStack,
  LoginShieldLogo,
} from "./login-hero-cards";

export function RolePreviewView({
  enabled,
  currentUser,
  previewStudents,
  classGroup,
}: {
  enabled: boolean;
  currentUser: SessionUser | null;
  previewStudents: Student[];
  classGroup: ClassGroup;
}) {
  const defaultStudentId = previewStudents[0]?.id ?? "s-01";
  const activeDashboardHref =
    currentUser?.role === "admin" ? "/admin/dashboard" : "/student/dashboard";

  return (
    <div className="min-h-dvh bg-[#2544FF] text-white lg:bg-canvas lg:text-fg">
      {/* Header Atas Khusus Tampilan Website (Laptop >= 1024px) */}
      <header className="mx-auto hidden w-full max-w-6xl items-center justify-between px-8 pt-6 lg:flex">
        <div className="flex items-center gap-3">
          <LoginShieldLogo lightText={false} />
          <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-semibold text-fg-muted">
            {classGroup.school} · Kelas {classGroup.name}
          </span>
        </div>
        <ThemeToggle />
      </header>

      {/* Tata Letak:
          - Di HP (< lg): 1 kolom penuh vertikal bergaya aplikasi mobile (Hero Biru + Bottom Sheet Putih).
          - Di Website (>= lg): Split-screen 2 kolom proporsional di atas kanvas terang/gelap. */}
      <div className="mx-auto flex min-h-dvh w-full flex-col justify-between lg:min-h-[calc(100dvh-76px)] lg:max-w-6xl lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 lg:px-8 lg:py-8">
        {/* PANGGUNG HERO BIRU ELEKTRIK */}
        <section className="flex flex-1 flex-col justify-between px-5 pt-5 pb-7 sm:px-8 lg:col-span-7 lg:rounded-[32px] lg:bg-[#2544FF] lg:p-10 lg:text-white">
          <div className="flex items-center justify-between lg:hidden">
            <LoginShieldLogo lightText />
            <ThemeToggle tone="onBrand" compact />
          </div>

          <div className="my-6 sm:mx-auto sm:w-full sm:max-w-md lg:my-2 lg:max-w-lg">
            <IncomingNotificationStack />
          </div>

          <div className="sm:mx-auto sm:w-full sm:max-w-md lg:mx-0 lg:mt-6 lg:max-w-xl">
            <h1 className="type-hero text-white">
              Kamu yakin nggak bakal ketipu?
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-white/90 sm:text-base">
              Latihan ngobrol sama penipu fiktif. Aman, nggak ada yang beneran
              dikirim.
            </p>

            {/* Poin pembeda singkat yang hanya muncul di panggung lebar Website */}
            <div className="mt-6 hidden flex-wrap gap-2.5 lg:flex">
              <span className="rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-semibold text-white">
                Balas chat bebas seperti asli
              </span>
              <span className="rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-semibold text-white">
                Simulasi telepon masuk
              </span>
              <span className="rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-semibold text-white">
                Rapor ketelitian detektif
              </span>
            </div>
          </div>
        </section>

        {/* PANEL MASUK (Bottom Sheet melengkung di HP, Kartu Masuk bersih di Website) */}
        <section className="w-full lg:col-span-5">
          <SurfaceCard
            variant="sheet"
            className="mx-auto w-full sm:max-w-md lg:max-w-none"
          >
            <div className="hidden lg:block lg:pb-5">
              <h2 className="font-display text-2xl font-bold text-fg">
                Mulai latihan sekarang
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-fg-muted">
                Masuk dengan akun sekolah untuk membuka kotak masuk latihan chat
                dan telepon.
              </p>
            </div>

            {currentUser && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl bg-brand-soft px-4 py-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-bold text-fg">
                    Sesi aktif: {currentUser.displayName}
                  </p>
                  <Link
                    href={activeDashboardHref}
                    className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                  >
                    <span>Lanjut ke beranda</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <form action={clearPreviewRoleAction}>
                  <button
                    type="submit"
                    className="min-h-9 shrink-0 cursor-pointer rounded-full border border-line bg-surface px-3 py-1 font-semibold text-fg-muted hover:text-fg"
                  >
                    Keluar
                  </button>
                </form>
              </div>
            )}

            {!enabled ? (
              <Callout
                title="Masuk akun Google belum diaktifkan di lingkungan ini"
                tone="warn"
              >
                Hubungi guru pengampu atau aktifkan{" "}
                <code className="font-semibold">ENABLE_ROLE_PREVIEW=true</code>{" "}
                untuk latihan lokal.
              </Callout>
            ) : (
              <>
                {/* Tombol Utama: Masuk dengan akun Google */}
                <form action={selectPreviewRoleAction}>
                  <input type="hidden" name="role" value="student" />
                  <input
                    type="hidden"
                    name="studentId"
                    value={defaultStudentId}
                  />
                  <Button type="submit" variant="navy" size="lg" fullWidth>
                    <GoogleMarkSvg />
                    <span>Masuk dengan akun Google</span>
                  </Button>
                </form>

                <p className="mt-3.5 text-center text-xs font-semibold text-fg">
                  Khusus siswa {classGroup.school}
                </p>

                <p className="mx-auto mt-2 max-w-sm text-center text-[11.5px] leading-relaxed text-fg-muted">
                  Pesan yang kamu ketik dikirim ke penyedia AI untuk membuat
                  balasan penipu. Jangan menulis data pribadi yang asli.
                </p>

                {/* Pemilih Peran Pengembangan (Terlipat rapi agar tampilan tetap bersih) */}
                <details className="group mt-4 border-t border-line pt-3">
                  <summary className="flex min-h-10 cursor-pointer list-none items-center justify-center gap-1.5 rounded-xl text-xs font-semibold text-fg-muted transition-colors hover:text-brand">
                    <span>Mode pengembangan: pilih profil Siswa / Guru</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>

                  <div className="mt-3 space-y-3 rounded-2xl bg-surface-2 p-3.5">
                    <form action={selectPreviewRoleAction} className="space-y-2.5">
                      <input type="hidden" name="role" value="student" />
                      <label
                        htmlFor="studentId"
                        className="block text-xs font-semibold text-fg"
                      >
                        Pilih siswa kelas {classGroup.name}
                      </label>
                      <SelectField
                        id="studentId"
                        name="studentId"
                        defaultValue={defaultStudentId}
                      >
                        {previewStudents.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.fullName} ({student.nis})
                          </option>
                        ))}
                      </SelectField>
                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        fullWidth
                      >
                        <span>Masuk sebagai Siswa</span>
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </form>

                    <form
                      action={selectPreviewRoleAction}
                      className="border-t border-line pt-2.5"
                    >
                      <input type="hidden" name="role" value="admin" />
                      <Button
                        type="submit"
                        variant="secondary"
                        size="md"
                        fullWidth
                      >
                        <span>Masuk sebagai Guru Pengampu</span>
                      </Button>
                    </form>
                  </div>
                </details>
              </>
            )}
          </SurfaceCard>
        </section>
      </div>
    </div>
  );
}
