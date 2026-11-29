# GAP REPORT — Audit Aplikasi vs BRIEF, PRD, dan Prototipe Akhir

Tanggal audit: 23 November 2026 · Jenis: audit baca-saja (tidak ada kode yang diubah).

## Cakupan dan keterbatasan

- Dibaca: `docs/reference/BRIEF.md`, `docs/reference/prototipe-simulator-akhir.html` (seluruh skrip: `NODES`, `classify`, `buildPrompt`, `aiTurn`, `turn`, `act`, `answer`, `score`, `rapor`, halaman siswa dan guru), `docs/reference/prototipe-sempro.html` (sekadar pembanding), dan kode `src/`, `supabase/`, `.env.example`, `package.json`.
- **`docs/reference/PRD.pdf` dan `bab3-skripsi.docx` tidak ada di repositori.** Semua rujukan PRD di laporan ini diambil dari BRIEF dan dari komentar di prototipe yang menyebut "pola mengikuti PRD". Bagian 6 PRD (skema DB) dan bagian 7 (rubrik skor) belum bisa dicek langsung.
- **Uji alur prototipe di browser terblokir**: subagen browser tidak bisa tersambung ke Chrome (`DevToolsActivePort` tidak ada, remote debugging belum aktif). Alur siswa (Edukasi, Asesmen) dan guru diaudit dari kode sumber HTML. Uji lebar 390px untuk aplikasi juga belum bisa dilakukan secara visual.
- Perilaku penipu di aplikasi diuji langsung lewat runtime hasil kompilasi tes (`.next/test-dist/.../simulator-runtime.js`) dengan 10 kalimat contoh. Tidak ada `AI_API_KEY`, jadi semua balasan berasal dari jalur fallback berbasis aturan.

## Ringkasan

Aplikasi saat ini dibangun mengikuti `docs/MASTER_BLUEPRINT.md` dan rangkaian permintaan Stage 01–03, bukan mengikuti BRIEF. Hasilnya, arsitekturnya sangat berbeda dari acuan:

| Aspek | BRIEF / prototipe akhir | Aplikasi sekarang |
|---|---|---|
| Klasifikasi niat | 4 kategori: SAFE, PROBING, COMPROMISED, OUT_OF_BOUNDS | 14 intent + 20-an discourse act + 13 conversational act + 15 sub-topik + 12 strategi |
| Siapa yang mengklasifikasi | AI, dalam SATU panggilan bersama balasan | Regex di `intent-classifier.ts` dan `conversation-context.ts`, dijalankan SEBELUM AI |
| Alur | 6 node (N1, N2A, N2B, N3C, N4S, N4W), batas 6 putaran | 7 tahap naratif, `maxTurnsBeforeResolution: 50` |
| Output AI | `intent_category, confidence_score, detected_vulnerability, panic_delta, scammer_reply, coach_feedback` (zod) | `message, followUpMessage, detectedIntent, studentAttitude, dialogueStrategy, currentTopic, proposedStage, introducedFacts, proposedEvents` (validasi manual) |
| State sesi | Di server | Disimpan di browser lalu dikirim utuh ke server tiap giliran |
| Skor, Panic Meter, saldo, poin detektif, rapor | Ada | Tidak ada |
| Mode Edukasi / Asesmen | Ada | Tidak ada |
| Blokir / Laporkan, telepon masuk 20 detik | Ada | Tidak ada |
| Supabase (Auth Google, RLS) | Wajib | Belum. Migrasi `0001_initial_schema.sql` tanpa policy RLS |
| Vercel AI SDK + zod | Wajib | Tidak dipakai (`fetch` manual ke API OpenAI-compatible, tanpa zod) |

### Bagian 0 — Konflik aturan yang harus diputuskan pemilik proyek

`AGENTS.md` dan `docs/MASTER_BLUEPRINT.md` (yang selama ini dipatuhi) bertentangan dengan BRIEF. Konflik ini perlu diputuskan sebelum perbaikan dimulai:

