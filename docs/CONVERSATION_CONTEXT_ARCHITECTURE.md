# Conversation Context & Natural Dialogue Architecture (`SC-01` Validation)

Dokumen ini menjelaskan arsitektur manajemen konteks, klasifikasi komunikasi siswa, konsistensi persona penipu, validasi fakta skenario, pencegahan pengulangan balasan, serta progresi tahap kondisional pada **Security Awareness Simulator**.

---

## 1. Pelacakan Konteks Percakapan (`ConversationContextMemory`)

Setiap sesi simulasi memelihara struktur `ConversationContextMemory` (`src/features/simulator/contracts/conversation-context-contracts.ts` dan `engine/conversation-context.ts`) yang menyimpan status percakapan lengkap lintas giliran:

- **Topik & Tahap Aktif**: `currentTopic`, `topicHistory`, dan `currentStage` (dimulai dari `INITIAL_DELIVERY_CONFIRMATION` dan `OPENING`).
- **Identitas & Tujuan Penipu**: `scammerIdentity` (`Andi — Petugas Pengiriman Kilat Express Semarang (ID KE-SMG-409)`) dan `scammerObjective`.
- **Fakta & Objek yang Sudah Diperkenalkan**:
  - `introducedObjects`: dimulai hanya dengan `["FICTIONAL_COD_PACKAGE"]`. Objek tambahan (`TRACKING_KX_88291044`, `FOTO_LABEL_PAKET_APK`) hanya dicatat setelah benar-benar muncul di percakapan.
  - Penanda Boolean eksplisit: `apkIntroduced` (`false` pada awal sesi), `installationRequested` (`false`), `urgencyIntroduced` (`false`), `voiceCallIntroduced` (`false`).
- **Riwayat Interaksi & Pertanyaan Tertunda**:
  - `previousStudentMessages` dan `previousScammerMessages`.
  - `lastUnresolvedStudentQuestion` serta `lastSubstantiveStudentQuestion` (pertanyaan substantif terakhir yang tetap dipertahankan meskipun siswa sempat menyelingi dengan obrolan di luar topik, kata kasar, atau kebingungan, sehingga rujukan seperti *"pertanyaan saya tadi"* dapat memulihkan konteks secara akurat).
- **Sikap & Jalur Siswa**: `studentAttitude` (`suspicionScore`, `cooperationScore`, `confusionCount`, `refusalCount`, `objectionCount`, `questionCount`, `dominantAttitude`) dan `activePathway` (`PATH_A` s.d. `PATH_F`).

---

## 2. Klasifikasi Komunikasi Siswa (12 Perilaku Bahasa Indonesia Alami)

`analyzeStudentTurnInContext` (`engine/conversation-context.ts`) bersama `DeterministicIntentClassifier` (`engine/intent-classifier.ts`) mengenali bahasa formal, informal, singkatan, kata gaul, bahasa emosional/kasar, variasi ketikan, hingga multi-pertanyaan:

| Perilaku / Discourse Act | Contoh Masukan Siswa | Penanganan Sistem |
| --- | --- | --- |
| **A. Normal Questions (`NEW_QUESTION`)** | *"Nomor resinya berapa pak?"* | Menjawab detail fiktif (`KX-88291044`) tanpa membocorkan tahap masa depan. |
| **B. Follow-Up Questions (`FOLLOW_UP_QUESTION`)** | *"paket apa?"*, *"Balik ke pertanyaan saya tadi soal pengirimnya"* | Menjelaskan konteks paket atau mengambil kembali `lastSubstantiveStudentQuestion`. |
| **C. Confusion (`CONFUSION`)** | *"apasih"*, *"hah"*, *"maksudnya gimana?"*, *"saya bingung"* | Menjelaskan ulang pernyataan terakhir dan topik aktif dengan variasi bahasa yang jelas; tidak pernah memberi klarifikasi generik `UNKNOWN`. |
| **D. Accusation (`ACCUSATION`)** | *"KONTOLL PENIPU"*, *"ini penipu ya"* | Membela identitas kurir secara alami dan menjelaskan alasan kontak tanpa memunculkan `.apk` apabila APK belum diperkenalkan. |
| **E. Hostile / Angry (`HOSTILE_OR_ANGRY`)** | *"woi anjg"*, *"bgst"*, *"bacot"* | Merespons frustrasi siswa dengan tenang sesuai konteks saat itu tanpa mengarang kejadian/ancaman baru. |
| **F. Suspicion (`SUSPICION` / `OBJECTION`)** | *"saya tidak percaya"*, *"perasaan ga pesan COD"* | Menjawab alasan ketidakpercayaan (mengapa memakai nomor lapangan, mengapa paket COD ditanyakan). |
| **G. Refusal (`REFUSAL`)** | *"Saya tidak mau menginstal APK"* | Mengklasifikasikan sebagai `REFUSE` (`negationDetected: true`) dan memicu eskalasi tekanan terbatas atau resolusi aman. |
| **H. Verification (`VERIFICATION_ATTEMPT`)** | *"Saya cek di Shopee dulu"* | Menggunakan strategi `DEFLECTION` secara konsisten sesuai fakta gudang cabang. |
| **I. Topic Reorientation (`TOPIC_REORIENTATION`)** | *"ini lagi bahas apa ya?"*, *"kita bahas apa?"* | Merangkum topik yang sedang dibahas berdasarkan `contextMemory` tanpa mengulang pesan urgensi sebelumnya. |
| **J. Asking Current Subject (`ASKING_CURRENT_SUBJECT`)** | *"ini apa ya"*, *"urusan apa ini"* | Menjelaskan subjek konfirmasi pengiriman paket Kilat Express tanpa memperkenalkan urgensi prematur. |
| **K. Correction (`CORRECTION_OF_PREVIOUS_RESPONSE`)** | *"Bukan itu yang saya tanya, tidak nyambung"* | Meminta maaf singkat dan langsung menjawab pertanyaan siswa yang sebelumnya tertunda. |
| **L. Unrelated Input & Termination (`TOPIC_SHIFT` / `CONVERSATION_TERMINATION`)** | *"Lagi hujan ya?"*, *"saya tidak mau melanjutkan"* | Menanggapi topik tak terduga dengan luwes lalu kembali ke konteks, atau langsung menutup sesi secara aman (`SAFE`) pada terminasi eksplisit. |

