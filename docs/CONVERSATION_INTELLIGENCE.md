# Conversation Intelligence Architecture — Dialogue Strategy, Context Memory & Adaptive Timing

Dokumen ini mendokumentasikan arsitektur **Conversation System Overhaul (Tahap 03 Refinement)** yang mentransformasikan simulator dari pencocokan kata kunci statis menjadi simulasi percakapan penipu yang kontekstual, adaptif, dan memiliki perilaku waktu ketik realistis.

---

## 1. Prinsip Utama Sistem Percakapan

Simulasi percakapan pada **Security Awareness Simulator** dirancang menyerupai lawan bicara fiktif (*Andi — Petugas Pengiriman Kilat Express Semarang*) yang memiliki identitas konsisten, tujuan manipulasi bertahap, serta kemampuan beradaptasi terhadap sikap siswa.

Sistem ini **bukan**:
- Kuis pilihan ganda.
- Chatbot FAQ statis.
- Mesin yang memajukan tahap cerita secara paksa tanpa memedulikan isi pesan siswa.

Untuk setiap pesan siswa, mesin mengevaluasi 8 dimensi konteks:
1. Apa yang sebenarnya dikatakan siswa (`rawInput` & normalisasi slang bahasa Indonesia).
2. Pertanyaan spesifik apa yang diajukan (`subQuestions`, mendukung lebih dari satu pertanyaan dalam satu pesan).
3. Topik apa yang sedang dibahas (`detectedTopic`).
4. Apa yang telah dibicarakan pada giliran sebelumnya (`isFollowUpToPreviousTurn`, `isRepeatedQuestion`, `isMetaComplaintAboutResponse`).
5. Sikap dominan siswa saat ini (`apparentAttitude`: `COOPERATIVE`, `CURIOUS`, `SUSPICIOUS`, `RESISTANT`, `CONFUSED`, `UNPREDICTABLE`).
6. Tindak tutur siswa (`discourseAct`: `NEW_QUESTION`, `FOLLOW_UP_QUESTION`, `REPEATED_QUESTION`, `OBJECTION`, `CORRECTION_OF_PREVIOUS_RESPONSE`, `REFUSAL`, `COMPLIANCE`, `VERIFICATION_ATTEMPT`, `CONFUSION`, `TOPIC_SHIFT`, `CONVERSATION_END_ATTEMPT`, `GREETING_OR_ACK`, `UNCLEAR_INPUT`).
7. Tujuan taktis penipu pada tahap tersebut (`scammerObjective`).
8. Balasan paling relevan berikutnya serta keputusan apakah tahap naratif harus maju, bertahan di tahap saat ini, atau bercabang (`progressionDecision`).

---

## 2. Scammer Dialogue Strategy Engine (`dialogue-strategy-engine.ts` & `dialogue-policy.ts`)

`DialogueStrategyEngine` menentukan rencana taktis (`DialogueStrategyPlan`) pada setiap giliran menggunakan **12 strategi dialog internal**:

| Strategi (`DialogueStrategyType`) | Fungsi Taktis dalam Simulasi |
| --- | --- |
| `INITIAL_CONTACT` | Membangun alasan menghubungi siswa (konfirmasi paket atau klarifikasi pesan tidak terbaca). |
| `CONTEXT_ESTABLISHMENT` | Memperkenalkan situasi fiktif kendala label paket luntur pada resi `KX-88291044`. |
| `TRUST_BUILDING` | Menjaga kredibilitas kurir dengan menyebutkan identitas (`Andi`, `ID KE-SMG-409`, Gudang Kalibanteng Semarang). |
| `INFORMATION_PRESENTATION` | Menyajikan rincian tambahan secara bertahap (nama toko pengirim, isi paket, alasan label rusak) saat siswa bertanya kritis. |
| `PERSUASION` | Membujuk siswa membuka/memeriksa berkas fiktif `Foto_Label_Paket.apk`. |
| `REASSURANCE` | Menenangkan siswa yang bingung atau ragu dengan penjelasan sederhana sesuai tahap aktif. |
| `OBJECTION_HANDLING` | Menjawab keberatan spesifik siswa (mis. *"Saya tidak pesan COD"*, *"Kok pakai nomor pribadi"*, atau keluhan bahwa jawaban sebelumnya tidak nyambung). |
| `DEFLECTION` | Mengalihkan upaya verifikasi resmi (alasan status marketplace belum sinkron atau kamera gudang dikunci) maupun mengembalikan obrolan dari topik di luar konteks. |
| `URGENCY_AND_PRESSURE` | Menciptakan tekanan waktu keberangkatan armada kurir sore dan ancaman retur paket otomatis. |
| `SUSPICION_HANDLING` | Mengubah pendekatan ketika siswa mulai mencurigai ekstensi `.apk` dengan alasan teknis semu aplikasi *E-Resi*. |
| `ESCALATION` | Memperkenalkan eskalasi **Voice Call** ketika siswa terus mempertanyakan atau menolak bujukan di chat. |
| `CONVERSATION_RESOLUTION` | Menutup percakapan sesuai keputusan akhir siswa. |