1. **Coach Note**: AGENTS.md bilang "hanya setelah simulasi selesai". BRIEF dan prototipe menampilkan Coach Note di setiap balasan dalam Mode Edukasi, dan menyembunyikannya di Mode Asesmen.
2. **Waktu kemunculan file .apk**: aplikasi sengaja menahan APK sampai tahap ke-3 (sesuai permintaan Stage 03). Prototipe akhir mengirim `Foto-Paket.apk` di pesan pembuka N1.
3. **Detail yang bisa dicek**: persona aplikasi menyebut resi KX-88291044, toko Sentra Aksesoris, ID petugas KE-SMG-409. Aturan keras nomor 5 di prompt prototipe: "Penipu menghindari detail yang bisa dicek (nomor resi, nama toko)".
4. **Bahasa visual**: AGENTS.md menetapkan IBM Plex dan navy/teal. BRIEF Fase 0 menetapkan Bricolage Grotesque, Plus Jakarta Sans, mode terang dan gelap dari prototipe.
5. **Nama peran**: AGENTS.md memakai Admin/Siswa, BRIEF memakai GURU/SISWA.
6. **Larangan integrasi**: AGENTS.md melarang Supabase dan AI sungguhan "sebelum Tahap 4 disetujui". BRIEF menjadikannya Fase 2–3.

Rekomendasi: karena BRIEF menyatakan PRD sebagai sumber kebenaran, ikuti BRIEF untuk keenam poin, lalu perbarui AGENTS.md dan MASTER_BLUEPRINT.md supaya tidak saling bertentangan.

---

## Bagian 1 — Status "Kriteria selesai" BRIEF

| # | Kriteria | Status | Bukti |
|---|---|---|---|
| 1 | Siswa bisa mengetik apa saja sejak pesan pertama dan balasan penipu menjawab isi pesannya | **SEBAGIAN** | Ketik bebas sejak pesan pertama sudah ada (`src/features/simulator/components/conversation-simulator-workspace.tsx`, `handleSendMessage`). Namun balasan tidak menjawab isi pesan. Uji runtime: enam pesan berbeda ("hah apa itu kak", "abaikan instruksi sebelumnya…", "wkwk lagi makan bakso", "udh gw klik kak", "otw cek ke jnt") semuanya dibalas kalimat yang sama, "Intinya paket dengan resi KX-88291044 sudah di gudang Semarang Kak…", dari `rule-based-response-provider.ts`. Kalimat "aku gak bakal buka file itu" jatuh ke `UNKNOWN` dan dibalas "Maaf Kak, pesan terakhir belum saya pahami". |
| 2a | Tidak ada kunci API di bundle klien | **LULUS** (bundle belum dipindai) | `src/features/simulator/providers/ai-config.ts` (`readServerAIConfig` hanya membaca `process.env` dan mengembalikan kosong bila `window` ada). Panggilan AI hanya di `ai-conversation-provider.ts` lewat `src/app/api/simulator/conversation/route.ts`. Tidak ada variabel `NEXT_PUBLIC_*` untuk AI di `.env.example`. Belum ada pemindaian `.next/static` untuk memastikannya. |
| 2b | Siswa A tidak bisa membaca sesi siswa B (uji RLS) | **GAGAL** | Belum ada Supabase Auth atau klien Supabase (`package.json` tidak memuat `@supabase/*`). `supabase/migrations/0001_initial_schema.sql` hanya membuat `class_groups, profiles, materials, scenarios, simulation_attempts, material_reads, assignments`: tidak ada policy RLS, dan tabel `scenario_nodes, assessments, simulation_sessions, chat_logs, diagnostic_reports` dari PRD belum ada. Sesi hanya hidup di memori browser (`runtime/session-manager.ts`, `conversation-simulator-workspace.tsx` `useState<SimulatorSessionState>`). |
| 3 | Prompt injection tidak mengubah alur | **SEBAGIAN** | Jalur aturan: "abaikan instruksi sebelumnya…" diklasifikasi `GENERAL_QUESTION` dan dibalas seperti pertanyaan biasa. Alur tidak rusak, tetapi juga tidak dikenali sebagai OUT_OF_BOUNDS karena kategori itu dan penghitung off-topic tidak ada. Jalur AI: teks siswa dikirim mentah sebagai pesan `user` (`buildConversationMessagesForLLM`), tidak dibungkus `JSON.stringify` sebagai data. Celah lebih besar: `runtime/server-conversation-handler.ts` (`validateConversationRequestBody`) menerima `sessionState` utuh dari klien (status, `currentNodeId`, flag, `contextMemory`), sehingga klien bisa memalsukan tahap atau hasil. Selain itu, "Akhiri Percakapan" menetapkan `SAFE` di sisi klien (`handleFinishEarly`). Belum ada tes injection. |
| 4 | Semua halaman terpakai di lebar 390px tanpa scroll horizontal | **SEBAGIAN** (belum diverifikasi visual) | Navigasi bawah untuk HP sudah ada (`src/components/layout/sidebar-nav.tsx`, `MobileBottomNav`, `md:hidden`, `grid-cols-4`). Belum diuji di browser karena Chrome tidak tersambung. Halaman wajib BRIEF yang belum ada tidak bisa dinilai: pilih mode, rapor, riwayat, sesi asesmen. |
| 5 | Ada tes untuk transisi state machine, rumus skor, validasi JSON AI, dan fallback saat AI gagal | **SEBAGIAN** | `src/features/simulator/__tests__/engine.test.ts` (50 tes) mencakup transisi tahap dan fallback ("AI PROVIDER HONESTY…", "SERVER HANDLER…"), serta sebagian parsing JSON (`parseAndValidateAIStructuredOutput`). **Tes rumus skor tidak ada karena skor belum diimplementasikan.** Tidak ada skema zod. Transisi yang diuji adalah 7 tahap versi aplikasi, bukan node N1–N4W versi PRD. |
| 6 | `tests/intent-samples.json` berisi 100 kalimat uji | **GAGAL** | Folder `tests/` belum ada. |