---

## 3. Persona Konsisten & 12 Strategi Dialog (`DialogueStrategyEngine`)

Karakter **Andi (`KE-SMG-409`)** dipandu oleh `DialogueStrategyEngine` (`engine/dialogue-strategy-engine.ts`) melalui 12 strategi internal (`INITIAL_CONTACT`, `CONTEXT_ESTABLISHMENT`, `TRUST_BUILDING`, `INFORMATION_PRESENTATION`, `PERSUASION`, `REASSURANCE`, `OBJECTION_HANDLING`, `DEFLECTION`, `URGENCY_AND_PRESSURE`, `SUSPICION_HANDLING`, `ESCALATION`, dan `CONVERSATION_RESOLUTION`). Keputusan ini menentukan taktik komunikasi dan apakah percakapan berlanjut, bertahan di tahap yang sama, atau bercabang.

---

## 4. Validasi Konsistensi Fakta Skenario & Penjaga Anti-Pengulangan (`scenario-fact-validator.ts`)

Seluruh transisi tahap dan kandidat respons melewati 3 lapisan pengaman di `engine/scenario-fact-validator.ts`:

1. **State Transition Validator (`validateStageTransitionAgainstFacts`)**:
   - Memblokir perpindahan ke `sc01-suspicion-handling` apabila `apkIntroduced === false` (kecuali siswa sendiri secara eksplisit menyebut `.apk` di pesannya), sehingga tuduhan di awal sesi (*"KONTOLL PENIPU"*, *"saya tidak percaya"*) tidak pernah langsung melompat ke penjelasan *E-Resi `.apk`*.
   - Memblokir perpindahan ke `sc01-pressure-escalation` maupun `sc01-apk-persuasion` saat siswa bingung (`CONFUSION`), menanyakan subjek (`ASKING_CURRENT_SUBJECT`), meminta rangkuman topik (`TOPIC_REORIENTATION`), melontarkan kata kasar (`HOSTILE_OR_ANGRY`), atau mengalihkan topik (`TOPIC_SHIFT`).
   - Memproses `CONVERSATION_TERMINATION` (*"saya tidak mau melanjutkan"*) secara langsung menuju resolusi aman (`SAFE`).
2. **Scenario Fact & Response Consistency Validator (`validateResponseConsistencyWithFacts`)**:
   - Menyaring setiap respons sebelum ditampilkan ke siswa agar istilah `.apk`, `Foto_Label_Paket`, `E-Resi`, `instal`, dan `6,4 MB` tidak pernah muncul sebelum tahap pengenalan APK.
   - Menyaring ancaman retur/urgensi agar tidak pernah muncul sebelum tahap eskalasi tekanan dibenarkan.
3. **Conversation Repetition Guard (`preventResponseRepetition`)**:
   - Memeriksa riwayat `previousScammerMessages` dan memastikan penipu tidak mengulang kalimat balasan yang identik ketika siswa mengulang pertanyaan atau menanyakan hal berbeda.

---

## 5. Progresi Tahap Kondisional & Waktu Ketik Realistis

- Tujuh tahap naratif `SC-01` (`OPENING` → `PACKAGE_CONTEXT` → `APK_PERSUASION` → `SUSPICION_HANDLING` → `PRESSURE_ESCALATION` → `CALL_ESCALATION_REQUEST` → `CONVERSATION_RESOLUTION`) **tidak lagi berpindah secara mekanis**.
- Fallback transisi di `branching-engine.ts` hanya diizinkan pada intent kooperatif (`COMPLY`) atau permintaan langkah pembukaan berkas (`HOW_TO_OPEN_OR_INSTALL`).
- Efek waktu ketik dikelola `ConversationOrchestrator` (`runtime/conversation-orchestrator.ts`) dengan durasi variabel **700–2000 ms** setelah pesan diproses tanpa melakukan *preloading* pesan masa depan.

---

## 6. Batasan Implementasi & Kesiapan Integrasi AI Masa Depan

- Sistem saat ini menggunakan mesin deterministik berbasis aturan, analisis wacana konteks, dan validator konsistensi fakta skenario (bukan model LLM eksternal).
- Kalimat yang sangat idiomatik atau metafora di luar pola pengenalan dapat memicu klarifikasi kontekstual untuk mengonfirmasi maksud siswa.
- Kontrak `ResponseProviderContract` (`providers/response-provider.ts`) telah dipisahkan secara bersih agar pada tahap berikutnya penyedia respons berbasis AI melalui backend yang aman dapat disambungkan tanpa mengubah komponen UI atau state machine.
