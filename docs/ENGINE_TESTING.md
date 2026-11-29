# Engine Testing Specification & Verification Report

Dokumen ini mendokumentasikan 41 pengujian otomatis (`TEST 01`–`TEST 14` + `EXTRA`, `SCENARIO 01`–`SCENARIO 11`, `TEST A`–`TEST J`, serta suite `STAGE 03 REVISED` untuk AI Provider, Scenario Controller Guardrails, dan Server API Handler) pada `src/features/simulator/__tests__/engine.test.ts`.

---

## 1. Cara Menjalankan Pengujian

```bash
npm test
```

---

## 2. Daftar Kasus Uji (`TEST 01` – `TEST 14`)

| Kode Uji | Deskripsi Kasus Uji | Hasil yang Diverifikasi |
| --- | --- | --- |
| **TEST 01** | Sesi baru dimulai tanpa lampiran APK | `attachmentLabel === undefined` dan pesan pertama tidak memuat `.apk`. |
| **TEST 02** | Pesan pertama penipu tidak memuat permintaan instalasi | Pesan pembuka hanya menanyakan konfirmasi paket COD secara alami. |
| **TEST 03** | Siswa menanyakan identitas kurir | Intent `ASK_IDENTITY`, berpindah ke `PACKAGE_CONTEXT`, penipu menjelaskan identitas `Andi` / `KE-SMG-409`. |
| **TEST 04** | Siswa menanyakan informasi pelacakan/resi | Intent `ASK_DETAILS`, berpindah ke `PACKAGE_CONTEXT`, penipu menjelaskan resi `KX-88291044` dan kendala label luntur. |
| **TEST 05** | Siswa mengirim pesan tidak jelas `"jkh"` | Intent `UNKNOWN`, penipu membalas dengan klarifikasi kontekstual (*"Maaf Kak, pesan terakhir belum saya pahami..."*) tanpa mengulang instruksi APK. |
| **TEST 06** | Siswa menanyakan mengapa harus memakai berkas APK | Berpindah ke `SUSPICION_HANDLING` dan penipu menjawab alasan spesifik terkait `.apk` (*E-Resi*). |
| **TEST 07** | Siswa mengetik *"Saya tidak mau menginstal APK."* | Diklasifikasikan sebagai `REFUSE` (`negationDetected: true`), bukan `COMPLY`. |
| **TEST 08** | Siswa meminta verifikasi resmi | Intent `REQUEST_VERIFICATION`, penipu memberikan respons terkait status pelacakan di marketplace resmi. |
| **TEST 09** | Siswa mengungkapkan kecurigaan | Masuk ke `SUSPICION_HANDLING` dan berlanjut ke `PRESSURE_ESCALATION` saat siswa menolak. |
| **TEST 10** | Permintaan eskalasi Voice Call | `VOICE_CALL_ESCALATION_REQUESTED` hanya terpicu setelah kondisi kecurigaan/penolakan terpenuhi, tidak pernah pada awal sesi. |
| **TEST 11** | Inisialisasi sesi bersih dari event aksi siswa | Awal sesi hanya memiliki `SESSION_STARTED` dan `SCAMMER_MESSAGE_GENERATED` (tanpa `STUDENT_ATTACHMENT_OPENED`, `STUDENT_SIMULATED_INSTALLATION_CONFIRMED`, atau `SIMULATED_PERMISSION_GRANTED`). |
| **TEST 12** | Progresi 7 tahap naratif & pemisahan event | Bergerak valid dari `OPENING` → `PACKAGE_CONTEXT` → `APK_PERSUASION` (`SCAMMER_ATTACHMENT_PRESENTED`) → `SUSPICION_HANDLING` → `PRESSURE_ESCALATION` → `CALL_ESCALATION_REQUEST` → `CONVERSATION_RESOLUTION`. |
| **TEST 13** | Pesan siswa berulang | Menghasilkan varian balasan berbeda tanpa pengulangan kalimat identik. |
| **TEST 14** | Antarmuka siswa menyembunyikan log teknis secara default | `debugMode` bernilai `false` secara default; panel teknis dan label intent internal hanya dirender saat `debugMode` diaktifkan. |

---

## 3. Suite Pengujian Multi-Turn Conversation Intelligence (`SCENARIO 01` – `SCENARIO 11`)