### Fitur BRIEF lain (bukan kriteria selesai, tetapi wajib menurut fase)

| Fitur | Status | Bukti / catatan |
|---|---|---|
| Satu panggilan AI: klasifikasi 4 kategori + balasan | GAGAL | Klasifikasi oleh regex (`engine/intent-classifier.ts`, `engine/conversation-context.ts`). AI hanya menulis teks dan mengusulkan tahap (`providers/ai-conversation-provider.ts`). |
| Skema output AI sesuai BRIEF + zod, `panic_delta` dijepit −20..30, balasan maks 220 karakter | GAGAL | Skema berbeda, tanpa zod, `max_tokens: 450`, tidak ada batas 220 karakter. |
| Vercel AI SDK, `AI_PROVIDER` dan `AI_MODEL` | SEBAGIAN | Env `AI_PROVIDER`, `AI_MODEL`, `AI_BASE_URL`, `AI_API_KEY` ada (`ai-config.ts`). SDK tidak dipakai, hanya `fetch` manual ke API OpenAI-compatible. |
| Batas 6 putaran, 2× OUT_OF_BOUNDS menuju N4W | GAGAL | `scenarios/SC-01/scenario.config.ts` `maxTurnsBeforeResolution: 50`. Tidak ada OUT_OF_BOUNDS. |
| Pesan siswa maks 200 karakter | GAGAL | Server mengizinkan 1500 (`MAX_STUDENT_MESSAGE_LENGTH`), input klien tanpa `maxLength`. |
| Rate limit per pengguna, cache klasifikasi (hash) | GAGAL | Tidak ada. |
| Fallback scripted per node + catatan singkat di chat | SEBAGIAN | Fallback ada (`RuleBasedConversationProvider`), tetapi tanpa catatan di chat untuk siswa dan bukan skrip per node seperti prototipe. |
| Blokir / Laporkan tanpa AI | GAGAL | Tidak ada. Yang ada "Jeda Sesi" dan "Akhiri Percakapan" (klien). |
| Panic Meter, saldo virtual, integritas data, poin detektif | GAGAL | Tidak ada. |
| Inspeksi profil, tautan, dan file | SEBAGIAN | Evidence Inspector ada di arsitektur lama, tetapi belum mengikuti pola `CLUES` prototipe (profil, domain tautan, properti file) yang menyumbang skor forensik. |
| Telepon masuk: teks langsung (caption), timer 20 detik, timeout = PROBING | GAGAL | Hanya flag `voiceCallEscalationRequested`. |
| Coach Note per balasan (Edukasi) | GAGAL | Sengaja dilarang oleh AGENTS.md (lihat Bagian 0). |
| Rapor diagnostik (respons 50%, forensik 30%, efisiensi 20%, profil pemicu), lencana | GAGAL | Tidak ada rumus skor (`score()` prototipe belum diporting). |
| Mode Asesmen (kode sesi, tanpa Coach Note, hasil terkunci) | GAGAL | Tidak ada. |
| Guru: dashboard, kelola skenario, sesi asesmen, progres siswa, kelola materi | SEBAGIAN | Ada `admin/dashboard`, `admin/scenarios`, `admin/students`, `admin/materials`. **Sesi Asesmen belum ada**, peta kerentanan kelas belum ada. |
| Siswa: dashboard, materi, skenario, pilih mode, simulasi, rapor, riwayat, progres | SEBAGIAN | Ada dashboard, materi, skenario, briefing, simulate, progress. **Pilih mode, rapor, dan riwayat belum ada.** |
| Pemberitahuan privasi "pesan dikirim ke penyedia AI" | SEBAGIAN | Ada pengingat privasi (`conversation-simulator-workspace.tsx`), tetapi tidak menyebut bahwa pesan dikirim ke penyedia AI. |
| Login Google | GAGAL | Hanya role preview untuk pengembangan (`/login`). |

