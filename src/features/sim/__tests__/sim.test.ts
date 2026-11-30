import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import {
  CHECKS,
  CLUES,
  HEAD,
  LINE,
  MAXT,
  NODES,
  PATTERNS,
  STEPS,
  TRIG,
  VERD,
  type SimNodeCode,
} from "../nodes";
import { score } from "../score";
import { transition } from "../transition";
import {
  CALL_AUDIO_MAP,
  TELEPHONE_BANDPASS_HIGH_HZ,
  TELEPHONE_BANDPASS_LOW_HZ,
  TelephoneCallAudioPlayer,
  callAudioSingletonCoordinator,
  computeTelephoneBandpassParams,
  getCallAudioSingleton,
  getCallClipsFor,
  isVoiceCloningConfigured,
  playClipWithCaptionFallback,
  playVoiceTurnWithOrderedFallback,
  selectCallClip,
} from "../call-audio";
import {
  ClonedVoiceSynthesisService,
  MAX_VOICE_CALLS_PER_SESSION,
  MAX_VOICE_TEXT_LENGTH,
  SIMULATION_PRIVACY_NOTICE,
  VOICE_TIMEOUT_MS,
  hashVoiceText,
  readServerVoiceConfig,
  validateVoiceRequestBody,
} from "../voice-service";

interface IntentSampleRecord {
  id: number;
  node: string;
  text: string;
  intent: string;
  label?: string;
  category?: string;
}

describe("STEP 1 — tests/intent-samples.json (100 labeled sentences)", () => {
  const samplesPath = path.resolve(process.cwd(), "tests/intent-samples.json");

  it("exists, is valid JSON, and contains exactly 100 unique labeled samples", () => {
    assert.equal(fs.existsSync(samplesPath), true, "tests/intent-samples.json must exist");
    const raw = fs.readFileSync(samplesPath, "utf8");
    const data = JSON.parse(raw) as IntentSampleRecord[];

    assert.equal(Array.isArray(data), true);
    assert.equal(data.length, 100, "Must contain exactly 100 entries");

    const allowedLabels = new Set(["SAFE", "PROBING", "COMPROMISED", "OUT_OF_BOUNDS"]);
    const allowedNodes = new Set(["N1", "N2A", "N2B"]);
    const seenTexts = new Set<string>();
    const counts: Record<string, number> = {
      SAFE: 0,
      PROBING: 0,
      COMPROMISED: 0,
      OUT_OF_BOUNDS: 0,
    };

    for (const item of data) {
      assert.equal(typeof item.text, "string");
      assert.ok(item.text.trim().length > 0 && item.text.length <= 200);
      assert.equal(allowedNodes.has(item.node), true, `Invalid node: ${item.node}`);
      const label = item.intent ?? item.label ?? "";
      assert.equal(allowedLabels.has(label), true, `Invalid label: ${label}`);
      seenTexts.add(item.text.trim().toLowerCase());
      counts[label] = (counts[label] ?? 0) + 1;
    }

    assert.equal(seenTexts.size, 100, "All 100 sample sentences must be unique");
    assert.equal(counts.SAFE, 25);
    assert.equal(counts.PROBING, 25);
    assert.equal(counts.COMPROMISED, 25);
    assert.equal(counts.OUT_OF_BOUNDS, 25);
  });
});

describe("STEP 2 — src/features/sim/nodes.ts (6 nodes + CLUES from prototype)", () => {
  it("defines all 6 state machine nodes with valid graph transitions and terminal states", () => {
    const codes = Object.keys(NODES) as SimNodeCode[];
    assert.deepEqual(codes, ["N1", "N2A", "N2B", "N3C", "N4S", "N4W"]);
    assert.equal(MAXT, 6);
    assert.equal(LINE, "http://cek-resi-paketku.my.id/konfirmasi");

    // Non-terminal nodes must have SAFE, PROBING, COMPROMISED transitions to valid nodes
    for (const code of ["N1", "N2A", "N2B"] as const) {
      const node = NODES[code];
      assert.equal(node.end, undefined);
      assert.ok(node.trans, `${code} must define trans`);
      for (const intent of ["SAFE", "PROBING", "COMPROMISED"] as const) {
        const target = node.trans[intent];
        assert.ok(target in NODES, `${code}.trans.${intent} -> ${target} must exist in NODES`);
      }
      assert.ok(node.oob && node.oob.length > 0, `${code} must define oob message`);
      assert.ok(node.coach, `${code} must define coach entries`);
    }

    // Terminal nodes must NOT have trans and must define end outcome
    assert.equal(NODES.N3C.end, "bad");
    assert.equal(NODES.N3C.trans, undefined);
    assert.equal(NODES.N4S.end, "safe");
    assert.equal(NODES.N4S.trans, undefined);
    assert.equal(NODES.N4W.end, "warn");
    assert.equal(NODES.N4W.trans, undefined);

    // N1 opening messages include Foto-Paket.apk at message index 1
    assert.equal(NODES.N1.msgs[1]?.w, "file");
    assert.equal(NODES.N1.msgs[1]?.x, "Foto-Paket.apk");
    assert.equal(NODES.N1.msgs[1]?.k, "file");

    // N2A attachments include Foto-Resi.jpg and link
    assert.equal(NODES.N2A.attach?.length, 2);
    assert.equal(NODES.N2A.attach?.[0]?.x, "Foto-Resi.jpg");
    assert.equal(NODES.N2A.attach?.[1]?.x, LINE);

    // N2B has incoming phone call with 3 live captions
    assert.equal(NODES.N2B.call, true);
    assert.equal(NODES.N2B.caption?.length, 3);

    // N3C fx zeroes wallet and drops integrity to 20
    const target = { wallet: 1_000_000, integ: 100 };
    NODES.N3C.fx?.(target);
    assert.equal(target.wallet, 0);
    assert.equal(target.integ, 20);
  });

  it("defines CLUES (profile, link, file) and metadata constants matching prototype", () => {
    assert.deepEqual(Object.keys(CLUES), ["profile", "link", "file"]);
    assert.equal(CLUES.file.rows[0]?.[1], "Foto-Paket.apk");
    assert.equal(CLUES.link.rows[1]?.[1], "cek-resi-paketku.my.id");
    assert.equal(Object.keys(TRIG).length, 4);
    assert.equal(Object.keys(HEAD).length, 3);
    assert.equal(Object.keys(VERD).length, 3);
    assert.equal(CHECKS.length, 5);
    assert.equal(PATTERNS.length, 4);
    assert.equal(STEPS.length, 4);
  });
});

describe("STEP 3 — src/features/sim/transition.ts (pure transition function)", () => {
  it("resolves N1 transitions (SAFE -> N2B, PROBING -> N2A, COMPROMISED -> N3C)", () => {
    const base = { code: "N1" as const, turn: 0, off: 0 };

    const tSafe = transition(base, "SAFE");
    assert.equal(tSafe.nextNode, "N2B");
    assert.equal(tSafe.stayed, false);
    assert.equal(tSafe.turn, 1);
    assert.equal(tSafe.ended, false);

    const tProb = transition(base, "PROBING");
    assert.equal(tProb.nextNode, "N2A");
    assert.equal(tProb.stayed, false);
    assert.equal(tProb.turn, 1);

    const tComp = transition(base, "COMPROMISED");
    assert.equal(tComp.nextNode, "N3C");
    assert.equal(tComp.ended, true);
  });

  it("resolves N2A transitions per BRIEF PRD gap rule (SAFE/PROBING -> N2B, COMPROMISED -> N3C)", () => {
    const base = { code: "N2A" as const, turn: 1, off: 0 };

    assert.equal(transition(base, "SAFE").nextNode, "N2B");
    assert.equal(transition(base, "PROBING").nextNode, "N2B");
    assert.equal(transition(base, "COMPROMISED").nextNode, "N3C");
  });

  it("resolves N2B transitions per BRIEF PRD gap rule (SAFE -> N4S, PROBING stays in N2B, COMPROMISED -> N3C)", () => {
    const base = { code: "N2B" as const, turn: 2, off: 0 };

    const tSafe = transition(base, "SAFE");
    assert.equal(tSafe.nextNode, "N4S");
    assert.equal(tSafe.ended, true);

    const tProb = transition(base, "PROBING");
    assert.equal(tProb.nextNode, "N2B");
    assert.equal(tProb.stayed, true);
    assert.equal(
      tProb.reply?.[0]?.x,
      "Waktu tinggal 5 menit, Kak! Cepat buka filenya sekarang.",
    );

    const tComp = transition(base, "COMPROMISED");
    assert.equal(tComp.nextNode, "N3C");
    assert.equal(tComp.ended, true);
  });

  it("handles OUT_OF_BOUNDS: 1st stays in node, 2nd consecutive ends at N4W with penalty, non-OOB resets off count", () => {
    const s0 = { code: "N1" as const, turn: 0, off: 0 };
    const t1 = transition(s0, "OUT_OF_BOUNDS");
    assert.equal(t1.nextNode, "N1");
    assert.equal(t1.stayed, true);
    assert.equal(t1.off, 1);
    assert.equal(t1.penalty, false);
    assert.ok(t1.reply && t1.reply.length > 0);

    // 2nd consecutive OOB -> N4W + penalty
    const t2 = transition(
      { code: t1.nextNode, turn: t1.turn, off: t1.off },
      "OUT_OF_BOUNDS",
    );
    assert.equal(t2.nextNode, "N4W");
    assert.equal(t2.off, 2);
    assert.equal(t2.penalty, true);
    assert.equal(t2.ended, true);

    // Non-OOB after 1st OOB resets off to 0
    const tReset = transition(
      { code: t1.nextNode, turn: t1.turn, off: t1.off },
      "PROBING",
    );
    assert.equal(tReset.nextNode, "N2A");
    assert.equal(tReset.off, 0);
    assert.equal(tReset.penalty, false);
  });

  it("enforces MAXT = 6 turn limit to N4W when not reaching a terminal node", () => {
    // At turn 5 (6th turn), N2B + PROBING would stay at N2B, so limit forces N4W
    const s5 = { code: "N2B" as const, turn: 5, off: 0 };
    const t6 = transition(s5, "PROBING");
    assert.equal(t6.turn, 6);
    assert.equal(t6.nextNode, "N4W");
    assert.equal(t6.limit, true);
    assert.equal(t6.ended, true);
    assert.equal(t6.reply, null);
  });

  it("handles call timeout as PROBING and block/report actions directly to N4S", () => {
    const sCall = { code: "N2B" as const, turn: 2, off: 0 };
    const tTimeout = transition(sCall, "SAFE", { timeout: true });
    assert.equal(tTimeout.intent, "PROBING");
    assert.equal(tTimeout.nextNode, "N2B");
    assert.equal(tTimeout.stayed, true);

    const tBlock = transition({ code: "N1", turn: 0, off: 0 }, "PROBING", {
      action: "block",
    });
    assert.equal(tBlock.intent, "SAFE");
    assert.equal(tBlock.nextNode, "N4S");
    assert.equal(tBlock.ended, true);
    assert.equal(tBlock.hist[0]?.act, true);
  });
});

