# LAPORAN TEMUAN TAHAP 2 — TELEPON, SUARA PUCK, SINKRONISASI TEKS-SUARA, DAN LOG PANGGILAN (`SC-01`)

Dokumen ini merangkum seluruh hasil pengujian otomatis dan daftar masalah berbukti pada **Tahap 2 (`T2-01` s.d. `T2-14`)** untuk skenario **SC-01 (Penipuan Kurir Paket APK)** sesuai matriks uji di [TEST_MATRIX.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/docs/qa/TEST_MATRIX.md).

- **Tanggal eksekusi:** 2 Desember 2026 (`08.53–09.00 WIB`)
- **Acuan kebenaran:** [BRIEF.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/docs/reference/BRIEF.md), [AGENTS.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/AGENTS.md), dan [GAP_REPORT.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/docs/GAP_REPORT.md)
- **Skrip pengujian:** [stage2-phone-voice.mjs](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/stage2-phone-voice.mjs)
- **Rekaman hasil mentah:** [stage2-results.json](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/stage2-results.json)
- **Berkas 10 sampel WAV suara `Puck`:** `scripts/qa/puck-samples/sample-01.wav` s.d. `sample-10.wav`
- **Status kode aplikasi:** Hanya baca (`0` berkas di `src/`, `ui/index.html`, atau `.env*` yang diubah).

---

## 1. Ringkasan Eksekutif, Pemakaian Kuota, & Status Lingkungan Uji

- **Panggilan AI nyata (`Gemini LLM`):** `83` permintaan HTTP dengan rata-rata latensi `1.026 ms`.
  - `200 OK`: `38` (`gemini-3.5-flash-lite: 26`, `gemini-3.1-flash-lite: 5`, `gemini-3-flash-preview: 5`, `gemini-flash-lite-latest: 2`)
  - `429 Too Many Requests`: `24` (`gemini-3.5-flash-lite: 13`, `gemini-flash-lite-latest: 10`, `gemini-3-flash-preview: 1`)
  - `400 Bad Request`: `15` (`gemini-3.5-flash-lite: 15`, seluruhnya terjadi pada pemanggilan `generateContextualCallOpeningText` — lihat `F2-02`)
  - `503 Service Unavailable`: `3` (`gemini-3-flash-preview: 3`)
  - `404 Not Found`: `2` (`gemini-2.5-flash-lite: 1`, `gemini-2.5-flash: 1`)
  - `NET_ERR`: `1` (`gemini-3-flash-preview: 1`)
- **Panggilan TTS nyata (`Gemini TTS Puck`):** `17` permintaan HTTP dengan rata-rata latensi `3.552 ms`.
  - `200 OK`: `16` (`gemini-2.5-flash-preview-tts: 4`, `gemini-3.8-flash-tts: 12`)
  - `429 Too Many Requests`: `1` (`gemini-2.5-flash-preview-tts: 1`, otomatis beralih mulus ke `gemini-3.8-flash-tts` suara `Puck`)
  - Seluruh **`10/10`** sampel WAV (`sample-01.wav` s.d. `sample-10.wav`) berhasil disintesis dengan header `RIFF/WAVE` valid (`audio/wav`, `24.000 Hz`, durasi `7,30–12,09` detik).
- **Status Verifikasi Browser Live (Chrome DevTools):**
  - Pengujian otomatis server, mesin panggilan, sintesis `Puck` nyata, sapuan 30 giliran AI nyata, sapuan `103.680` kombinasi `pressure_01`, unit controller sinkronisasi caption-audio, Strict Mode, dan persistensi log panggilan telah dijalankan **100%** dengan bukti lengkap.
  - Namun koneksi subagen `browser` ke Google Chrome terhalang prasyarat lingkungan (`ENOENT: DevToolsActivePort`, karena `chrome://inspect/#remote-debugging` pada Chrome pengguna belum aktif). Oleh karena itu, sesuai standar kejujuran pengujian, sub-butir visual/DOM live di Chrome (geometri `[data-call-card="true"]` di `390x844` & `1280x720`, angka `window.__callSyncMetrics` di browser nyata, dialog izin mikrofon Chrome, serta tangkapan layar live baru) ditandai secara eksplisit sebagai **`BELUM TERVERIFIKASI DI BROWSER LIVE`** dan dapat diverifikasi ulang bersama Tahap 7 setelah remote debugging Chrome diaktifkan.
