/**
 * Skrip Pendaftaran Otomatis Kloning Suara "Andi" dari 15 Rekaman Pemilik Proyek
 *
 * Cara pakai:
 *   1. Isi `VOICE_API_KEY=sk_...` di file `.env.local`
 *   2. Jalankan: `node scripts/enroll-andi-voice.mjs`
 *
 * Skrip ini akan:
 *   - Membaca `VOICE_API_KEY` dari `.env.local`
 *   - Mengecek apakah suara kloning "Andi" sudah ada di akun ElevenLabs Anda
 *   - Jika belum ada, mengunggah 15 file rekaman suara Anda dari `docs/LOKASI FOLDER/`
 *     (atau `public/audio/call/sc-01/andi/`) ke ElevenLabs Instant Voice Cloning (`POST /v1/voices/add`)
 *   - Menyimpan `VOICE_ID=<id_hasil_kloning>` secara otomatis ke `.env.local`
 */

import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const envLocalPath = path.join(rootDir, ".env.local");

function parseEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const raw = fs.readFileSync(filePath, "utf8");
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx < 0) continue;
    const k = trimmed.slice(0, eqIdx).trim();
    const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, "");
    out[k] = v;
  }
  return out;
}

function updateEnvLocalVoiceId(voiceId) {
  const existing = fs.existsSync(envLocalPath)
    ? fs.readFileSync(envLocalPath, "utf8")
    : "";
  if (/^VOICE_ID=.*$/m.test(existing)) {
    const updated = existing.replace(/^VOICE_ID=.*$/m, `VOICE_ID=${voiceId}`);
    fs.writeFileSync(envLocalPath, updated, "utf8");
  } else {
    fs.appendFileSync(envLocalPath, `\nVOICE_ID=${voiceId}\n`, "utf8");
  }
}

async function main() {
  const env = { ...parseEnvFile(envLocalPath), ...process.env };
  const apiKey = (env.VOICE_API_KEY || "").trim();
  const baseUrl = (env.VOICE_BASE_URL || "https://api.elevenlabs.io/v1").replace(
    /\/+$/,
    "",
  );

  if (!apiKey) {
    console.error(
      "[GAGAL] VOICE_API_KEY masih kosong di .env.local.\n" +
        "Silakan buka file .env.local, isi VOICE_API_KEY=<api_key_elevenlabs_anda>, lalu jalankan ulang:\n" +
        "  node scripts/enroll-andi-voice.mjs",
    );
    process.exit(1);
  }

  console.log("1. Memeriksa daftar suara di akun ElevenLabs...");
  const listRes = await fetch(`${baseUrl}/voices`, {
    method: "GET",
    headers: { "xi-api-key": apiKey },
  });

  if (!listRes.ok) {
    const errText = await listRes.text();
    console.error(
      `[GAGAL] ElevenLabs mengembalikan HTTP ${listRes.status}: ${errText}`,
    );
    process.exit(1);
  }

  const listData = await listRes.json();
  const existingAndi = (listData.voices || []).find(
    (v) =>
      typeof v.voice_id === "string" &&
      typeof v.name === "string" &&
      /\bandi\b/i.test(v.name),
  );

  if (existingAndi) {
    console.log(
      `[SUKSES] Suara kloning "${existingAndi.name}" sudah terdaftar: VOICE_ID=${existingAndi.voice_id}`,
    );
    updateEnvLocalVoiceId(existingAndi.voice_id);
    console.log("VOICE_ID telah disimpan ke .env.local.");
    return;
  }

  // Ambil 15 file rekaman asli dari docs/LOKASI FOLDER/ (prioritas) atau public/audio/call/sc-01/andi/
  const archiveDir = path.join(rootDir, "docs", "LOKASI FOLDER");
  const publicDir = path.join(rootDir, "public", "audio", "call", "sc-01", "andi");

  let sampleDir = fs.existsSync(archiveDir) ? archiveDir : publicDir;
  const files = fs
    .readdirSync(sampleDir)
    .filter((f) => /\.(mp3|m4a|mp4|wav)$/i.test(f))
    .map((f) => path.join(sampleDir, f));

  if (files.length === 0) {
    console.error("[GAGAL] Tidak menemukan file sampel suara Andi.");
    process.exit(1);
  }

  console.log(
    `2. Mengunggah ${files.length} file rekaman suara Anda dari "${path.relative(rootDir, sampleDir)}" ke ElevenLabs Instant Voice Cloning...`,
  );

  const formData = new FormData();
  formData.append("name", "Andi - Kurir Kilat Express (Clone Pemilik Proyek)");
  formData.append(
    "description",
    "Kloning suara pemilik proyek untuk persona penipu Andi pada Security Awareness Simulator",
  );

  for (const filePath of files.slice(0, 15)) {
    const buf = fs.readFileSync(filePath);
    const blob = new Blob([buf], { type: "audio/mpeg" });
    formData.append("files", blob, path.basename(filePath));
  }

  const addRes = await fetch(`${baseUrl}/voices/add`, {
    method: "POST",
    headers: { "xi-api-key": apiKey },
    body: formData,
  });

  if (!addRes.ok) {
    const errText = await addRes.text();
    console.error(
      `[GAGAL] Gagal membuat kloning suara (HTTP ${addRes.status}): ${errText}`,
    );
    process.exit(1);
  }

  const addData = await addRes.json();
  if (!addData.voice_id) {
    console.error("[GAGAL] Respons tidak memuat voice_id:", addData);
    process.exit(1);
  }

  updateEnvLocalVoiceId(addData.voice_id);
  console.log(
    `[SUKSES] Kloning suara Andi berhasil dibuat!\nVOICE_ID=${addData.voice_id} telah disimpan otomatis ke .env.local.`,
  );
}

main().catch((err) => {
  console.error("[ERROR]", err);
  process.exit(1);
});