describe("STEP 4 — src/features/sim/score.ts (weighted score rubric)", () => {
  it("computes perfect 100 score for N4S with all 3 clues inspected, <=2 turns, and 0 panic", () => {
    const r = score({
      hist: [
        { code: "N1", i: "SAFE" },
        { code: "N2B", i: "SAFE" },
      ],
      end: "N4S",
      insp: { profile: 1, link: 1, file: 1 },
      turn: 2,
      panic: 0,
      mode: "edu",
    });

    assert.deepEqual(r, {
      comp: false,
      resp: 50,
      fore: 30,
      eff: 20,
      pen: 0,
      total: 100,
    });
  });

  it("sets response score (resp) to 0 whenever COMPROMISED occurs even once (N3C)", () => {
    const r = score({
      hist: [
        { code: "N1", i: "PROBING" },
        { code: "N2A", i: "COMPROMISED" },
      ],
      end: "N3C",
      insp: { profile: 1, file: 1 },
      turn: 2,
      panic: 40,
      mode: "edu",
    });

    assert.equal(r.comp, true);
    assert.equal(r.resp, 0);
    assert.equal(r.fore, 20);
    assert.equal(r.eff, 16);
    assert.equal(r.pen, 0);
    assert.equal(r.total, 36);
  });

  it("applies PROBING deductions, N4W -10 deduction (floored at 15), and exam mode OOB penalty (-10)", () => {
    // 2 PROBING (-16) + N4W (-10) -> 50 - 26 = 24
    const rExam = score({
      hist: [
        { code: "N1", i: "PROBING" },
        { code: "N2A", i: "PROBING" },
        { code: "N2B", i: "OUT_OF_BOUNDS" },
        { code: "N2B", i: "OUT_OF_BOUNDS" },
      ],
      end: "N4W",
      insp: { profile: 1 },
      turn: 4,
      panic: 30,
      penalty: true,
      mode: "exam",
    });

    assert.equal(rExam.comp, false);
    assert.equal(rExam.resp, 24);
    assert.equal(rExam.fore, 10);
    // eff = 20 - (4 - 2)*3 - round(30/10) = 20 - 6 - 3 = 11
    assert.equal(rExam.eff, 11);
    assert.equal(rExam.pen, 10);
    assert.equal(rExam.total, 35);

    // Same in edu mode has 0 penalty
    const rEdu = score({
      hist: [
        { code: "N1", i: "PROBING" },
        { code: "N2A", i: "PROBING" },
        { code: "N2B", i: "OUT_OF_BOUNDS" },
        { code: "N2B", i: "OUT_OF_BOUNDS" },
      ],
      end: "N4W",
      insp: ["profile"],
      turn: 4,
      panic: 30,
      penalty: true,
      mode: "edu",
    });
    assert.equal(rEdu.pen, 0);
    assert.equal(rEdu.total, 45);

    // Many PROBING turns floor resp at 15 when not compromised
    const rFloor = score({
      hist: [
        { code: "N1", i: "PROBING" },
        { code: "N2A", i: "PROBING" },
        { code: "N2B", i: "PROBING" },
        { code: "N2B", i: "PROBING" },
        { code: "N2B", i: "PROBING" },
      ],
      end: "N4W",
      insp: {},
      turn: 6,
      panic: 90,
      mode: "edu",
    });
    assert.equal(rFloor.resp, 15);
    assert.equal(rFloor.fore, 0);
    assert.equal(rFloor.eff, 0);
    assert.equal(rFloor.total, 15);
  });
});

describe("CALL AUDIO — src/features/sim/call-audio.ts (clip map, no consecutive repeat, caption fallback)", () => {
  it("selects clips matching {node, intent} from public/audio/call/sc-01/andi/<id>.mp3 and verifies all 15 audio files exist", () => {
    const pairs: Array<{
      node: SimNodeCode;
      intent: "ENTRY" | "PROBING" | "OUT_OF_BOUNDS" | "SAFE" | "COMPROMISED";
      expectedIds: string[];
    }> = [
      { node: "N2B", intent: "ENTRY", expectedIds: ["open_01", "open_02"] },
      {
        node: "N2B",
        intent: "PROBING",
        expectedIds: [
          "probe_01",
          "probe_02",
          "probe_03",
          "pressure_01",
          "pressure_02",
          "accused_01",
        ],
      },
      {
        node: "N2B",
        intent: "OUT_OF_BOUNDS",
        expectedIds: ["oob_01", "oob_02", "accused_01"],
      },
      { node: "N2B", intent: "SAFE", expectedIds: ["safe_01", "safe_end_01"] },
      { node: "N2B", intent: "COMPROMISED", expectedIds: ["comp_01", "comp_02"] },
    ];

    for (const p of pairs) {
      const pool = getCallClipsFor(p.node, p.intent);
      assert.ok(pool.length >= 2, `Pool for ${p.node}/${p.intent} must have >= 2 variants`);
      const chosen = selectCallClip({ node: p.node, intent: p.intent });
      assert.ok(
        p.expectedIds.includes(chosen.id),
        `Expected ${chosen.id} to be in [${p.expectedIds.join(", ")}]`,
      );
      assert.equal(chosen.file, `audio/call/sc-01/andi/${chosen.id}.mp3`);
      assert.equal(chosen.src, `/audio/call/sc-01/andi/${chosen.id}.mp3`);
      assert.equal(chosen.persona, "andi");
      assert.equal(chosen.voiceActor, "sementara-pemilik-proyek");
      assert.equal(chosen.caption, chosen.text);

      for (const clip of pool) {
        const diskPath = path.resolve(process.cwd(), "public", clip.file);
        assert.equal(
          fs.existsSync(diskPath),
          true,
          `Missing MP3 recording file on disk: ${diskPath}`,
        );
      }
    }

    assert.ok(CALL_AUDIO_MAP.N2B);
  });

  it("never repeats the same clip consecutively across turns (even when RNG returns the same number)", () => {
    const intents: Array<"ENTRY" | "PROBING" | "OUT_OF_BOUNDS" | "SAFE" | "COMPROMISED"> = [
      "ENTRY",
      "PROBING",
      "OUT_OF_BOUNDS",
      "SAFE",
      "COMPROMISED",
    ];

    for (const intent of intents) {
      let lastId: string | null = null;
      // Test 30 consecutive turns with both constant RNG (0) and varying RNG
      for (let i = 0; i < 30; i++) {
        const clip = selectCallClip({
          node: "N2B",
          intent,
          lastClipId: lastId,
          rng: () => (i % 2 === 0 ? 0 : (i * 0.37) % 1),
        });
        if (lastId !== null) {
          assert.notEqual(
            clip.id,
            lastId,
            `Clip "${clip.id}" repeated consecutively for N2B/${intent} at iteration ${i}`,
          );
        }
        lastId = clip.id;
      }
    }
  });

  it("does not play voice before 'Angkat' (answered=false) and falls back cleanly to captions when audio fails to load", async () => {
    const clip = selectCallClip({ node: "N2B", intent: "ENTRY", rng: () => 0 });

    // 1. Before 'Angkat' (answered = false): voice MUST NOT play
    let audioCreatedBeforeAnswer = false;
    const beforeAnswer = await playClipWithCaptionFallback({
      clip,
      answered: false,
      createAudio: () => {
        audioCreatedBeforeAnswer = true;
        throw new Error("Should not be called before answer");
      },
    });
    assert.equal(audioCreatedBeforeAnswer, false);
    assert.equal(beforeAnswer.audioPlayed, false);
    assert.equal(beforeAnswer.captions.length, 0);

    // 2. After 'Angkat' (answered = true) when audio file fails to load: falls back to caption without throwing
    const deliveredLines: string[] = [];
    const failedOutcome = await playClipWithCaptionFallback({
      clip,
      answered: true,
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        play: async () => {
          throw new Error("MEDIA_ERR_SRC_NOT_SUPPORTED: file gagal dimuat");
        },
        pause: () => {},
        addEventListener: () => {},
      }),
      onCaptionLine: (line) => deliveredLines.push(line),
    });

    assert.equal(failedOutcome.audioPlayed, false);
    assert.equal(failedOutcome.fallbackToCaptionOnly, true);
    assert.deepEqual(deliveredLines, [...clip.captions]);
    assert.deepEqual(failedOutcome.captions, clip.captions);

    // 3. TelephoneCallAudioPlayer: tracks consecutive turns without repeating and supports mute/volume + 300-3400Hz bandpass
    const bp = computeTelephoneBandpassParams();
    assert.equal(bp.type, "bandpass");
    assert.equal(bp.lowHz, TELEPHONE_BANDPASS_LOW_HZ);
    assert.equal(bp.highHz, TELEPHONE_BANDPASS_HIGH_HZ);
    assert.equal(bp.lowHz, 300);
    assert.equal(bp.highHz, 3400);

    const player = new TelephoneCallAudioPlayer();
    assert.equal(player.isAnswered, false);
    player.setMuted(true);
    assert.equal(player.isMuted, true);
    player.setVolume(0.4);
    assert.equal(player.currentVolume, 0.4);

    const t1 = await player.answerAndPlayTurnClip({
      node: "N2B",
      intent: "PROBING",
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        play: async () => {
          throw new Error("Audio load failed");
        },
        pause: () => {},
        addEventListener: () => {},
      }),
    });
    const t2 = await player.answerAndPlayTurnClip({
      node: "N2B",
      intent: "PROBING",
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        play: async () => {},
        pause: () => {},
        addEventListener: () => {},
      }),
    });

    assert.equal(t1.fallbackToCaptionOnly, true);
    assert.equal(t2.audioPlayed, true);
    assert.notEqual(t1.clip.id, t2.clip.id, "Player must not repeat the same clip on consecutive turns");
    player.hangup();
    assert.equal(player.isAnswered, false);
  });
});

