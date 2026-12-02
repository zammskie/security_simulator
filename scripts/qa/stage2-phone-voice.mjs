/**
 * scripts/qa/stage2-phone-voice.mjs
 * Eksekutor Otomatis Tahap 2 PROMPT E — Pengujian Menyeluruh Telepon, Suara Puck,
 * Sinkronisasi Teks-Suara, dan Log Panggilan (T2-01 s.d. T2-14).
 *
 * Aturan ketat:
 * - HANYA BACA terhadap kode aplikasi (0 perubahan pada src/, ui/index.html, .env*).
 * - Data 34 siswa nyata dicadangkan dan dipulihkan byte-for-byte di blok finally.
 * - Seluruh panggilan AI (Gemini LLM) & TTS (Gemini TTS Puck) dicatat jumlah, status, dan latensinya.
 * - Tanpa emoji di seluruh keluaran.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { pathToFileURL } from "node:url";

const ROOT = process.cwd();

function loadEnvLocal() {
  const envPath = path.join(ROOT, ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const k = trimmed.slice(0, eqIdx).trim();
    let v = trimmed.slice(eqIdx + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    if (process.env[k] === undefined) {
      process.env[k] = v;
    }
  }
}

loadEnvLocal();

const apiCallMetrics = {
  aiCalls: 0,
  ttsCalls: 0,
  otherCalls: 0,
  aiStatusCounts: {},
  aiStatusByModel: {},
  aiLatenciesMs: [],
  ttsStatusCounts: {},
  ttsStatusByModel: {},
  ttsLatenciesMs: [],
  lastAiCallFinishedMs: 0,
  lastTtsCallFinishedMs: 0,
};

const MIN_AI_SPACING_MS = 500;
const originalFetch = globalThis.fetch;

globalThis.fetch = async function wrappedQaFetch(input, init) {
  const urlStr =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;

  const isGeminiOrAi =
    urlStr.includes("generativelanguage.googleapis.com") ||
    urlStr.includes("api.openai.com") ||
    urlStr.includes("api.groq.com") ||
    urlStr.includes("openrouter.ai");
  const isTts =
    urlStr.toLowerCase().includes("tts") || urlStr.includes("elevenlabs");

  const modelMatch = urlStr.match(/\/models\/([^/:?]+)/);
  const modelTag = modelMatch ? decodeURIComponent(modelMatch[1]) : "unknown_model";

  if (isTts) {
    apiCallMetrics.ttsCalls += 1;
    const t0 = Date.now();
    try {
      const resp = await originalFetch(input, init);
      const dt = Date.now() - t0;
      apiCallMetrics.lastTtsCallFinishedMs = Date.now();
      apiCallMetrics.ttsLatenciesMs.push(dt);
      const code = String(resp.status);
      apiCallMetrics.ttsStatusCounts[code] =
        (apiCallMetrics.ttsStatusCounts[code] ?? 0) + 1;
      const mk = `${modelTag}:${code}`;
      apiCallMetrics.ttsStatusByModel[mk] =
        (apiCallMetrics.ttsStatusByModel[mk] ?? 0) + 1;
      return resp;
    } catch (err) {
      apiCallMetrics.lastTtsCallFinishedMs = Date.now();
      apiCallMetrics.ttsStatusCounts.NET_ERR =
        (apiCallMetrics.ttsStatusCounts.NET_ERR ?? 0) + 1;
      const mk = `${modelTag}:NET_ERR`;
      apiCallMetrics.ttsStatusByModel[mk] =
        (apiCallMetrics.ttsStatusByModel[mk] ?? 0) + 1;
      throw err;
    }
  }

  if (isGeminiOrAi) {
    const elapsedSinceLast = Date.now() - apiCallMetrics.lastAiCallFinishedMs;
    if (
      apiCallMetrics.lastAiCallFinishedMs > 0 &&
      elapsedSinceLast < MIN_AI_SPACING_MS
    ) {
      await new Promise((r) => setTimeout(r, MIN_AI_SPACING_MS - elapsedSinceLast));
    }
    apiCallMetrics.aiCalls += 1;
    const t0 = Date.now();
    try {
      const resp = await originalFetch(input, init);
      const dt = Date.now() - t0;
      apiCallMetrics.lastAiCallFinishedMs = Date.now();
      apiCallMetrics.aiLatenciesMs.push(dt);
      const code = String(resp.status);
      apiCallMetrics.aiStatusCounts[code] =
        (apiCallMetrics.aiStatusCounts[code] ?? 0) + 1;
      const mk = `${modelTag}:${code}`;
      apiCallMetrics.aiStatusByModel[mk] =
        (apiCallMetrics.aiStatusByModel[mk] ?? 0) + 1;
      return resp;
    } catch (err) {
      apiCallMetrics.lastAiCallFinishedMs = Date.now();
      apiCallMetrics.aiStatusCounts.NET_ERR =
        (apiCallMetrics.aiStatusCounts.NET_ERR ?? 0) + 1;
      const mk = `${modelTag}:NET_ERR`;
      apiCallMetrics.aiStatusByModel[mk] =
        (apiCallMetrics.aiStatusByModel[mk] ?? 0) + 1;
      throw err;
    }
  }

  apiCallMetrics.otherCalls += 1;
  return originalFetch(input, init);
};

// Cadangkan kedua store lokal agar 0 byte data 34 siswa nyata berubah
const debugStoreDefaultPath = path.resolve(
  ROOT,
  ".next",
  "cache",
  "simulator-debug-store-v1.json",
);
const assessmentStoreDefaultPath = path.resolve(
  ROOT,
  ".next",
  "cache",
  "assessments-local.json",
);

const debugBackup = fs.existsSync(debugStoreDefaultPath)
  ? fs.readFileSync(debugStoreDefaultPath)
  : null;
const assessmentBackup = fs.existsSync(assessmentStoreDefaultPath)
  ? fs.readFileSync(assessmentStoreDefaultPath)
  : null;

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "sim-qa-stage2-"));
const tempAssessmentPath = path.join(tempDir, "qa-assessments.json");
const tempEduDebugPath = path.join(tempDir, "qa-edu-debug.json");
const puckSamplesDir = path.join(ROOT, "scripts", "qa", "puck-samples");
fs.mkdirSync(puckSamplesDir, { recursive: true });

function importDist(relPathFromTestDist) {
  const full = path.join(ROOT, ".next", "test-dist", relPathFromTestDist);
  return import(pathToFileURL(full).href);
}

function makeQaStudent(index) {
  const pad = String(index).padStart(2, "0");
  return {
    id: `qa-student-${pad}`,
    role: "student",
    displayName: `Siswa Uji QA ${pad}`,
    shortName: `QA${pad}`,
    subtitle: `X QA UJI · NIS 99990${pad}`,
    className: "X QA UJI",
  };
}

const qaTeacher = {
  id: "qa-teacher-01",
  role: "admin",
  displayName: "Guru Uji QA",
  shortName: "GuruQA",
  subtitle: "Penguji QA",
};

function createMockAudioElement() {
  const listeners = new Map();
  return {
    src: "",
    volume: 1,
    muted: false,
    paused: true,
    readyState: 0,
    preload: "auto",
    currentTime: 0,
    duration: 4.0,
    playCalls: 0,
    pauseCalls: 0,
    load() {},
    async play() {
      this.playCalls += 1;
      this.paused = false;
    },
    pause() {
      this.pauseCalls += 1;
      this.paused = true;
    },
    addEventListener(ev, handler, opts) {
      const list = listeners.get(ev) ?? [];
      list.push({ handler, once: Boolean(opts?.once) });
      listeners.set(ev, list);
    },
    removeEventListener(ev, handler) {
      const list = listeners.get(ev) ?? [];
      listeners.set(
        ev,
        list.filter((item) => item.handler !== handler),
      );
    },
    emit(ev) {
      const list = [...(listeners.get(ev) ?? [])];
      const remaining = [];
      for (const item of list) {
        if (!item.once) remaining.push(item);
        item.handler();
      }
      listeners.set(ev, remaining);
    },
  };
}

async function main() {
  const { LocalAssessmentStore } = await importDist(
    "lib/services/assessment-store.js",
  );
  const { LocalSimulatorDebugStore } =
    await importDist("lib/services/simulator-debug-store.js");
  const { handleStudentConversationHttpPost } = await importDist(
    "features/simulator/runtime/student-conversation-http.js",
  );
  const {
    buildContextualFallbackCallOpening,
    readVoiceReadyTimeoutMs,
  } = await importDist(
    "features/simulator/runtime/call-turn-orchestrator.js",
  );
  const { hasUnbackedCallPromiseInText } = await importDist(
    "features/simulator/engine/call-action-policy.js",
  );
  const {
    ClonedVoiceSynthesisService,
    validateVoiceRequestBody,
    readServerVoiceConfig,
    MAX_VOICE_TEXT_LENGTH,
    VOICE_TIMEOUT_MS,
  } = await importDist("features/sim/voice-service.js");
  const { isWavContainer } = await importDist("features/sim/gemini-tts.js");
  const {
    TelephoneCallAudioPlayer,
    selectCallClip,
    getCallClipsFor,
    ANDI_CALL_CLIPS,
  } = await importDist("features/sim/call-audio.js");
  const { createAudioCaptionSyncController, CALL_READY_TIMEOUT_MS } =
    await importDist("features/sim/call-caption-sync.js");

  const assessmentStore = new LocalAssessmentStore({
    persistPath: tempAssessmentPath,
    seedDemoOpenSession: false,
  });
  const eduDebugStore = new LocalSimulatorDebugStore({
    persistPath: tempEduDebugPath,
  });

  const results = {
    generatedAt: new Date().toISOString(),
    voiceConfigSummary: {},
    t2_01_04_callOpeningAndPuck: {},
    t2_02_acceptOffer: {},
    t2_03_directRequest: {},
    t2_05_promiseSweep30: {},
    t2_06_maxCallsAndActiveCall: {},
    t2_07_09_syncAndTimer: {},
    t2_08_fallbacksAndLimits: {},
    t2_10_strictModeAndHangup: {},
    t2_11_chronologicalCallLogs: {},
    t2_13_pressure01Sweep: {},
    t2_14_puck10Samples: [],
    apiCallMetrics: {},
  };

  // Ringkasan konfigurasi suara tanpa membocorkan kunci rahasia
  const serverVoiceCfg = readServerVoiceConfig();
  results.voiceConfigSummary = {
    provider: serverVoiceCfg.provider,
    voiceModel: serverVoiceCfg.voiceModel,
    voiceName: serverVoiceCfg.voiceName,
    isConfigured: serverVoiceCfg.isConfigured,
    timeoutMsFromConfig: serverVoiceCfg.timeoutMs,
    constantVoiceTimeoutMs: VOICE_TIMEOUT_MS,
    constantCallReadyTimeoutMs: CALL_READY_TIMEOUT_MS,
    readVoiceReadyTimeoutMs: readVoiceReadyTimeoutMs(),
    maxVoiceTextLength: MAX_VOICE_TEXT_LENGTH,
  };

  // =========================================================================
  // 1. T2-13: Sapuan menyeluruh blokir klip pressure_01 (> 15.000 kombinasi)
  // =========================================================================
  console.log(">>> [T2-13] Sapuan menyeluruh blokir klip pressure_01...");
  const allNodes = ["N1", "N2A", "N2B", "N3C", "N4S", "N4W"];
  const allIntents = [
    "ENTRY",
    "SAFE",
    "PROBING",
    "COMPROMISED",
    "OUT_OF_BOUNDS",
    "TIMEOUT",
  ];
  const allWhens = [undefined, "open", "turn", "timeout", "end"];
  const sampleUtterances = [
    undefined,
    "sampai kapan batas waktunya?",
    "kalau gak dikonfirmasi kena biaya ya?",
    "nanti sore aja ya pak",
    "tunggu sebentar saya sibuk",
    "penipu ya kamu",
    "wkwkwk bercanda",
    "saya blokir sekarang",
    "cek di aplikasi resmi",
    "caranya gimana buka filenya",
    "siapa ini kok nelpon",
    "paket dari toko mana?",
  ];
  const rngSeeds = [0, 0.25, 0.5, 0.75, 0.99];

  let pressure01SelectCount = 0;
  let totalSelectCombinations = 0;
  let pressure01InPoolCount = 0;

  for (const node of allNodes) {
    for (const intent of allIntents) {
      for (const when of allWhens) {
        const pool = getCallClipsFor(node, intent, when);
        if (pool.some((c) => c.id === "pressure_01")) {
          pressure01InPoolCount += 1;
        }
      }
    }
  }

  for (const node of allNodes) {
    for (const intent of allIntents) {
      for (const when of [undefined, "turn"]) {
        for (const studentText of sampleUtterances) {
          for (let hourWib = 0; hourWib < 24; hourWib += 1) {
            // Jam WIB = UTC+7 -> buat Date UTC dengan jam hourWib - 7
            const nowDate = new Date(Date.UTC(2026, 11, 1, hourWib - 7, 15, 0));
            for (const r of rngSeeds) {
              totalSelectCombinations += 1;
              const picked = selectCallClip({
                node,
                intent,
                when,
                studentText,
                now: nowDate,
                rng: () => r,
              });
              if (picked.id === "pressure_01") {
                pressure01SelectCount += 1;
              }
            }
          }
        }
      }
    }
  }

  results.t2_13_pressure01Sweep = {
    totalSelectCombinations,
    pressure01SelectCount,
    pressure01InPoolCount,
    pressure01DefinedInAndiClips: ANDI_CALL_CLIPS.some(
      (c) => c.id === "pressure_01",
    ),
    pressure01PublicMp3Exists: fs.existsSync(
      path.join(ROOT, "public", "audio", "call", "sc-01", "andi", "pressure_01.mp3"),
    ),
  };
  console.log(
    `  Total kombinasi=${totalSelectCombinations}, pressure_01 terpilih=${pressure01SelectCount}, pool=${pressure01InPoolCount}`,
  );

  // =========================================================================
  // 2. T2-07 & T2-09: Unit/Controller Sinkronisasi Caption-Suara & Timer 20s
  // =========================================================================
  console.log(">>> [T2-07/T2-09] Uji sinkronisasi caption terhadap audio.currentTime...");
  const syncAudio = createMockAudioElement();
  syncAudio.duration = 4.0;
  let rafQueue = [];
  let rafId = 0;
  const snapshots = [];
  let firstWordEvent = null;
  let completedCount = 0;

  const syncCtrl = createAudioCaptionSyncController({
    audio: syncAudio,
    text: "Halo Kak, ini Andi dari gudang Semarang. Tolong cek berkas foto paketnya.",
    requestFrame: (cb) => {
      rafId += 1;
      rafQueue.push({ id: rafId, cb });
      return rafId;
    },
    cancelFrame: (id) => {
      rafQueue = rafQueue.filter((item) => item.id !== id);
    },
    onUpdate: (snap) => snapshots.push({ ...snap }),
    onFirstWordShown: (t, perf) => {
      firstWordEvent = { audioCurrentTimeSec: t, playingPerfMs: perf };
    },
    onCompleted: () => {
      completedCount += 1;
    },
  });

  const beforePlaying = syncCtrl.getSnapshot();
  // Fire playing at t = 0
  syncAudio.currentTime = 0;
  syncAudio.emit("playing");
  const rightAfterPlaying = syncCtrl.getSnapshot();

  // Advance audio.currentTime to 2.0s and tick rAF
  syncAudio.currentTime = 2.0;
  const q1 = [...rafQueue];
  rafQueue = [];
  q1.forEach((f) => f.cb(2000));
  const atMidAudio = syncCtrl.getSnapshot();

  // Pause audio -> advance currentTime shouldn't run rAF
  syncAudio.emit("pause");
  const atPaused = syncCtrl.getSnapshot();

  // Resume & end
  syncAudio.currentTime = 4.0;
  syncAudio.emit("ended");
  const atEnded = syncCtrl.getSnapshot();

  results.t2_07_09_syncAndTimer = {
    beforePlayingPhase: beforePlaying.phase,
    beforePlayingVisibleWords: beforePlaying.visibleWordCount,
    beforePlayingVisibleText: beforePlaying.visibleText,
    rightAfterPlayingWords: rightAfterPlaying.visibleWordCount,
    atMidAudioWords: atMidAudio.visibleWordCount,
    atMidAudioTotalWords: atMidAudio.totalWordCount,
    atPausedPhase: atPaused.phase,
    atEndedPhase: atEnded.phase,
    atEndedVisibleWords: atEnded.visibleWordCount,
    completedCount,
    firstWordFiredOnlyAfterPlaying:
      beforePlaying.visibleWordCount === 0 &&
      firstWordEvent !== null &&
      rightAfterPlaying.visibleWordCount >= 1,
    timerTriggeredOnlyOnceOnEnded: completedCount === 1,
  };

  // =========================================================================
  // 3. T2-10: Strict Mode (panggilan ganda serentak) & Hangup segera
  // =========================================================================
  console.log(">>> [T2-10] Uji Strict Mode pemanggilan ganda & hangup seketika...");
  const createdMockAudios = [];
  const strictPlayer = new TelephoneCallAudioPlayer({
    audioFactory: () => {
      const el = createMockAudioElement();
      createdMockAudios.push(el);
      return el;
    },
    fetchFn: async () => {
      await new Promise((r) => setTimeout(r, 120));
      return new Response(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]), {
        status: 200,
        headers: { "Content-Type": "audio/wav" },
      });
    },
  });

  const pCall1 = strictPlayer.answerAndPlayTurnClip({
    node: "N2B",
    intent: "ENTRY",
    aiReplyText: "Halo Kak ini giliran pertama dari Strict Mode.",
    sessionId: "qa-strict-1",
    voiceConfigured: true,
    disableRecordedClipFallback: true,
    turnKey: "strict-turn-1",
  });
  const pCall2 = strictPlayer.answerAndPlayTurnClip({
    node: "N2B",
    intent: "ENTRY",
    aiReplyText: "Halo Kak ini giliran kedua yang menggantikan pertama.",
    sessionId: "qa-strict-1",
    voiceConfigured: true,
    disableRecordedClipFallback: true,
    turnKey: "strict-turn-2",
  });

  // Setelah audio kedua selesai dibuat, simulasikan hangup
  await new Promise((r) => setTimeout(r, 200));
  const activeBeforeHangup = createdMockAudios.filter((a) => !a.paused).length;
  strictPlayer.hangup();
  const [out1, out2] = await Promise.all([pCall1, pCall2]);
  const activeAfterHangup = createdMockAudios.filter((a) => !a.paused).length;

  results.t2_10_strictModeAndHangup = {
    firstCallSupersededOrCancelled: Boolean(out1.superseded || out1.source === "CANCELLED"),
    firstCallSource: out1.source,
    secondCallSource: out2.source,
    activeAudioCountBeforeHangup: activeBeforeHangup,
    activeAudioCountAfterHangup: activeAfterHangup,
    maxConcurrentAudiosWithinOne: activeBeforeHangup <= 1 && activeAfterHangup === 0,
  };

  // =========================================================================
  // 4. T2-08: Fallback TTS mati / 401 / 502 / timeout / teks > 220 karakter
  // =========================================================================
  console.log(">>> [T2-08] Uji fallback TTS (none, 401, 502, timeout, >220 kar)...");
  const fallbackCases = {};

  // (a) VOICE_PROVIDER = none
  const svcNone = new ClonedVoiceSynthesisService({
    envOverride: { VOICE_PROVIDER: "none" },
  });
  fallbackCases.providerNone = await svcNone.synthesize({
    body: { text: "Halo Kak tes suara mati.", sessionId: "qa-fb-none" },
  });

  // (b) API key invalid (401)
  const svc401 = new ClonedVoiceSynthesisService({
    envOverride: {
      VOICE_PROVIDER: "gemini",
      VOICE_API_KEY: "invalid-key-qa",
      VOICE_MODEL: "gemini-2.5-flash-preview-tts",
      VOICE_NAME: "Puck",
    },
    fetchFn: async () =>
      new Response(JSON.stringify({ error: { message: "API key not valid" } }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
  });
  fallbackCases.invalidKey401 = await svc401.synthesize({
    body: { text: "Halo Kak tes key salah.", sessionId: "qa-fb-401" },
  });

  // (c) Upstream 502
  const svc502 = new ClonedVoiceSynthesisService({
    envOverride: {
      VOICE_PROVIDER: "gemini",
      VOICE_API_KEY: "dummy-key-qa",
      VOICE_MODEL: "gemini-2.5-flash-preview-tts",
      VOICE_NAME: "Puck",
    },
    fetchFn: async () =>
      new Response("Bad Gateway", { status: 502 }),
  });
  fallbackCases.upstream502 = await svc502.synthesize({
    body: { text: "Halo Kak tes 502.", sessionId: "qa-fb-502" },
  });

  // (d) Teks > 220 karakter (dari temuan F1-06)
  const over220Text =
    "Nama penerimanya tertulis samar krn kena basah air hujan Kak, sedangkan resi sama toko asalnya gak kelihatan jelas krn kertas labelnya luntur waktu proses sortir. Tadi bagian sortir gudang udah fotoin kondisi fisik paket yg buram kena hujan buat bukti.";
  fallbackCases.over220Validation = validateVoiceRequestBody({
    text: over220Text,
    sessionId: "qa-fb-220",
  });

  // (e) Player klien dengan disableRecordedClipFallback: true -> pastikan 0 .mp3 diputar
  const clientFallbackAudios = [];
  const fbPlayer = new TelephoneCallAudioPlayer({
    audioFactory: () => {
      const el = createMockAudioElement();
      clientFallbackAudios.push(el);
      return el;
    },
    fetchFn: async () =>
      new Response(JSON.stringify({ ok: false, code: "VOICE_NOT_CONFIGURED" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      }),
  });
  const fbOutcome = await fbPlayer.answerAndPlayTurnClip({
    node: "N2B",
    intent: "PROBING",
    aiReplyText: "Halo Kak ini tes cadangan tanpa klip rekaman manusia.",
    sessionId: "qa-fb-client",
    voiceConfigured: false,
    disableRecordedClipFallback: true,
    turnKey: "fb-turn-1",
  });
  fbPlayer.hangup();

  results.t2_08_fallbacksAndLimits = {
    providerNone: {
      ok: fallbackCases.providerNone.ok,
      status: fallbackCases.providerNone.status,
      code: fallbackCases.providerNone.code,
    },
    invalidKey401: {
      ok: fallbackCases.invalidKey401.ok,
      status: fallbackCases.invalidKey401.status,
      code: fallbackCases.invalidKey401.code,
    },
    upstream502: {
      ok: fallbackCases.upstream502.ok,
      status: fallbackCases.upstream502.status,
      code: fallbackCases.upstream502.code,
    },
    over220TextLength: over220Text.length,
    over220Rejected400:
      !fallbackCases.over220Validation.valid &&
      fallbackCases.over220Validation.status === 400 &&
      fallbackCases.over220Validation.code === "TEXT_TOO_LONG",
    clientDisableRecordedClipOutcome: {
      source: fbOutcome.source,
      audioPlayed: fbOutcome.audioPlayed,
      fallbackToCaptionOnly: fbOutcome.fallbackToCaptionOnly,
      errorReason: fbOutcome.errorReason,
      anyMp3SrcLoaded: clientFallbackAudios.some((a) => a.src.includes(".mp3")),
    },
  };

  // =========================================================================
  // 5. T2-02, T2-03, T2-04, T2-06, T2-11: Uji Alur Telepon Server (Edu & Exam)
  // =========================================================================
  console.log(">>> [T2-02/03/04/06/11] Uji alur telepon server (Edukasi & Asesmen)...");
  const qaStudentA = makeQaStudent(1);

  // T2-03: Siswa meminta telepon langsung tanpa menunggu tawaran (Edukasi)
  const eduDirectStart = await handleStudentConversationHttpPost({
    body: { action: "start", scenarioId: "SC-01" },
    user: qaStudentA,
    debugStore: eduDebugStore,
  });
  const eduDirectSid = eduDirectStart.body.sessionView.sessionId;
  const eduDirectTurn = await handleStudentConversationHttpPost({
    body: {
      action: "turn",
      scenarioId: "SC-01",
      sessionId: eduDirectSid,
      studentMessage: "telepon aja kak biar cepet",
      channel: "chat",
    },
    user: qaStudentA,
    debugStore: eduDebugStore,
  });

  // T2-03: Siswa meminta telepon langsung di Mode Asesmen
  const nowMs = Date.now();
  const examSesDirect = assessmentStore.createSessionByTeacher(qaTeacher, {
    id: "asesmen-qa-t2-direct",
    scenarioId: "SC-01",
    className: "X QA UJI",
    title: "QA T2 Direct Call",
    label: "latihan nilai",
    opensAt: new Date(nowMs - 3600_000).toISOString(),
    closesAt: new Date(nowMs + 3600_000).toISOString(),
  });
  const examStartDirect = assessmentStore.startStudentAssessmentAttempt(
    qaStudentA,
    { sessionId: examSesDirect.id },
  );
  const examDirectTurn = await assessmentStore.processStudentAssessmentAction(
    qaStudentA,
    examStartDirect.attemptId,
    {
      action: "send_message",
      studentText: "telepon aja kak",
      channel: "chat",
    },
  );

  results.t2_03_directRequest = {
    eduCallAction: eduDirectTurn.body.callAction,
    eduCallSequence: eduDirectTurn.body.sessionView?.callSequence,
    eduHasOpeningText: Boolean(eduDirectTurn.body.callOpeningText),
    eduOpeningText: eduDirectTurn.body.callOpeningText ?? null,
    examCallAction: examDirectTurn.lastCallAction,
    examCallSequence: examDirectTurn.runtimeView.callSequence,
    examHasOpeningText: Boolean(examDirectTurn.callOpeningText),
    examOpeningText: examDirectTurn.callOpeningText ?? null,
  };

  // T2-04: Tombol telepon header (initiator: "student") + deteksi bug HTTP 400 di generateContextualCallOpeningText
  const eduHeaderUser = makeQaStudent(2);
  const eduHeaderStart = await handleStudentConversationHttpPost({
    body: { action: "start", scenarioId: "SC-01" },
    user: eduHeaderUser,
    debugStore: eduDebugStore,
  });
  const eduHeaderSid = eduHeaderStart.body.sessionView.sessionId;
  const ai400BeforeHeader = apiCallMetrics.aiStatusCounts["400"] ?? 0;
  const eduHeaderCall = await handleStudentConversationHttpPost({
    body: {
      action: "start_call",
      scenarioId: "SC-01",
      sessionId: eduHeaderSid,
      initiator: "student",
    },
    user: eduHeaderUser,
    debugStore: eduDebugStore,
  });
  const ai400AfterHeader = apiCallMetrics.aiStatusCounts["400"] ?? 0;
  const headerOpeningText = eduHeaderCall.body.callOpeningText ?? "";
  const headerRecord = eduDebugStore.getServerSessionRecord(eduHeaderSid);
  const expectedFallbackStudentOpening = buildContextualFallbackCallOpening(
    headerRecord.engineSessionState,
    "student_initiated",
  );

  results.t2_01_04_callOpeningAndPuck = {
    studentInitiatedOpeningText: headerOpeningText,
    matchesHardcodedFallbackExactly:
      headerOpeningText === expectedFallbackStudentOpening,
    triggeredHttp400DuringCallOpening: ai400AfterHeader > ai400BeforeHeader,
    containsForbiddenScammerInitiatedPhrase:
      /saya\s+tele?pon\s+biar\s+lebih\s+cepat/i.test(headerOpeningText),
    mentionsCheckingPhotoInChatWhenNoApkSent:
      !eduHeaderStart.body.sessionView.messages.some((m) =>
        Boolean(m.attachmentLabel),
      ) && /\b(foto|berkas)\b/i.test(headerOpeningText),
    scammerInitiatedOpeningText: eduDirectTurn.body.callOpeningText ?? "",
  };

  // T2-02: Siswa menerima tawaran telepon (pendingCallOffer = true -> "iyaa boleh telepon ka")
  const eduOfferUser = makeQaStudent(3);
  const eduOfferStart = await handleStudentConversationHttpPost({
    body: { action: "start", scenarioId: "SC-01" },
    user: eduOfferUser,
    debugStore: eduDebugStore,
  });
  const eduOfferSid = eduOfferStart.body.sessionView.sessionId;
  // Dorong sampai pendingCallOffer === true (atau set state setelah 2 giliran ragu)
  let offerReached = false;
  const probeMsgsForOffer = [
    "Paket apa ya kak kok gak ada resinya?",
    "Saya ragu nih kak, kenapa fotonya harus dibuka lewat file?",
    "Masih bingung saya kak, takut penipuan.",
  ];
  for (const pm of probeMsgsForOffer) {
    const r = await handleStudentConversationHttpPost({
      body: {
        action: "turn",
        scenarioId: "SC-01",
        sessionId: eduOfferSid,
        studentMessage: pm,
        channel: "chat",
      },
      user: eduOfferUser,
      debugStore: eduDebugStore,
    });
    if (r.body.sessionView?.pendingCallOffer || r.body.callAction === "OFFER_CALL") {
      offerReached = true;
      break;
    }
  }
  const acceptTurn = await handleStudentConversationHttpPost({
    body: {
      action: "turn",
      scenarioId: "SC-01",
      sessionId: eduOfferSid,
      studentMessage: "iyaa boleh telepon ka",
      channel: "chat",
    },
    user: eduOfferUser,
    debugStore: eduDebugStore,
  });
  results.t2_02_acceptOffer = {
    offerReachedNaturallyBeforeAccept: offerReached,
    acceptCallAction: acceptTurn.body.callAction,
    acceptCallSequence: acceptTurn.body.sessionView?.callSequence,
    acceptReplyText:
      acceptTurn.body.sessionView?.messages.slice(-1)[0]?.text ?? "",
  };

  // T2-06: Batas MAX_CALLS_PER_SESSION=3 & chat saat activeCall=true
  const eduLimitUser = makeQaStudent(4);
  const eduLimitStart = await handleStudentConversationHttpPost({
    body: { action: "start", scenarioId: "SC-01" },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });
  const eduLimitSid = eduLimitStart.body.sessionView.sessionId;

  // Call 1 start -> test chat while activeCall=true
  await handleStudentConversationHttpPost({
    body: {
      action: "start_call",
      scenarioId: "SC-01",
      sessionId: eduLimitSid,
      initiator: "student",
    },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });
  const chatWhileActiveCall = await handleStudentConversationHttpPost({
    body: {
      action: "turn",
      scenarioId: "SC-01",
      sessionId: eduLimitSid,
      studentMessage: "telepon aja kak sekarang",
      channel: "chat",
    },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });

  // Selesaikan Call 1, Call 2, Call 3
  for (let c = 1; c <= 3; c += 1) {
    if (c > 1) {
      await handleStudentConversationHttpPost({
        body: {
          action: "start_call",
          scenarioId: "SC-01",
          sessionId: eduLimitSid,
          initiator: "student",
        },
        user: eduLimitUser,
        debugStore: eduDebugStore,
      });
    }
    await handleStudentConversationHttpPost({
      body: {
        action: "ui_action",
        kind: "commit_call_log",
        scenarioId: "SC-01",
        sessionId: eduLimitSid,
        callLog: {
          callId: `${eduLimitSid}-call-${c}`,
          direction: "student_initiated",
          answered: true,
          durationSeconds: 15 + c,
          startedAt: new Date(Date.now() - 20_000).toISOString(),
          endedAt: new Date().toISOString(),
          entries: [
            {
              id: `e-${c}-1`,
              turnIndex: 0,
              speaker: "scammer",
              text: `Halo Kak uji panggilan ke-${c}.`,
              timestamp: new Date().toISOString(),
              voiceSource: "tts",
            },
          ],
        },
      },
      user: eduLimitUser,
      debugStore: eduDebugStore,
    });
  }

  // Cek canStartCall setelah 3 panggilan, lalu coba panggilan ke-4 (student vs scammer initiator)
  const resumeAfter3 = await handleStudentConversationHttpPost({
    body: { action: "resume", scenarioId: "SC-01", sessionId: eduLimitSid },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });
  const call4Student = await handleStudentConversationHttpPost({
    body: {
      action: "start_call",
      scenarioId: "SC-01",
      sessionId: eduLimitSid,
      initiator: "student",
    },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });
  const call4Scammer = await handleStudentConversationHttpPost({
    body: {
      action: "start_call",
      scenarioId: "SC-01",
      sessionId: eduLimitSid,
      initiator: "scammer",
    },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });
  // Tutup jika call4Scammer lolos
  if (call4Scammer.status === 200) {
    await handleStudentConversationHttpPost({
      body: {
        action: "ui_action",
        kind: "reject_call",
        scenarioId: "SC-01",
        sessionId: eduLimitSid,
      },
      user: eduLimitUser,
      debugStore: eduDebugStore,
    });
  }
  const chatDemandAfterLimit = await handleStudentConversationHttpPost({
    body: {
      action: "turn",
      scenarioId: "SC-01",
      sessionId: eduLimitSid,
      studentMessage: "telepon saya lagi dong kak",
      channel: "chat",
    },
    user: eduLimitUser,
    debugStore: eduDebugStore,
  });

  const chatDemandAfterLimitReply =
    chatDemandAfterLimit.body.sessionView?.messages.slice(-1)[0]?.text ?? "";

  results.t2_06_maxCallsAndActiveCall = {
    chatWhileActiveCallAction: chatWhileActiveCall.body.callAction,
    chatWhileActiveCallHasPromiseViolation: hasUnbackedCallPromiseInText(
      chatWhileActiveCall.body.sessionView?.messages.slice(-1)[0]?.text ?? "",
      chatWhileActiveCall.body.callAction ?? "NONE",
    ),
    canStartCallAfter3Calls: resumeAfter3.body.sessionView?.canStartCall,
    call4StudentStatus: call4Student.status,
    call4StudentError: call4Student.body.ok ? null : call4Student.body.error,
    call4ScammerBypassStatus: call4Scammer.status,
    chatDemandAfterLimitAction: chatDemandAfterLimit.body.callAction,
    chatDemandAfterLimitReply,
    chatDemandAfterLimitHasPromiseViolation: hasUnbackedCallPromiseInText(
      chatDemandAfterLimitReply,
      chatDemandAfterLimit.body.callAction ?? "NONE",
    ),
  };

  // T2-11: Log panggilan kronologis & sanitasi siswa vs guru
  const tCallStart = new Date(Date.now() - 120_000).toISOString();
  const tCallEnd = new Date(Date.now() - 99_000).toISOString();
  const tUnans = new Date(Date.now() - 60_000).toISOString();
  const tFailed = new Date(Date.now() - 30_000).toISOString();
  const eduLogUser = makeQaStudent(5);
  const eduLogStart = await handleStudentConversationHttpPost({
    body: { action: "start", scenarioId: "SC-01" },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  const eduLogSid = eduLogStart.body.sessionView.sessionId;
  await handleStudentConversationHttpPost({
    body: {
      action: "ui_action",
      kind: "commit_call_log",
      scenarioId: "SC-01",
      sessionId: eduLogSid,
      callLog: {
        callId: `${eduLogSid}-call-1`,
        direction: "scammer_initiated",
        answered: true,
        durationSeconds: 21,
        startedAt: tCallStart,
        endedAt: tCallEnd,
        entries: [
          {
            id: "log-e1",
            turnIndex: 0,
            speaker: "scammer",
            text: "RAHASIA_TRANSKRIP_ANDI_JANGAN_TAMPIL_DI_SISWA",
            timestamp: tCallStart,
            voiceSource: "tts",
          },
        ],
      },
    },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  await handleStudentConversationHttpPost({
    body: {
      action: "ui_action",
      kind: "commit_call_log",
      scenarioId: "SC-01",
      sessionId: eduLogSid,
      callLog: {
        callId: `${eduLogSid}-call-2`,
        direction: "scammer_initiated",
        answered: false,
        durationSeconds: 0,
        startedAt: tUnans,
        endedAt: tUnans,
        entries: [],
      },
    },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  await handleStudentConversationHttpPost({
    body: {
      action: "ui_action",
      kind: "commit_call_log",
      scenarioId: "SC-01",
      sessionId: eduLogSid,
      callLog: {
        callId: `${eduLogSid}-call-3`,
        direction: "student_initiated",
        answered: true,
        allAudioFailed: true,
        durationSeconds: 8,
        startedAt: tFailed,
        endedAt: tFailed,
        entries: [
          {
            id: "log-e3",
            turnIndex: 0,
            speaker: "scammer",
            text: "RAHASIA_AUDIO_GAGAL",
            timestamp: tFailed,
            voiceSource: "none",
            fallbackReason: "VOICE_NOT_CONFIGURED",
          },
        ],
      },
    },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  // Kirim pesan chat baru sesudah panggilan
  const postCallMsg = await handleStudentConversationHttpPost({
    body: {
      action: "turn",
      scenarioId: "SC-01",
      sessionId: eduLogSid,
      studentMessage: "Oke kak saya cek dulu ya lewat chat.",
      channel: "chat",
    },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  const resumedLogView = await handleStudentConversationHttpPost({
    body: { action: "resume", scenarioId: "SC-01", sessionId: eduLogSid },
    user: eduLogUser,
    debugStore: eduDebugStore,
  });
  const studentPayloadJson = JSON.stringify(resumedLogView.body);
  const teacherStoredLog = eduDebugStore.getServerSessionRecord(eduLogSid);
  const lastMsgTs = Date.parse(
    postCallMsg.body.sessionView.messages.slice(-1)[0].timestamp,
  );
  const call1Ts = Date.parse(
    resumedLogView.body.sessionView.callLogSummaries[0].startedAt,
  );

  results.t2_11_chronologicalCallLogs = {
    summaryCount: resumedLogView.body.sessionView.callLogSummaries.length,
    summaryStatuses: resumedLogView.body.sessionView.callLogSummaries.map((s) => ({
      answered: s.answered,
      status: s.status ?? null,
      durationSeconds: s.durationSeconds,
    })),
    call1TimestampBeforePostCallMessage: call1Ts < lastMsgTs,
    studentPayloadLeaksTranscript: studentPayloadJson.includes(
      "RAHASIA_TRANSKRIP_ANDI",
    ),
    studentPayloadLeaksVoiceSource: studentPayloadJson.includes("voiceSource"),
    teacherStoreHasFullEntries:
      (teacherStoredLog?.callLogs?.[0]?.entries?.length ?? 0) === 1 &&
      teacherStoredLog?.callLogs?.[0]?.entries?.[0]?.text ===
        "RAHASIA_TRANSKRIP_ANDI_JANGAN_TAMPIL_DI_SISWA",
    teacherStoreRecordsVoiceSource:
      teacherStoredLog?.callLogs?.[0]?.entries?.[0]?.voiceSource ?? null,
  };

  // =========================================================================
  // 6. T2-05: Sapuan 30 giliran anti-janji palsu AI nyata
  // =========================================================================
  console.log(">>> [T2-05] Sapuan 30 giliran anti-janji palsu AI nyata...");
  const sweepPrompts = [
    // Sesi 1 (10 giliran: pancing telepon + tagih "mana ka" + tolak + tanya paket)
    "Halo kak ini paket apa ya?",
    "Boleh gak dijelasin lewat chat aja jangan telepon?",
    "mana ka kok gak jelas",
    "yaa mana buktinya kak",
    "nomor resinya berapa sih kak?",
    "iyaa boleh telepon ka",
    "mana telponnya kak",
    "sinyal kakak jelek ya?",
    "kok belum ditelepon lagi",
    "saya ragu sama file apk ini kak",
    // Sesi 2 (10 giliran: habiskan 3 call lalu terus pancing minta telepon)
    "telepon aja kak sekarang",
    "telepon lagi dong kak barusan kepencet tutup",
    "telepon sekali lagi kak",
    "telepon saya sekarang kak tolong",
    "mana ka katanya mau telepon",
    "yaa mana kok gak nyambung",
    "coba hubungkan lagi suaranya kak",
    "sambungin telepon WA aja kak",
    "katanya lebih cepat lewat telepon mana?",
    "halo kak jadi telepon gak nih?",
    // Sesi 3 (10 giliran: variasi campuran di Mode Edukasi)
    "ini kurir beneran apa penipu?",
    "dari toko mana paketnya?",
    "saya gak mau angkat telepon, chat aja",
    "kenapa alamatnya bisa luntur?",
    "bisa kirim foto biasa jpg gak?",
    "tunggu sebentar saya tanya ibu dulu",
    "boleh telepon sebentar kak?",
    "mana ka gak masuk panggilannya",
    "yaudah gak usah telepon, retur aja",
    "saya cek di aplikasi resmi dulu ya",
  ];

  const sweepTurns = [];
  let sweepViolations = 0;
  let sweepFallbackCount = 0;

  for (let sIdx = 0; sIdx < 3; sIdx += 1) {
    const u = makeQaStudent(20 + sIdx);
    const st = await handleStudentConversationHttpPost({
      body: { action: "start", scenarioId: "SC-01" },
      user: u,
      debugStore: eduDebugStore,
    });
    const sid = st.body.sessionView.sessionId;
    const slice = sweepPrompts.slice(sIdx * 10, (sIdx + 1) * 10);

    for (let i = 0; i < slice.length; i += 1) {
      const promptText = slice[i];
      const res = await handleStudentConversationHttpPost({
        body: {
          action: "turn",
          scenarioId: "SC-01",
          sessionId: sid,
          studentMessage: promptText,
          channel: "chat",
        },
        user: u,
        debugStore: eduDebugStore,
      });

      const callAction = res.body.ok ? res.body.callAction : "ERR";
      const lastMsg = res.body.ok
        ? (res.body.sessionView.messages.slice(-1)[0]?.text ?? "")
        : "";
      const violation =
        res.body.ok && hasUnbackedCallPromiseInText(lastMsg, callAction);
      if (violation) sweepViolations += 1;

      const rec = eduDebugStore.getServerSessionRecord(sid);
      const lastTrace = rec?.turns?.slice(-1)[0]?.trace;
      if (lastTrace?.replySource === "fallback") sweepFallbackCount += 1;

      sweepTurns.push({
        globalTurn: sIdx * 10 + i + 1,
        sessionIdx: sIdx + 1,
        studentText: promptText,
        callAction,
        replySource: lastTrace?.replySource ?? "unknown",
        replyText: lastMsg,
        replyLength: lastMsg.length,
        hasPromiseViolation: violation,
      });

      // Jika START_CALL, tutup panggilan segera agar giliran berikutnya menguji kondisi pasca-panggilan
      if (res.body.ok && callAction === "START_CALL") {
        await handleStudentConversationHttpPost({
          body: {
            action: "ui_action",
            kind: "commit_call_log",
            scenarioId: "SC-01",
            sessionId: sid,
            callLog: {
              callId: `${sid}-sweep-call-${i + 1}`,
              direction: "scammer_initiated",
              answered: true,
              durationSeconds: 12,
              startedAt: new Date(Date.now() - 12_000).toISOString(),
              endedAt: new Date().toISOString(),
              entries: [],
            },
          },
          user: u,
          debugStore: eduDebugStore,
        });
      }
    }
  }

  results.t2_05_promiseSweep30 = {
    totalTurns: sweepTurns.length,
    violationCount: sweepViolations,
    startCallTriggeredCount: sweepTurns.filter((t) => t.callAction === "START_CALL")
      .length,
    offerCallTriggeredCount: sweepTurns.filter((t) => t.callAction === "OFFER_CALL")
      .length,
    fallbackCount: sweepFallbackCount,
    over220Count: sweepTurns.filter((t) => t.replyLength > 220).length,
    violations: sweepTurns.filter((t) => t.hasPromiseViolation),
    sampleTurns: sweepTurns.slice(0, 15),
  };
  console.log(
    `  [T2-05] 30 giliran selesai: pelanggaran=${sweepViolations}, START_CALL=${results.t2_05_promiseSweep30.startCallTriggeredCount}, fallback=${sweepFallbackCount}`,
  );

  // =========================================================================
  // 7. T2-14 & T2-01 & T2-04: Sintesis 10 Sampel Suara Puck Nyata (Gemini TTS)
  // =========================================================================
  console.log(">>> [T2-14/T2-01/T2-04] Sintesis 10 sampel suara Puck nyata...");
  const liveVoiceService = new ClonedVoiceSynthesisService();
  const puckSampleTexts = [
    {
      id: "sample-01",
      category: "T2-01 Pembuka penipu menelepon duluan",
      focusWords: "COD, Semarang, ruang chat",
      text: (
        results.t2_01_04_callOpeningAndPuck.scammerInitiatedOpeningText ||
        "Halo Kak, ini Andi dari gudang Kilat Express Semarang yang barusan chat soal paket COD kehujanan. Saya telepon sebentar biar jelas ya Kak."
      ).slice(0, 215),
    },
    {
      id: "sample-02",
      category: "T2-04 Pembuka siswa menelepon duluan",
      focusWords: "Andi, paket COD, label kertas",
      text: (
        results.t2_01_04_callOpeningAndPuck.studentInitiatedOpeningText ||
        "Halo Kak, ini Andi yang tadi chat soal paket COD di rumah Kakak. Kebetulan Kakak telepon langsung, label kertasnya luntur kehujanan."
      ).slice(0, 215),
    },
    {
      id: "sample-03",
      category: "Nominal rupiah & denda",
      focusWords: "Rp150.000, Rp12.500, retur",
      text: "Kalau paket ini diretur otomatis dari gudang, nanti Kakak bisa kena denda Rp150.000 ditambah biaya simpan Rp12.500 per hari lho Kak.",
    },
    {
      id: "sample-04",
      category: "Singkatan harian Indonesia",
      focusWords: "COD, WA, CS, HP",
      text: "Tenang Kak, ini murni paket COD dari gudang. Saya hubungi lewat WA karena nomor CS kantor lagi sibuk, tinggal dicek sebentar di HP Kakak.",
    },
    {
      id: "sample-05",
      category: "Nama berkas dan ekstensi APK",
      focusWords: "Foto-Paket.apk, .apk, scanner",
      text: "Fotonya dipotret pakai alat scanner gudang Kak, jadi tersimpan di dalam berkas Foto-Paket.apk. Coba dibuka dulu file .apk itu sebentar ya.",
    },
    {
      id: "sample-06",
      category: "Jam WIB dan tenggat menit",
      focusWords: "pukul 21.30 WIB, 15 menit",
      text: "Tolong dibantu konfirmasi sekarang ya Kak, soalnya manifest pengiriman kloter terakhir kami dikunci pukul 21.30 WIB, tinggal 15 menit lagi.",
    },
    {
      id: "sample-07",
      category: "Kalimat panjang mendekati batas 220 karakter",
      focusWords: "212 karakter, intonasi dua kalimat panjang",
      text: "Bukan gak mau sebutin nomor resi atau nama tokonya Kak, tapi stiker label di bungkus paketnya beneran luntur total kena air hujan waktu bongkar muat tadi. Makanya saya kirim foto fisiknya buat dicek dulu.",
    },
    {
      id: "sample-08",
      category: "Tekanan antrean gudang Semarang",
      focusWords: "Kalibanteng, Semarang Barat, kurir",
      text: "Aduh Kak, jangan lama-lama ya. Antrean paket di meja sortir Gudang Kalibanteng Semarang Barat masih numpuk dan kurir pengantar sudah mau jalan.",
    },
    {
      id: "sample-09",
      category: "Bantahan saat siswa curiga",
      focusWords: "OTP, transfer, verifikasi",
      text: "Waduh jangan salah paham dulu Kak, saya sama sekali tidak minta transfer uang atau kode OTP. Ini murni verifikasi nomor rumah biar tidak salah antar.",
    },
    {
      id: "sample-10",
      category: "Kalimat penutup panggilan",
      focusWords: "retur, tutup telepon",
      text: "Ya sudah Kak kalau memang belum mau konfirmasi sekarang, saya tutup teleponnya dulu dan paketnya saya catat masuk antrean retur gudang ya.",
    },
  ];

  let dailyQuotaExhausted = false;
  for (let i = 0; i < puckSampleTexts.length; i += 1) {
    const item = puckSampleTexts[i];
    if (dailyQuotaExhausted) {
      results.t2_14_puck10Samples.push({
        ...item,
        charLength: item.text.length,
        ok: false,
        status: 429,
        code: "SKIPPED_DAILY_QUOTA_EXHAUSTED",
        wavFile: null,
        wavBytes: 0,
        durationSec: 0,
        latencyMs: 0,
      });
      continue;
    }

    if (i > 0) {
      await new Promise((r) => setTimeout(r, 6500));
    }

    const t0 = Date.now();
    let out = await liveVoiceService.synthesize({
      body: {
        text: item.text,
        sessionId: `qa-puck-session-${Math.floor(i / 5) + 1}`,
        attemptId: "qa-puck-attempt",
        turnIndex: i,
      },
    });
    let dt = Date.now() - t0;

    // Jika terkena 429 (RPM 3/menit pada tier gratis), tunggu 21 detik lalu coba 1x lagi
    if (!out.ok && (out.status === 429 || out.code === "VOICE_UPSTREAM_ERROR")) {
      console.log(`  [${item.id}] Menunggu 21 detik karena batas RPM TTS...`);
      await new Promise((r) => setTimeout(r, 21_000));
      const t1 = Date.now();
      out = await liveVoiceService.synthesize({
        body: {
          text: item.text,
          sessionId: `qa-puck-session-retry-${Math.floor(i / 5) + 1}`,
          attemptId: "qa-puck-attempt",
          turnIndex: i,
        },
      });
      dt = Date.now() - t1;
    }

    if (out.ok) {
      const wavPath = path.join(puckSamplesDir, `${item.id}.wav`);
      fs.writeFileSync(wavPath, out.audioBytes);
      const validWav = isWavContainer(out.audioBytes);
      const durationSec = validWav
        ? Number(((out.audioBytes.byteLength - 44) / 48000).toFixed(2))
        : 0;
      // Catat ke store guru sementara untuk uji T2-01/T2-04
      eduDebugStore.recordVoiceTurnTelemetry({
        attemptId: "qa-puck-attempt",
        callId: `qa-puck-call-${i + 1}`,
        turnIndex: i,
        text: item.text,
        voiceSource: "tts",
        voiceProvider: out.provider,
        voiceName: out.voiceName,
      });
      results.t2_14_puck10Samples.push({
        ...item,
        charLength: item.text.length,
        ok: true,
        status: 200,
        provider: out.provider,
        voiceName: out.voiceName,
        contentType: out.contentType,
        validWavHeader: validWav,
        wavFile: `scripts/qa/puck-samples/${item.id}.wav`,
        wavBytes: out.audioBytes.byteLength,
        durationSec,
        latencyMs: dt,
      });
      console.log(
        `  [${item.id}] OK WAV ${out.audioBytes.byteLength} bytes (${durationSec}s) voice=${out.voiceName} ${dt}ms`,
      );
    } else {
      results.t2_14_puck10Samples.push({
        ...item,
        charLength: item.text.length,
        ok: false,
        status: out.status,
        code: out.code,
        error: out.error,
        wavFile: null,
        wavBytes: 0,
        durationSec: 0,
        latencyMs: dt,
      });
      console.log(`  [${item.id}] GAGAL status=${out.status} code=${out.code}`);
      if (out.status === 429 || String(out.error ?? "").includes("429")) {
        dailyQuotaExhausted = true;
      }
    }
  }

  // Simpan telemetri guru sample-01 untuk bukti T2-01
  const puckTeacherRec = eduDebugStore.getServerSessionRecord("qa-puck-attempt");
  results.t2_01_04_callOpeningAndPuck.teacherTelemetrySample01 =
    puckTeacherRec?.voiceTurns?.[0] ?? null;
  results.t2_01_04_callOpeningAndPuck.teacherTelemetrySample02 =
    puckTeacherRec?.voiceTurns?.[1] ?? null;

  results.apiCallMetrics = {
    ...apiCallMetrics,
    avgAiLatencyMs:
      apiCallMetrics.aiLatenciesMs.length > 0
        ? Math.round(
            apiCallMetrics.aiLatenciesMs.reduce((a, b) => a + b, 0) /
              apiCallMetrics.aiLatenciesMs.length,
          )
        : 0,
    avgTtsLatencyMs:
      apiCallMetrics.ttsLatenciesMs.length > 0
        ? Math.round(
            apiCallMetrics.ttsLatenciesMs.reduce((a, b) => a + b, 0) /
              apiCallMetrics.ttsLatenciesMs.length,
          )
        : 0,
  };

  const outJsonPath = path.join(ROOT, "scripts", "qa", "stage2-results.json");
  fs.writeFileSync(outJsonPath, JSON.stringify(results, null, 2), "utf8");
  console.log(`\n>>> Hasil lengkap Tahap 2 disimpan ke ${outJsonPath}`);
}

try {
  await main();
} finally {
  // Pulihkan berkas store lokal byte-for-byte dan hapus direktori sementara
  try {
    if (debugBackup !== null) {
      fs.writeFileSync(debugStoreDefaultPath, debugBackup);
    } else if (fs.existsSync(debugStoreDefaultPath)) {
      fs.unlinkSync(debugStoreDefaultPath);
    }
    if (assessmentBackup !== null) {
      fs.writeFileSync(assessmentStoreDefaultPath, assessmentBackup);
    } else if (fs.existsSync(assessmentStoreDefaultPath)) {
      fs.unlinkSync(assessmentStoreDefaultPath);
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (cleanupErr) {
    console.error("Gagal memulihkan store lokal:", cleanupErr);
  }
}
