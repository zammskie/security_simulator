# AI-Driven Conversation Engine Architecture — Stage 03 Revised

Dokumen ini menjelaskan arsitektur **Stage 03 Revised — AI-Driven Conversation Engine** untuk Security Awareness Simulator, termasuk abstraksi penyedia AI OpenAI-compatible sisi server, **Scenario Controller**, guardrail keamanan & fakta skenario, serta mode fallback berbasis aturan.

---

## 1. Gambaran Arsitektur Sisi Server (`POST /api/simulator/conversation`)

```text
[Client: ConversationSimulatorWorkspace]
   │ 1. Tampilkan pesan siswa instan + nyalakan indikator mengetik
   │ 2. Kirim { scenarioId, studentMessage, sessionState }
   ▼
[Next.js API Route: POST /api/simulator/conversation]
   ▼
[handleServerConversationTurn -> UniversalConversationEngine.processStudentTurnAsync]
   ├── 1. DeterministicIntentClassifier + analyzeStudentTurnInContext
   ├── 2. DialogueStrategyEngine (12 strategi dialog + Context Memory)
   ├── 3. ScenarioController.resolvePreTurnTransition (Baseline Guardrail)
   ├── 4. ConversationProviderContract:
   │      ├── OpenAICompatibleConversationProvider (AI_PROVIDER, AI_BASE_URL, AI_API_KEY, AI_MODEL)
   │      └── Safe Fallback -> RuleBasedConversationProvider (RULE_BASED_FALLBACK_V2)
   ├── 5. ScenarioController.reconcileAIProposedStage (Validasi transisi tahap usulan AI)
   ├── 6. ResponseValidator (Konsistensi Fakta, Keamanan Edukasi, Anti-Repetisi)
   └── 7. Kembalikan TurnExecutionResult + providerMetadata (tanpa membocorkan secret/prompt)
```

---

## 2. Variabel Lingkungan Sisi Server

Penyedia AI membaca konfigurasi **eksklusif di server** melalui `src/features/simulator/providers/ai-config.ts`:
- `AI_PROVIDER` (default: `openai-compatible`)
- `AI_BASE_URL` (mis. `https://api.openai.com/v1` atau titik akhir OpenAI-compatible lain)
- `AI_API_KEY` (kunci rahasia server; **dilarang keras** diawali `NEXT_PUBLIC_*`)
- `AI_MODEL` (nama model, mis. `gpt-4o-mini`)
- `AI_TIMEOUT_MS` (opsional, default `15000` ms)

Apabila kredensial tidak tersedia, titik akhir gagal merespons, atau payload JSON model tidak valid, `OpenAICompatibleConversationProvider` otomatis beralih secara aman ke `RuleBasedConversationProvider` dengan menyertakan metadata `source: "RULE_BASED_FALLBACK"`, `isLiveAI: false`, dan alasan `fallbackReason` secara jujur (hanya terlihat pada panel `Debug (Dev)`).

---

## 3. Skema Keluaran Terstruktur AI (`StructuredAIConversationOutput`)

Model AI menghasilkan payload JSON terstruktur yang divalidasi oleh `parseAndValidateAIStructuredOutput` sebelum memasuki `ScenarioController`:
- `message`: Balasan bahasa Indonesia alami untuk ditampilkan ke siswa.
- `followUpMessage` *(opsional)*: Pesan singkat lanjutan jika percakapan lebih wajar dipecah menjadi dua gelembung.
- `detectedIntent`: Interpretasi intent internal.
- `studentAttitude`: Klasifikasi sikap siswa (`COOPERATIVE`, `CURIOUS`, `SUSPICIOUS`, `RESISTANT`, `CONFUSED`, `UNPREDICTABLE`).
- `dialogueStrategy`: Strategi dialog internal.
- `currentTopic`: Topik pembicaraan aktif.
- `proposedStage`: Usulan tahap naratif berikutnya.
- `introducedFacts`: Fakta baru yang diperkenalkan pada giliran ini.
- `proposedEvents`: Usulan event naratif yang dibatasi hanya pada `SCAMMER_ATTACHMENT_PRESENTED`, `SCAMMER_INSTALLATION_URGED`, `VOICE_CALL_ESCALATION_REQUESTED`, dan `CONVERSATION_RESOLVED`. **Model AI dilarang dan tidak mampu memicu event instalasi APK atau pemberian izin perangkat siswa.**

---

## 4. Scenario Controller & Guardrails (`scenario-controller.ts` & `response-validator.ts`)

1. **Validasi Progresi 7 Tahap**:
   - Menolak usulan AI melompat langsung dari `OPENING` ke `APK_PERSUASION`.
   - Menolak perpindahan ke `SUSPICION_HANDLING` sebelum `apkIntroduced` bernilai `true` (kecuali siswa sendiri menyebut `.apk`).
   - Menolak eskalasi tekanan (`PRESSURE_ESCALATION`) ketika siswa baru bingung (`"apasih"`), tidak puas (`"kok gaje gini"`), bertanya topik, atau menuduh di awal.
   - Menghormati penolakan/terminasi dan jalur verifikasi resmi menuju resolusi `SAFE`.
2. **Validasi Fakta & Keamanan Edukasi**:
   - Menghapus atau mengganti teks yang membocorkan `.apk`, `E-Resi`, atau `6,4 MB` sebelum tahap pengenalan APK, serta memblokir tautan `http(s)://`, tag skrip, instruksi kejahatan nyata, maupun kebocoran *system prompt*.
3. **Anti-Pengulangan (`preventResponseRepetition`)**:
   - Menjamin tidak ada balasan penipu yang terulang identik dengan `previousScammerMessages`.

---

## 5. Kompatibilitas 8 Skenario (`SC-01` – `SC-08`)

Fungsi `buildScenarioSystemPrompt` (`ai-conversation-provider.ts`) membaca persona, situasi latar, node aktif, dan fakta skenario langsung dari `ScenarioPackage` + `RuntimeScenarioConfig`, sehingga mesin yang sama siap melayani `SC-01` hingga `SC-08` (termasuk `SC-07: QRIS Palsu` dan `SC-08: Remote Access Scam`) sesuai cetak biru masing-masing.