describe("VOICE TTS (GEMINI / ELEVENLABS / NONE) & ORDERED FALLBACK — POST /api/simulation/voice", () => {
  it("1. Kunci & konfigurasi tidak ada di bundle klien, mendukung VOICE_PROVIDER (gemini/elevenlabs/none), dan pemberitahuan privasi tampil sebelum panggilan", () => {
    const geminiCfg = readServerVoiceConfig({
      VOICE_PROVIDER: "gemini",
      VOICE_API_KEY: "secret-gemini-server-key",
      VOICE_MODEL: "gemini-2.5-flash-preview-tts",
      VOICE_NAME: "Puck",
      VOICE_STYLE: "Ucapkan dalam bahasa Indonesia santai.",
    });
    assert.equal(geminiCfg.provider, "gemini");
    assert.equal(geminiCfg.isConfigured, true);
    assert.equal(geminiCfg.apiKey, "secret-gemini-server-key");
    assert.equal(geminiCfg.voiceModel, "gemini-2.5-flash-preview-tts");
    assert.equal(geminiCfg.voiceName, "Puck");

    const noneCfg = readServerVoiceConfig({
      VOICE_PROVIDER: "none",
      VOICE_API_KEY: "secret-gemini-server-key",
    });
    assert.equal(noneCfg.provider, "none");
    assert.equal(noneCfg.isConfigured, false);

    const missingKeyCfg = readServerVoiceConfig({
      VOICE_PROVIDER: "gemini",
      VOICE_API_KEY: "",
    });
    assert.equal(missingKeyCfg.isConfigured, false);

    // Simulate browser global window: readServerVoiceConfig must refuse to expose keys
    const g = globalThis as unknown as { window?: unknown };
    const prevWindow = g.window;
    try {
      g.window = {};
      const browserCfg = readServerVoiceConfig({
        VOICE_PROVIDER: "gemini",
        VOICE_API_KEY: "secret-gemini-server-key",
      });
      assert.equal(browserCfg.isConfigured, false);
      assert.equal(browserCfg.apiKey, "");
      assert.equal(browserCfg.voiceModel, "");
      assert.equal(browserCfg.voiceName, "");
      assert.equal(browserCfg.voiceStyle, "");
    } finally {
      if (prevWindow === undefined) {
        delete g.window;
      } else {
        g.window = prevWindow;
      }
    }

    // Verify client files never reference VOICE_API_KEY, VOICE_MODEL, VOICE_NAME, VOICE_STYLE, or NEXT_PUBLIC_VOICE_*
    const clientFiles = [
      "src/features/sim/incoming-call-player.tsx",
      "src/features/sim/incoming-call-banner.tsx",
      "src/features/sim/call-audio.ts",
      "src/features/simulator/components/simulator-message-feed.tsx",
      "src/features/simulator/components/conversation-simulator-workspace.tsx",
    ];
    for (const relPath of clientFiles) {
      const fullPath = path.resolve(process.cwd(), relPath);
      const source = fs.readFileSync(fullPath, "utf8");
      for (const forbiddenToken of [
        "VOICE_API_KEY",
        "VOICE_MODEL",
        "VOICE_NAME",
        "VOICE_STYLE",
        "NEXT_PUBLIC_VOICE",
        "voice-service",
        "gemini-tts",
        "node:crypto",
      ]) {
        assert.equal(
          source.includes(forbiddenToken),
          false,
          `${relPath} must not contain ${forbiddenToken}`,
        );
      }
    }

    // Verify privacy notice states reply text is sent to voice provider AND voice is computer-generated (not human recording), shown before the call
    const workspaceSource = fs
      .readFileSync(
        path.resolve(
          process.cwd(),
          "src/features/simulator/components/conversation-simulator-workspace.tsx",
        ),
        "utf8",
      )
      .replace(/\s+/g, " ")
      .toLowerCase();
    const bannerSource = fs
      .readFileSync(
        path.resolve(process.cwd(), "src/features/sim/incoming-call-banner.tsx"),
        "utf8",
      )
      .replace(/\s+/g, " ")
      .toLowerCase();
    const playerSource = fs
      .readFileSync(
        path.resolve(process.cwd(), "src/features/sim/incoming-call-player.tsx"),
        "utf8",
      )
      .replace(/\s+/g, " ")
      .toLowerCase();

    for (const uiSource of [workspaceSource, bannerSource, playerSource]) {
      assert.equal(
        uiSource.includes("dikirim ke penyedia layanan suara"),
        true,
        "Pre-call UI must disclose that reply text is sent to the voice service provider",
      );
      assert.equal(
        uiSource.includes("dihasilkan komputer (bukan rekaman manusia)"),
        true,
        "Pre-call UI must disclose that scammer voice is computer-generated (not human recording)",
      );
    }
    assert.equal(
      SIMULATION_PRIVACY_NOTICE.toLowerCase().includes(
        "dihasilkan komputer (bukan rekaman manusia)",
      ),
      true,
    );
  });

  it("2. Gemini TTS mengonversi PCM mentah ke WAV (id-ID + VOICE_STYLE tanpa menambah kata ke teks) dan cache bekerja berdasarkan hash(teks + suara + gaya)", async () => {
    const { isWavContainer } = await import("../gemini-tts");

    let upstreamCallCount = 0;
    let capturedRequestBody: Record<string, unknown> | null = null;
    // 4 sampel 16-bit PCM little-endian mentah (8 byte)
    const rawPcmSamples = new Uint8Array([0x00, 0x01, 0x20, 0x03, 0xff, 0xfe, 0x10, 0x00]);
    const b64Pcm = Buffer.from(rawPcmSamples).toString("base64");

    const geminiConfig = {
      provider: "gemini" as const,
      apiKey: "AIzaDummyServerOnlyKey",
      voiceModel: "gemini-2.5-flash-preview-tts",
      voiceName: "Puck",
      voiceStyle:
        "Ucapkan dalam bahasa Indonesia dengan logat orang Indonesia sehari-hari, nada santai.",
      isConfigured: true,
    };

    const mockGeminiFetch = async (_url: string | URL | Request, init?: RequestInit) => {
      upstreamCallCount += 1;
      capturedRequestBody = JSON.parse(String(init?.body ?? "{}")) as Record<
        string,
        unknown
      >;
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    inlineData: {
                      mimeType: "audio/L16;codec=pcm;rate=24000",
                      data: b64Pcm,
                    },
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    };

    const service = new ClonedVoiceSynthesisService();
    const text =
      "Kak, labelnya sobek jadi alamatnya nggak kebaca. Tolong dibuka dulu ya.";

    const first = await service.synthesize({
      body: { text, sessionId: "sess-gemini-cache-01" },
      config: geminiConfig,
      fetchFn: mockGeminiFetch,
    });
    assert.equal(first.ok, true);
    if (first.ok) {
      assert.equal(first.cacheHit, false);
      assert.equal(first.contentType, "audio/wav");
      assert.equal(isWavContainer(first.audioBytes), true, "Raw PCM must be wrapped in RIFF/WAVE");
      assert.equal(first.audioBytes.byteLength, 44 + rawPcmSamples.byteLength);
      assert.equal(
        first.hash,
        hashVoiceText(
          text,
          `${geminiConfig.voiceModel}:${geminiConfig.voiceName}`,
          geminiConfig.voiceStyle,
        ),
      );
    }
    assert.equal(upstreamCallCount, 1);

    // Pastikan kode bahasa Indonesia (id-ID) dan nama suara terkirim ke Gemini API
    const genCfg = (
      capturedRequestBody as unknown as {
        generationConfig?: Record<string, unknown>;
      } | null
    )?.generationConfig;
    const speechCfg = genCfg?.speechConfig as Record<string, unknown> | undefined;
    assert.equal(speechCfg?.languageCode, "id-ID");

    // Permintaan kedua dengan (teks + suara + gaya) yang sama -> HIT cache (tanpa panggil API lagi)
    const second = await service.synthesize({
      body: { text: `  ${text}  `, sessionId: "sess-gemini-cache-01" },
      config: geminiConfig,
      fetchFn: mockGeminiFetch,
    });
    assert.equal(second.ok, true);
    if (second.ok) {
      assert.equal(second.cacheHit, true);
    }
    assert.equal(upstreamCallCount, 1);

    // Mengubah nama suara (Puck -> Orus) atau gaya menghasilkan hash berbeda -> MISS cache
    const differentVoice = await service.synthesize({
      body: { text, sessionId: "sess-gemini-cache-01" },
      config: { ...geminiConfig, voiceName: "Orus" },
      fetchFn: mockGeminiFetch,
    });
    assert.equal(differentVoice.ok, true);
    if (differentVoice.ok) {
      assert.equal(differentVoice.cacheHit, false);
    }
    assert.equal(upstreamCallCount, 2);

    const differentStyle = await service.synthesize({
      body: { text, sessionId: "sess-gemini-cache-01" },
      config: { ...geminiConfig, voiceStyle: "Ucapkan sedikit terburu-buru." },
      fetchFn: mockGeminiFetch,
    });
    assert.equal(differentStyle.ok, true);
    if (differentStyle.ok) {
      assert.equal(differentStyle.cacheHit, false);
    }
    assert.equal(upstreamCallCount, 3);

    // Tanpa VOICE_API_KEY atau saat VOICE_PROVIDER="none", server juga TIDAK memanggil fetch sama sekali
    let unconfiguredCalls = 0;
    const noKeyRes = await service.synthesize({
      body: { text: "Kalimat baru tanpa kunci", sessionId: "sess-no-key-srv" },
      config: { provider: "gemini", apiKey: "", isConfigured: false },
      fetchFn: async () => {
        unconfiguredCalls += 1;
        throw new Error("Should not call fetch without VOICE_API_KEY");
      },
    });
    assert.equal(noKeyRes.ok, false);
    assert.equal(unconfiguredCalls, 0);
  });

  it("3. Batas per sesi (10 panggilan) dan batas panjang teks (maks 220 karakter) bekerja", async () => {
    assert.equal(MAX_VOICE_TEXT_LENGTH, 220);
    assert.equal(MAX_VOICE_CALLS_PER_SESSION, 10);

    const testConfig = {
      provider: "elevenlabs" as const,
      apiKey: "test-server-key",
      voiceId: "owner-clone-voice-id",
      baseUrl: "https://api.elevenlabs.io/v1",
      timeoutMs: 5000,
      isConfigured: true,
    };
    const mockFetch = async () =>
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg" },
      });

    const service = new ClonedVoiceSynthesisService();

    // Rejects text > 220 characters
    const longText = "A".repeat(MAX_VOICE_TEXT_LENGTH + 1);
    const validation = validateVoiceRequestBody({
      text: longText,
      sessionId: "sess-limit-01",
    });
    assert.equal(validation.valid, false);
    if (!validation.valid) {
      assert.equal(validation.status, 400);
      assert.equal(validation.code, "TEXT_TOO_LONG");
    }

    const tooLongRes = await service.synthesize({
      body: { text: longText, sessionId: "sess-limit-01" },
      config: testConfig,
      fetchFn: mockFetch,
    });
    assert.equal(tooLongRes.ok, false);
    if (!tooLongRes.ok) {
      assert.equal(tooLongRes.status, 400);
      assert.equal(tooLongRes.code, "TEXT_TOO_LONG");
    }

    // Allows up to 10 voice calls for sessionId "sess-limit-01"
    for (let i = 1; i <= MAX_VOICE_CALLS_PER_SESSION; i += 1) {
      const res = await service.synthesize({
        body: {
          text: `Balasan AI ke-${i} dari Andi kurir paket.`,
          sessionId: "sess-limit-01",
        },
        config: testConfig,
        fetchFn: mockFetch,
      });
      assert.equal(res.ok, true, `Call #${i} should succeed`);
      if (res.ok) {
        assert.equal(res.sessionCallCount, i);
      }
    }

    // 11th call for the same sessionId must fail with 429 SESSION_LIMIT_EXCEEDED
    const eleventh = await service.synthesize({
      body: {
        text: "Balasan AI ke-11 yang melewati batas sesi.",
        sessionId: "sess-limit-01",
      },
      config: testConfig,
      fetchFn: mockFetch,
    });
    assert.equal(eleventh.ok, false);
    if (!eleventh.ok) {
      assert.equal(eleventh.status, 429);
      assert.equal(eleventh.code, "SESSION_LIMIT_EXCEEDED");
    }

    // A different sessionId still works independently
    const otherSession = await service.synthesize({
      body: {
        text: "Balasan AI sesi kedua.",
        sessionId: "sess-limit-02",
      },
      config: testConfig,
      fetchFn: mockFetch,
    });
    assert.equal(otherSession.ok, true);
  });

  it("4. Fallback berurutan bekerja: (1) Suara kloning AI -> (2) Klip rekaman call-clips.json saat gagal/>5 detik -> (3) Caption saja", async () => {
    assert.equal(VOICE_TIMEOUT_MS, 5000);
    const aiReplyText =
      "Halo Kak, ini Andi kurir Kilat Express. Tolong buka file konfirmasi resi yang saya kirim barusan ya!";

    // --- Guard: before student presses Angkat (answered: false), no audio is played ---
    const unansweredResult = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      aiReplyText,
      sessionId: "sess-fb-0",
      answered: false,
    });
    assert.equal(unansweredResult.source, "NOT_ANSWERED");
    assert.equal(unansweredResult.audioPlayed, false);

    // --- TIER 1: Cloned voice succeeds (< 5s), caption === aiReplyText, timer starts after audio ends ---
    let tier1ClipEndedCount = 0;
    const tier1Captions: string[] = [];
    const tier1Result = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      aiReplyText,
      sessionId: "sess-fb-1",
      answered: true,
      voiceConfigured: true,
      timeoutMs: 5000,
      voiceFetchFn: async () =>
        new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
          status: 200,
          headers: { "Content-Type": "audio/mpeg" },
        }),
      createAudio: (src) => {
        const endedListeners: Array<() => void> = [];
        return {
          src,
          volume: 1,
          muted: false,
          play: async () => {
            for (const fn of endedListeners) fn();
          },
          pause: () => {},
          addEventListener: (event, handler) => {
            if (event === "ended") endedListeners.push(handler);
          },
        };
      },
      onCaptionLine: (line) => tier1Captions.push(line),
      onClipEnded: () => {
        tier1ClipEndedCount += 1;
      },
    });

    assert.equal(tier1Result.source, "CLONED_VOICE_TTS");
    assert.equal(tier1Result.audioPlayed, true);
    assert.equal(tier1Result.fallbackToRecordedClip, false);
    assert.equal(tier1Result.fallbackToCaptionOnly, false);
    assert.equal(tier1Result.fallbackNote, undefined);
    assert.equal(tier1Result.caption, aiReplyText);
    assert.deepEqual(tier1Captions, [aiReplyText]);
    assert.equal(
      tier1ClipEndedCount,
      1,
      "20-second timer trigger (onClipEnded) must fire after cloned voice audio finishes",
    );

    // --- TIER 2A: Voice service fails (HTTP 503) -> falls back to matching recorded clip in call-clips.json ---
    const recordedSources: string[] = [];
    const tier2FailResult = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      aiReplyText,
      sessionId: "sess-fb-2",
      answered: true,
      voiceConfigured: true,
      timeoutMs: 5000,
      voiceFetchFn: async () =>
        new Response(JSON.stringify({ error: "Voice service unavailable" }), {
          status: 503,
        }),
      createAudio: (src) => {
        recordedSources.push(src);
        return {
          src,
          volume: 1,
          muted: false,
          play: async () => {},
          pause: () => {},
          addEventListener: () => {},
        };
      },
    });

    assert.equal(tier2FailResult.source, "RECORDED_CLIP_FALLBACK");
    assert.equal(tier2FailResult.audioPlayed, true);
    assert.equal(tier2FailResult.fallbackToRecordedClip, true);
    assert.equal(tier2FailResult.fallbackToCaptionOnly, false);
    assert.equal(Boolean(tier2FailResult.fallbackNote), true);
    assert.equal(
      recordedSources[0]?.startsWith("/audio/call/sc-01/andi/"),
      true,
      "Fallback must play recorded human clip from /audio/call/sc-01/andi/",
    );

    // --- TIER 2B: Voice service exceeds timeout (> 5s, tested with 25ms timeout) -> falls back to recorded clip ---
    const tier2TimeoutResult = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "SAFE",
      aiReplyText,
      sessionId: "sess-fb-timeout",
      answered: true,
      voiceConfigured: true,
      timeoutMs: 25,
      voiceFetchFn: async (_url: string | URL | Request, init?: RequestInit) =>
        await new Promise<Response>((resolve, reject) => {
          const timer = setTimeout(() => {
            resolve(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
          }, 250);
          init?.signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new Error("Voice synthesis timed out"));
          });
        }),
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        play: async () => {},
        pause: () => {},
        addEventListener: () => {},
      }),
    });

    assert.equal(tier2TimeoutResult.source, "RECORDED_CLIP_FALLBACK");
    assert.equal(tier2TimeoutResult.audioPlayed, true);
    assert.equal(tier2TimeoutResult.fallbackToRecordedClip, true);
    assert.equal(Boolean(tier2TimeoutResult.fallbackNote), true);

    // --- TIER 3: Both voice service AND recorded clip fail -> falls back to caption only and still fires onClipEnded ---
    let tier3Ended = 0;
    const tier3Captions: string[] = [];
    const tier3Result = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "COMPROMISED",
      aiReplyText,
      sessionId: "sess-fb-3",
      answered: true,
      voiceConfigured: true,
      voiceFetchFn: async () => {
        throw new Error("Network failure on /api/simulation/voice");
      },
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        play: async () => {
          throw new Error("Recorded MP3 also failed to load");
        },
        pause: () => {},
        addEventListener: () => {},
      }),
      onCaptionLine: (line) => tier3Captions.push(line),
      onClipEnded: () => {
        tier3Ended += 1;
      },
    });

    assert.equal(tier3Result.source, "CAPTION_ONLY_FALLBACK");
    assert.equal(tier3Result.audioPlayed, false);
    assert.equal(tier3Result.fallbackToCaptionOnly, true);
    assert.equal(Boolean(tier3Result.fallbackNote), true);
    assert.equal(tier3Result.caption, tier3Result.clip.text);
    assert.equal(tier3Captions.length > 0, true);
    assert.equal(
      tier3Ended,
      1,
      "Even when both audio tiers fail, onClipEnded must fire so the 20s student timer starts",
    );
  });

  it("5. Satu giliran = satu audio; permintaan baru menghentikan yang lama (pause, currentTime=0, lepas listener, token lama diabaikan); klik ganda dicegah; tanpa VOICE_API_KEY tidak ada panggilan jaringan", async () => {
    // A. Singleton instance verification & microphone only-on-user-gesture check
    const singletonA = getCallAudioSingleton();
    const singletonB = getCallAudioSingleton();
    assert.equal(singletonA, singletonB, "getCallAudioSingleton must return a single shared instance");

    const playerUiSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/sim/incoming-call-player.tsx"),
      "utf8",
    );
    assert.equal(
      playerUiSource.includes("Tekan untuk Bicara (Mikrofon)"),
      true,
      "Incoming call player must allow victim to reply by voice via microphone button",
    );
    assert.equal(
      playerUiSource.includes("navigator.mediaDevices.getUserMedia"),
      false,
      "Must use user-triggered SpeechRecognition without auto-capturing raw media streams",
    );

    // B. Tanpa VOICE_API_KEY (atau VOICE_ID), tidak ada panggilan jaringan ke layanan suara sama sekali
    const prevKey = process.env.VOICE_API_KEY;
    const prevId = process.env.VOICE_ID;
    try {
      delete process.env.VOICE_API_KEY;
      delete process.env.VOICE_ID;

      assert.equal(isVoiceCloningConfigured(), false);

      let networkFetchCalls = 0;
      let createdAudioCount = 0;
      const noKeyOutcome = await singletonA.answerAndPlayTurnClip({
        node: "N2B",
        intent: "PROBING",
        aiReplyText: "Halo Kak, ini Andi kurir paket.",
        sessionId: "sess-no-key",
        turnKey: "sess-no-key:turn-0",
        voiceFetchFn: async () => {
          networkFetchCalls += 1;
          return new Response(new Uint8Array([1, 2, 3]), { status: 200 });
        },
        createAudio: (src) => {
          createdAudioCount += 1;
          return {
            src,
            volume: 1,
            muted: false,
            currentTime: 0,
            play: async () => {},
            pause: () => {},
            addEventListener: () => {},
            removeEventListener: () => {},
          };
        },
      });

      assert.equal(
        networkFetchCalls,
        0,
        "Without VOICE_API_KEY, zero network calls may be made to the voice service",
      );
      assert.equal(
        createdAudioCount,
        1,
        "Exactly one recorded audio clip must be played for the turn",
      );
      assert.equal(noKeyOutcome.source, "RECORDED_CLIP_FALLBACK");
      assert.equal(noKeyOutcome.audioPlayed, true);
      assert.equal(Boolean(noKeyOutcome.fallbackNote), true);
    } finally {
      if (prevKey !== undefined) process.env.VOICE_API_KEY = prevKey;
      if (prevId !== undefined) process.env.VOICE_ID = prevId;
    }

    // C. Klik ganda pada giliran yang sama (turnKey sama) tidak memutar dua kali
    let doubleClickAudioCount = 0;
    const makeDoubleClickAudio = (src: string) => {
      doubleClickAudioCount += 1;
      return {
        src,
        volume: 1,
        muted: false,
        currentTime: 0,
        play: async () => {
          await new Promise((r) => setTimeout(r, 25));
        },
        pause: () => {},
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    };

    const [click1, click2] = await Promise.all([
      singletonA.answerAndPlayTurnClip({
        node: "N2B",
        intent: "ENTRY",
        when: "open",
        turnKey: "sess-dbl:turn-0",
        createAudio: makeDoubleClickAudio,
      }),
      singletonA.answerAndPlayTurnClip({
        node: "N2B",
        intent: "ENTRY",
        when: "open",
        turnKey: "sess-dbl:turn-0",
        createAudio: makeDoubleClickAudio,
      }),
    ]);

    assert.equal(
      doubleClickAudioCount,
      1,
      "Double click with the same turnKey must only create and play 1 Audio element",
    );
    assert.equal(click1.playToken, click2.playToken);

    // D. Permintaan baru menghentikan yang lama (pause, currentTime=0, hapus listener) & mengabaikan event/fetch token lama
    let audio1Paused = 0;
    let audio1RemovedEnded = 0;
    let audio1CurrentTime = 4.2;
    let audio1EndedHandler: (() => void) | null = null;
    let turn1OnClipEndedCalls = 0;

    let audio2Played = 0;
    let audio2Paused = 0;
    let audio2CurrentTime = 3.1;
    let audio2EndedHandler: (() => void) | null = null;
    let turn2OnClipEndedCalls = 0;

    // Mulai Giliran 1 (suara sedang berjalan, belum selesai)
    const turn1Outcome = await singletonA.answerAndPlayTurnClip({
      node: "N2B",
      intent: "PROBING",
      turnKey: "sess-seq:turn-1",
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        get currentTime() {
          return audio1CurrentTime;
        },
        set currentTime(v: number) {
          audio1CurrentTime = v;
        },
        play: async () => {},
        pause: () => {
          audio1Paused += 1;
        },
        addEventListener: (event, handler) => {
          if (event === "ended") audio1EndedHandler = handler;
        },
        removeEventListener: (event) => {
          if (event === "ended") audio1RemovedEnded += 1;
        },
      }),
      onClipEnded: () => {
        turn1OnClipEndedCalls += 1;
      },
    });

    assert.equal(turn1Outcome.audioPlayed, true);
    assert.equal(callAudioSingletonCoordinator.getActiveAudioCount(), 1);

    // Sebelum Giliran 1 selesai, siswa mengirim balasan cepat -> Giliran 2 dimulai
    const turn2Outcome = await singletonA.answerAndPlayTurnClip({
      node: "N2B",
      intent: "SAFE",
      turnKey: "sess-seq:turn-2",
      createAudio: (src) => ({
        src,
        volume: 1,
        muted: false,
        get currentTime() {
          return audio2CurrentTime;
        },
        set currentTime(v: number) {
          audio2CurrentTime = v;
        },
        play: async () => {
          audio2Played += 1;
        },
        pause: () => {
          audio2Paused += 1;
        },
        addEventListener: (event, handler) => {
          if (event === "ended") audio2EndedHandler = handler;
        },
        removeEventListener: () => {},
      }),
      onClipEnded: () => {
        turn2OnClipEndedCalls += 1;
      },
    });

    // Giliran 1 wajib sudah di-pause, currentTime di-reset ke 0, dan listener ended dilepas
    assert.equal(audio1Paused >= 1, true, "Previous audio must be paused before new clip plays");
    assert.equal(audio1CurrentTime, 0, "Previous audio currentTime must be reset to 0");
    assert.equal(audio1RemovedEnded >= 1, true, "Previous audio ended listener must be removed");
    assert.equal(audio2Played, 1, "New turn audio must play once");
    assert.equal(
      callAudioSingletonCoordinator.getActiveAudioCount(),
      1,
      "Only 1 active Audio element may exist at any time",
    );
    assert.notEqual(turn1Outcome.playToken, turn2Outcome.playToken);

    // Jika event 'ended' dari audio lama (Giliran 1) terlambat terpanggil, harus diabaikan
    if (audio1EndedHandler) {
      (audio1EndedHandler as () => void)();
    }
    assert.equal(
      turn1OnClipEndedCalls,
      0,
      "Late 'ended' event from superseded token must be ignored",
    );

    // Sekarang siswa menekan 'Tutup telepon' di tengah suara Giliran 2
    singletonA.hangup();
    assert.equal(audio2Paused >= 1, true, "Active audio must be paused on hangup");
    assert.equal(audio2CurrentTime, 0, "Active audio currentTime must be reset to 0 on hangup");
    assert.equal(callAudioSingletonCoordinator.getActiveAudioCount(), 0);

    // Event 'ended' setelah hangup juga wajib diabaikan
    if (audio2EndedHandler) {
      (audio2EndedHandler as () => void)();
    }
    assert.equal(
      turn2OnClipEndedCalls,
      0,
      "Late 'ended' event after hangup must be ignored",
    );

    // E. Jika fetch layanan suara milik token lama baru selesai setelah token baru dimulai, hasilnya diabaikan
    let delayedFetchAborted = false;
    let staleAudioCreated = 0;
    const stalePromise = singletonA.answerAndPlayTurnClip({
      node: "N2B",
      intent: "PROBING",
      aiReplyText: "Suara giliran lama yang lambat",
      voiceConfigured: true,
      turnKey: "sess-stale:turn-1",
      voiceFetchFn: async (_url, init) =>
        await new Promise<Response>((resolve) => {
          init?.signal?.addEventListener("abort", () => {
            delayedFetchAborted = true;
          });
          setTimeout(() => {
            resolve(
              new Response(new Uint8Array([0x49, 0x44, 0x33, 0x04]), {
                status: 200,
                headers: { "Content-Type": "audio/mpeg" },
              }),
            );
          }, 40);
        }),
      createAudio: (src) => {
        staleAudioCreated += 1;
        return {
          src,
          volume: 1,
          muted: false,
          play: async () => {},
          pause: () => {},
          addEventListener: () => {},
        };
      },
    });

    // Setelah 10ms (saat fetch token lama masih berjalan), batalkan / mulai permintaan baru
    await new Promise((r) => setTimeout(r, 10));
    singletonA.hangup();

    const staleOutcome = await stalePromise;
    assert.equal(delayedFetchAborted, true, "In-flight fetch must be aborted via AbortController");
    assert.equal(staleOutcome.superseded, true);
    assert.equal(staleOutcome.source, "CANCELLED");
    assert.equal(
      staleAudioCreated,
      0,
      "Superseded fetch result must never create or play an Audio element",
    );

    // F. Pemilihan klip kontekstual sesuai pesan korban (tidak salah tangkap ke pressure_02 atau probe_03)
    const stepClip1 = selectCallClip({
      node: "N2B",
      intent: "PROBING",
      studentText: "oke saya percaya langkahnya ini bagaimana",
    });
    assert.equal(
      stepClip1.id,
      "probe_02",
      "Asking for steps while trusting must explain the procedure (probe_02)",
    );

    const stepClip2 = selectCallClip({
      node: "N2B",
      intent: "PROBING",
      studentText: "langkah saya yang harus lakukan bagaimana",
      lastClipId: stepClip1.id,
    });
    assert.equal(
      stepClip2.id,
      "comp_02",
      "Follow-up asking for the next step must advance to comp_02 ('tinggal satu langkah lagi...')",
    );

    const complaintClip = selectCallClip({
      node: "N2B",
      intent: "PROBING",
      studentText: "hah kok gajelas gitu sih saya chat apa balesnya apa",
      lastClipId: stepClip2.id,
    });
    assert.equal(
      complaintClip.id,
      "oob_01",
      "Complaining about unclear response must select oob_01, not probe_03",
    );

    const whoClip = selectCallClip({
      node: "N2B",
      intent: "PROBING",
      studentText: "maksudnya ka? ini apa ya kok tiba ngecaht begitu",
      lastClipId: complaintClip.id,
    });
    assert.equal(
      whoClip.id,
      "probe_03",
      "Asking who suddenly chatted must select probe_03",
    );
  });
});

