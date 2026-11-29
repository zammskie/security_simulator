import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

function resolveBinary(name) {
  const localAppData = process.env.LOCALAPPDATA || "";
  const wingetLink = path.join(localAppData, "Microsoft", "WinGet", "Links", `${name}.exe`);
  if (fs.existsSync(wingetLink)) return wingetLink;

  const pkgRoot = path.join(localAppData, "Microsoft", "WinGet", "Packages");
  if (fs.existsSync(pkgRoot)) {
    const stack = [pkgRoot];
    while (stack.length > 0) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.name.toLowerCase() === `${name}.exe`) return full;
      }
    }
  }
  return name;
}

const ffmpegBin = resolveBinary("ffmpeg");
const ffprobeBin = resolveBinary("ffprobe");

const manifestPath = path.resolve(process.cwd(), "docs/reference/call-clips.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const clips = manifest.clips;

if (!Array.isArray(clips) || clips.length !== 15) {
  console.error(`GAGAL: call-clips.json harus memuat tepat 15 klip (ditemukan ${clips?.length})`);
  process.exit(1);
}

console.log("=== PEMERIKSAAN 15 KLIP AUDIO PANGGILAN (SC-01 / ANDI) ===");
let errors = 0;

for (const clip of clips) {
  const relPath = clip.file;
  const fullPath = path.resolve(process.cwd(), "public", relPath);

  if (!fs.existsSync(fullPath)) {
    console.error(`[GAGAL] ${clip.id}: File tidak ditemukan di ${fullPath}`);
    errors++;
    continue;
  }

  if (clip.persona !== "andi" || clip.voiceActor !== "sementara-pemilik-proyek") {
    console.error(`[GAGAL] ${clip.id}: Metadata persona/voiceActor tidak sesuai`);
    errors++;
  }

  try {
    const probeJson = execFileSync(
      ffprobeBin,
      [
        "-v",
        "error",
        "-show_entries",
        "format=format_name,duration,bit_rate,size:stream=codec_name,channels,sample_rate",
        "-of",
        "json",
        fullPath,
      ],
      { encoding: "utf8" },
    );
    const info = JSON.parse(probeJson);
    const stream = info.streams?.[0] ?? {};
    const fmt = info.format ?? {};
    const duration = Number(fmt.duration);
    const channels = Number(stream.channels);
    const codec = stream.codec_name;
    const sizeBytes = Number(fmt.size);

    // Uji decode penuh dengan ffmpeg ke null muxer untuk memastikan file benar-benar bisa dimainkan tanpa korupsi
    execFileSync(
      ffmpegBin,
      ["-v", "error", "-i", fullPath, "-f", "null", "-"],
      { encoding: "utf8" },
    );

    const playable = codec === "mp3" && channels === 1 && Number.isFinite(duration) && duration > 0;
    const withinLimit = duration <= 20;

    if (!playable || !withinLimit) {
      errors++;
    }

    console.log(
      `${playable && withinLimit ? "✔" : "✖"} ${clip.id.padEnd(12)} | path: public/${relPath} | codec: ${codec} | ch: ${channels} (mono) | durasi: ${duration.toFixed(2)} dtk (<=20 dtk: ${withinLimit ? "YA" : "TIDAK"}) | ukuran: ${sizeBytes} B`,
    );
  } catch (err) {
    console.error(`[GAGAL] ${clip.id}: Gagal memvalidasi/memainkan audio — ${err.message}`);
    errors++;
  }
}

// Pastikan arsip asli di docs/LOKASI FOLDER/ tetap utuh (15 file)
const archiveDir = path.resolve(process.cwd(), "docs/LOKASI FOLDER");
const archiveFiles = fs.existsSync(archiveDir) ? fs.readdirSync(archiveDir) : [];
console.log(`\nArsip asli 'docs/LOKASI FOLDER/': ${archiveFiles.length} file tetap utuh.`);
if (archiveFiles.length !== 15) {
  console.error("GAGAL: Folder arsip asli berubah!");
  errors++;
}

if (errors > 0) {
  console.error(`\nTotal kesalahan: ${errors}`);
  process.exit(1);
}
console.log("\nSEMUA 15 KLIP LULUS PEMERIKSAAN (ADA, BISA DIMAINKAN, <= 20 DETIK).");