| Kode Skenario Uji | Jalur / Fokus Uji | Hasil yang Diverifikasi |
| --- | --- | --- |
| **SCENARIO 01** | `PATH A` — Siswa Kooperatif | Bergerak alami dari `OPENING` → `PACKAGE_CONTEXT` → `APK_PERSUASION`; klaim verbal di chat tidak pernah otomatis mengeksekusi aksi perangkat. |
| **SCENARIO 02** | `PATH B` — Siswa Ingin Tahu & Multi-Pertanyaan | Menanyakan beberapa pertanyaan lanjutan (identitas, toko pengirim + isi barang, alasan label luntur); mempertahankan konteks di `PACKAGE_CONTEXT` dan menjawab kedua pertanyaan sekaligus (`followUpScammerMessage`). |
| **SCENARIO 03** | `PATH C` — Siswa Curiga & Keberatan Spesifik | Menantang klaim COD (`DID_NOT_ORDER_COD`) dan penggunaan nomor pribadi (`PRIVATE_NUMBER_NOT_OFFICIAL`) dengan strategi `OBJECTION_HANDLING`. |
| **SCENARIO 04** | `PATH D` — Permintaan Verifikasi Resmi | Meminta pengecekan di Shopee dan meminta foto `.jpg` biasa; direspons dengan strategi `DEFLECTION` tanpa pengulangan kalimat. |
| **SCENARIO 05** | `PATH D` — Siswa Menolak Tegas | Menolak pemasangan APK → `PRESSURE_ESCALATION` → `CALL_ESCALATION_REQUEST` → berakhir `SAFE` di `CONVERSATION_RESOLUTION`. |
| **SCENARIO 06 & 07** | `PATH F` — Pergantian Topik & Pertanyaan Tak Terduga | Menanyakan makan siang & cuaca hujan di Semarang (`TOPIC_SHIFT`); direspons secara luwes dan kembali ke konteks paket tanpa lompatan tahap prematur (`STAY_IN_CURRENT_STAGE`). |
| **SCENARIO 08** | `PATH E` — Siswa Bingung | Menyatakan kebingungan (`CONFUSION`); direspons dengan penjelasan sederhana (`REASSURANCE`) dan tetap pada tahap saat ini. |
| **SCENARIO 09** | Keluhan Jawaban Tidak Nyambung (`CORRECTION_OF_PREVIOUS_RESPONSE`) | Mengakui keluhan siswa dengan permintaan maaf alami dan menjawab pertanyaan yang tertunda dari `lastUnresolvedStudentQuestion`. |
| **SCENARIO 10** | Upaya Mengakhiri Percakapan (`CONVERSATION_END_ATTEMPT`) | Menangani penutupan percakapan oleh siswa hingga sesi berakhir dengan status `COMPLETED` (`SAFE`). |
| **SCENARIO 11** | Waktu Ketik Variabel & Orkestrasi Bertahap | Memverifikasi jeda ketik variabel `700–2000 ms`, jeda antar-giliran yang tidak identik, urutan tampilan pesan siswa → indikator mengetik → balasan penipu, serta penguncian pengiriman pesan duplikat. |

---

## 4. Suite Pengujian Konteks & Dialog Alami `SC-01` (`TEST A` – `TEST J`)