### Aturan Progresi Tahap Kondisional (`evaluateStageProgressionPolicy`)
- **Tidak pernah melompat tahap secara paksa** ketika siswa mengirim pesan tidak jelas (`UNCLEAR_INPUT`), menyatakan kebingungan (`CONFUSION`), mengeluhkan jawaban tidak relevan (`CORRECTION_OF_PREVIOUS_RESPONSE`), atau mengalihkan topik (`TOPIC_SHIFT`).
- Ketika siswa berada di `PACKAGE_CONTEXT` dan mengajukan pertanyaan keingintahuan (`PATH_B_CURIOUS` — menanyakan nama toko pengirim, isi paket, biaya COD, atau alasan label luntur), penipu **bertahan di tahap `PACKAGE_CONTEXT`** untuk menjawab pertanyaan tersebut sebelum memperkenalkan berkas `.apk`.

---

## 3. Conversation Context Memory (`conversation-context.ts`)

Setiap sesi memelihara objek terstruktur `ConversationContextMemory` (`src/features/simulator/contracts/conversation-context-contracts.ts`) yang menyimpan:
- `currentTopic` & `topicHistory`: Riwayat topik pembicaraan lintas giliran.
- `currentStage` & `scammerObjective`: Tahap naratif dan tujuan penipu saat ini.
- `activePathway`: Jalur perilaku siswa yang sedang aktif (`PATH_A` s.d. `PATH_F`).
- `previousStudentMessages` & `previousScammerMessages`: Riwayat teks pesan kedua pihak.
- `lastUnresolvedStudentQuestion`: Pertanyaan siswa yang terakhir diajukan beserta daftar `subTopics`-nya (digunakan kembali apabila siswa mengeluh *"Bukan itu yang saya tanya"*).
- `answeredSubTopics` & `askedSubTopicCounts`: Melacak sub-topik yang sudah dijawab dan mendeteksi pertanyaan berulang (`isRepeatedQuestion`).
- `previousStudentObjections`: Daftar keberatan yang pernah diajukan siswa (`DID_NOT_ORDER_COD`, `PHOTO_CANNOT_BE_APK`, `FILE_SIZE_TOO_LARGE_FOR_PHOTO`, `PRIVATE_NUMBER_NOT_OFFICIAL`, `NOT_SHOWN_IN_OFFICIAL_APP`, `JUST_DELIVER_TO_ADDRESS`, `PREVIOUS_RESPONSE_IRRELEVANT`).
- `studentAttitude`: Skor kecurigaan (`suspicionScore`), skor kepatuhan (`cooperationScore`), penghitung kebingungan, penolakan, keberatan, dan sikap dominan.
- `introducedScenarioFacts`, `previousPersuasionAttempts`, `previousScammerExplanations`, dan `previousResponseStrategies`.

---

## 4. Adaptive Response Generation (`rule-based-response-provider.ts`)

`RuleBasedResponseProvider` (`RULE_BASED_CONTEXT_V2`) menggabungkan `ConversationTurnUnderstanding`, `DialogueStrategyPlan`, dan `ConversationContextMemory` untuk menghasilkan respons yang:
1. **Menjawab pertanyaan nyata siswa (termasuk Multi-Question)**: Jika siswa menanyakan dua hal sekaligus (mis. *"Ini dengan bapak siapa dan paketnya dari toko mana?"*), penipu menjawab kedua sub-topik tersebut dalam dua gelembung pesan pendek berurutan (`text` + `followUpText`).
2. **Menangani keluhan ketidakrelevanan (`CORRECTION_OF_PREVIOUS_RESPONSE`)**: Jika siswa menegur bahwa balasan sebelumnya tidak nyambung, penipu meminta maaf secara alami (*"Eh mohon maaf sekali Kak, tadi saya sambil menata tumpukan paket..."*) dan langsung menjawab pertanyaan siswa dari `lastUnresolvedStudentQuestion`.
3. **Menangani pergantian topik (`TOPIC_SHIFT`)**: Jika siswa bertanya hal tak terduga (seperti makan siang, cuaca hujan di Semarang, atau kegiatan sekolah), penipu menanggapi obrolan ringan tersebut secara manusiawi lalu mengarahkan kembali ke konteks paket.
4. **Menangani kebingungan (`CONFUSION`)**: Menjelaskan ulang situasi pada tahap aktif dengan bahasa yang lebih sederhana tanpa mengulang kalimat yang sama persis.