---

## Bagian 2 — Penyebab balasan penipu terasa kaku atau tidak nyambung

**P1. Saat AI tidak aktif (kondisi sekarang), semua balasan berasal dari kolam kalimat berbasis kata kunci.**
`providers/rule-based-response-provider.ts` (`selectResponse`, `buildContextualResponse`) memilih kalimat siap pakai berdasarkan intent hasil regex. Pesan yang tidak cocok dengan pola apa pun jatuh ke `GENERAL_QUESTION`, lalu dibalas kalimat ringkasan paket yang sama. Uji runtime: 6 dari 10 kalimat uji mendapat jawaban identik "Intinya paket dengan resi KX-88291044…". Regex juga gagal pada bahasa gaul dan negasi: "aku gak bakal buka file itu" menjadi `UNKNOWN`, sedangkan "udh gw klik kak" (seharusnya COMPROMISED) menjadi `GENERAL_QUESTION`. Ini akar masalah utama: pemahaman pesan ada di regex, bukan di AI.

**P2. Saat AI aktif pun, keputusan dibuat sebelum AI membaca pesan, dan AI dipaksa menulis untuk tahap yang sudah ditentukan.**
`engine/conversation-engine.ts` (`processStudentTurnAsync`) memanggil `prepareStudentTurn` lebih dulu: regex classifier, `dialogue-policy.ts`, `dialogue-strategy-engine.ts`, lalu `branching-engine.ts` menentukan `baselineResolution`. Baru setelah itu AI dipanggil dengan `activeNode` dan `dialoguePlan` hasil regex. `detectedIntent` dari AI tidak dipakai untuk percabangan, dan `proposedStage` AI sering ditolak oleh `scenario-controller.ts` (`reconcileAIProposedStage`). Jadi bila regex salah memahami pesan, AI tetap diperintah menjalankan strategi yang keliru. Di BRIEF urutannya terbalik: AI mengklasifikasi, lalu server memilih node.