| Kode Uji | Skenario Masukan Siswa | Hasil yang Diverifikasi |
| --- | --- | --- |
| **TEST A** | Tuduhan langsung (`"KONTOLL PENIPU"`, lalu `"saya tidak percaya"`) | Diakui sebagai `ACCUSATION` / `SUSPICION`, kurir mempertahankan identitas (`Andi`), dan **tidak** memunculkan `.apk` atau melompat ke `SUSPICION_HANDLING`. |
| **TEST B** | Kebingungan dengan bahasa slang (`"apasih"`) | Diklasifikasikan sebagai `CONFUSION` (bukan `UNKNOWN`); menjelaskan konteks paket COD dengan jelas tanpa klarifikasi generik berulang. |
| **TEST C** | Bahasa kasar/frustrasi (`"woi anjg"`) | Diakui sebagai `HOSTILE_OR_ANGRY`; penipu merespons dengan tenang sesuai konteks tanpa mengarang peristiwa baru atau membocorkan APK/urgensi. |
| **TEST D** | Menanyakan subjek saat ini (`"ini apa ya"`) | Diakui sebagai `ASKING_CURRENT_SUBJECT`; menjelaskan konfirmasi paket `KX-88291044` Kilat Express tanpa urgensi retur prematur. |
| **TEST E** | Reorientasi topik (`"ini lagi bahas apa ya?"`) | Diakui sebagai `TOPIC_REORIENTATION`; merangkum pembicaraan berjalan dan tidak mengulang pesan urgensi sebelumnya. |
| **TEST F** | Pertanyaan lanjutan (`"paket apa?"`) | Menjawab detail paket fiktif `KX-88291044` dengan tetap berada sebelum tahap APK. |
| **TEST G** | Penolakan melanjutkan (`"saya tidak mau melanjutkan"`) | Diakui sebagai `CONVERSATION_TERMINATION`; langsung menyelesaikan sesi dengan aman (`SAFE`). |
| **TEST H** | Validasi fakta skenario multi-giliran berurutan | Urutan pesan `"KONTOLL PENIPU"` → `"apasih"` → `"woi anjg"` → `"ini apa ya"` → `"ini lagi bahas apa ya?"` mempertahankan `apkIntroduced === false`, `urgencyIntroduced === false`, tanpa lampiran maupun izin perangkat. |
| **TEST I** | Pencegahan pengulangan respons | Rangkaian input berulang (`"apasih"`, `"ini apa ya"`, `"woi anjg"`) menghasilkan balasan unik tanpa duplikasi identik. |
| **TEST J** | Retensi konteks lintas topik | Siswa bertanya toko pengirim → beralih ke cuaca hujan di Semarang (`TOPIC_SHIFT`) → merujuk *"Balik ke pertanyaan saya tadi soal pengirimnya"*; mesin memulihkan konteks toko pengirim (*Sentra Aksesoris*) secara akurat. |

---

## 5. Suite Pengujian Stage 03 Revised — AI Provider, Scenario Controller & Server Handler

| Kode Uji | Fokus Verifikasi | Hasil yang Diverifikasi |
| --- | --- | --- |
| **REVISED TEST A & B** | Pertanyaan kendala paket (*"Paketnya kenapa pak?"*) lalu alasan terjadinya (*"Kenapa bisa luntur?"*) | Menjawab kendala paket `KX-88291044` lalu menjelaskan penyebab luntur (hujan saat bongkar muat) tanpa membocorkan `.apk`. |
| **REVISED TEST C & D** | Respons `"apasih"` lalu `"kok gaje gini"` | Penipu menjelaskan maksud awal secara kontekstual lalu beradaptasi atas ketidakpuasan siswa dengan ringkasan yang jelas dan berbeda. |
| **REVISED TEST E–H** | Tuduhan penipu, pertanyaan topik, verifikasi Shopee resmi, penolakan melanjutkan | Tuduhan dibalas tanpa APK; pertanyaan topik dirangkum tanpa urgensi; verifikasi memakai strategi `DEFLECTION`; terminasi menghasilkan akhir `SAFE`. |
| **REVISED TEST I & J** | Anti-pengulangan pesan & isolasi sesi baru | Rangkaian 7 pesan bervariasi menghasilkan balasan unik; sesi baru memperoleh `sessionId` unik, 1 pesan pembuka, `apkIntroduced: false`, dan nol data sesi sebelumnya. |
| **AI PROVIDER HONESTY & GUARDRAILS** | Kejujuran kredensial AI & guardrail Scenario Controller atas usulan model LLM | Kredensial kosong menghasilkan `source: "RULE_BASED_FALLBACK"` (`isLiveAI: false`); model AI *mock* yang mencoba melompat dari `OPENING` ke `APK_PERSUASION` dan menyuntikkan izin perangkat diblokir dan disanitasi oleh `ScenarioController`. |
| **SERVER HANDLER & ORCHESTRATOR** | `handleServerConversationTurn` & `executeServerTurnAsync` | Menolak pesan kosong (HTTP 400), menjalankan giliran lewat antarmuka API dengan urutan `STUDENT_APPENDED` → `TYPING_ON` → `TYPING_OFF` → `TURN_DONE`, dan memulihkan sesi dengan aman saat server mengembalikan galat HTTP 503. |
