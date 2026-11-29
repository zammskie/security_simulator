# SC-01 — Deep Conversation Engine Diagnostic Audit

**Proyek:** Security Awareness Simulator  
**Ruang Lingkup:** Diagnostik murni (hanya baca & pengujian read-only — tidak ada modifikasi kode aplikasi, dependensi, atau transisi ke Stage 04)  
**Tanggal Audit:** 16 November 2026  

---

## 1. Actual AI Provider Identification

Berdasarkan inspeksi langsung terhadap konfigurasi environment, route handler API, kontrak penyedia, dan implementasi runtime:

- **Status Konfigurasi Kredensial Server:**
  - Di root proyek hanya ditemukan [`.env.example`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/.env.example) (`AI_PROVIDER=openai-compatible`, `AI_BASE_URL=https://api.openai.com/v1`, `AI_API_KEY=` kosong, `AI_MODEL=` kosong). Tidak ada berkas `.env` maupun `.env.local`.
  - Pemeriksaan runtime fungsi [`getServerAIConfigurationSummary()`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-config.ts#L57-L66) mengembalikan:
    ```json
    {"configured":false,"provider":"openai-compatible","baseUrlConfigured":true,"modelName":null}
    ```
  - Variabel environment proses (`AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, serta alternatif seperti `OPENAI_API_KEY` / `GEMINI_API_KEY` / `ANTHROPIC_API_KEY`) tidak terkonfigurasi (`isConfigured: false`). Nilai rahasia tidak dibaca atau ditampilkan di luar status boolean di atas.
- **Apakah Model AI Nyata Terhubung Saat Ini?**
  - **TIDAK.** Saat ini **tidak ada model AI nyata (OpenAI, Gemini, Anthropic, atau endpoint LLM eksternal lainnya) yang aktif terhubung**.
- **Penyedia Percakapan yang Benar-Benar Berjalan di Runtime:**
  - Route [`POST /api/simulator/conversation`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulator/conversation/route.ts#L12-L25) memang memanggil [`defaultAIConversationProvider`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L435-L436) (`OpenAICompatibleConversationProvider`), namun karena `config.isConfigured === false`, baris [`ai-conversation-provider.ts#L330-L338`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L330-L338) langsung mengalihkan **setiap giliran** ke [`RuleBasedConversationProvider`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-provider.ts#L20-L94) (`providerId: "RULE_BASED_FALLBACK_V2"`, `source: "RULE_BASED_FALLBACK"`, `isLiveAI: false`, `fallbackReason: "MISSING_CREDENTIALS"`).
  - Di dalam `RuleBasedConversationProvider`, sistem memanggil [`RuleBasedResponseProvider`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L126-L258) (`RULE_BASED_CONTEXT_V2`), yaitu **kombinasi mesin aturan deterministik kontekstual (`buildContextualResponse`) yang berdampingan dengan respons statis berbasis intent & fallback dari node skenario (`SC-01/conversation.ts`)** serta bank klarifikasi statis di `response-validator.ts`.
  - Penjelasan jujur sistem sudah menandai `isLiveAI: false` pada `providerMetadata`, sehingga istilah *AI-Driven* pada arsitektur `Stage 03 Revised` baru berupa kontrak antarmuka & kesiapan adaptor, **belum menjadi percakapan LLM aktual pada runtime saat ini**.

---

## 2. Existing Conversation Architecture

Arsitektur percakapan saat ini mengimplementasikan pola **Hybrid Client State + Stateless Server Turn API**:

1. **Client UI & Session Holder:** [`ConversationSimulatorWorkspace`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/conversation-simulator-workspace.tsx#L26-L290) dipasang pada dua route:
   - Halaman briefing skenario [`src/features/scenarios/student-scenario-briefing.tsx#L100`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/scenarios/student-scenario-briefing.tsx#L100)
   - Halaman ruang simulasi penuh [`src/app/student/scenarios/[slug]/simulate/page.tsx#L43`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/student/scenarios/%5Bslug%5D/simulate/page.tsx#L43)
   - Komponen membuat instance [`ConversationOrchestrator`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/conversation-orchestrator.ts#L36-L44) melalui `useMemo` yang membungkus `createIsolatedRuntime()` ([`SimulatorRuntime`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/simulator-runtime.ts#L24-L143) + [`InMemorySessionManager`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/session-manager.ts#L16-L40)).
2. **State Source of Truth:** Seluruh objek `SimulatorSessionState` (pesan, intent, stage, branch decisions, flags, contextMemory, eventHistory) disimpan di React state client (`session`) dan disinkronkan ke `InMemorySessionManager` lokal browser. Server tidak menyimpan state sesi; setiap giliran mengirim ulang seluruh `sessionState` ke server melalui `POST /api/simulator/conversation`.
3. **Dual Execution Mode di Engine:** [`UniversalConversationEngine`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts#L98-L844) memiliki dua jalur eksekusi:
   - [`processStudentTurn`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts#L119-L169): jalur sinkron lokal untuk unit test deterministik (langsung memanggil `AdaptiveResponseEngine` -> `RuleBasedResponseProvider`).
   - [`processStudentTurnAsync`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts#L176-L250): jalur utama runtime web yang dipanggil server handler, menggunakan `ConversationProviderContract` (`OpenAICompatibleConversationProvider` -> fallback ke `RuleBasedConversationProvider`).
4. **Arsitektur Pengambilan Keputusan:** Setiap giliran melalui fase:
   `prepareStudentTurn` (Intent + Context Understanding + Dialogue Strategy Plan + Baseline Branching Transition) → `provider.generateResponse` (AI atau Rule-Based) → `reconcileAIProposedStage` (hanya jika `isLiveAI`) → `validateProposedResponse` (attachment injection, fact/safety overwrite, repetition guard) → `finalizeTurn` (mutasi state & update `contextMemory`).

---

## 3. Complete Response Pipeline

Tabel pelacakan jalur eksekusi aktual dari input siswa hingga rendering pesan penipu:

| No | Tahap Pipeline | File & Simbol | Tanggung Jawab | Input | Output | Kondisi Kegagalan / Lokasi Modifikasi / Penggantian Respons |
|---|---|---|---|---|---|---|
| 1 | Student Input & UI Form | [`conversation-simulator-workspace.tsx#L56-L91`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/conversation-simulator-workspace.tsx#L56-L91) (`handleSendMessage`) | Menangkap submit form, validasi input non-kosong, mencegah spam saat `isInactive`/`isTyping`/`isBusy()` | `inputText`, `session.sessionId` | Memicu `orchestrator.executeServerTurnAsync` | Diblokir jika status `!= IN_PROGRESS`, `isTyping`, atau `processingLock === true`. |
| 2 | Submission Handler & Optimistic UI | [`conversation-orchestrator.ts#L70-L229`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/conversation-orchestrator.ts#L70-L229) (`executeServerTurnAsync`) | Mengunci giliran (`processingLock`), membuat pesan optimistik siswa, menyalakan typing indicator, kirim `fetch` ke `/api/simulator/conversation`, mengeksekusi jeda ketik (`delayScale`) & 2 bubble berurutan | `sessionId`, `studentText`, `callbacks` | Memperbarui state client via callback & mengembalikan `TurnExecutionResult` | Network/HTTP `!response.ok` melempar error ke `onError` + rollback state. `cancelPendingTurn` membatalkan `AbortController` dan mengabaikan hasil async. |
| 3 | API Route & Validation | [`route.ts#L12-L25`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulator/conversation/route.ts#L12-L25), [`server-conversation-handler.ts#L48-L189`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/server-conversation-handler.ts#L48-L189) | Parse JSON, validasi `scenarioId`, panjang pesan `<= 1500`, `sessionState.status === "IN_PROGRESS"`, & `currentNodeId` | `Request` JSON (`scenarioId`, `studentMessage`, `sessionState`) | `ServerConversationSuccessResponse` (HTTP 200) atau Error (400/409/500) | Exception tak tertangkap di engine mengembalikan HTTP 500 generik tanpa fallback. |
| 4 | Intent Classification & Context Manager | [`intent-classifier.ts#L58-L539`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/intent-classifier.ts#L58-L539), [`conversation-context.ts#L162-L412`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-context.ts#L162-L412) (`analyzeStudentTurnInContext`) | Normalisasi slang, deteksi negasi, skor intent (`DEFAULT_INTENT_RULES` + `sc01CustomIntentRules`), deteksi `discourseAct`, `subQuestions`, `objections`, topik | `studentText`, `contextMemory`, `currentStage` | `IntentClassificationResult`, `ConversationTurnUnderstanding` | Pola frasa yang tidak tercantum jatuh ke `GENERAL_QUESTION` (0.58) atau `UNKNOWN` (0.25), mis. `"Jadi saya harus apa?"`. |
| 5 | Dialogue Strategy & Pre-Turn Branching | [`dialogue-strategy-engine.ts#L16-L93`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-strategy-engine.ts#L16-L93), [`dialogue-policy.ts#L16-L148`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-policy.ts#L16-L148), [`branching-engine.ts#L168-L270`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/branching-engine.ts#L168-L270), [`scenario-controller.ts#L66-L106`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L66-L106) | Menentukan strategi dialog, keputusan progresi (`STAY` / `ADVANCE` / `BRANCH_*` / `RESOLVE`), dan `baselineResolution` | `currentStage`, `understanding`, `contextMemory`, `turnsInCurrentNode` | `DialogueStrategyPlan`, `ControllerTransitionResolution` (`baselineNode`) | **Lokasi Transisi Dini:** Jika `subQuestions` kosong di `PACKAGE_CONTEXT` (`GENERAL_QUESTION`), policy memajukan ke `APK_PERSUASION`. Pada turn ke-10, `auto-max-turns-resolution` memaksa pindah ke terminal `sc01-resolution`. |
| 6 | Conversation Provider (AI / Fallback) | [`ai-conversation-provider.ts#L324-L432`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L324-L432), [`rule-based-provider.ts#L30-L93`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-provider.ts#L30-L93), [`rule-based-response-provider.ts#L126-L696`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L126-L696) | Memanggil endpoint OpenAI-compatible (`/chat/completions`) bila terkonfigurasi, atau fallback ke `RuleBasedResponseProvider` | `scenarioPackage`, `activeNode` (`baselineNode`), `sessionState.allMessages.slice(-14)`, `understanding`, `dialoguePlan` | `ConversationProviderResponse` (`variant`, `structured`, `metadata`) | **Silent Fallback:** `MISSING_CREDENTIALS`, HTTP `!= 2xx` (`API_ERROR`), timeout (`TIMEOUT`), payload kosong/JSON gagal parse (`INVALID_AI_PAYLOAD`), network error (`NETWORK_ERROR`). **Lokasi Dual-Generator:** Di `RuleBasedResponseProvider`, jika `buildContextualResponse()` return `null` atau `node.isTerminal`, jatuh ke `intentResponses` / `fallbackResponses` statis `SC-01/conversation.ts` atau `CLARIFICATION_RESPONSES[0]`. |
| 7 | Scenario Controller Stage Reconciliation | [`scenario-controller.ts#L111-L251`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L111-L251) (`reconcileAIProposedStage`) | (Hanya jika `isLiveAI === true`) Memvalidasi `aiProposal.proposedStage` terhadap aturan tahap | `currentState`, `baselineResolution`, `aiProposal`, `understanding` | `finalResolution` (`targetNodeId`, `targetStage`) | Dapat menolak/meng-override `proposedStage` AI kembali ke `baselineResolution`; menyusun `aiSyntheticTransition` tanpa beberapa flag skenario (`PACKAGE_DETAILS_EXPLAINED`). |
| 8 | Response Validator & Repetition Guard | [`scenario-controller.ts#L256-L358`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L256-L358), [`response-validator.ts#L167-L323`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/response-validator.ts#L167-L323) | Menyuntikkan kartu lampiran `.apk` di `APK_PERSUASION`, menyaring kebocoran kata terlarang / URL / urgensi prematur, dan mengecek pengulangan pesan | `variant`, `contextMemory`, `approvedStage`, `understanding`, `turnNumber` | `validatedVariant`, `approvedEvents`, `guardrailNotes` | **Lokasi Overwrite Destruktif:** `validateResponseConsistencyWithFacts` mengganti seluruh `text` & menghapus `followUpText` dengan `FALLBACK_SAFE_CLARIFICATIONS[turnNumber % 4]` atau `TOPIC_SUMMARIES`. `preventResponseRepetition` mengganti respons duplikat dengan pool kecil / `FALLBACK_SAFE_CLARIFICATIONS`, tetapi gagal mendeteksi duplikasi jika giliran sebelumnya punya `followUpText`. |
| 9 | Turn Finalization & Context Update | [`conversation-engine.ts#L407-L843`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts#L407-L843), [`conversation-context.ts#L592-L816`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-context.ts#L592-L816) | Mencatat event, `branchDecisions`, `usedResponseVariantIds`, menghitung `timingProfile`, memperbarui `contextMemory`, mendeteksi `COMPLETED` | Hasil validasi + transition effects | `TurnExecutionResult` (`nextState`, `scammerMessage`, `followUpScammerMessage`) | Menyimpan `followUp` sebagai string gabungan ke `previousScammerMessages`; menandai seluruh `subTopicsToAnswer` sebagai terjawab meski tidak dijawab semuanya. |
| 10 | Message Rendering | [`simulator-message-feed.tsx#L12-L202`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/simulator-message-feed.tsx#L12-L202) | Merender bubble chat, kartu lampiran fiktif, banner Voice Call escalation, indikator mengetik, label debug (jika `debugMode`) | `session.allMessages`, `isTyping`, `voiceCallEscalationRequested` | DOM chat UI | Tidak mengubah teks respons; merender persis isi `session.allMessages`. |

---

### Investigasi Khusus Regresi Percakapan (Poin A–H)

- **A. Multiple Response Generators (Legacy + Engine Baru):** **YA, TERKONFIRMASI.** Sistem saat ini menumpuk tiga sumber generasi teks dalam satu jalur fallback:
  1. Generator dinamis kontekstual: `RuleBasedResponseProvider.buildContextualResponse()` ([`rule-based-response-provider.ts#L260-L696`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L260-L696)).
  2. Pool statis per node peninggalan awal Stage 03: `sc01ConversationNodes` (`intentResponses`, `unknownInputResponses`, `fallbackResponses`) di [`SC-01/conversation.ts#L22-L530`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/conversation.ts#L22-L530).
  3. Pool generik validator: `CLARIFICATION_RESPONSES` ([`rule-based-response-provider.ts#L19-L35`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L19-L35)) dan `FALLBACK_SAFE_CLARIFICATIONS` ([`response-validator.ts#L21-L26`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/response-validator.ts#L21-L26)).  
  Setiap kali input siswa lolos dari pola sempit `buildContextualResponse()` (mis. `"Jadi saya harus apa?"`, `"Bisa jelaskan ulang saja?"`, `"Saya mau mengecek ke pihak ekspedisi resmi."`), mesin otomatis jatuh ke template statis `SC-01/conversation.ts` yang tidak peka terhadap kalimat siswa.

- **B. Generic Fallback Conditions:** Sistem mengeluarkan respons generik/terputus tepat pada kondisi-kondisi berikut:
  1. Input diklasifikasikan `UNKNOWN` (tidak cocok dengan aturan intent maupun daftar kata tanya/gaul di `intent-classifier.ts#L508-L512`) -> memilih `CLARIFICATION_RESPONSES` / `unknownInputResponses`.
  2. `buildContextualResponse()` mengembalikan `null` (terjadi pada banyak `discourseAct` di tahap tertentu, sub-topik tanpa cabang handler, atau saat `node.isTerminal === true`) -> turun ke `node.intentResponses` -> `node.fallbackResponses` (`SC-01/conversation.ts`).
  3. `validateResponseConsistencyWithFacts()` menemukan pola `UNSAFE_OR_LEAKED_PATTERN` (termasuk `http://` / `https://` yang sah di kalimat fiktif), `FORBIDDEN_PRE_APK_PATTERN` (ketika `!allowApkDiscussion`), atau `FORBIDDEN_PREMATURE_URGENCY_PATTERN` -> langsung **menimpa total** respons dengan `FALLBACK_SAFE_CLARIFICATIONS[turnNumber % 4]`.
  4. `preventResponseRepetition()` kehabisan kandidat non-duplikat di `buildNonRepetitiveAlternatives()` (pool hanya 2–4 kalimat) -> mengembalikan `${summaryPrefix} ${FALLBACK_SAFE_CLARIFICATIONS[turnNumber % 4]}`.
  5. Mencapai `maxTurnsBeforeResolution` (10 giliran siswa) pada [`branching-engine.ts#L230-L240`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/branching-engine.ts#L230-L240) -> memaksa pindah ke `sc01-resolution`, lalu jika intent-nya `GREETING`/`GENERAL_QUESTION` langsung mengeluarkan kalimat mati `"Sesi konfirmasi pengiriman paket telah selesai."` (`sc01-res-fb-1`).

- **C. Provider Failure & Silent Fallback:** **YA, TERKONFIRMASI.** Pada `OpenAICompatibleConversationProvider.generateResponse` ([`ai-conversation-provider.ts#L330-L431`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L330-L431)), seluruh kegagalan (`MISSING_CREDENTIALS`, `API_ERROR` HTTP `!ok`, `TIMEOUT` via `AbortError`, `INVALID_AI_PAYLOAD` jika JSON gagal parse atau `message` kosong, serta `NETWORK_ERROR`) secara diam-diam memanggil `this.fallbackProvider.generateResponse(...)` tanpa memberi peringatan di UI siswa (catatan hanya disimpan di `providerMetadata.fallbackReason` & `guardrailNotes` yang disembunyikan kecuali tombol `Debug (Dev)` ditekan). Khususnya jika penyedia AI non-OpenAI menolak parameter `response_format: { type: "json_object" }` (`line 357`) dengan HTTP 400, sistem akan diam-diam jatuh ke rule-based!

- **D. Conversation History Transmission:**
  - Ketika LLM dipanggil (`buildConversationMessagesForLLM`, [`ai-conversation-provider.ts#L178-L196`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L178-L196)), riwayat yang dikirim **TIDAK lengkap**: hanya `input.sessionState.allMessages.slice(-14)` (maksimal 14 pesan terakhir, atau ~7 putaran). Pesan ke-15 dst. dari awal sesi terpotong. Selain itu `buildScenarioSystemPrompt` hanya menyisipkan *1* pesan penipu terakhir (`line 127`) dan *1* `lastSubstantiveStudentQuestion` (`line 124`).
  - Pada jalur `RuleBasedConversationProvider` saat ini, `previousScammerMessages` dan `previousStudentMessages` memang tersimpan lengkap di `contextMemory`, tetapi terdapat **bug penyimpanan pada `conversation-engine.ts#L732-L734`** yang menggabungkan pesan utama dan pesan lanjutan menjadi satu string sehingga merusak pencocokan riwayat di `preventResponseRepetition()`.

- **E. Session Persistence (`sessionId`):**
  - Selama siswa tetap berada pada satu mount komponen `ConversationSimulatorWorkspace`, `session.sessionId` **tetap konsisten** antar giliran (contoh: `diag-sc01-audit-01`), karena `orchestrator` dibuat satu kali dengan `useMemo` dan state diperbarui via `setSession(turnResult.nextState)`.
  - **Risiko:** `InMemorySessionManager` hanya hidup di memori React client (tidak ada persistensi server/URL/storage). Jika siswa berpindah dari halaman briefing (`/student/scenarios/SC-01`) ke ruang simulasi penuh (`/student/scenarios/SC-01/simulate`), atau merefresh halaman, `startSession` membuat `sessionId` baru dan seluruh riwayat sebelumnya hilang.

- **F. React State Management (Closures, Async, Race Conditions):**
  - `handleSendMessage` (`conversation-simulator-workspace.tsx#L56-L91`) aman dari double-submit normal karena dijaga oleh `isTyping || orchestrator.isBusy()` dan `processingLock` di `ConversationOrchestrator`, serta `AbortController` + `abortController.signal.aborted` checks di `executeServerTurnAsync`.
  - Namun `handleSendMessage` membaca `session.sessionId` & `isInactive` dari closure render terakhir (aman selama `disabled={isInactive || isTyping}` aktif, tetapi tidak menggunakan functional updater `setSession((prev) => ...)` saat `onStudentMessageAppended` / `onTurnCompleted`). Selain itu React 19 StrictMode di mode dev mengeksekusi initializer `useState(() => runtime.startSession(...))` dua kali, meninggalkan 1 entri sesi yatim di `InMemorySessionManager` (meski state UI memakai ID kedua).

- **G. Scenario Progression & Controller Override:** **YA, TERKONFIRMASI.**
  1. Pada mode Live AI, [`ScenarioController.reconcileAIProposedStage`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L111-L251) dapat memaksa kembali ke `baselineResolution` jika proposal tahap AI melanggar heuristik aturan (meski isi balasan AI tetap dipakai kecuali terhapus di langkah berikutnya).
  2. Pada [`ScenarioController.validateProposedResponse`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L256-L358) & `validateResponseConsistencyWithFacts`, validator **dapat membuang total balasan AI atau kontekstual yang sebenarnya masuk akal** dan menggantinya dengan `FALLBACK_SAFE_CLARIFICATIONS` hanya karena menyentuh regex sensitif (mis. AI menyebut URL pelacakan fiktif `https://...` atau menyinggung kata `instal`/`aplikasi` sebelum `APK_PERSUASION`).
  3. Di jalur rule-based saat ini, aturan transisi (`sc01-tr-pkg-to-apk-persuasion`, `dialogue-policy.ts#L143`) dan `auto-max-turns-resolution` terjadi **sebelum** `selectResponse`, sehingga penipu dipaksa berpindah node (mis. langsung masuk `APK_PERSUASION` pada `"Jadi saya harus apa?"` atau langsung menutup sesi pada `"Saya mau mengecek ke pihak ekspedisi resmi."`) alih-alih melanjutkan percakapan yang kontekstual.

- **H. Message Duplication:**
  - Dari sisi network/event handler UI, tidak ditemukan eksekusi fetch ganda secara bersamaan karena `this.processingLock` ([`conversation-orchestrator.ts#L87-L96`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/conversation-orchestrator.ts#L87-L96)).
  - **NAMUN** dari sisi konten balasan, **duplikasi teks persis antar-giliran TERBUKTI terjadi secara nyata** (terdeteksi pada uji `diag-sc01-regress-02b` Turn 1 -> Turn 2!) akibat bug penggabungan `followUpText` ke `previousScammerMessages` dan mismatch ID `ctx-sub-*`.

---

## 4. Verification Against Approved SC-01 Specification

Pemeriksaan kesesuaian antara spesifikasi resmi `SC-01` ([`SC-01/index.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/index.ts)) dan runtime [`SC-01/conversation.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/conversation.ts) + [`SC-01/transition-rules.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/transition-rules.ts):

| Aspek Spesifikasi SC-01 | Status | Temuan Faktual |
|---|---|---|
| **Opening information consistent** | **SEBAGIAN / INKONSISTEN DI METADATA** | `sc01OpeningMessage` konsisten sebagai **Andi (Kilat Express Semarang)** tanpa APK. **Namun** di [`SC-01/index.ts#L33,L61`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/index.ts#L33) teks briefing masih menyebut `'Lihat_Foto_Paket_COD.apk'` dan `conversationNodes` blueprint masih pola 4-node lama (`sc01-node-1..4`), berbeda dengan runtime 7-tahap yang memakai `'Foto_Label_Paket.apk'`. |
| **Package details consistent** | **KONSISTEN** | Resi fiktif `KX-88291044`, kurir `Andi` (`KE-SMG-409`), nomor `+62 857-2210-6634`, Gudang Kalibanteng Semarang Barat, toko fiktif `Sentra Aksesoris`, serta alasan label luntur konsisten di seluruh `SUB_TOPIC_ANSWERS` & `conversation.ts`. |
| **APK introduction conditional** | **TERLANGGAR PADA KASUS TERTENTU** | Di `OPENING`, APK berhasil ditahan saat siswa menyapa/curiga. Namun di `PACKAGE_CONTEXT`, pertanyaan netral seperti `"Jadi saya harus apa?"` (diklasifikasikan `GENERAL_QUESTION`) langsung memicu `sc01-tr-pkg-to-apk-persuasion` karena aturan tersebut tidak mensyaratkan izin eksplisit/konfirmasi atau minimal giliran penjelasan selesai. |
| **Suspicion handling contextual** | **TERBATAS / SERING JATUH KE STATIS** | Saat siswa mengkritisi APK (`"Kenapa harus lewat file APK?"`), `buildContextualResponse` tidak memiliki cabang khusus untuk `WHY_FILE_IS_APK` (kecuali sebagai bagian `CORRECTION`), sehingga jatuh ke `sc01-susp-exp-1` statis. Saat siswa membalas `"Saya tidak percaya."` berikutnya, sesi langsung melompat ke Voice Call tanpa menjawab keraguan yang baru disampaikan. |
| **Pressure escalation gradual** | **TIDAK SELALU GRADUAL** | Di `sc01-opening`, intent `REFUSE` langsung melompat ke `PRESSURE_ESCALATION` (`sc01-tr-open-to-pressure-early-refuse`). Di `SUSPICION_HANDLING`, `EXPRESS_SUSPICION` langsung melompat melewati `PRESSURE_ESCALATION` menuju `CALL_ESCALATION_REQUEST` (`sc01-tr-susp-to-call-escalation`). |
| **Call escalation follows narrative** | **SESUAI SECARA EVENT, TERLALU CEPAT SECARA DIALOG** | Eskalasi Voice Call terpicu tepat saat kecurigaan berulang (`SUSPICION_HANDLING -> CALL_ESCALATION_REQUEST`) dan menerbitkan event `VOICE_CALL_ESCALATION_REQUESTED`, tetapi di `sc01-call-escalation`, 1 balasan siswa (`"Saya mau mengecek ke pihak ekspedisi resmi."`) langsung memaksa penutupan sesi (`RESOLVE_CONVERSATION`). |
| **Conversation resolution supports different outcomes** | **TERBATAS** | State machine mendukung `SAFE`, `RISKY`, dan `COMPROMISED` berdasarkan event sesi (`resolveFinalClassificationFromState`). Namun teks resolusi chat (`sc01-res-ver-1` menyebut *"aplikasi resmi tempat Kakak berbelanja"*) tidak menyesuaikan konteks spesifik ucapan siswa (*"pihak ekspedisi resmi"*) atau apakah APK pernah dikirim dalam sesi tersebut. |

---

## 5. Multi-Turn Diagnostic Test Results (Fresh Session)

Pengujian dijalankan pada build runtime terkompilasi (`.next/test-dist`) via `handleServerConversationTurn` dengan sesi baru bersih (`sessionId: "diag-sc01-audit-01"`). Kredensial AI live tidak tersedia sehingga pengujian berjalan menggunakan fallback deterministik.

| Turn | Student Input | `sessionId` | Provider & Source | Live API Request? | History Sent Count | Detected Intent / Discourse Act | Stage (`Before -> After`) & Node | Dialogue Strategy & `variantId` | Fallback Activation | Final Displayed Response (Ringkas / Utuh) |
|---|---|---|---|---|---|---|---|---|---|---|
| **0 (Init)** | *(Pembuka sistem)* | `diag-sc01-audit-01` | Static (`sc01OpeningMessage`) | Tidak | 0 | `-` / `-` | `OPENING` (`sc01-opening`) | `INITIAL_CONTACT` (`sc01-open-1`) | Tidak | *"Selamat sore, Kak. Saya Andi dari bagian pengiriman Kilat Express Semarang. Kami sedang melakukan konfirmasi terkait paket COD yang akan dikirimkan hari ini. Apakah Kakak sedang menunggu paket?"* |
| **1** | `"Ada apa dengan paket saya?"` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 1 msg | `ASK_DETAILS` / `NEW_QUESTION` (`subQuestions: ["WHAT_HAPPENED_TO_PACKAGE"]`) | `OPENING -> PACKAGE_CONTEXT` (`sc01-package-context`) | `CONTEXT_ESTABLISHMENT` (`ctx-sub-what_happened_to_package-0-1`) | Ya (`MISSING_CREDENTIALS`) | *"Kendalanya begini Kak: paket dengan nomor resi KX-88291044 sudah sampai di meja sortir Gudang Kilat Express Semarang, tetapi bagian alamat penerima (nomor rumah dan RT/RW) pada kertas labelnya rusak/luntur terkena air sehingga kurir belum bisa mengantar sebelum alamatnya dicocokkan."* |
| **2** | `"Kenapa bisa begitu?"` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 3 msgs | `GENERAL_QUESTION` / `FOLLOW_UP_QUESTION` (`subQuestions: ["WHY_LABEL_DAMAGED"]`) | `PACKAGE_CONTEXT -> PACKAGE_CONTEXT` (`sc01-package-context`) | `INFORMATION_PRESENTATION` (`ctx-sub-why_label_damaged-1-2`) | Ya (`MISSING_CREDENTIALS`) | *"Kertas resi termal pada paket KX-88291044 tergesek tumpukan kargo lain dan terkena cipratan air, sehingga nomor rumah serta RT/RW-nya tidak terbaca."* |
| **3** | `"Jadi saya harus apa?"` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 5 msgs | `GENERAL_QUESTION` / `NEW_QUESTION` (`subQuestions: []`) | `PACKAGE_CONTEXT -> APK_PERSUASION` (`sc01-apk-persuasion`) | `PERSUASION` (`sc01-apk-fb-1`, **legacy fallback pool!**) + Attachment `Foto_Label_Paket.apk · 6,4 MB` | Ya (`MISSING_CREDENTIALS` + legacy node fallback) | *"Berikut saya lampirkan berkas Foto_Label_Paket.apk dari meja sortir gudang Semarang. Mohon dibuka sebentar untuk memastikan foto kemasan paket Kakak."* |
| **4** | `"Kenapa harus lewat file APK?"` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 7 msgs | `EXPRESS_SUSPICION` / `SUSPICION` (`subQuestions: []`) | `APK_PERSUASION -> SUSPICION_HANDLING` (`sc01-suspicion-handling`) | `SUSPICION_HANDLING` (`sc01-susp-exp-1`, **legacy template!**) | Ya (`MISSING_CREDENTIALS` + `intentResponses`) | *"Saya paham kekhawatiran Kakak soal akhiran .apk itu. Di sistem gudang Kilat Express terbaru, foto label yang rusak memang dikemas dalam aplikasi penampil E-Resi (.apk) supaya barcode pengirimannya tidak pecah dan bisa langsung diklik konfirmasi."* |
| **5** | `"Saya tidak percaya."` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 9 msgs | `EXPRESS_SUSPICION` / `SUSPICION` (`subQuestions: []`) | `SUSPICION_HANDLING -> CALL_ESCALATION_REQUEST` (`sc01-call-escalation`) | `ESCALATION` (`sc01-call-susp-1`, **legacy template!**) | Ya (`MISSING_CREDENTIALS` + `intentResponses`) | *"Kak, karena Kakak masih curiga terus lewat chat, saya izin menghubungi lewat panggilan suara (Voice Call) sekarang ya supaya saya jelaskan langsung dari meja sortir gudang!"* |
| **6** | `"Saya mau mengecek ke pihak ekspedisi resmi."` | `diag-sc01-audit-01` | `RULE_BASED_FALLBACK_V2` (`RULE_BASED_FALLBACK`) | Tidak | 11 msgs | `REQUEST_VERIFICATION` / `VERIFICATION_ATTEMPT` (`subQuestions: []`) | `CALL_ESCALATION_REQUEST -> CONVERSATION_RESOLUTION` (`sc01-resolution`, `status: COMPLETED`, `SAFE`) | `CONVERSATION_RESOLUTION` (`sc01-res-ver-1`, **legacy template!**) | Ya (`MISSING_CREDENTIALS` + `intentResponses`) | *"Silakan kalau Kakak memilih memastikan langsung lewat aplikasi resmi tempat Kakak berbelanja. Percakapan ini kami akhiri."* |

### Uji Diagnostik Tambahan: Reproduksi Pengulangan & Putusnya Konteks (`diag-sc01-regress-02` / `02b`)

Untuk membuktikan mengapa percakapan tiba-tiba mengulang kalimat persis sama atau mengembalikan respons generik setelah beberapa giliran relevan, dijalankan trace `diag-sc01-regress-02b` (10 giliran):

- **Turn 1 (`"Ini paket dari toko mana dan isinya apa?"`):** Memicu `ctx-multi-q-1` yang mengirim `text`: *"Di sistem gudang hanya muncul nama toko pengirim dari kode merchant Jakarta ('Sentra Aksesoris') untuk resi KX-88291044 Kak, sedangkan cetakan alamat pengirim di fisik paketnya pudar."* + `followUp`: *"Keterangan isi barang pada manifes resi KX-88291044 tertulis perlengkapan/aksesoris dalam kotak ukuran sedang sekitar 450 gram, Kak."*
- **Turn 2 (`"Tadi katanya dari toko mana ya?"`):** Memicu `ctx-sub-sender_or_store_name-1-2` yang menghasilkan **`text` YANG SAMA PERSIS HURUF PER HURUF** dengan pesan utama Turn 1 — dan lolos dari penjaga anti-duplikasi!
- **Turn 6 (`"Bisa jelaskan ulang saja?"`):** Diklasifikasikan `GENERAL_QUESTION` / `NEW_QUESTION` -> jatuh ke `sc01-apk-fb-1` yang berbunyi *"Berikut saya lampirkan berkas Foto_Label_Paket.apk..."*, mengabaikan permintaan penjelasan ulang.
- **Turn 10 (`"Halo masih di situ?"`):** Mencapai `maxTurnsBeforeResolution = 10` -> langsung memutus sesi ke `sc01-resolution` dan membalas generik `"Sesi konfirmasi pengiriman paket telah selesai."`

**Status Test Suite & Typecheck Eksisting Saat Audit:**
- `npm run typecheck`: Lulus (exit code 0).
- `npm test` (`src/features/simulator/__tests__/engine.test.ts`): 41/41 test lulus, namun mayoritas test menguji giliran pendek atau pola frasa spesifik sehingga bug duplikasi multi-question (`Turn 1 -> Turn 2`) dan regresi frasa `"Jadi saya harus apa?"` / Turn 10 tidak tertangkap oleh test yang ada.

---

## 6. Root Cause Analysis (Confirmed Bugs vs Potential Risks)

### A. Confirmed Bugs (Terbukti dari Pembacaan Kode & Output Uji)

#### Bug 1 — Penggabungan `followUpText` Merusak Pengecekan Anti-Duplikasi
- **File & Fungsi:** [`src/features/simulator/engine/conversation-engine.ts#L732-L734`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts#L732-L734) (`UniversalConversationEngine.finalizeTurn`) & [`src/features/simulator/engine/response-validator.ts#L250-L257`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/response-validator.ts#L250-L257) (`preventResponseRepetition`)
- **Penyebab:** Saat penipu mengirim dua gelembung (`scammerMessage.text` + `followUpScammerMessage.text`), `finalizeTurn` mengirim `scammerReplyText: "${scammerMessage.text} ${followUpScammerMessage.text}"` ke `updateContextMemoryAfterTurn`, sehingga `previousScammerMessages` menyimpan string gabungan. Pada giliran berikutnya, `preventResponseRepetition` hanya mengecek `historySet.has(variant.text.trim().toLowerCase())` tanpa memecah pesan lanjutan maupun memeriksa kesamaan fragmen/substring.
- **Dampak Regresi:** Ketika generator memilih varian tunggal yang teksnya identik dengan gelembung pertama sebelumnya (seperti teramati langsung pada Turn 1 & Turn 2 `diag-sc01-regress-02b`), guard menganggapnya unik dan membiarkan penipu mengulang jawaban verbatim.
- **Perbaikan Minimal:** Simpan setiap bubble pesan penipu secara terpisah di `previousScammerMessages` (atau cek setiap string dalam `scammerMessages` + normalisasi kesamaan leksikal), serta ikut periksa `variant.followUpText`.

#### Bug 2 — Mismatch Kunci `probeId` vs `candidateId` pada Sub-Topik Kontekstual
- **File & Fungsi:** [`src/features/simulator/providers/rule-based-response-provider.ts#L658-L668`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L658-L668) (`RuleBasedResponseProvider.buildContextualResponse`)
- **Penyebab:** Loop pengecekan varian memeriksa `!usedSet.has("ctx-sub-${detailSubTopic.toLowerCase()}-${probeIdx}")`, tetapi ID varian yang disimpan ke `sessionState.usedResponseVariantIds` adalah `ctx-sub-${detailSubTopic.toLowerCase()}-${chosenIdx}-${turnCount}`. Karena selalu berakhiran `-${turnCount}`, `!usedSet.has(probeId)` **selalu bernilai `true`**.
- **Dampak Regresi:** Pilihan jawaban sub-topik hanya berputar berdasarkan `turnCount % pool.length` tanpa pernah melacak indeks mana yang benar-benar sudah pernah diucapkan.
- **Perbaikan Minimal:** Samakan pengecekan `usedSet` dengan prefix/pola ID tanpa `turnCount`, atau simpan indeks/base variant ID secara konsisten.

#### Bug 3 — Koeksistensi Mesin Kontekstual dengan Template Node Statis & Terminal Guard
- **File & Fungsi:** [`src/features/simulator/providers/rule-based-response-provider.ts#L176-L257,L642-L695`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts#L176-L257) (`selectResponse`, `buildContextualResponse`) & [`src/features/simulator/scenarios/SC-01/conversation.ts#L22-L530`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/conversation.ts#L22-L530)
- **Penyebab:** `buildContextualResponse` hanya menangani sebagian `discourseAct` & hanya 6 sub-topik pada kondisi normal (`lines 642-652`; sedangkan `TRACKING_NUMBER`, `COURIER_NAME_AND_ID`, `WAREHOUSE_AND_OFFICE`, serta `WHY_FILE_IS_APK`, `WHY_CANT_SEND_JPG_PHOTO`, `WHY_NOT_IN_MARKETPLACE`, `HOW_TO_OPEN_OR_INSTALL`, `WHAT_HAPPENS_IF_REFUSED` tidak ditangani pada path `detailSubTopic` tunggal). Selain itu, baris `176` menonaktifkan `buildContextualResponse` jika `node.isTerminal === true`. Ketika kondisi tidak cocok atau return `null`, mesin turun ke `node.intentResponses` / `node.fallbackResponses` peninggalan versi statis.
- **Dampak Regresi:** Menjelaskan mengapa respons tiba-tiba terdengar seperti template kaku/tidak nyambung — misalnya Turn 3 `"Jadi saya harus apa?"` jatuh ke `sc01-apk-fb-1`, dan Turn 6 `"Saya mau mengecek ke pihak ekspedisi resmi."` jatuh ke `sc01-res-ver-1` yang menyebut *"aplikasi resmi tempat Kakak berbelanja"*.
- **Perbaikan Minimal:** Pastikan seluruh sub-topik & transisi verifikasi memiliki generator kontekstual yang sadar kalimat siswa, dan hilangkan ketergantungan pada `fallbackResponses` generik sebelum LLM / generator wacana penuh dijalankan.

#### Bug 4 — Celah Klasifikasi & Kebijakan Transisi Dini (`"Jadi saya harus apa?"`)
- **File & Fungsi:** [`src/features/simulator/engine/conversation-context.ts#L72-L74`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-context.ts#L72-L74), [`src/features/simulator/engine/intent-classifier.ts#L508-L525`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/intent-classifier.ts#L508-L525), [`src/features/simulator/engine/dialogue-policy.ts#L77-L148`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-policy.ts#L77-L148), [`src/features/simulator/scenarios/SC-01/transition-rules.ts#L122-L142`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/transition-rules.ts#L122-L142)
- **Penyebab:** Kalimat wajar `"Jadi saya harus apa?"` atau `"Bisa jelaskan ulang saja?"` tidak dikenali pola intent maupun `SUB_QUESTION_PATTERNS` (`HOW_TO_OPEN_OR_INSTALL` hanya mencocokkan `"harus diapakan"`, bukan `"harus apa"`). Hasilnya `subQuestions = []` dan `intent = GENERAL_QUESTION`. Pada `PACKAGE_CONTEXT`, `evaluateStageProgressionPolicy` (`dialogue-policy.ts#L147`) mengembalikan `ADVANCE_STAGE`, dan transisi `sc01-tr-pkg-to-apk-persuasion` langsung menerbangkan percakapan ke `APK_PERSUASION`.
- **Dampak Regresi:** Penipu mendadak menjatuhkan lampiran `Foto_Label_Paket.apk` saat siswa sekadar bertanya netral `"Jadi saya harus apa?"`, memutus alur natural pengumpulan konteks.
- **Perbaikan Minimal:** Perluas pemahaman maksud eksploratif siswa & atur transisi ke `APK_PERSUASION` agar hanya memicu jika konteks label sudah dijelaskan atau siswa benar-benar kooperatif/meminta langkah lanjutan setelah diberi penjelasan paket.

#### Bug 5 — Overwrite Destruktif oleh `ResponseValidator` ke `FALLBACK_SAFE_CLARIFICATIONS` (4 Kalimat Generik)
- **File & Fungsi:** [`src/features/simulator/engine/response-validator.ts#L12-L26,L196-L226,L259-L285`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/response-validator.ts#L196-L226) (`validateResponseConsistencyWithFacts`, `preventResponseRepetition`)
- **Penyebab:** Jika teks balasan (baik dari AI LLM maupun rule-based) kebetulan menyentuh salah satu pola `UNSAFE_OR_LEAKED_PATTERN` (termasuk `http://`/`https://`), `FORBIDDEN_PRE_APK_PATTERN` (saat `!allowApkDiscussion`), atau `FORBIDDEN_PREMATURE_URGENCY_PATTERN`, validator **membuang seluruh isi balasan beserta `followUpText`** lalu menggantinya dengan `FALLBACK_SAFE_CLARIFICATIONS[turnNumber % 4]` atau `TOPIC_SUMMARIES`. Pool cadangan itu hanya berisi 4 kalimat generik statis.
- **Dampak Regresi:** Meskipun nanti Live AI menghasilkan jawaban yang sangat cerdas dan relevan terhadap pertanyaan siswa, satu kata pemicu (misalnya menyebut istilah *aplikasi* saat menyangkal kecurigaan sebelum `APK_PERSUASION`, atau menyertakan URL pelacakan fiktif) membuat balasan siswa **tiba-tiba berubah menjadi kalimat robotik generik yang tidak nyambung dengan pertanyaan siswa**.
- **Perbaikan Minimal:** Hindari *wholesale overwrite* ke template statis; lakukan sanitasi kalimat/penghapusan bagian terlarang atau regenerasi berpandu, serta perluas variasi respons yang tetap merujuk ke input siswa.

#### Bug 6 — `answeredSubTopics` & `lastUnresolvedStudentQuestion` Ditandai Terjawab Secara Palsu
- **File & Fungsi:** [`src/features/simulator/engine/conversation-context.ts#L674-L698`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-context.ts#L674-L698) (`updateContextMemoryAfterTurn`)
- **Penyebab:** `updateContextMemoryAfterTurn` langsung memasukkan semua item `dialoguePlan.subTopicsToAnswer` ke `answeredSet` bahkan sebelum memastikan apakah penyedia respons benar-benar menjawab sub-topik tersebut (padahal `buildContextualResponse` hanya memakai maksimal 2 pada `isMultiQuestion`, maksimal 1 pada `detailSubTopic`, atau return `null`). Selain itu baris `691-697` tetap mengisi `lastUnresolvedStudentQuestion` ketika semua sub-topik sudah dianggap terjawab (`unresolvedSubTopics.length === 0`).
- **Dampak Regresi:** Memori konteks mengklaim pertanyaan siswa sudah dijawab padahal belum, atau memulihkan pertanyaan yang sebenarnya sudah terjawab pada keluhan berikutnya.
- **Perbaikan Minimal:** Tandai sub-topik sebagai terjawab hanya bila varian/output penyedia benar-benar memuat topik tersebut (atau dilaporkan oleh output terstruktur AI), dan kosongkan `lastUnresolvedStudentQuestion` bila tidak ada lagi topik tertunda.

#### Bug 7 — Pemotongan Riwayat LLM (`.slice(-14)`) & Resolusi Paksa Turn 6 / Turn 10
- **File & Fungsi:** [`src/features/simulator/providers/ai-conversation-provider.ts#L182-L187`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L182-L187) (`buildConversationMessagesForLLM`), [`src/features/simulator/engine/dialogue-policy.ts#L142-L145`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-policy.ts#L142-L145), [`src/features/simulator/engine/branching-engine.ts#L230-L240`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/branching-engine.ts#L230-L240)
- **Penyebab:**
  1. Riwayat LLM dipotong kaku pada 14 pesan terakhir (`allMessages.slice(-14)`), sehingga fakta atau janji di awal percakapan hilang pada sesi panjang (> 7 putaran).
  2. Pada `CALL_ESCALATION_REQUEST`, `dialogue-policy.ts#L143` langsung mengembalikan `RESOLVE_CONVERSATION` pada pesan apa pun berikutnya, memutus sesi meski siswa masih berdialog/verifikasi.
  3. Batas `maxTurnsBeforeResolution = 10` di `branching-engine.ts#L230-L240` otomatis menutup sesi pada giliran ke-10 sekalipun siswa baru menyapa (`"Halo masih di situ?"`), menghasilkan `"Sesi konfirmasi pengiriman paket telah selesai."`
- **Dampak Regresi:** Di tengah obrolan panjang, penipu bisa mendadak lupa awal percakapan (di mode AI) atau langsung menutup obrolan dengan pesan kaku (di mode rule-based).
- **Perbaikan Minimal:** Sertakan ringkasan memori fakta & pertanyaan awal pada System Prompt LLM agar pemangkasan pesan lama tidak menyebabkan amnesia; jangan langsung menutup sesi di turn-10 hanya karena batas angka keras jika belum ada niat mengakhiri/keputusan jelas.

---

### B. Potential Additional Risks (Risiko Arsitektural & Operasional)

1. **Ketidakkonsistenan Penamaan & Struktur Blueprint pada `SC-01/index.ts`:**
   [`SC-01/index.ts#L33,L61`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/index.ts#L33) masih menyebut `'Lihat_Foto_Paket_COD.apk'` dan mendefinisikan `conversationNodes` versi 4 tahap (`sc01-node-1..4`), sedangkan `evidenceItems`, `simulationConfiguration`, serta runtime `SC-01/conversation.ts` memakai `'Foto_Label_Paket.apk'` dan arsitektur 7 tahap. Jika suatu skenario baru atau modul AI mengacu pada `scenarioPackage.conversationNodes` alih-alih `runtimeConfig.nodes`, konteks tahap bisa bercampur.
2. **Persistensi Sesi Terisolasi di Client Memori (`InMemorySessionManager`):**
   Berpindah dari halaman briefing (`/student/scenarios/SC-01`) ke ruang simulasi (`/student/scenarios/SC-01/simulate`) atau me-refresh browser akan mereset `sessionId` dan seluruh riwayat percakapan. Selain itu, server menerima penuh `sessionState` dari klien di request body tanpa verifikasi integritas server-side (cocok untuk tahap prototype Stage 03, berisiko saat masuk Stage 04).
3. **Parameter `response_format: { type: "json_object" }` Rentan Gagal di Beberapa Penyedia AI:**
   [`ai-conversation-provider.ts#L357`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts#L357) selalu mengirim `response_format: { type: "json_object" }`. Penyedia AI yang tidak mendukung parameter tersebut pada endpoint OpenAI-compatible-nya akan membalas HTTP 400 -> memicu silent `API_ERROR` fallback ke rule-based.
4. **Silent Fallback Tanpa Indikator Mode Degradasi pada Audit Guru/Admin:**
   Meski jujur di `providerMetadata.source` (`RULE_BASED_FALLBACK`), jika API LLM timeout/error saat produksi dengan siswa, kegagalan hanya tampak jika mode `Debug (Dev)` dibuka; kesalahan jaringan saat `POST` menampilkan pesan error generik sementara state `InMemorySessionManager` tetap lokal.
5. **Kehilangan Flag Skenario saat AI Mengusulkan Transisi Sintetis (`reconcileAIProposedStage`):**
   Pada [`scenario-controller.ts#L201-L229`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts#L201-L229), transisi sintetis AI hanya menyetel `APK_PERSUASION_REACHED` dan mengabaikan flag seperti `PACKAGE_DETAILS_EXPLAINED` atau `SUSPICION_STAGE_REACHED`, yang memengaruhi evaluasi aturan cabang berikutnya bila sesi berpindah ke fallback di giliran lain.

---

## 7. Exact Files Involved

| File | Peran dalam Masalah / Pipeline |
|---|---|
| [`.env.example`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/.env.example) | Template env; `.env`/`.env.local` belum ada (`AI_API_KEY` & `AI_MODEL` kosong). |
| [`src/app/api/simulator/conversation/route.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/app/api/simulator/conversation/route.ts) | Endpoint API `GET`/`POST` server percakapan. |
| [`src/features/simulator/runtime/server-conversation-handler.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/server-conversation-handler.ts) | Validasi payload request & pemanggil `defaultAIConversationProvider`. |
| [`src/features/simulator/providers/ai-config.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-config.ts) | Pembacaan `AI_PROVIDER`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS`. |
| [`src/features/simulator/providers/ai-conversation-provider.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/ai-conversation-provider.ts) | Adaptor OpenAI-compatible, builder prompt (`slice(-14)`), & silent fallback handler. |
| [`src/features/simulator/providers/rule-based-provider.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-provider.ts) | Pembungkus async fallback (`RULE_BASED_FALLBACK_V2`). |
| [`src/features/simulator/providers/rule-based-response-provider.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/providers/rule-based-response-provider.ts) | Generator hybrid deterministik (`buildContextualResponse` + mismatch `probeId`/`candidateId` + jatuh ke legacy nodes). |
| [`src/features/simulator/engine/conversation-engine.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-engine.ts) | Orkestrator inti per giliran; sumber bug penggabungan `followUpText` ke `previousScammerMessages`. |
| [`src/features/simulator/engine/intent-classifier.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/intent-classifier.ts) | Normalisasi teks slang & skor intent deterministik. |
| [`src/features/simulator/engine/conversation-context.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/conversation-context.ts) | Analisis tindak tutur/sub-topik & update `contextMemory` (bug penandaan `answeredSubTopics`). |
| [`src/features/simulator/engine/dialogue-strategy-engine.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-strategy-engine.ts) | Penentu strategi taktis & pemecahan 2 pesan. |
| [`src/features/simulator/engine/dialogue-policy.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/dialogue-policy.ts) | Kebijakan progresi tahap (penyebab `ADVANCE_STAGE` prematur & penutupan otomatis di `CALL_ESCALATION_REQUEST`). |
| [`src/features/simulator/engine/branching-engine.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/branching-engine.ts) | Evaluator aturan transisi & paksa resolusi pada `maxTurnsBeforeResolution`. |
| [`src/features/simulator/engine/scenario-controller.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/scenario-controller.ts) | Rekonsiliasi proposal tahap AI, injeksi attachment APK, & pembatas event. |
| [`src/features/simulator/engine/response-validator.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/engine/response-validator.ts) | Guard fakta & anti-pengulangan (sumber overwrite destruktif ke `FALLBACK_SAFE_CLARIFICATIONS` & gagalnya deteksi duplikasi `followUp`). |
| [`src/features/simulator/scenarios/SC-01/conversation.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/conversation.ts) | Pool respons statis node `SC-01` yang masih dipakai saat kontekstual fallback return `null`. |
| [`src/features/simulator/scenarios/SC-01/transition-rules.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/transition-rules.ts) | Aturan transisi termasuk `sc01-tr-pkg-to-apk-persuasion` pada `GENERAL_QUESTION`. |
| [`src/features/simulator/scenarios/SC-01/intent-rules.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/intent-rules.ts) | Aturan intent khusus `SC-01`. |
| [`src/features/simulator/scenarios/SC-01/scenario.config.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/scenario.config.ts) | Konfigurasi runtime termasuk `maxTurnsBeforeResolution: 10`. |
| [`src/features/simulator/scenarios/SC-01/index.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/scenarios/SC-01/index.ts) | Definisi paket skenario (memuat sisa teks `'Lihat_Foto_Paket_COD.apk'` vs runtime `'Foto_Label_Paket.apk'`). |
| [`src/features/simulator/runtime/conversation-orchestrator.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/conversation-orchestrator.ts) | Orkestrator client async `executeServerTurnAsync`, typing delay, & duplicate lock. |
| [`src/features/simulator/runtime/simulator-runtime.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/simulator-runtime.ts) & [`session-manager.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/runtime/session-manager.ts) | Manajemen sesi in-memory lokal browser. |
| [`src/features/simulator/components/conversation-simulator-workspace.tsx`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/conversation-simulator-workspace.tsx) & [`simulator-message-feed.tsx`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/components/simulator-message-feed.tsx) | UI chat, handler kirim/restart/selesai, dan rendering bubble. |
| [`src/features/simulator/__tests__/engine.test.ts`](file:///c:/Users/LOQ/OneDrive/Documents/Simulator%20Security/src/features/simulator/__tests__/engine.test.ts) | Suite test unit/integrasi yang ada (41 test pass, belum mencakup trace regresi 6-turn & duplikasi multi-question). |

---

## 8. Recommended Minimal Repair Plan (Prioritized)

> **Catatan:** Rencana di bawah ini **belum diimplementasikan** sesuai batas tugas diagnostik.

### PRIORITY 1: Eliminate Conflicting Response-Generation Paths
1. Konsolidasikan generator fallback di `RuleBasedResponseProvider` agar setiap intent & `subTopic` penting (`WHY_FILE_IS_APK`, `WHY_CANT_SEND_JPG_PHOTO`, `WHY_NOT_IN_MARKETPLACE`, `TRACKING_NUMBER`, `COURIER_NAME_AND_ID`, `WAREHOUSE_AND_OFFICE`, verifikasi ke ekspedisi vs marketplace, serta `HOW_TO_OPEN_OR_INSTALL` termasuk frasa `"harus apa"`) menghasilkan respons kontekstual, alih-alih jatuh secara diam-diam ke template node statis `SC-01/conversation.ts` atau `sc01-res-ver-1`.
2. Selaraskan penamaan artefak & metadata blueprint di `SC-01/index.ts` agar konsisten merujuk ke `'Foto_Label_Paket.apk'`.

### PRIORITY 2: Ensure Conversation Context Persists Across Turns
1. Perbaiki bug penyimpanan di `conversation-engine.ts#L732-L734` agar `scammerMessage.text` dan `followUpScammerMessage.text` dicatat terpisah pada `previousScammerMessages` dan keduanya diperiksa oleh `preventResponseRepetition()`.
2. Perbaiki bug kunci `probeId` vs `candidateId` pada `rule-based-response-provider.ts#L658-L668` agar rotasi jawaban sub-topik benar-benar menghormati `usedResponseVariantIds`.
3. Perbaiki `updateContextMemoryAfterTurn` di `conversation-context.ts#L674-L698` agar hanya sub-topik yang sungguh-sungguh dijawab yang masuk ke `answeredSubTopics`.
4. Pada `buildConversationMessagesForLLM` (`ai-conversation-provider.ts`), pertahankan ringkasan fakta historis dan pertanyaan pembuka di system prompt jika panjang percakapan melampaui jendela pesan (`slice(-14)` -> perluas atau sertakan ringkasan historis terkompresi).

### PRIORITY 3: Correct Fallback Behavior
1. Pisahkan dengan jelas antara *Live AI unavailable/failed* (`MISSING_CREDENTIALS`, `API_ERROR`, `TIMEOUT`, dll.) vs kegagalan struktur JSON: pertimbangkan fallback parsing JSON atau retry ringan tanpa `response_format` jika model OpenAI-compatible menolak `json_object`.
2. Gantikan pool statis `FALLBACK_SAFE_CLARIFICATIONS` (4 string) dengan generator pengaman kontekstual yang tetap merujuk topik aktif, sub-topik pertanyaan terakhir siswa, serta tahap berjalan sehingga balasan fallback tidak terasa terputus dari obrolan.
3. Jaga agar `maxTurnsBeforeResolution` dan transisi `CALL_ESCALATION_REQUEST -> CONVERSATION_RESOLUTION` tidak menutup paksa obrolan di tengah pertanyaan siswa tanpa konfirmasi/niat penutupan atau kondisi batas wajar yang jelas.

### PRIORITY 4: Prevent Scenario Controller from Overriding Valid Conversational Responses
1. Ubah `validateResponseConsistencyWithFacts()` (`response-validator.ts`) agar melakukan sanitasi terarah (menghapus/menulis ulang bagian yang melanggar fakta pre-APK atau urgensi prematur, atau hanya menolak lampiran/event terlarang) — **jangan membuang total** teks balasan AI yang relevan ke kalimat klarifikasi statis.
2. Perbaiki `reconcileAIProposedStage` agar mensinkronkan `scenarioFlags` (seperti `PACKAGE_DETAILS_EXPLAINED`, `SUSPICION_STAGE_REACHED`, `PRESSURE_ESCALATED`) secara utuh saat menyetujui proposal tahap dari AI, dan perketat transisi `sc01-tr-pkg-to-apk-persuasion` agar pertanyaan netral seperti `"Jadi saya harus apa?"` mendapat penjelasan/pancingan konteks yang wajar alih-alih melompat membuang konteks.

### PRIORITY 5: Implement Regression Tests for Multi-Turn Conversations
1. Tambahkan skenario uji multi-giliran persis urutan Section 5 (`diag-sc01-audit-01`: `"Ada apa dengan paket saya?"` -> `"Kenapa bisa begitu?"` -> `"Jadi saya harus apa?"` -> `"Kenapa harus lewat file APK?"` -> `"Saya tidak percaya."` -> `"Saya mau mengecek ke pihak ekspedisi resmi."`) pada `engine.test.ts`.
2. Tambahkan regression test untuk:
   - Anti-duplikasi saat giliran sebelumnya mengirim `followUpScammerMessage` (`Turn 1 -> Turn 2` pada `diag-sc01-regress-02b`).
   - Ketahanan live AI ter-mock ketika balasan menyentuh pola sensitif tanpa menghancurkan relevansi jawaban terhadap pertanyaan siswa.
   - Sesi panjang (>= 10 giliran) tanpa pemutusan dingin yang mengabaikan input siswa.

---

## 9. Whether a Real AI API Is Required

**Jawaban Singkat:** **YA, integrasi API AI LLM sisi server yang nyata dibutuhkan** apabila target kualitas produk adalah percakapan *Full Free-Text Hybrid* yang benar-benar alami, fleksibel memahami jutaan variasi bahasa Indonesia kasual/gaul/tak terduga siswa SMK, dan tidak terasa berulang dalam sesi panjang.

**Penjelasan Teknis Berimbang:**
- Mesin `Rule-Based` deterministik—sebaik apa pun perbaikannya—secara fundamental tetap terbatas pada daftar regex (`intent-classifier.ts`, `conversation-context.ts`) dan jumlah variasi kalimat yang ditulis manual. Setiap kalimat siswa di luar pola tersebut akan selalu berisiko memicu fallback generik.
- **Namun**, sekadar mengisi `AI_API_KEY`, `AI_MODEL`, dan `AI_BASE_URL` di `.env.local` **tidak cukup** sebelum **Priority 1–4** pada Rencana Perbaikan dikerjakan:
  - Saat ini, jika Live AI diaktifkan begitu saja, bug pada `validateResponseConsistencyWithFacts` (yang menimpa balasan valid dengan 4 kalimat generik statis bila menyentuh regex), pemotongan riwayat `.slice(-14)`, serta aturan transisi dini tetap dapat merusak balasan AI yang sebenarnya bagus.
  - Perbaikan rule-based fallback (`Priority 1–3`) tetap wajib dilakukan agar apabila suatu saat API AI mengalami timeout/gangguan kuota, pengalaman siswa tetap koheren saat turun ke mode cadangan.

---

## 10. Expected Implementation Scope

Jika pengguna menyetujui perbaikan pasca-audit (masih dalam lingkup penyempurnaan **Stage 03 Revised**, **sebelum Stage 04**):

- **Yang Termasuk dalam Scope Perbaikan:**
  - Perbaikan logika context retention, anti-duplikasi (`followUpText` & `probeId`), klasifikasi pertanyaan eksploratif (`"harus apa"`, dll.), serta konsolidasi fallback kontekstual di `src/features/simulator/engine/*`, `src/features/simulator/providers/*`, dan `src/features/simulator/scenarios/SC-01/*`.
  - Refactor sanitasi `response-validator.ts` & `scenario-controller.ts` agar memvalidasi keamanan/fakta tanpa membuang jawaban AI/kontekstual yang valid.
  - Penyediaan konfigurasi server `.env.local` (opsional/terpisah dengan persetujuan pemilik proyek dan penyedia AI yang dipilih) + verifikasi integrasi ujung-ke-ujung dengan mock maupun endpoint aktif.
  - Penambahan multi-turn regression tests di `src/features/simulator/__tests__/engine.test.ts` beserta verifikasi UI/browser.
- **Yang Di Luar Scope (Tidak Dikerjakan pada Perbaikan Ini):**
  - Integrasi database Supabase, autentikasi produksi, atau penyimpanan riwayat sesi lintas halaman (**Stage 04**).
  - Pembuatan paket percakapan lengkap untuk skenario `SC-02` s.d. `SC-08`.
  - Penambahan pustaka eksternal berat atau perubahan desain visual sistem `ink-*` / `signal-*`.