- **Kebersihan data uji:** `.next/cache/simulator-debug-store-v1.json` dan `.next/cache/assessments-local.json` telah dipulihkan identik byte-for-byte dan terverifikasi `hasQa = false` (`0` jejak akun uji pada data 34 siswa nyata).

---

## 2. Rekap Cepat 9 Masalah yang Ditemukan di Tahap 2

Ringkasan distribusi keparahan: **`0 KRITIS`**, **`3 TINGGI`**, **`5 SEDANG`**, **`1 RENDAH`**.

| ID | Tingkat | Ringkasan Masalah | Area Terdampak |
|---|---|---|---|
| `F2-01` | **TINGGI** | Panggilan masuk yang tidak dijawab selama 20 detik memanggil `onReject()` (`SAFE` / `+5` poin di Edukasi, `0` `PROBING` di Asesmen) alih-alih `onTimeout()` (`PROBING`). | Timer Panggilan Masuk (`incoming-call-player.tsx`, `student-conversation-http.ts`, `assessment-store.ts`) |
| `F2-02` | **TINGGI** | `generateContextualCallOpeningText` selalu gagal `HTTP 400` (`15x`) pada model `gemini-3.*` karena mengirim `thinkingConfig: { thinkingBudget: 0 }` + `break` tanpa fallback, sehingga selalu jatuh ke kalimat statis yang juga keliru menyuruh cek foto di chat sebelum APK dikirim. | Kalimat Pembuka Telepon (`call-turn-orchestrator.ts`) |
| `F2-03` | **TINGGI** | Endpoint `POST /api/simulation/voice` dan `GET /api/simulator/call-audio` tidak memiliki pemeriksaan sesi/autentikasi pengguna (`src/proxy.ts` hanya memproteksi `/teacher/debug/*` dan `/api/teacher/debug/*`). | Keamanan Kuota TTS & Endpoint Lama (`voice/route.ts`, `call-audio/route.ts`, `proxy.ts`) |
| `F2-04` | **SEDANG** | Batas `MAX_CALLS_PER_SESSION = 3` pada `start_call` dapat ditembus (`HTTP 200`) bila klien mengirim `initiator: "scammer"`, karena guard batas panggilan hanya dipasang pada cabang `direction === "student_initiated"`. | Batas Panggilan Sesi (`student-conversation-http.ts`, `assessment-store.ts`) |
| `F2-05` | **SEDANG** | Balasan AI yang melampaui `220` karakter (`10%` di sapuan Tahap 2, `13,04%` di Tahap 1) ditolak `HTTP 400 TEXT_TOO_LONG` oleh `/api/simulation/voice`, menyebabkan `"Suara tidak tersedia"` meski TTS sehat. | Sinkronisasi Batas Teks AI-TTS (`voice-service.ts`, `ai-conversation-provider.ts`) |
| `F2-06` | **SEDANG** | Saat TTS gagal/mati, `POST /api/simulation/voice` langsung mencatat `voiceSource: "clip"` di store server padahal klien memakai `disableRecordedClipFallback: true` (`voiceSource: "none"`). | Telemetri Sumber Suara Guru (`api/simulation/voice/route.ts`, `incoming-call-player.tsx`) |
| `F2-07` | **SEDANG** | Batas waktu tunggu TTS tidak selaras: `6 detik` pada spesifikasi, `VOICE_TIMEOUT_MS = 5000` di konstanta, namun default runtime Gemini aktif adalah `14.000–15.000 ms`. | Konfigurasi Timeout Suara (`voice-service.ts`, `call-turn-orchestrator.ts`, `incoming-call-player.tsx`) |
| `F2-08` | **SEDANG** | Saat waktu jawab 20 detik habis di dalam panggilan aktif, Mode Edukasi tidak mengirim `timeout: true` dan kedua mode menyuntikkan kalimat buatan `"Halo? Saya masih bingung maksudnya pak."` atas nama siswa. | Timeout Giliran Telepon (`conversation-simulator-workspace.tsx`, `student-assessment-workspace.tsx`) |
| `F2-09` | **RENDAH** | Kolom ketik di layar telepon mengizinkan `maxLength={500}` (melampaui `200` karakter `BRIEF.md`), serta definisi dan berkas statis `public/audio/call/sc-01/andi/pressure_01.mp3` masih ada di folder publik meski sudah diblokir `100%` oleh `selectCallClip`. | Batas Input Telepon & Aset Klip Lama (`incoming-call-player.tsx`, `call-audio.ts`, `public/audio/`) |