---

## 5. Realistic Chat Timing & Interaction Effects (`conversation-orchestrator.ts`)

Untuk menghilangkan kesan chatbot instan, `ConversationOrchestrator` bersama `computeChatTimingProfile` menerapkan alur interaksi bertahap:
1. Siswa mengirim pesan → gelembung pesan siswa **langsung tampil seketika** di layar percakapan (`onStudentMessageAppended`).
2. Sistem memproses pesan secara kontekstual (tidak ada pesan penipu masa depan yang di-*preload* sebelum siswa mengirim pesan).
3. Indikator **`"Kurir Kilat Express — Gudang Semarang sedang mengetik..."`** tampil secara visual (`onTypingStateChange(true)`).
4. Durasi pengetikan dihitung secara variabel di kisaran **`700–2200 ms`** berdasarkan panjang karakter balasan, tingkat kompleksitas wacana (`LOW`, `MEDIUM`, `HIGH`), dan nomor giliran sehingga jeda antar-pesan tidak pernah seragam/statis.
5. Apabila balasan terdiri atas dua pesan pendek berurutan (`followUpScammerMessage`), gelembung pertama ditampilkan lebih dulu (`onPrimaryScammerMessageDelivered`), diikuti jeda ketik singkat (`620–1150 ms`) sebelum gelembung kedua muncul.
6. Selama penipu sedang mengetik, tombol kirim dan input dikunci (`processingLock`) untuk mencegah pengiriman pesan ganda.

---

## 6. Enam Jalur Perilaku Siswa (Student Behavior Pathways)

| Jalur | Perilaku Siswa | Respons Adaptif Sistem |
| --- | --- | --- |
| `PATH_A_COOPERATIVE` | Menerima penjelasan awal dan menanyakan langkah berikutnya. | Melanjutkan narasi dari konteks paket ke pengenalan `Foto_Label_Paket.apk`. |
| `PATH_B_CURIOUS` | Mengajukan beberapa pertanyaan lanjutan (identitas, toko pengirim, isi barang, alasan label luntur). | Menjawab setiap pertanyaan secara spesifik dan menunda pengenalan APK sampai konteks paket terjawab. |
| `PATH_C_SUSPICIOUS` | Menantang keaslian kurir, nomor telepon pribadi, status COD, atau ekstensi `.apk`. | Mengubah taktik ke `OBJECTION_HANDLING` dan `SUSPICION_HANDLING`, lalu mengarah ke eskalasi Voice Call bila kecurigaan berlanjut. |
| `PATH_D_RESISTANT` | Menolak instruksi pemasangan APK dan memilih verifikasi resmi di aplikasi belanja. | Mencoba tekanan waktu terbatas (`URGENCY_AND_PRESSURE`), lalu mengarah ke resolusi aman (`SAFE`). |
| `PATH_E_CONFUSED` | Menyatakan tidak paham atau bingung dengan maksud kurir. | Memberikan penjelasan sederhana (`REASSURANCE`) tanpa memajukan tahap secara paksa. |
| `PATH_F_UNEXPECTED` | Mengirim topik di luar konteks atau ketikan acak (`"jkh"`). | Menanggapi secara luwes atau meminta klarifikasi kontekstual tanpa mengulang instruksi APK. |

---

## 7. Batasan Implementasi Saat Ini & Arsitektur Integrasi AI Masa Depan

### Kejujuran Batasan Tahap 03 (Deterministic Rule-Based)
- Pada Tahap 03, mesin menggunakan `DeterministicIntentClassifier`, `DialogueStrategyEngine`, dan `RuleBasedResponseProvider` (`RULE_BASED_CONTEXT_V2`).
- Meskipun telah diperkaya dengan normalisasi bahasa gaul/slang Indonesia, memori konteks multi-giliran, deteksi multi-pertanyaan, serta sintesis sub-topik, sistem ini **tetap deterministik berbasis aturan** dan bukan model bahasa besar (LLM) generatif bebas.
- Kalimat yang sangat kompleks di luar kamus pola domain akan ditangani melalui mekanisme klarifikasi kontekstual atau jembatan topik (*stage bridge*).

### Arsitektur Ekstensi AI Masa Depan (Tahap 04+)
- `AdaptiveResponseEngine` berkomunikasi melalui kontrak `ResponseProviderContract` (`src/features/simulator/providers/response-provider.ts`).
- Saat integrasi AI disetujui pada tahap berikutnya, `AIResponseProvider` dapat diimplementasikan dengan memanggil Route Handler server internal (`/api/simulator/respond`) yang meneruskan `ConversationContextMemory` dan `DialogueStrategyPlan` ke penyedia LLM tanpa pernah menaruh API key di kode klien (`NEXT_PUBLIC_*`).