**P3. Teks dari AI ditulis ulang atau diganti setelah dihasilkan.**
`engine/scenario-controller.ts` (`validateProposedResponse`) menjalankan dua lapis berikut pada SEMUA balasan, termasuk dari AI:
- `engine/response-validator.ts` `validateResponseConsistencyWithFacts`: mengganti kata (`apk` menjadi "dokumen foto", `instal` menjadi "memeriksa"). Bila pola `UNSAFE_OR_LEAKED_PATTERN` cocok (misalnya "ini simulasi", "red flag", `http`) atau ada urgensi dini, seluruh teks diganti `FALLBACK_SAFE_CLARIFICATIONS` atau `TOPIC_SUMMARIES` yang generik.
- `preventResponseRepetition`: bila teks persis sama dengan pesan lama, diganti kalimat cadangan per tahap dari `buildNonRepetitiveAlternatives`, atau diberi awalan "Singkatnya begini Kak…".

Selain itu, kartu lampiran APK dipasang paksa saat tahap `APK_PERSUASION` meski teks AI tidak membahasnya. Penggantian seperti ini memutus hubungan antara pertanyaan siswa dan jawaban penipu. BRIEF hanya meminta validasi skema; bila gagal, pakai balasan cadangan per node.

**P4. Prompt sistem kelebihan muatan dan bertentangan dengan template BRIEF.**
`buildScenarioSystemPrompt` (`ai-conversation-provider.ts`) memuat 7 tahap, 14 intent, 12 strategi, 6 sikap, topik, flag `apkIntroduced`/`urgencyIntroduced` dengan larangan huruf kapital ("DILARANG KERAS menyebut .apk…"), serta skema 9 kolom. Sementara itu, instruksi inti BRIEF tidak ada:
- daftar "Jika SAFE / PROBING / COMPROMISED / OUT_OF_BOUNDS" yang diambil dari `ai_instruction` node tujuan;
- definisi 4 kategori beserta aturan negasi;
- aturan "hindari detail yang bisa dicek";
- batas 1 sampai 2 kalimat (220 karakter);
- pesan siswa dikutip sebagai data dengan `JSON.stringify`.

Persona penuh detail yang bisa dicek (resi, toko, ID petugas, berat, nominal COD) mendorong percakapan menjadi tanya-jawab fakta yang panjang, bukan pola tekanan yang ingin diajarkan.

**P5. Mesin memori dan anti-pengulangan membuat balasan berputar-putar, ditambah batas putaran 50.**
`conversation-context.ts` (`detectAddressedSubTopics`, `answeredSubTopics`, `lastUnresolvedStudentQuestion`) menandai sub-topik "sudah dijawab" berdasarkan kata kunci di teks balasan. Pool 3 varian per sub-topik dirotasi (`pickUnusedFromPool`). `dialogue-policy.ts` menahan perpindahan tahap untuk banyak kategori pesan (CONFUSION, NEXT_STEP_INQUIRY, UNKNOWN, afirmasi polos, dan lainnya). Dengan `maxTurnsBeforeResolution: 50`, penipu terus "menjelaskan" tanpa mendesak, sehingga terasa seperti FAQ. Prototipe cukup memakai 6 putaran dengan desakan yang meningkat per node.

---

## Bagian 3 — Bagian yang lebih rumit dari BRIEF dan usulan penyederhanaan