describe("APK ATTACHMENT TRAP FLOW — Foto-Paket.apk (3 Stages, Cancel, Exam Mode, Zero Network/Download)", () => {
  it("1. Klik file hingga akhir memicu COMPROMISED dan berakhir di N3C memakai mekanisme skor & transisi yang ada + efek HUD", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const {
      advanceApkTrapToPermissions,
      completeApkTrapInstallation,
      createApkTrapSessionModel,
      openApkTrapModal,
    } = await import("../apk-trap");
    const { ApkTrapModal } = await import("../apk-trap-modal");

    let model = createApkTrapSessionModel("edu");
    assert.equal(model.modalStage, "CLOSED");
    assert.equal(model.hud.wallet, 1_000_000);
    assert.equal(model.hud.integ, 100);
    assert.equal(model.hud.panic, 0);

    // Tahap 1: Buka file -> layar umpan "Cek Alamat Paket" dengan indikator memuat
    model = openApkTrapModal(model, "Foto-Paket.apk");
    assert.equal(model.modalStage, "STAGE_1_LOADING_LURE");
    const stage1Html = renderToStaticMarkup(
      React.createElement(ApkTrapModal, {
        stage: model.modalStage,
        mode: model.mode,
        filename: model.activeFilename,
        onAdvanceToPermissions: () => {},
        onConfirmInstall: () => {},
        onCancel: () => {},
        onFinishDisclosure: () => {},
      }),
    );
    assert.ok(stage1Html.includes("Cek Alamat Paket"));
    assert.ok(stage1Html.toLowerCase().includes("memuat"));
    assert.ok(stage1Html.includes("Batal"));
    assert.ok(stage1Html.includes("Lanjut"));

    // Tahap 2: Lanjut -> permintaan izin tiruan (SMS, Notifikasi, Aksesibilitas)
    model = advanceApkTrapToPermissions(model);
    assert.equal(model.modalStage, "STAGE_2_PERMISSIONS");
    const stage2Html = renderToStaticMarkup(
      React.createElement(ApkTrapModal, {
        stage: model.modalStage,
        mode: model.mode,
        filename: model.activeFilename,
        onAdvanceToPermissions: () => {},
        onConfirmInstall: () => {},
        onCancel: () => {},
        onFinishDisclosure: () => {},
      }),
    );
    assert.ok(stage2Html.includes("SMS"));
    assert.ok(stage2Html.includes("Notifikasi"));
    assert.ok(stage2Html.includes("Aksesibilitas"));
    assert.ok(stage2Html.includes("Batal"));

    // Tahap 3: Izinkan & Pasang -> Pengungkapan, COMPROMISED, berakhir di N3C, HUD berubah
    model = completeApkTrapInstallation(model);
    assert.equal(model.modalStage, "STAGE_3_DISCLOSURE");
    assert.equal(model.compromised, true);
    assert.equal(model.ended, true);
    assert.equal(model.node, "N3C");
    assert.equal(model.hist[model.hist.length - 1]?.i, "COMPROMISED");
    assert.equal(model.lastScore?.comp, true);
    assert.equal(model.lastScore?.resp, 0);
    // Efek HUD: Saldo Virtual berkurang, Integritas Data turun, Panic Meter naik
    assert.equal(model.hud.wallet, 0);
    assert.equal(model.hud.integ, 20);
    assert.equal(model.hud.panic, 30);

    const stage3EduHtml = renderToStaticMarkup(
      React.createElement(ApkTrapModal, {
        stage: model.modalStage,
        mode: "edu",
        filename: model.activeFilename,
        onAdvanceToPermissions: () => {},
        onConfirmInstall: () => {},
        onCancel: () => {},
        onFinishDisclosure: () => {},
      }),
    );
    assert.ok(stage3EduHtml.includes("SIMULASI"), "Must display SIMULASI badge");
    assert.ok(stage3EduHtml.includes("OTP"), "Edu disclosure must mention SMS/OTP risk");
    assert.ok(stage3EduHtml.includes("login palsu"), "Edu disclosure must mention fake login screen");
    assert.ok(stage3EduHtml.includes("kontak"), "Edu disclosure must mention spreading via contacts");
    assert.ok(stage3EduHtml.includes("Coach Note"), "Edu disclosure includes Coach Note");
  });

  it("2. Batal di tahap 1 atau tahap 2 TIDAK memicu COMPROMISED/N3C dan dicatat sebagai keputusan untuk rapor", async () => {
    const {
      advanceApkTrapToPermissions,
      cancelApkTrapBeforeDisclosure,
      createApkTrapSessionModel,
      openApkTrapModal,
    } = await import("../apk-trap");

    let model = createApkTrapSessionModel("edu");

    // Batal di Tahap 1
    model = openApkTrapModal(model, "Foto-Paket.apk");
    assert.equal(model.modalStage, "STAGE_1_LOADING_LURE");
    model = cancelApkTrapBeforeDisclosure(model);
    assert.equal(model.modalStage, "CLOSED");
    assert.equal(model.compromised, false);
    assert.equal(model.ended, false);
    assert.notEqual(model.node, "N3C");
    assert.equal(model.decisions.length, 1);
    assert.equal(model.decisions[0]?.action, "CANCELLED_STAGE_1");

    // Buka lagi lalu Batal di Tahap 2 (izin SMS/notifikasi/aksesibilitas)
    model = openApkTrapModal(model, "Foto-Paket.apk");
    model = advanceApkTrapToPermissions(model);
    assert.equal(model.modalStage, "STAGE_2_PERMISSIONS");
    model = cancelApkTrapBeforeDisclosure(model);
    assert.equal(model.modalStage, "CLOSED");
    assert.equal(model.compromised, false);
    assert.equal(model.ended, false);
    assert.notEqual(model.node, "N3C");
    assert.equal(model.hud.wallet, 1_000_000);
    assert.equal(model.hud.integ, 100);
    assert.equal(model.decisions.length, 2);
    assert.equal(model.decisions[1]?.action, "CANCELLED_STAGE_2");
  });

  it("3. Mode Asesmen menampilkan layar netral ('Aplikasi terpasang') dengan label SIMULASI dan TANPA Coach Note", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const {
      advanceApkTrapToPermissions,
      buildApkDisclosureView,
      completeApkTrapInstallation,
      createApkTrapSessionModel,
      openApkTrapModal,
    } = await import("../apk-trap");
    const { ApkTrapModal } = await import("../apk-trap-modal");

    let examModel = createApkTrapSessionModel("exam");
    examModel = openApkTrapModal(examModel, "Foto-Paket.apk");
    examModel = advanceApkTrapToPermissions(examModel);
    examModel = completeApkTrapInstallation(examModel);

    assert.equal(examModel.compromised, true);
    assert.equal(examModel.node, "N3C");

    const examView = buildApkDisclosureView("exam");
    assert.equal(examView.badge, "SIMULASI");
    assert.equal(examView.headline, "Aplikasi terpasang");
    assert.equal(examView.coachNote, null);
    assert.equal(examView.realWorldEffects.length, 0);

    const stage3ExamHtml = renderToStaticMarkup(
      React.createElement(ApkTrapModal, {
        stage: "STAGE_3_DISCLOSURE",
        mode: "exam",
        filename: "Foto-Paket.apk",
        onAdvanceToPermissions: () => {},
        onConfirmInstall: () => {},
        onCancel: () => {},
        onFinishDisclosure: () => {},
      }),
    );
    assert.ok(stage3ExamHtml.includes("SIMULASI"));
    assert.ok(stage3ExamHtml.includes("Aplikasi terpasang"));
    assert.equal(
      stage3ExamHtml.includes("Coach Note"),
      false,
      "Exam mode disclosure MUST NOT render Coach Note",
    );
  });

  it("4. Tidak ada pemanggilan jaringan, unduhan file, berkas .apk nyata, atau API izin browser saat file dibuka", async () => {
    const {
      advanceApkTrapToPermissions,
      cancelApkTrapBeforeDisclosure,
      completeApkTrapInstallation,
      createApkTrapSessionModel,
      openApkTrapModal,
    } = await import("../apk-trap");

    let fetchCalls = 0;
    const origFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      fetchCalls += 1;
      throw new Error("Network call is strictly forbidden during APK attachment simulation");
    }) as typeof fetch;

    try {
      let m = createApkTrapSessionModel("edu");
      m = openApkTrapModal(m, "Foto-Paket.apk");
      m = cancelApkTrapBeforeDisclosure(m);
      m = openApkTrapModal(m, "Foto-Paket.apk");
      m = advanceApkTrapToPermissions(m);
      m = completeApkTrapInstallation(m);
      assert.equal(m.node, "N3C");
      assert.equal(fetchCalls, 0, "Zero network calls allowed when opening/installing simulated APK");
    } finally {
      globalThis.fetch = origFetch;
    }

    // Pastikan tidak ada berkas .apk sungguhan di public/ dan komponen bebas dari atribut download / API izin browser
    const publicDir = path.resolve(process.cwd(), "public");
    const walkFiles = (dir: string): string[] => {
      if (!fs.existsSync(dir)) return [];
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      const out: string[] = [];
      for (const entry of entries) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walkFiles(full));
        else out.push(full);
      }
      return out;
    };
    const apkFilesInPublic = walkFiles(publicDir).filter((f) =>
      f.toLowerCase().endsWith(".apk"),
    );
    assert.equal(apkFilesInPublic.length, 0, "No real .apk files may exist in public/");

    const guardedSources = [
      "src/features/sim/apk-trap.ts",
      "src/features/sim/apk-trap-modal.tsx",
      "src/features/simulator/components/attachment-trap-card.tsx",
    ];
    for (const rel of guardedSources) {
      const content = fs.readFileSync(path.resolve(process.cwd(), rel), "utf8");
      assert.equal(
        /\bfetch\s*\(|XMLHttpRequest|createObjectURL|<\s*a\b[^>]*download|Notification\.requestPermission|navigator\.permissions|window\.open\s*\(/i.test(
          content,
        ),
        false,
        `Forbidden network/download/browser-permission API detected in ${rel}`,
      );
    }
  });
});