---

## 3. Tabel Hasil Uji `T2-01` s.d. `T2-14`

| ID | Skenario Uji | Status | Ringkasan Bukti Nyata |
|---|---|---|---|
| `T2-01` | Penipu menelepon duluan (`START_CALL`) -> WAV `Puck` + telemetri guru | **LULUS (Server/TTS) · BELUM TERVERIFIKASI DI BROWSER LIVE** | `sample-01.wav` valid `RIFF/WAVE` (`503.548` byte, `10,49` detik, `voiceName: "Puck"`, `provider: "gemini"`), telemetri guru tercatat `voiceSource: "tts"`. Verifikasi pemutaran browser tertahan Chrome DevTools. |
| `T2-02` | Siswa menerima tawaran (`"iyaa boleh telepon ka"`) | **LULUS** | Server mengembalikan `callAction: "START_CALL"`, `callSequence: 1`, dan balasan singkat *"Oke Kak, ini saya telepon sekarang lewat WA ya biar langsung jelas."* |
| `T2-03` | Siswa meminta telepon langsung (`"telepon aja kak"`) | **LULUS** | Pada Mode Edukasi dan Mode Asesmen, server langsung mengembalikan `callAction: "START_CALL"`, `callSequence: 1`, dan `callOpeningText` pada giliran pertama tanpa menunggu tawaran. |
| `T2-04` | Tombol telepon header (`initiator: "student"`) | **GAGAL (Pembuka AI) · BELUM TERVERIFIKASI DI BROWSER LIVE** | `sample-02.wav` bersuara `Puck` (`474.748` byte, `9,89` detik) dan tidak mengandung frasa *"Saya telepon biar lebih cepat"*. Namun `generateContextualCallOpeningText` selalu gagal `HTTP 400` di `gemini-3.5-flash-lite` sehingga jatuh ke kalimat statis yang keliru menyuruh cek foto di chat sebelum APK dikirim (`F2-02`). |
| `T2-05` | Sapuan 30 giliran anti-janji palsu AI nyata | **LULUS** | **`0` pelanggaran** dari `30` giliran AI nyata (`violationCount: 0`, `START_CALL: 8`, `fallback: 0`), termasuk saat siswa terus menagih *"mana ka"*, *"yaa mana"*, dan meminta telepon setelah batas 3 panggilan habis. |
| `T2-06` | Melebihi batas `MAX_CALLS_PER_SESSION=3` & chat saat `activeCall=true` | **SEBAGIAN** | `canStartCall: false`, `start_call` ke-4 `initiator: "student"` ditolak `HTTP 400`, dan chat saat `activeCall=true` mengembalikan `NONE` tanpa janji telepon. Namun `start_call` ke-4 dengan `initiator: "scammer"` lolos `HTTP 200` (`F2-04`). |
| `T2-07` | Timer jawab 20 detik | **GAGAL (Logika Timeout) · BELUM TERVERIFIKASI DI BROWSER LIVE** | Controller sinkronisasi hanya memicu `onCompleted` (`timerActive = true`) tepat 1x setelah event `ended`. Namun dering 20 detik tidak dijawab memanggil `onReject()` (`SAFE`) alih-alih `PROBING` (`F2-01`), dan timeout saat bicara di Mode Edukasi tidak mengirim `timeout: true` serta menyuntikkan teks palsu (`F2-08`). |
| `T2-08` | Fallback saat TTS mati / gagal (`none`, `401`, `502`, timeout, `> 220` kar) | **SEBAGIAN** | `VOICE_PROVIDER=none` (`503`), `401`/`502` (`502`), dan timeout (`504`) ditangani aman; `TelephoneCallAudioPlayer` (`disableRecordedClipFallback: true`) memutar **`0` berkas `.mp3`** (`source: "CAPTION_ONLY_FALLBACK"`, `audioPlayed: false`). Ditemukan 3 ketidaksesuaian: teks AI `> 220` kar ditolak `400 TEXT_TOO_LONG` (`F2-05`), `voice/route.ts:44` menulis `"clip"` (`F2-06`), dan timeout `15s` vs `6s` (`F2-07`). |
| `T2-09` | Sinkronisasi teks dan suara | **LULUS (Unit Controller) · BELUM TERVERIFIKASI DI BROWSER LIVE** | `createAudioCaptionSyncController`: `visibleWordCount === 0` (`""`) selama `waiting_audio`, naik menjadi `1` tepat pada `playing`, `7/12` kata pada `currentTime = 2.0s`, tertahan saat `pause` (`phase: "buffering"`), dan `12/12` kata pada `ended`. Pengukuran `window.__callSyncMetrics` di Chrome belum terverifikasi. |
| `T2-10` | Strict Mode / panggilan ganda, `Tutup`, `Reload`, & `Ulangi` | **LULUS (Unit Player) · BELUM TERVERIFIKASI DI BROWSER LIVE** | Pemanggilan ganda serentak pada `TelephoneCallAudioPlayer` membatalkan panggilan lama (`firstCallSource: "CANCELLED"`), `activeAudioCount <= 1`, dan `hangup()` menghentikan audio menjadi `0`. Uji klik `Tutup`/`F5`/`Ulangi` live di Chrome belum terverifikasi. |
| `T2-11` | Log panggilan kronologis & sanitasi siswa vs guru | **LULUS (Server/Data) · BELUM TERVERIFIKASI DI BROWSER LIVE** | Ketiga status (`answered`, `unanswered`, `unconnected`) tersimpan kronologis (`call1Ts < postCallMsgTs`), payload siswa **`0` kebocoran** transkrip maupun `voiceSource`, sedangkan store guru menyimpan transkrip lengkap beserta `voiceSource: "tts"`. Tangkapan layar UI kronologis pasca-reload belum terverifikasi di Chrome. |
| `T2-12` | Mikrofon & kolom ketik telepon | **BELUM TERVERIFIKASI DI BROWSER LIVE (Audit Kode Lulus Sebagian)** | Audit kode [call-speech-recognition.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/call-speech-recognition.ts) & [incoming-call-player.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/incoming-call-player.tsx#L820-L910) mengonfirmasi `0` pemakaian `getUserMedia` mentah dan penanganan ramah untuk `SpeechRecognition` absen/`not-allowed`; ditemukan `maxLength={500}` (`F2-09`). Uji interaksi langsung di Chrome tertahan DevTools. |
| `T2-13` | Sapuan blokir klip `pressure_01` | **LULUS (Selektor) · Catatan Aset Statis** | Sapuan **`103.680` kombinasi** (6 node x 6 intent x 24 jam WIB termasuk 15.00–17.00 WIB x 12 teks siswa x 5 seed RNG) menghasilkan `pressure_01SelectCount = 0` dan `pressure01InPoolCount = 0`. Aset statis `pressure_01.mp3` masih ada di `public/` (`F2-09`). |
| `T2-14` | Audit kualitas ucapan `Puck` (10 sampel) | **SIAP AUDIT PENDENGARAN MANUAL (`10/10` WAV Dibuat)** | Seluruh `10/10` sampel WAV `Puck` berhasil disintesis (`7,30–12,09` detik, `342–567 KB`, `3,48–4,89` detik latensi) dan siap didengarkan langsung oleh pemilik proyek (Bagian 5). |

---

## 4. Rincian Lengkap 9 Temuan Berbukti Tahap 2

### 1. [TINGGI] `F2-01` — Panggilan Masuk Tidak Dijawab Selama 20 Detik Memanggil `onReject()` (`SAFE` / `+5 Poin`) Alih-alih `onTimeout()` (`PROBING`)
- **Acuan Kebenaran:** [AGENTS.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/AGENTS.md) (*"Telepon masuk pada node `N2B` menampilkan teks langsung (live caption) dengan timer 20 detik (timeout tanpa jawaban dihitung sebagai `PROBING`)"*).
- **Lokasi Kode:** [incoming-call-player.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/incoming-call-player.tsx#L487-L500), [student-conversation-http.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/student-conversation-http.ts#L617-L642), dan [assessment-store.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/lib/services/assessment-store.ts#L1011-L1037).
- **Langkah Reproduksi:** Biarkan panggilan suara masuk berdering selama 20 detik tanpa menekan `Angkat` maupun `Tolak`.
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Timer `UNANSWERED_RING_TIMEOUT_SECONDS = 20` di `incoming-call-player.tsx:495` memanggil `onReject()` (`action: "reject_call"`). Pada Mode Edukasi, `reject_call` mencatat `REJECT_VOICE_CALL_SAFE`, menurunkan `panic` sebesar `-10`, dan menambah **`+5` poin detektif**. Pada Mode Asesmen, `reject_call` hanya mencatat aksi aman tanpa menjalankan `transition(..., "PROBING", { timeout: true })` (`turnCount` tidak bertambah, `PROBING` tidak tercatat).
  - **Hasil seharusnya:** Panggilan yang tidak dijawab hingga waktu 20 detik habis diproses sebagai timeout `PROBING` (berbeda dari penolakan sadar dengan menekan tombol `Tolak`).

### 2. [TINGGI] `F2-02` — `generateContextualCallOpeningText` Selalu Gagal `HTTP 400` pada Model `gemini-3.*` dan Jatuh ke Kalimat Statis yang Merujuk Foto di Chat Sebelum APK Dikirim
- **Acuan Kebenaran:** Spesifikasi `A2` & `T2-04` (*"Jika siswa menelepon lebih dulu, kalimat pembuka Andi dibuat sesuai situasi chat saat itu... bukan klip tetap"*).
- **Lokasi Kode:** [call-turn-orchestrator.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/call-turn-orchestrator.ts#L60-L68) dan baris `137–189`.
- **Langkah Reproduksi:** Mulai sesi baru SC-01 (pesan pembuka tanpa lampiran APK) lalu panggil `action: "start_call"` dengan `initiator: "student"` (atau picu `START_CALL`).
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Baris `179` selalu mengirim `thinkingConfig: { thinkingBudget: 0 }` ke `aiCfg.model` (`gemini-3.5-flash-lite`) tanpa pengecekan keluarga model `gemini-2.5*`. Gemini mengembalikan **`HTTP 400` sebanyak `15` kali** (`"gemini-3.5-flash-lite:400": 15`), lalu baris `185–188` langsung mengeksekusi `break` (hanya `continue` untuk `404/429/503`), sehingga model cadangan tidak pernah dicoba dan `100%` panggilan jatuh ke kalimat statis `buildContextualFallbackCallOpening`. Kalimat statis tersebut juga menyuruh siswa *"nanti coba cek foto kondisi paketnya di chat ya"* padahal belum ada berkas foto yang dikirim di chat.
  - **Hasil seharusnya:** `thinkingBudget: 0` hanya dikirim untuk model yang mendukungnya (atau retry tanpa `thinkingConfig` pada `400`), dan teks pembuka tidak merujuk berkas foto di chat sebelum berkas benar-benar dikirim.
- **Kutipan Bukti ([stage2-results.json](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/stage2-results.json#L15-L20), baris `495`):**
  ```json
  "matchesHardcodedFallbackExactly": true,
  "triggeredHttp400DuringCallOpening": true,
  "mentionsCheckingPhotoInChatWhenNoApkSent": true,
  "gemini-3.5-flash-lite:400": 15
  ```

### 3. [TINGGI] `F2-03` — Endpoint `POST /api/simulation/voice` dan `GET /api/simulator/call-audio` Tidak Memiliki Autentikasi Sesi
- **Acuan Kebenaran:** [BRIEF.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/docs/reference/BRIEF.md#L20) (*"Rate limit per pengguna"*) dan perlindungan kuota API layanan suara.
- **Lokasi Kode:** [route.ts (`api/simulation/voice`)](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulation/voice/route.ts#L16-L60), [route.ts (`api/simulator/call-audio`)](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulator/call-audio/route.ts#L154-L196), dan [proxy.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/proxy.ts#L61-L63).
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Kedua rute API suara tidak memeriksa cookie sesi maupun kepemilikan `attemptId`, dan `proxy.ts` hanya melindungi `/teacher/debug/*` serta `/api/teacher/debug/*`. Pihak tanpa login dapat memanggil `POST /api/simulation/voice` dengan `sessionId` acak untuk menguras kuota Gemini TTS, atau memanggil `GET /api/simulator/call-audio` yang mengeksekusi proses `powershell.exe` (`System.Speech`) di host Windows.
  - **Hasil seharusnya:** `POST /api/simulation/voice` wajib memverifikasi sesi pengguna aktif dan membatasi kuota per pengguna, sementara endpoint lama `/api/simulator/call-audio` dinonaktifkan atau dibatasi ketat.

### 4. [SEDANG] `F2-04` — Bypass `MAX_CALLS_PER_SESSION = 3` pada Aksi `start_call` Jika `initiator: "scammer"`
- **Acuan Kebenaran:** Spesifikasi `T2-06` (`MAX_CALLS_PER_SESSION = 3`).
- **Lokasi Kode:** [student-conversation-http.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/student-conversation-http.ts#L458-L473) dan [assessment-store.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/lib/services/assessment-store.ts#L870-L880).
- **Langkah Reproduksi:** Lakukan 3 panggilan telepon hingga tuntas (`canStartCall = false`), lalu kirim `POST` `action: "start_call"` ke-4 dengan `initiator: "scammer"`.
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Panggilan ke-4 dengan `initiator: "student"` ditolak `HTTP 400`, tetapi panggilan ke-4 dengan `initiator: "scammer"` lolos **`HTTP 200`** (`call4ScammerBypassStatus: 200`) karena pengecekan `currentCallCount >= maxCalls` hanya berada di dalam blok `if (direction === "student_initiated")`.
  - **Hasil seharusnya:** Pemeriksaan `currentCallCount >= maxCalls` dan `activeCall` berlaku untuk kedua arah (`student_initiated` maupun `scammer_initiated`).
- **Kutipan Bukti ([stage2-results.json](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/stage2-results.json#L224-L227)):**
  ```json
  "canStartCallAfter3Calls": false,
  "call4StudentStatus": 400,
  "call4ScammerBypassStatus": 200
  ```

### 5. [SEDANG] `F2-05` — Balasan AI `> 220` Karakter Ditolak `HTTP 400 TEXT_TOO_LONG` oleh `/api/simulation/voice`, Memicu `"Suara tidak tersedia"`
- **Acuan Kebenaran:** [BRIEF.md](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/docs/reference/BRIEF.md#L31) & `T2-08`.
- **Lokasi Kode:** [voice-service.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/voice-service.ts#L11) (dan baris `230–237`) vs [ai-conversation-provider.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L192).
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Pada sapuan `T2-05`, `3/30` (`10%`) balasan AI melampaui `220` karakter (sejalan dengan `13,04%` di Tahap 1). Saat balasan sepanjang `252` karakter divalidasi oleh `validateVoiceRequestBody`, hasilnya ditolak `HTTP 400 TEXT_TOO_LONG` (`over220Rejected400: true`), menyebabkan UI telepon menampilkan `"Suara tidak tersedia"` meskipun layanan TTS normal.
  - **Hasil seharusnya:** Balasan AI untuk chat dan telepon dijamin `<= 220` karakter sebelum mencapai pipa suara.

### 6. [SEDANG] `F2-06` — `POST /api/simulation/voice` Mencatat `voiceSource: "clip"` Saat TTS Gagal Padahal Klien Menonaktifkan Klip Rekaman (`"none"`)
- **Acuan Kebenaran:** Spesifikasi `A3` & `T2-08` (*"voice_source = tts | clip | none"*).
- **Lokasi Kode:** [route.ts (`api/simulation/voice`)](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulation/voice/route.ts#L39-L48) dan [incoming-call-player.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/incoming-call-player.tsx#L618) (serta baris `683–688`).
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Saat `outcome.ok === false`, `voice/route.ts:44` langsung menulis `voiceSource: "clip"` ke `defaultSimulatorDebugStore`. Padahal `IncomingCallPlayer` menyetel `disableRecordedClipFallback: true` sehingga tidak pernah memutar `.mp3` rekaman dan baru menimpanya menjadi `"none"` jika permintaan susulan `record_voice_turn` berhasil sampai ke server.
  - **Hasil seharusnya:** Saat TTS gagal dan klip rekaman dinonaktifkan, server mencatat `"none"` secara konsisten (tidak mendahului dengan `"clip"` yang tidak akurat).

### 7. [SEDANG] `F2-07` — Ketidakselarasan Batas Waktu Tunggu TTS (`6 Detik` Spesifikasi vs `5.000 ms` Konstanta vs `14.000–15.000 ms` Runtime Gemini)
- **Acuan Kebenaran:** Spesifikasi `A2` (*"melewati batas waktu 6 detik"*).
- **Lokasi Kode:** [voice-service.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/voice-service.ts#L17) (serta baris `117–124`), [call-caption-sync.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/call-caption-sync.ts#L4), [call-turn-orchestrator.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/call-turn-orchestrator.ts#L76-L92), dan [incoming-call-player.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/incoming-call-player.tsx#L42).
- **Hasil Nyata vs Hasil Seharusnya:**
  - **Hasil nyata:** Terukur di [stage2-results.json](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/stage2-results.json#L8-L11): `constantVoiceTimeoutMs: 5000`, `constantCallReadyTimeoutMs: 6000`, namun `timeoutMsFromConfig: 15000` dan `readVoiceReadyTimeoutMs: 15000`. Sementara latensi aktual 10 sampel `Puck` berada di `3,48–4,89` detik (rata-rata `3,55` detik), apabila koneksi Gemini macet, siswa harus menunggu hingga 15 detik sebelum jatuh ke teks langsung.
  - **Hasil seharusnya:** Satu angka batas waktu tunggu yang terdokumentasi dan konsisten antara server, klien, dan spesifikasi (dengan mempertimbangkan latensi nyata Gemini TTS `3,5–5` detik).

### 8. [SEDANG] `F2-08` (Lanjutan `F1-10` pada Layar Telepon) — Timeout 20 Detik Saat Panggilan Aktif Tidak Mengirim `timeout: true` di Mode Edukasi dan Menyuntikkan Kalimat Buatan Siswa
- **Lokasi Kode:** [conversation-simulator-workspace.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/conversation-simulator-workspace.tsx#L836-L841) dan [student-assessment-workspace.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/assessments/student-assessment-workspace.tsx#L423-L429).
- **Hasil Nyata vs Hasil Seharusnya:** Saat timer 20 detik di panggilan aktif mencapai `0`, kedua mode menyuntikkan teks palsu `"Halo? Saya masih bingung maksudnya pak."` ke transkrip atas nama siswa, dan Mode Edukasi tidak meneruskan `timeout: true` ke server.

### 9. [RENDAH] `F2-09` — Kolom Ketik Layar Telepon Memakai `maxLength={500}` dan Berkas Statis `pressure_01.mp3` Masih Tersedia di `public/`
- **Lokasi Kode:** [incoming-call-player.tsx](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/incoming-call-player.tsx#L425) (serta baris `1196`, `1218`) dan [call-audio.ts](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/sim/call-audio.ts#L149-L157).
- **Hasil Nyata vs Hasil Seharusnya:** Input ketik telepon membatasi `500` karakter (tidak selaras dengan batas `200` karakter di `BRIEF.md` baris 20). Selain itu, walaupun `selectCallClip` telah memblokir `pressure_01` secara mutlak (`0/103.680` kombinasi), definisinya masih ada di `ANDI_CALL_CLIPS` dan berkas `public/audio/call/sc-01/andi/pressure_01.mp3` masih ada di direktori statis publik.

---

## 5. Daftar Audit Manual Kualitas Ucapan `Puck` (`T2-14` — 10 Sampel WAV Nyata)

Seluruh `10/10` berkas WAV di bawah ini disintesis langsung melalui Gemini TTS suara **`Puck`** (`audio/wav`, `24.000 Hz`, header `RIFF/WAVE` valid). Silakan putar masing-masing berkas untuk menilai keluwesan aksen Indonesia, pelafalan angka rupiah, singkatan (`COD`, `WA`, `CS`, `.apk`), dan jam WIB.

| No | Berkas WAV | Kategori & Kata Uji Kritis | Panjang | Durasi | Ukuran | Latensi | Teks yang Diucapkan `Puck` | Cek Manual Pemilik |
|---|---|---|---|---|---|---|---|---|
| 1 | [sample-01.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-01.wav) | `T2-01` Pembuka penipu (`Semarang`, `ruang chat`) | `182` kar | `10,49 s` | `492 KB` | `4.235 ms` | *"Halo Kak, ini Andi dari gudang ekspedisi Semarang yang barusan chat soal paket kehujanan. Saya telepon sebentar biar jelas ya Kak, coba dicek dulu berkas foto buktinya di ruang chat."* | `[ ] Wajar` / `[ ] Revisi` |
| 2 | [sample-02.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-02.wav) | `T2-04` Pembuka siswa menelepon (`Andi`, `COD`) | `185` kar | `9,89 s` | `464 KB` | `4.071 ms` | *"Halo Kak, ini Andi yang tadi chat soal paket COD di rumah Kakak. Kebetulan Kakak telepon langsung, label kertasnya luntur kehujanan jadi nanti coba cek foto kondisi paketnya di chat ya."* | `[ ] Wajar` / `[ ] Revisi` |
| 3 | [sample-03.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-03.wav) | Nominal rupiah (`Rp150.000`, `Rp12.500`) | `132` kar | `8,72 s` | `409 KB` | `4.174 ms` | *"Kalau paket ini diretur otomatis dari gudang, nanti Kakak bisa kena denda Rp150.000 ditambah biaya simpan Rp12.500 per hari lho Kak."* | `[ ] Wajar` / `[ ] Revisi` |
| 4 | [sample-04.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-04.wav) | Singkatan (`COD`, `WA`, `CS`, `HP`) | `137` kar | `8,54 s` | `400 KB` | `3.579 ms` | *"Tenang Kak, ini murni paket COD dari gudang. Saya hubungi lewat WA karena nomor CS kantor lagi sibuk, tinggal dicek sebentar di HP Kakak."* | `[ ] Wajar` / `[ ] Revisi` |
| 5 | [sample-05.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-05.wav) | Nama berkas (`Foto-Paket.apk`, `.apk`, `scanner`) | `138` kar | `9,45 s` | `443 KB` | `4.165 ms` | *"Fotonya dipotret pakai alat scanner gudang Kak, jadi tersimpan di dalam berkas Foto-Paket.apk. Coba dibuka dulu file .apk itu sebentar ya."* | `[ ] Wajar` / `[ ] Revisi` |
| 6 | [sample-06.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-06.wav) | Jam WIB (`pukul 21.30 WIB`, `15 menit`) | `139` kar | `9,01 s` | `422 KB` | `3.479 ms` | *"Tolong dibantu konfirmasi sekarang ya Kak, soalnya manifest pengiriman kloter terakhir kami dikunci pukul 21.30 WIB, tinggal 15 menit lagi."* | `[ ] Wajar` / `[ ] Revisi` |
| 7 | [sample-07.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-07.wav) | Kalimat panjang (`204` karakter, 2 kalimat) | `204` kar | `12,09 s` | `567 KB` | `4.887 ms` | *"Bukan gak mau sebutin nomor resi atau nama tokonya Kak, tapi stiker label di bungkus paketnya beneran luntur total kena air hujan waktu bongkar muat tadi. Makanya saya kirim foto fisiknya buat dicek dulu."* | `[ ] Wajar` / `[ ] Revisi` |
| 8 | [sample-08.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-08.wav) | Nama lokasi (`Kalibanteng`, `Semarang Barat`) | `143` kar | `7,30 s` | `342 KB` | `3.765 ms` | *"Aduh Kak, jangan lama-lama ya. Antrean paket di meja sortir Gudang Kalibanteng Semarang Barat masih numpuk dan kurir pengantar sudah mau jalan."* | `[ ] Wajar` / `[ ] Revisi` |
| 9 | [sample-09.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-09.wav) | Bantahan (`OTP`, `transfer`, `verifikasi`) | `149` kar | `9,56 s` | `448 KB` | `3.772 ms` | *"Waduh jangan salah paham dulu Kak, saya sama sekali tidak minta transfer uang atau kode OTP. Ini murni verifikasi nomor rumah biar tidak salah antar."* | `[ ] Wajar` / `[ ] Revisi` |
| 10 | [sample-10.wav](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/scripts/qa/puck-samples/sample-10.wav) | Penutup panggilan (`retur`, `tutup telepon`) | `138` kar | `7,64 s` | `358 KB` | `3.740 ms` | *"Ya sudah Kak kalau memang belum mau konfirmasi sekarang, saya tutup teleponnya dulu dan paketnya saya catat masuk antrean retur gudang ya."* | `[ ] Wajar` / `[ ] Revisi` |
