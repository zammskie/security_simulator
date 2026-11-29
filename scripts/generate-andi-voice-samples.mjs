#!/usr/bin/env node
/**
 * Skrip uji pembuatan sampel suara pria bawaan Gemini TTS untuk karakter "Andi".
 * Menyimpan berkas WAV di `tmp/voice-samples/` (tidak dimasukkan ke git) dan mencetak
 * daftar suara beserta lokasi berkasnya tanpa menebak suara mana yang terbaik.
 */

import fs from "node:fs";
import path from "node:path";

const SAMPLE_SENTENCES = [
  "Kak, labelnya sobek jadi alamatnya nggak kebaca. Tolong dibuka dulu ya.",
  "Jam empat belum dikonfirmasi, paketnya balik ke gudang.",
  "Wajar Kak hati-hati, tapi ini cuma foto label, sepuluh detik beres.",
];

const CANDIDATE_MALE_VOICES = [
  { name: "Puck", note: "Male · Upbeat / middle pitch" },
  { name: "Orus", note: "Male · Firm / lower-middle pitch" },
  { name: "Charon", note: "Male · Informative / lower pitch" },
  { name: "Fenrir", note: "Male · Excitable / lower-middle pitch" },
];

const DEFAULT_STYLE =
  "Ucapkan dalam bahasa Indonesia dengan logat orang Indonesia sehari-hari, nada santai, sedikit terburu-buru, seperti petugas gudang yang sedang menelepon.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadDotEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const out = {};
  if (!fs.existsSync(envPath)) return out;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function isWavBytes(bytes) {
  return (
    bytes.byteLength >= 44 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  );
}

function parseSampleRate(mimeType) {
  const m = String(mimeType || "").match(/rate\s*=\s*(\d+)/i);
  return m ? Number(m[1]) || 24000 : 24000;
}

function wrapPcm16LeToWav(rawBytes, sampleRate = 24000) {
  if (isWavBytes(rawBytes)) return rawBytes;
  const channels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataLen = rawBytes.byteLength;
  const buf = new ArrayBuffer(44 + dataLen);
  const view = new DataView(buf);
  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i += 1) view.setUint8(off + i, str.charCodeAt(i));
  };
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, "data");
  view.setUint32(40, dataLen, true);
  const out = new Uint8Array(buf);
  out.set(rawBytes, 44);
  return out;
}