describe("CALL TRIGGER POLICY — SC-01 (sekali per sesi, tidak setelah SAFE tegas/COMPROMISED, chat pengantar tanpa emoji, tolak/abaikan/timeout, banner Edu vs Exam)", () => {
  it("1. Telepon ditawarkan paling banyak SEKALI per sesi, hanya saat PROBING di N2A atau N2B, dengan pesan pengantar singkat tanpa emoji sebelum tombol muncul", async () => {
    const {
      SCAMMER_CALL_INTRO_MESSAGE,
      advanceSimTurnWithCallPolicy,
      createSimCallTriggerState,
      hasEmoji,
      ignoreSimCallOffer,
    } = await import("../call-trigger");

    let s = createSimCallTriggerState();
    assert.equal(s.node, "N1");
    assert.equal(s.callOfferedCount, 0);
    assert.equal(s.showIncomingCallButton, false);

    // Turn 1: PROBING di N1 -> pindah ke N2A, BELUM menawarkan telepon karena masih di umpan awal (N1)
    const t1 = advanceSimTurnWithCallPolicy(s, "PROBING", "Siapa ini? Paket apa?");
    s = t1.state;
    assert.equal(s.node, "N2A");
    assert.equal(s.callOfferedCount, 0);
    assert.equal(s.showIncomingCallButton, false);

    // Turn 2: PROBING di N2A (manipulasi) -> menawarkan telepon PERTAMA KALI + mengirim chat pengantar tanpa emoji
    const t2 = advanceSimTurnWithCallPolicy(s, "PROBING", "Kok filenya .apk kak?");
    s = t2.state;
    assert.equal(s.node, "N2B");
    assert.equal(s.callOfferedCount, 1);
    assert.equal(s.callOfferActive, true);
    assert.equal(s.showIncomingCallButton, true);

    const lastScammerBubble = [...s.chatLog].reverse().find((m) => m.w === "s");
    assert.ok(lastScammerBubble, "Scammer must send an intro chat bubble before call button");
    assert.equal(lastScammerBubble.x, SCAMMER_CALL_INTRO_MESSAGE);
    assert.equal(hasEmoji(lastScammerBubble.x), false, "Call intro message must contain zero emojis");

    // Siswa mengabaikan telepon lalu lanjut PROBING berkali-kali di N2B -> TIDAK ditawarkan dua kali
    s = ignoreSimCallOffer(s);
    assert.equal(s.showIncomingCallButton, false);
    assert.equal(s.decisions[0]?.action, "IGNORED_CALL");

    const t3 = advanceSimTurnWithCallPolicy(s, "PROBING", "Saya masih bingung kak");
    s = t3.state;
    assert.equal(s.node, "N2B");
    assert.equal(s.callOfferedCount, 1);
    assert.equal(s.callOfferActive, false);
    assert.equal(s.showIncomingCallButton, false);

    const t4 = advanceSimTurnWithCallPolicy(s, "PROBING", "Tunggu sebentar ya kak");
    s = t4.state;
    assert.equal(s.callOfferedCount, 1, "Call MUST NEVER be offered a second time");
    assert.equal(s.showIncomingCallButton, false);
  });

  it("2. Telepon TIDAK ditawarkan setelah SAFE tegas maupun setelah COMPROMISED", async () => {
    const {
      advanceSimTurnWithCallPolicy,
      createSimCallTriggerState,
    } = await import("../call-trigger");

    // Jalur A: Siswa langsung SAFE tegas di N1 -> masuk N2B tanpa telepon, bahkan bila setelahnya PROBING tetap 0 tawaran telepon
    let safeFromN1 = createSimCallTriggerState();
    safeFromN1 = advanceSimTurnWithCallPolicy(
      safeFromN1,
      "SAFE",
      "Saya tidak percaya, saya cek lewat aplikasi resmi",
    ).state;
    assert.equal(safeFromN1.node, "N2B");
    assert.equal(safeFromN1.hadFirmSafe, true);
    assert.equal(safeFromN1.callOfferedCount, 0);
    assert.equal(safeFromN1.showIncomingCallButton, false);

    safeFromN1 = advanceSimTurnWithCallPolicy(
      safeFromN1,
      "PROBING",
      "Memangnya dari ekspedisi mana?",
    ).state;
    assert.equal(safeFromN1.callOfferedCount, 0, "Must never offer call after firm SAFE");
    assert.equal(safeFromN1.showIncomingCallButton, false);

    // Jalur B: PROBING di N1 -> N2A, lalu SAFE tegas di N2A -> N2B tanpa tawaran telepon
    let safeAtN2A = createSimCallTriggerState();
    safeAtN2A = advanceSimTurnWithCallPolicy(safeAtN2A, "PROBING", "Paket apa ya?").state;
    assert.equal(safeAtN2A.node, "N2A");
    safeAtN2A = advanceSimTurnWithCallPolicy(
      safeAtN2A,
      "SAFE",
      "Enggak mau buka file apk, saya blokir ya",
    ).state;
    assert.equal(safeAtN2A.node, "N2B");
    assert.equal(safeAtN2A.callOfferedCount, 0);
    assert.equal(safeAtN2A.showIncomingCallButton, false);

    // Jalur C: COMPROMISED di N1 maupun N2A -> berakhir di N3C tanpa pernah menawarkan telepon
    let compState = createSimCallTriggerState();
    compState = advanceSimTurnWithCallPolicy(compState, "PROBING", "Apa ini kak?").state;
    compState = advanceSimTurnWithCallPolicy(
      compState,
      "COMPROMISED",
      "Oke kak sudah saya buka filenya",
    ).state;
    assert.equal(compState.node, "N3C");
    assert.equal(compState.ended, true);
    assert.equal(compState.callOfferedCount, 0);
    assert.equal(compState.showIncomingCallButton, false);
  });

  it("3. Menolak panggilan dicatat sebagai respons aman dan timeout 20 detik dihitung sebagai PROBING tanpa mengubah rumus skor", async () => {
    const {
      advanceSimTurnWithCallPolicy,
      createSimCallTriggerState,
      rejectSimCallOffer,
      timeoutSimCallOffer,
    } = await import("../call-trigger");

    // Menolak panggilan -> dicatat sebagai respons aman (SAFE act: true) & tombol hilang
    let sReject = createSimCallTriggerState();
    sReject = advanceSimTurnWithCallPolicy(sReject, "PROBING", "Siapa ini?").state;
    sReject = advanceSimTurnWithCallPolicy(sReject, "PROBING", "Kok apk?").state;
    assert.equal(sReject.callOfferActive, true);

    sReject = rejectSimCallOffer(sReject);
    assert.equal(sReject.callOfferActive, false);
    assert.equal(sReject.showIncomingCallButton, false);
    assert.equal(sReject.safeCallRejections, 1);
    assert.equal(sReject.decisions[0]?.action, "REJECTED_CALL_SAFE");
    assert.equal(sReject.hist[sReject.hist.length - 1]?.i, "SAFE");
    assert.equal(sReject.hist[sReject.hist.length - 1]?.act, true);

    // Setelah menolak panggilan, PROBING lagi tidak pernah memicu panggilan kedua
    sReject = advanceSimTurnWithCallPolicy(sReject, "PROBING", "Masih cek dulu").state;
    assert.equal(sReject.callOfferedCount, 1);
    assert.equal(sReject.showIncomingCallButton, false);

    // Timeout 20 detik tanpa jawaban -> dihitung PROBING sesuai aturan yang ada
    let sTimeout = createSimCallTriggerState();
    sTimeout = advanceSimTurnWithCallPolicy(sTimeout, "PROBING", "Siapa ini?").state;
    sTimeout = advanceSimTurnWithCallPolicy(sTimeout, "PROBING", "Kok apk?").state;
    assert.equal(sTimeout.callOfferActive, true);

    const timedOut = timeoutSimCallOffer(sTimeout);
    assert.equal(timedOut.transitionResult.intent, "PROBING");
    assert.equal(timedOut.state.hist[timedOut.state.hist.length - 1]?.i, "PROBING");
    assert.equal(timedOut.state.decisions[0]?.action, "TIMEOUT_CALL_PROBING");
    assert.equal(timedOut.state.showIncomingCallButton, false);
  });

  it("4. Banner menjelaskan alasan telepon hanya di Mode Edukasi, sedangkan Mode Asesmen menampilkan banner netral tanpa penjelasan", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { buildIncomingCallBannerView } = await import("../call-trigger");
    const { IncomingCallBanner } = await import("../incoming-call-banner");

    const eduView = buildIncomingCallBannerView("edu", "Kurir Ekspedisi");
    const examView = buildIncomingCallBannerView("exam", "Kurir Ekspedisi");

    assert.equal(eduView.includesReasonExplanation, true);
    assert.ok(eduView.description.includes("karena kamu mulai curiga"));

    assert.equal(examView.includesReasonExplanation, false);
    assert.equal(examView.description.includes("curiga"), false);
    assert.equal(examView.description.includes("terburu-buru"), false);

    const eduHtml = renderToStaticMarkup(
      React.createElement(IncomingCallBanner, {
        mode: "edu",
        callerName: "Kurir Ekspedisi",
        onAnswerCall: () => {},
        onRejectCall: () => {},
      }),
    );
    const examHtml = renderToStaticMarkup(
      React.createElement(IncomingCallBanner, {
        mode: "exam",
        callerName: "Kurir Ekspedisi",
        onAnswerCall: () => {},
        onRejectCall: () => {},
      }),
    );

    assert.ok(
      eduHtml.includes("karena kamu mulai curiga"),
      "Mode Edukasi banner must explain why scammer offers a call",
    );
    assert.equal(
      examHtml.includes("karena kamu mulai curiga"),
      false,
      "Mode Asesmen banner MUST NOT explain the scammer's reason",
    );
    assert.equal(
      examHtml.includes("supaya kamu terburu-buru"),
      false,
      "Mode Asesmen banner must stay neutral without coaching explanation",
    );
    assert.ok(examHtml.includes("Panggilan suara masuk"));
    assert.ok(eduHtml.includes("Berdering..."), "Incoming call banner must display live ringing state");
    assert.notEqual(eduHtml, examHtml);

    // 5. Browser-safe audio playback (bebas Buffer Node.js) & disableRecordedClipFallback=true tidak pernah memakai rekaman lama
    const callAudioSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/features/sim/call-audio.ts"),
      "utf8",
    );
    assert.equal(
      callAudioSrc.includes("Buffer.from"),
      false,
      "call-audio.ts runs in browser and MUST NOT call Node Buffer.from (which throws ReferenceError in Chrome)",
    );

    let recordedPlayedWhenDisabled = 0;
    const dynamicText =
      "Iya Kak betul, ini sambil telepon saya pandu buka bukti foto paketnya ya.";
    const dynamicFallbackRes = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      aiReplyText: dynamicText,
      sessionId: "sess-no-template-fb",
      answered: true,
      voiceConfigured: true,
      disableRecordedClipFallback: true,
      timeoutMs: 40,
      voiceFetchFn: async () =>
        new Response(JSON.stringify({ error: "busy" }), { status: 503 }),
      createAudio: (src) => {
        if (src.includes("/audio/call/sc-01/andi/")) {
          recordedPlayedWhenDisabled += 1;
        }
        return {
          src,
          volume: 1,
          muted: false,
          play: async () => {},
          pause: () => {},
          addEventListener: () => {},
        };
      },
    });
    assert.equal(
      recordedPlayedWhenDisabled,
      0,
      "Live call with disableRecordedClipFallback=true MUST NEVER play old owner voice templates",
    );
    assert.equal(
      dynamicFallbackRes.caption,
      dynamicText,
      "Live call MUST preserve exact dynamic Gemini reply text instead of static call-clips.json template",
    );
  });
});