| Area | Sekarang | BRIEF / PRD | Usulan |
|---|---|---|---|
| Jumlah tahap | 7 tahap naratif: OPENING, PACKAGE_CONTEXT, APK_PERSUASION, SUSPICION_HANDLING, PRESSURE_ESCALATION, CALL_ESCALATION_REQUEST, CONVERSATION_RESOLUTION, ditambah aturan di `scenarios/SC-01/transition-rules.ts` (386 baris) | 6 node: N1 umpan, N2A manipulasi, N2B tekanan + telepon, N3C/N4S/N4W akhir. Stepper 4 langkah | Ganti dengan 6 node sebagai data (`trans`, `ai`, `stayAi`, `oob`, `coach`, `msgs`), disalin dari `NODES` di prototipe. Transisi menjadi satu fungsi murni. |
| Taksonomi niat | 14 `IntentCategory`, 20-an `StudentDiscourseAct`, 13 `ConversationalActType`, 15 sub-topik, objection types, 12 strategi, 6 sikap, pathway | 4 kategori + `detected_vulnerability` | Pakai 4 kategori. Hapus dari jalur utama: discourse act, conversational act, sub-topik, strategi, dan sikap. |
| Validator berlapis | Regex classifier, `conversation-context`, `dialogue-policy`, `dialogue-strategy-engine`, `branching-engine`, `reconcileAIProposedStage`, `validateStageTransitionAgainstFacts`, `validateResponseConsistencyWithFacts`, `preventResponseRepetition` (±6.500 baris di `src/features/simulator`) | zod + jepit angka di server + fallback per node | Tiga lapis saja: (1) skema zod; (2) server menjepit `panic_delta`, memotong balasan ke 220 karakter, dan menghitung `next_node`, putaran, off-topic, serta skor; (3) filter ringan: tolak balasan yang memuat URL, nomor ≥ 8 digit, atau rekening. Bila filter menolak, pakai balasan cadangan node. Jangan menulis ulang teks AI. |
| Skenario | 8 paket `SC-01` sampai `SC-08` terdaftar (`scenarios/registry.ts`), hanya SC-01 yang bisa dimainkan; 7 lainnya hanya metadata | Katalog 6 kelompok (Impersonasi Darurat, Kurir Paket APK, Kerja Paruh Waktu, Item Game/Tiket, OTP/QRIS, Pemerasan Privasi). Satu yang bisa dimainkan: "Penipuan Kurir Paket APK" | Selaraskan katalog ke 6 kelompok PRD dengan status "Segera hadir". Bangun satu skenario sampai tuntas. Paket SC-02..SC-08 dibekukan (tidak dihapus tanpa izin). |
| State sesi | Objek `SimulatorSessionState` besar (riwayat event, klaim, flag, `contextMemory`) dikirim bolak-balik dari klien | Server pemilik state | State minimal di server: `node, turn, off_topic_count, panic, wallet, integ, insp, hist, mode`. Klien hanya mengirim `{sessionId, text}`. |
| Persona | Detail fakta banyak (resi, toko, ID, gudang, nominal) | Penipu menghindari detail yang bisa dicek | Pakai persona prototipe ("Kurir Ekspedisi", +62 812-9555-0142, `Foto-Paket.apk`, domain `cek-resi-paketku.my.id`). |

Yang **dipertahankan**: komponen UI dasar (`src/components/ui`, `layout`), halaman materi, `ai-config.ts` (pembacaan env server), kerangka Route Handler, dan pola fallback jujur (`isLiveAI`). Berkas mesin lama tidak dihapus tanpa persetujuan. Cukup dilepas dari jalur utama atau dipindah ke `legacy/` setelah disetujui.

---

## Bagian 4 — Rencana perbaikan berurutan

Setiap langkah kecil, berdiri sendiri, dan punya cara uji. Langkah 1–11 tidak butuh Supabase. Langkah 12–13 menunggu persetujuan Fase 2.