function buildPayload({ model, text, voiceName, voiceStyle, withLang, withMeta }) {
  const isGemini3 = /^gemini-3\./i.test(model);
  const contentText = !isGemini3 && voiceStyle ? `${voiceStyle}\n\n"${text}"` : text;
  const speechConfig = {
    voiceConfig: {
      prebuiltVoiceConfig: {
        voiceName,
      },
    },
  };
  if (withLang) speechConfig.languageCode = "id-ID";
  if (withMeta && voiceStyle) speechConfig.speechMetadata = { style: voiceStyle };

  return {
    contents: [{ role: "user", parts: [{ text: contentText }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig,
    },
  };
}

async function synthesizeOne({ apiKey, model, voiceName, voiceStyle, text }) {
  const encodedModel = encodeURIComponent(model);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodedModel}:generateContent`;
  const headers = {
    "Content-Type": "application/json",
    "x-goog-api-key": apiKey,
  };

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    let res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(
        buildPayload({
          model,
          text,
          voiceName,
          voiceStyle,
          withLang: true,
          withMeta: /^gemini-3\./i.test(model),
        }),
      ),
    });

    if (!res.ok && res.status === 400) {
      res = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify(
          buildPayload({
            model,
            text,
            voiceName,
            voiceStyle,
            withLang: false,
            withMeta: false,
          }),
        ),
      });
    }

    if (res.status === 429 && attempt < 4) {
      const errBody = await res.text().catch(() => "");
      const retrySecMatch = errBody.match(/"retryDelay"\s*:\s*"(\d+)s"/i);
      const waitMs = retrySecMatch ? (Number(retrySecMatch[1]) + 2) * 1000 : 22000;
      console.log(`    [batas RPM kuota gratis, menunggu ${Math.round(waitMs / 1000)} detik...]`);
      await sleep(waitMs);
      continue;
    }

    if (!res.ok) {
      const errTxt = await res.text().catch(() => "");
      throw new Error(`[${model} -> HTTP ${res.status}] ${errTxt.slice(0, 220)}`);
    }

    const json = await res.json();
    const parts = json?.candidates?.[0]?.content?.parts ?? [];
    const part = parts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
    const b64 = part?.inlineData?.data ?? part?.inline_data?.data;
    const mime =
      part?.inlineData?.mimeType ??
      part?.inline_data?.mime_type ??
      "audio/L16;codec=pcm;rate=24000";

    if (!b64) {
      throw new Error(`[${model}] inlineData audio kosong`);
    }

    const rawBytes = new Uint8Array(Buffer.from(b64, "base64"));
    const rate = parseSampleRate(mime);
    const wavBytes = wrapPcm16LeToWav(rawBytes, rate);
    return { wavBytes, modelUsed: model, mime, rate };
  }

  throw new Error(`Melewati batas percobaan kuota untuk suara ${voiceName}`);
}

async function main() {
  const localEnv = loadDotEnvLocal();
  const apiKey = (
    process.env.VOICE_API_KEY ||
    localEnv.VOICE_API_KEY ||
    process.env.AI_API_KEY ||
    localEnv.AI_API_KEY ||
    ""
  ).trim();

  if (!apiKey) {
    console.error("ERROR: VOICE_API_KEY belum diisi di .env.local atau environment.");
    process.exit(1);
  }

  const model = (
    process.env.VOICE_MODEL ||
    localEnv.VOICE_MODEL ||
    "gemini-2.5-flash-preview-tts"
  ).trim();

  const voiceStyle = (
    process.env.VOICE_STYLE ||
    localEnv.VOICE_STYLE ||
    DEFAULT_STYLE
  ).trim();

  const outDir = path.resolve(process.cwd(), "tmp", "voice-samples");
  fs.mkdirSync(outDir, { recursive: true });

  console.log("=== Pembuatan Sampel Suara Pria Gemini TTS (Andi) ===");
  console.log(`Model: ${model}`);
  console.log(`Folder keluaran: ${outDir}`);
  console.log("");

  for (const voice of CANDIDATE_MALE_VOICES) {
    console.log(`Suara: ${voice.name} (${voice.note})`);
    for (let i = 0; i < SAMPLE_SENTENCES.length; i += 1) {
      const sentence = SAMPLE_SENTENCES[i];
      const filename = `${voice.name.toLowerCase()}-${String(i + 1).padStart(2, "0")}.wav`;
      const fullPath = path.join(outDir, filename);

      if (fs.existsSync(fullPath)) {
        const existing = new Uint8Array(fs.readFileSync(fullPath));
        if (isWavBytes(existing) && existing.byteLength > 10_000) {
          const kb = (existing.byteLength / 1024).toFixed(1);
          console.log(`  [${i + 1}] ${filename} (${kb} KB, 24000 Hz, sudah tersedia)`);
          continue;
        }
      }

      const result = await synthesizeOne({
        apiKey,
        model,
        voiceName: voice.name,
        voiceStyle,
        text: sentence,
      });
      fs.writeFileSync(fullPath, result.wavBytes);
      const kb = (result.wavBytes.byteLength / 1024).toFixed(1);
      console.log(
        `  [${i + 1}] ${filename} (${kb} KB, ${result.rate} Hz, model=${result.modelUsed})`,
      );
    }
  }

  console.log("");
  console.log("Selesai. Silakan dengarkan berkas WAV di tmp/voice-samples/ untuk memilih satu suara.");
}

main().catch((err) => {
  console.error("Gagal membuat sampel suara:", err instanceof Error ? err.message : err);
  process.exit(1);
});
