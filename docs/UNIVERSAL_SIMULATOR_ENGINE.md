# Universal Simulator Engine — Spesifikasi Teknis & Runtime (Tahap 03)

Dokumen ini menjelaskan arsitektur, pembagian tanggung jawab, semantik event, dan mode diagnostik pengembang pada **Universal Simulator Engine** (`src/features/simulator/`).

---

## 1. Prinsip Arsitektur

**ONE UNIVERSAL SIMULATOR ENGINE + EIGHT SCENARIO PACKAGES**

Mesin simulator bersifat *scenario-independent* dan memuat konfigurasi skenario melalui `SCENARIO_REGISTRY`.

---

## 2. Semantik Event yang Diperbaiki

Untuk mencegah kesalahan pencatatan antara tindakan penipu dan tindakan siswa:
1. **Saat Inisialisasi Sesi (`createInitialSessionState`)**:
   - Hanya mencatat `SESSION_STARTED` dan `SCAMMER_MESSAGE_GENERATED`.
   - **Tidak pernah** mencatat `STUDENT_ATTACHMENT_OPENED`, `STUDENT_SIMULATED_INSTALLATION_CONFIRMED`, `SIMULATED_PERMISSION_GRANTED`, maupun `SCAMMER_ATTACHMENT_PRESENTED` pada awal sesi.
2. **Saat Penipu Memperkenalkan Lampiran (`APK_PERSUASION`)**:
   - Mencatat `SCAMMER_ATTACHMENT_PRESENTED` (`Foto_Label_Paket.apk`) dan `SCAMMER_INSTALLATION_URGED`.
   - Mengirimkan lampiran di chat tidak sama dengan siswa membuka atau memasangnya.
3. **Saat Siswa Berinteraksi dengan Modul Simulasi (`applySimulatorAction`)**:
   - Hanya interaksi eksplisit pada antarmuka simulasi yang menghasilkan `STUDENT_ATTACHMENT_OPENED`, `STUDENT_SIMULATED_INSTALLATION_CONFIRMED`, `SIMULATED_PERMISSION_GRANTED`, dan `SIMULATED_PERMISSION_REVOKED`.

---

## 3. Antarmuka Siswa vs. Mode Diagnostik Pengembang (Dev Debug Mode)

- **Mode Siswa Normal (Default — `debugMode = false`)**:
  - Menampilkan antarmuka pesan yang bersih dan realistis: profil pengirim, status percakapan yang halus, gelembung pesan dengan waktu kirim, kartu objek lampiran fiktif `Foto_Label_Paket.apk · 6,4 MB` (ketika telah dikirim pada tahap `APK_PERSUASION`), kolom input teks bebas, dan pengingat privasi.
  - Menyembunyikan seluruh label teknis internal (`UNKNOWN`, kode stage `01 · OPENING`, ID node internal, flag skenario, dan log event mentah).
- **Mode Diagnostik Pengembang (`debugMode = true`)**:
  - Dapat diaktifkan oleh pengembang/penguji melalui tombol `Debug (Dev)` di bagian atas ruang simulasi untuk memeriksa tahap state machine, intent yang terdeteksi pada tiap pesan, jalur perilaku siswa (`activePathway`), topik aktif, strategi dialog, jeda waktu ketik (`primaryDelayMs`), flag aktif, serta riwayat event teknis.

---

## 4. Modul Inti Conversation Intelligence & Validasi Fakta

- `engine/conversation-context.ts`: Membangun dan memperbarui `ConversationContextMemory` lintas giliran (`introducedObjects`, `apkIntroduced`, `urgencyIntroduced`, `lastSubstantiveStudentQuestion`) serta menganalisis 12 perilaku komunikasi siswa (`StudentDiscourseAct`, `StudentSubQuestionTopic[]`, dan `StudentObjectionType[]`).
- `engine/dialogue-strategy-engine.ts` & `engine/dialogue-policy.ts`: Memilih salah satu dari 12 strategi dialog penipu (`DialogueStrategyType`), mengevaluasi keputusan progresi tahap kondisional (`StageProgressionDecision`), dan menghitung profil waktu ketik variabel (`700–2000 ms`).
- `engine/scenario-controller.ts` & `engine/response-validator.ts`: Bertindak sebagai **Scenario Controller** dan validator untuk merekonsiliasi usulan model AI (`StructuredAIConversationOutput`), memvalidasi konsistensi fakta skenario, menyaring keselamatan edukasi, dan menjaga anti-pengulangan (`preventResponseRepetition`).
- `providers/conversation-provider.ts`, `providers/ai-conversation-provider.ts`, `providers/rule-based-provider.ts`, & `providers/ai-config.ts`: Abstraksi penyedia percakapan asinkron dengan dukungan titik akhir OpenAI-compatible sisi server (`POST /api/simulator/conversation`) melalui env `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, serta fallback otomatis aman ke penyedia berbasis aturan bila kredensial belum tersedia.
- `runtime/conversation-orchestrator.ts` & `runtime/server-conversation-handler.ts`: Mengelola pengiriman pesan asinkron ke endpoint server (pesan siswa langsung tampil → indikator mengetik variabel `700–2000 ms` → gelembung balasan utama → gelembung balasan lanjutan bila relevan), pemulihan error tanpa merusak sesi, serta penguncian pengiriman duplikat.
- Dokumentasi rinci tersedia pada [CONVERSATION_CONTEXT_ARCHITECTURE.md](CONVERSATION_CONTEXT_ARCHITECTURE.md) dan [AI_CONVERSATION_ARCHITECTURE.md](AI_CONVERSATION_ARCHITECTURE.md).