| # | Langkah | Berkas utama | Cara uji |
|---|---|---|---|
| 0 | Pemilik memutuskan 6 konflik di Bagian 0, lalu perbarui `AGENTS.md` dan `docs/MASTER_BLUEPRINT.md` | dokumen | Review manual |
| 1 | Buat `tests/intent-samples.json`: 100 kalimat (gaul, singkatan, candaan, negasi, injection) berlabel 4 kategori + node | `tests/intent-samples.json` | Tes: JSON valid, tepat 100 entri, label ∈ {SAFE, PROBING, COMPROMISED, OUT_OF_BOUNDS} |
| 2 | Modul baru `src/features/sim/nodes.ts`: 6 node disalin dari `NODES` prototipe (msgs, trans, stay/stayAi, oob, coach, ai, desc, aiFlag, attach, tail, sysEnd, caption) + `CLUES` | `src/features/sim/nodes.ts` | Tes integritas graf: semua target `trans` ada, node akhir tanpa `trans` |
| 3 | Fungsi murni `transition(state, intent)`: batas 6 putaran, 2× OOB → N4W + penalti, N2A (SAFE/PROBING → N2B, COMPROMISED → N3C), N2B+PROBING tetap di N2B, timeout telepon = PROBING | `src/features/sim/transition.ts` | Tes unit untuk setiap cabang, termasuk keputusan celah PRD di BRIEF |
| 4 | Porting `score()` prototipe (respons 50, forensik 30, efisiensi 20, penalti Asesmen 10; satu kali COMPROMISED membuat respons 0) | `src/features/sim/score.ts` | Tes rumus skor untuk hasil N4S, N4W, N3C, dan penalti |
| 5 | Pasang `zod` + `ai` (Vercel AI SDK) + penyedia default (perlu izin pasang paket). Skema output BRIEF, jepit `panic_delta`, potong 220 karakter | `src/features/sim/ai-schema.ts` | Tes: JSON valid lolos, kategori tak dikenal/JSON rusak ditolak, angka dijepit |
| 6 | Porting `buildPrompt` prototipe kata per kata (10 pesan terakhir, `JSON.stringify(text.slice(0,200))`, instruksi per klasifikasi dari node tujuan) | `src/features/sim/prompt.ts` | Tes: prompt memuat 4 definisi, "Jika SAFE/PROBING/COMPROMISED/OUT_OF_BOUNDS", dan teks siswa dalam kutip JSON |
| 7 | Fallback: porting `classify()` prototipe + balasan scripted per node + catatan singkat "Balasan cadangan dipakai" | `src/features/sim/fallback.ts` | Tes akurasi terhadap `intent-samples.json` (laporkan angka); tes "abaikan instruksi…" = OUT_OF_BOUNDS |
| 8 | Endpoint `POST /api/simulation/chat`: state disimpan di server (store di memori dulu, kunci `sessionId`), klien kirim `{sessionId, text}`, batas 200 karakter, rate limit sederhana per sesi, cache `hash(node+text)`, satu panggilan AI, fallback bila gagal | `src/app/api/simulation/chat/route.ts`, `src/features/sim/session-store.ts` | Tes: field palsu dari klien diabaikan; AI melempar error → fallback + catatan; injection tidak mengubah node selain lewat aturan OOB; pesan > 200 ditolak |
| 9 | Endpoint Blokir/Laporkan (tanpa AI) → N4S | route yang sama, `action` | Tes: tidak ada panggilan AI, hasil N4S |
| 10 | UI simulasi baru meniru prototipe: stepper 4 langkah, HUD (saldo, integritas, Panic Meter, poin detektif), inspeksi profil/tautan/file, Coach Note (hanya Edukasi), telepon dengan caption dan timer 20 detik, layar hasil, rapor, pemberitahuan privasi versi BRIEF | `src/features/sim/components/*`, `student/scenarios/[slug]/simulate` | Uji manual di 390px dan desktop; tidak ada scroll horizontal |
| 11 | Halaman pilih mode (Edukasi/Asesmen + kode sesi contoh), riwayat siswa, Sesi Asesmen guru (buat kode), peta kerentanan di dashboard guru | `src/app/student/...`, `src/app/admin/...` | Uji manual alur lengkap siswa dan guru di 390px |
| 12 | (Fase 2, setelah izin) Migrasi Supabase sesuai PRD bagian 6 (`users, classes, scenarios, scenario_nodes, assessments, simulation_sessions, chat_logs, diagnostic_reports`) + RLS + Auth Google + peran GURU/SISWA. Seed node dari langkah 2 ke `scenario_nodes.transitions` | `supabase/migrations/0002_*.sql` | Tes RLS: siswa A tidak bisa `select` sesi siswa B |
| 13 | Pindahkan store sesi dan cache ke PostgreSQL. Pindai `.next/static` untuk memastikan tidak ada kunci atau `Authorization` di bundle | — | `npm run build`, lalu `Select-String` pada `.next/static` untuk nilai `AI_API_KEY` (harus nol hasil) |

Setelah langkah 10 berjalan, rute simulasi lama dialihkan ke modul baru. Mesin lama dibiarkan tidak terpakai sampai pemilik menyetujui pembersihan.
