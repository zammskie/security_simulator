# Implementation Plan — Security Awareness Simulator

Rencana implementasi bertahap. Setiap item hanya dicentang setelah diimplementasikan dan diverifikasi.

---

## Tahap 01 — Fondasi Aplikasi & Design System (Selesai)
- [x] Setup Next.js App Router, TypeScript strict, Tailwind CSS v4, ESLint
- [x] Design system berkarakter `SECURITY` (navy/charcoal `ink-*`, aksen teal `signal-*`, amber, merah bata)
- [x] Layout responsif (`AppShell`: sidebar desktop, icon rail tablet, bottom bar mobile)
- [x] Role preview pengembangan (`/login`) untuk Siswa dan Admin
- [x] Rute dasar Siswa (`/student/*`) dan Admin (`/admin/*`)

---

## Tahap 02 — Penyelarasan Master Blueprint, Arsitektur 8 Skenario & Pengalaman Belajar Siswa (Selesai)
- [x] Pembaruan `docs/MASTER_BLUEPRINT.md`, `docs/SCENARIO_SPECIFICATION.md`, `docs/SCENARIO_DATA_STRUCTURE.md`, `docs/SCENARIO_STATUS.md`
- [x] Registri terpusat 8 paket skenario (`SC-01` s.d. `SC-08`)
- [x] Katalog & halaman detail skenario siswa (`/student/scenarios` & `/student/scenarios/[scenarioId]`)
- [x] Katalog & pembaca artikel 6 kategori materi (`/student/materials` & `/student/materials/[materialId]`) dengan fitur *Tandai Selesai Dibaca*
- [x] Integrasi Dashboard Siswa (`/student/dashboard`) & Fondasi Progres Siswa (`/student/progress`)

---

## Tahap 03 — Universal Simulator Engine & Conversation Runtime (Selesai)

### 3.1 Kontrak & Arsitektur Mesin Universal
- [x] `src/features/simulator/contracts/engine-contracts.ts` & `event-contracts.ts`
- [x] `src/features/simulator/engine/intent-classifier.ts` (12 kategori intent, normalisasi bahasa Indonesia, penanganan negasi & input ambigu)
- [x] `src/features/simulator/engine/response-engine.ts` (pemilihan respons adaptif anti-repetisi & fallback aman)
- [x] `src/features/simulator/engine/branching-engine.ts` (validasi keutuhan grafik, pencegahan *dead-end* & *infinite loop*, transisi bersyarat & fallback)
- [x] `src/features/simulator/engine/state-machine.ts` (pelacakan state sesi, riwayat pesan, flag, izin historis `PARTIAL_COMPROMISE`, penolakan mutasi pasca-selesai)
- [x] `src/features/simulator/engine/event-manager.ts` (log event *append-only* untuk 12 tipe event)
- [x] `src/features/simulator/engine/conversation-engine.ts` (orkestrator putaran percakapan)
- [x] `src/features/simulator/runtime/session-manager.ts` & `simulator-runtime.ts`

### 3.2 Paket Skenario Validasi `SC-01`
- [x] `src/features/simulator/scenarios/SC-01/intent-rules.ts`
- [x] `src/features/simulator/scenarios/SC-01/conversation.ts` (7 tahap naratif terencana)
- [x] `src/features/simulator/scenarios/SC-01/transition-rules.ts` (termasuk eskalasi Voice Call saat siswa curiga)
- [x] `src/features/simulator/scenarios/SC-01/scenario.config.ts`

### 3.3 Antarmuka Pengguna Ruang Simulasi & Pengujian
- [x] Ruang simulasi percakapan interaktif (`ConversationSimulatorWorkspace`, `/student/scenarios/[slug]/simulate`, dan integrasi pada `/student/scenarios/SC-01`)
- [x] 20 unit test otomatis pada `src/features/simulator/__tests__/engine.test.ts` (`npm test` lulus 100%)
- [x] Dokumentasi `docs/UNIVERSAL_SIMULATOR_ENGINE.md`, `docs/CONVERSATION_FLOW.md`, dan `docs/ENGINE_TESTING.md`
- [x] `npm run lint`, `npm run typecheck`, dan `npm run build` lulus tanpa error

---

## Tahap 04 — Modul Interaktif Evidence Inspector, Voice Call UI, Consequence & Debriefing UI (Berikutnya)
- Panel klik Evidence Inspector interaktif terintegrasi dengan runtime sesi
- Antarmuka Voice Call Simulator & APK Permission Sandbox interaktif
- Layar Debriefing akhir & evaluasi Coach Note komprehensif
- Integrasi persistensi Supabase PostgreSQL & autentikasi