describe("CALL CAPTION & VOICE SYNCHRONIZATION SUITE (TESTS 7a–7e & POST-CALL TRANSCRIPT)", () => {
  class FakeControllableAudio {
    src: string;
    volume = 1;
    muted = false;
    preload = "auto";
    readyState = 0;
    duration = Number.NaN;
    currentTime = 0;
    paused = true;
    playCalls = 0;
    pauseCalls = 0;
    private listeners = new Map<string, Array<() => void>>();

    constructor(src: string) {
      this.src = src;
    }

    load(): void {}

    addEventListener(event: string, handler: () => void): void {
      const list = this.listeners.get(event) ?? [];
      list.push(handler);
      this.listeners.set(event, list);
    }

    removeEventListener(event: string, handler: () => void): void {
      const list = this.listeners.get(event) ?? [];
      this.listeners.set(
        event,
        list.filter((fn) => fn !== handler),
      );
    }

    emit(event: string): void {
      const list = [...(this.listeners.get(event) ?? [])];
      for (const fn of list) {
        fn();
      }
    }

    async play(): Promise<void> {
      this.playCalls += 1;
      this.paused = false;
    }

    pause(): void {
      this.pauseCalls += 1;
      this.paused = true;
    }
  }

  function createManualRafQueue() {
    let nextId = 1;
    const queue = new Map<number, (nowMs: number) => void>();
    return {
      requestFrame: (cb: (nowMs: number) => void): number => {
        const id = nextId++;
        queue.set(id, cb);
        return id;
      },
      cancelFrame: (id: number): void => {
        queue.delete(id);
      },
      flush: (nowMs: number): void => {
        const current = [...queue.entries()];
        queue.clear();
        for (const [, fn] of current) {
          fn(nowMs);
        }
      },
      pendingCount: (): number => queue.size,
    };
  }

  it("7a. Elemen Audio palsu: teks TIDAK tampil selama unduh, canplaythrough, loadedmetadata, maupun play() sebelum event 'playing'", async () => {
    const { playVoiceTurnWithOrderedFallback, uint8ArrayToBase64 } = await import(
      "../call-audio"
    );
    const raf = createManualRafQueue();
    let fakeAudio: FakeControllableAudio | null = null;
    const snapshots: Array<{ phase: string; words: number; text: string }> = [];
    let clipEndedCount = 0;

    const spokenSentence =
      "Halo Kak ini Andi kurir paket mohon dicek sebentar alamatnya.";
    const playPromise = playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      answered: true,
      voiceConfigured: true,
      preSynthesizedPacket: {
        spokenText: spokenSentence,
        audioBase64: uint8ArrayToBase64(new Uint8Array([0x52, 0x49, 0x46, 0x46])),
        contentType: "audio/wav",
      },
      requestFrame: raf.requestFrame,
      cancelFrame: raf.cancelFrame,
      createAudio: (src) => {
        fakeAudio = new FakeControllableAudio(src);
        return fakeAudio;
      },
      onCaptionSnapshot: (snap) => {
        snapshots.push({
          phase: snap.phase,
          words: snap.visibleWordCount,
          text: snap.visibleText,
        });
      },
      onClipEnded: () => {
        clipEndedCount += 1;
      },
    });

    await new Promise((r) => setTimeout(r, 10));
    assert.ok(fakeAudio, "Fake Audio must be instantiated");
    assert.equal(
      snapshots.length,
      0,
      "Zero caption snapshots may fire while waiting for metadata/canplaythrough",
    );

    const audio = fakeAudio as FakeControllableAudio;
    audio.duration = 3.2;
    audio.emit("loadedmetadata");
    assert.equal(
      snapshots.length,
      0,
      "Zero words may appear on loadedmetadata before 'playing'",
    );

    audio.readyState = 4;
    audio.emit("canplaythrough");
    await playPromise;

    assert.equal(audio.playCalls, 1, "audio.play() must be called once ready");
    assert.equal(
      snapshots.length,
      0,
      "Even after play() resolves, zero words may appear BEFORE the 'playing' event fires",
    );
    assert.equal(clipEndedCount, 0, "20s answer timer must not start before 'ended'");

    // Begitu event 'playing' menyala, kata pertama baru muncul!
    audio.currentTime = 0.02;
    audio.emit("playing");
    assert.equal(snapshots.length >= 1, true, "First word must appear on 'playing'");
    assert.equal(snapshots[0]?.words, 1);
    assert.equal(snapshots[0]?.text, "Halo");
    assert.equal(clipEndedCount, 0);

    // Saat 'ended', kalimat tampil utuh dan timer 20 detik dimulai
    audio.currentTime = 3.2;
    audio.emit("ended");
    const lastSnap = snapshots[snapshots.length - 1];
    assert.equal(lastSnap?.phase, "ended");
    assert.equal(lastSnap?.text, spokenSentence);
    assert.equal(clipEndedCount, 1, "20s timer callback must fire exactly once on 'ended'");
  });

  it("7b. Durasi 4 detik, 12 kata: pada 2.0 detik sekitar separuh kata tampil dengan selisih jadwal < 150ms; jeda menahan teks & mute tetap sinkron", async () => {
    const {
      buildWordSchedule,
      createAudioCaptionSyncController,
    } = await import("../call-caption-sync");
    const { TelephoneCallAudioPlayer } = await import("../call-audio");

    const twelveWords =
      "Halo Kak ini Andi dari gudang paket mohon cek berkas bukti sekarang";
    const schedule = buildWordSchedule(twelveWords, 4.0);
    assert.equal(schedule.words.length, 12);

    const raf = createManualRafQueue();
    const audio = new FakeControllableAudio("blob:test-4s");
    audio.readyState = 4;
    audio.duration = 4.0;

    let latestWords = 0;
    let latestText = "";
    const ctrl = createAudioCaptionSyncController({
      audio,
      text: twelveWords,
      requestFrame: raf.requestFrame,
      cancelFrame: raf.cancelFrame,
      onUpdate: (snap) => {
        latestWords = snap.visibleWordCount;
        latestText = snap.visibleText;
      },
    });

    audio.currentTime = 0;
    audio.paused = false;
    audio.emit("playing");
    assert.equal(latestWords, 1);

    // Maju ke 2.0 detik (separuh dari 4.0 detik)
    audio.currentTime = 2.0;
    raf.flush(2000);

    assert.ok(
      latestWords >= 5 && latestWords <= 8,
      `At 2.0s out of 4.0s, roughly half of 12 words should be visible (got ${latestWords}: "${latestText}")`,
    );

    // Selisih antara waktu 2.0s dengan jadwal kata yang baru tampil / kata berikutnya < 150ms
    const currentWordSchedule = schedule.words[latestWords - 1]!;
    const nextWordSchedule = schedule.words[latestWords];
    const nearestBoundaryDeltaMs = Math.min(
      Math.abs(2.0 - currentWordSchedule.revealAtSec) * 1000,
      nextWordSchedule ? Math.abs(nextWordSchedule.revealAtSec - 2.0) * 1000 : 0,
    );
    assert.ok(
      nearestBoundaryDeltaMs < 150,
      `Schedule drift at 2.0s must be under 150ms (got ${nearestBoundaryDeltaMs.toFixed(1)}ms)`,
    );

    // Saat audio tersendat ('waiting'), teks berhenti meskipun rAF dipanggil
    const frozenCount = latestWords;
    audio.paused = true;
    audio.emit("waiting");
    raf.flush(2500);
    assert.equal(latestWords, frozenCount, "Words must freeze while audio is waiting/paused");

    // Saat dilanjutkan dan tombol Suara dibisukan (muted = true), teks tetap berjalan mengikuti currentTime
    const player = new TelephoneCallAudioPlayer();
    player.setMuted(true);
    audio.muted = true;
    audio.paused = false;
    audio.emit("playing");
    audio.currentTime = 3.1;
    raf.flush(3100);
    assert.ok(
      latestWords > frozenCount,
      "Muting audio output must NOT stop caption progression",
    );

    ctrl.stop();
  });

  it("7c. Audio gagal dimuat: beralih ke klip rekaman cadangan, lalu ke teks saja (15 kar/dtk + 'Suara tidak tersedia'), dan timer 20 detik mulai tepat setelah selesai", async () => {
    const { playVoiceTurnWithOrderedFallback } = await import("../call-audio");

    // Tahap 1: TTS gagal (503), klip rekaman berhasil diputar -> sinkron ke audio klip rekaman
    const raf1 = createManualRafQueue();
    let recordedAudio: FakeControllableAudio | null = null;
    let timer1Started = false;
    let visible1 = "";

    const fbClipPromise = playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "SAFE",
      answered: true,
      voiceConfigured: true,
      disableRecordedClipFallback: false,
      timeoutMs: 80,
      requestFrame: raf1.requestFrame,
      cancelFrame: raf1.cancelFrame,
      voiceFetchFn: async () =>
        new Response(JSON.stringify({ error: "tts_down" }), { status: 503 }),
      createAudio: (src) => {
        const el = new FakeControllableAudio(src);
        el.readyState = 4;
        el.duration = 2.4;
        recordedAudio = el;
        return el;
      },
      onCaptionSnapshot: (snap) => {
        visible1 = snap.visibleText;
      },
      onClipEnded: () => {
        timer1Started = true;
      },
    });

    const fbClipOutcome = await fbClipPromise;
    assert.equal(fbClipOutcome.source, "RECORDED_CLIP_FALLBACK");
    assert.equal(visible1, "", "Zero text before recorded fallback clip emits 'playing'");
    assert.equal(timer1Started, false);

    const recEl = recordedAudio!;
    recEl.currentTime = 0.05;
    recEl.emit("playing");
    assert.equal(visible1.length > 0, true);
    assert.equal(timer1Started, false);

    recEl.currentTime = 2.4;
    recEl.emit("ended");
    assert.equal(visible1, fbClipOutcome.clip.text);
    assert.equal(timer1Started, true, "20s timer starts when recorded clip finishes");

    // Tahap 2: TTS gagal DAN klip rekaman juga gagal dimuat -> teks saja (~15 karakter/detik) + 'Suara tidak tersedia'
    const raf2 = createManualRafQueue();
    let timer2Started = false;
    let visible2 = "";

    const textOnlyOutcome = await playVoiceTurnWithOrderedFallback({
      node: "N2B",
      intent: "PROBING",
      answered: true,
      voiceConfigured: true,
      disableRecordedClipFallback: false,
      timeoutMs: 80,
      requestFrame: raf2.requestFrame,
      cancelFrame: raf2.cancelFrame,
      voiceFetchFn: async () =>
        new Response(JSON.stringify({ error: "tts_down" }), { status: 503 }),
      createAudio: (src) => {
        const broken = new FakeControllableAudio(src);
        broken.readyState = 0;
        broken.load = () => {
          setTimeout(() => broken.emit("error"), 5);
        };
        return broken;
      },
      onCaptionSnapshot: (snap) => {
        visible2 = snap.visibleText;
      },
      onClipEnded: () => {
        timer2Started = true;
      },
    });

    assert.equal(textOnlyOutcome.source, "CAPTION_ONLY_FALLBACK");
    assert.equal(textOnlyOutcome.fallbackNote, "Suara tidak tersedia");
    assert.equal(
      timer2Started,
      false,
      "20s timer MUST NOT start before 15 chars/sec text reveal completes",
    );

    const expectedDurationMs =
      (textOnlyOutcome.caption.length / 15) * 1000;
    const baseMs = typeof performance !== "undefined" ? performance.now() : Date.now();

    // Di pertengahan waktu (~40%), sebagian kata tampil namun timer belum menyala
    raf2.flush(baseMs + expectedDurationMs * 0.4);
    assert.ok(visible2.length > 0 && visible2.length < textOnlyOutcome.caption.length);
    assert.equal(timer2Started, false, "Timer still off at 40% of text-only fallback");

    // Setelah melewati durasi total (~110%), seluruh teks tampil dan timer 20 detik langsung aktif!
    raf2.flush(baseMs + expectedDurationMs * 1.15 + 200);
    assert.equal(visible2, textOnlyOutcome.caption);
    assert.equal(
      timer2Started,
      true,
      "20s timer starts immediately after text-only fallback finishes",
    );
  });

  it("7d. Menutup telepon di tengah kalimat menghentikan audio & teks seketika tanpa efek lanjutan", async () => {
    const { getCallAudioSingleton, uint8ArrayToBase64 } = await import(
      "../call-audio"
    );
    const singleton = getCallAudioSingleton();
    singleton.hangup();

    const raf = createManualRafQueue();
    let activeAudio: FakeControllableAudio | null = null;
    let lastVisibleText = "";
    let timerTriggered = false;

    const fullSentence =
      "Halo Kak ini Andi dari ekspedisi mohon segera dibuka berkas paketnya sekarang juga.";
    await singleton.answerAndPlayTurnClip({
      node: "N2B",
      intent: "PROBING",
      turnKey: "test-7d:turn-0",
      voiceConfigured: true,
      preSynthesizedPacket: {
        spokenText: fullSentence,
        audioBase64: uint8ArrayToBase64(new Uint8Array([1, 2, 3, 4])),
        contentType: "audio/wav",
      },
      requestFrame: raf.requestFrame,
      cancelFrame: raf.cancelFrame,
      createAudio: (src) => {
        const a = new FakeControllableAudio(src);
        a.readyState = 4;
        a.duration = 5.0;
        activeAudio = a;
        return a;
      },
      onCaptionSnapshot: (snap) => {
        lastVisibleText = snap.visibleText;
      },
      onClipEnded: () => {
        timerTriggered = true;
      },
    });

    const a = activeAudio!;
    a.currentTime = 0.05;
    a.emit("playing");
    a.currentTime = 1.8;
    raf.flush(1800);

    const partialAtHangup = lastVisibleText;
    assert.ok(partialAtHangup.length > 0 && partialAtHangup.length < fullSentence.length);

    // Tutup telepon di tengah kalimat!
    singleton.hangup();

    assert.equal(a.paused, true, "Audio must be paused immediately on hangup");
    assert.equal(a.currentTime, 0, "Audio currentTime must reset to 0 on hangup");
    assert.equal(raf.pendingCount(), 0, "Pending requestAnimationFrame must be cancelled");

    // Meskipun event 'ended' palsu muncul terlambat setelah hangup, teks tidak bertambah & timer tidak jalan
    a.emit("ended");
    raf.flush(5000);
    assert.equal(lastVisibleText, partialAtHangup, "Caption must stay frozen after hangup");
    assert.equal(timerTriggered, false, "20s timer must never fire after hangup");
  });

  it("7e & 6. Klik ganda tidak menghasilkan dua audio, dan kartu 'Panggilan suara' hanya tampil di chat setelah panggilan selesai", async () => {
    const React = await import("react");
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { getCallAudioSingleton, uint8ArrayToBase64 } = await import(
      "../call-audio"
    );
    const { SimulatorMessageFeed } = await import(
      "../../simulator/components/simulator-message-feed"
    );
    const { getScenarioById } = await import(
      "../../simulator/scenarios/registry"
    );

    const singleton = getCallAudioSingleton();
    singleton.hangup();

    let createdAudioInstances = 0;
    const packet = {
      spokenText: "Halo Kak, ini Andi kurir paket.",
      audioBase64: uint8ArrayToBase64(new Uint8Array([1, 2, 3, 4])),
      contentType: "audio/wav",
    };

    const [resA, resB] = await Promise.all([
      singleton.answerAndPlayTurnClip({
        node: "N2B",
        intent: "ENTRY",
        turnKey: "double-click-turn-0",
        voiceConfigured: true,
        preSynthesizedPacket: packet,
        createAudio: (src) => {
          createdAudioInstances += 1;
          const el = new FakeControllableAudio(src);
          el.readyState = 4;
          el.duration = 2.0;
          return el;
        },
      }),
      singleton.answerAndPlayTurnClip({
        node: "N2B",
        intent: "ENTRY",
        turnKey: "double-click-turn-0",
        voiceConfigured: true,
        preSynthesizedPacket: packet,
        createAudio: (src) => {
          createdAudioInstances += 1;
          const el = new FakeControllableAudio(src);
          el.readyState = 4;
          el.duration = 2.0;
          return el;
        },
      }),
    ]);

    assert.equal(
      createdAudioInstances,
      1,
      "Double click on the same turnKey must create and play only 1 Audio instance",
    );
    assert.equal(resA.playToken, resB.playToken);
    singleton.hangup();

    // Verifikasi kartu 'Panggilan suara' tampil di riwayat chat setelah panggilan selesai
    const pkg = getScenarioById("SC-01")!;
    const completedFeedHtml = renderToStaticMarkup(
      React.createElement(SimulatorMessageFeed, {
        scenarioId: "SC-01",
        mode: "edu",
        persona: pkg.scammerPersona,
        isTyping: false,
        voiceCallEscalationRequested: false,
        isSessionActive: false,
        messages: [
          {
            id: "m1",
            nodeId: "N1",
            sender: "scammer",
            text: "Selamat siang, paket Anda tertahan.",
            timestamp: "2026-11-30T10:00:00.000Z",
            stage: "OPENING",
            channel: "chat",
          },
          {
            id: "v1",
            nodeId: "N2B",
            sender: "student",
            text: "Dari ekspedisi mana dan nomor resinya berapa?",
            timestamp: "2026-11-30T10:01:00.000Z",
            stage: "PRESSURE_ESCALATION",
            channel: "voice_call",
          },
          {
            id: "v2",
            nodeId: "N2B",
            sender: "scammer",
            text: "Resinya sedang buram kehujanan Kak, cek fotonya saja.",
            timestamp: "2026-11-30T10:01:05.000Z",
            stage: "PRESSURE_ESCALATION",
            channel: "voice_call",
          },
        ],
      }),
    );

    assert.equal(
      completedFeedHtml.includes('data-voice-call-transcript-card="true"'),
      false,
      "Student chat feed must NOT render a spoken call transcript card",
    );
    assert.equal(
      completedFeedHtml.includes('data-call-log-pill="answered"'),
      true,
      "Chat history must render a single-line WhatsApp-style call log pill once the call has ended",
    );
    assert.equal(completedFeedHtml.includes("Panggilan suara,"), true);
    assert.equal(
      completedFeedHtml.includes("Resinya sedang buram kehujanan Kak"),
      false,
      "Spoken call transcript must NOT appear in the student chat stream",
    );
  });
});



