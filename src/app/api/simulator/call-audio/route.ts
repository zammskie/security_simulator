import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  PREVIEW_ROLE_COOKIE,
  PREVIEW_STUDENT_COOKIE,
} from "@/lib/config";

const LEGACY_AUDIO_RATE_WINDOW_MS = 60_000;
const LEGACY_AUDIO_RATE_MAX = 15;
const legacyAudioBuckets = new Map<string, number[]>();

function isLegacyAudioRateLimited(actorKey: string, nowMs = Date.now()): boolean {
  const prev = legacyAudioBuckets.get(actorKey) ?? [];
  const active = prev.filter((ts) => nowMs - ts < LEGACY_AUDIO_RATE_WINDOW_MS);
  if (active.length >= LEGACY_AUDIO_RATE_MAX) {
    legacyAudioBuckets.set(actorKey, active);
    return true;
  }
  active.push(nowMs);
  legacyAudioBuckets.set(actorKey, active);
  return false;
}

const execFileAsync = promisify(execFile);

const PHONETIC_DICT: Readonly<Record<string, string>> = {
  halo: "halow",
  dengan: "dengan",
  kakak: "kaka",
  kak: "kak",
  pak: "pak",
  penerima: "penerima",
  paket: "paket",
  paketnya: "paketnya",
  ya: "yah",
  ini: "ini",
  kurir: "kurir",
  yang: "yang",
  tadi: "tadi",
  chat: "chat",
  sudah: "sudah",
  mau: "mawu",
  diretur: "diretur",
  retur: "retur",
  jam: "jam",
  tiga: "tiga",
  tolong: "tolong",
  buka: "buka",
  file: "fayel",
  filenya: "fayelnya",
  berkas: "berkas",
  sekarang: "sekarang",
  kalau: "kalau",
  tidak: "tidak",
  kena: "kena",
  denda: "denda",
  seratus: "seratus",
  lima: "lima",
  puluh: "puluh",
  ribu: "ribu",
  cepat: "chepat",
  ekspedisi: "ekspedisi",
  barusan: "barusan",
  soal: "soal",
  tertahan: "tertahan",
  jadwal: "jadwal",
  gudang: "gudang",
  sore: "soreh",
  hampir: "hampir",
  tutup: "tutup",
  sampai: "sampai",
  biaya: "biaya",
  penalti: "penalti",
  waktu: "waktu",
  waktunya: "waktunya",
  tinggal: "tinggal",
  menit: "menit",
  jangan: "jangan",
  terus: "terus",
  supaya: "supaya",
  dan: "dan",
  aduh: "aduh",
  sistem: "sistem",
  sortir: "sortir",
  dikunci: "dikunchi",
  lagi: "lagi",
  langsung: "langsung",
  konfirmasi: "konfirmasi",
  konfirmasinya: "konfirmasinya",
  alamatnya: "alamatnya",
  alamat: "alamat",
  juga: "juga",
  dipersulit: "dipersulit",
  kita: "kita",
  itu: "itu",
  sebelum: "sebelum",
  masuk: "masuk",
  ke: "ke",
  tagihan: "tagihan",
  bercanda: "berchanda",
  dulu: "dulu",
  di: "di",
  telepon: "telepon",
  teleponnya: "teleponnya",
  sebentar: "sebentar",
  serius: "serius",
  urusan: "urusan",
  pengiriman: "pengiriman",
  habis: "habis",
  segera: "segera",
  ditutup: "ditutup",
  atau: "atau",
  diblokir: "diblokir",
  dong: "dong",
  saya: "saya",
  andi: "andi",
  kilat: "kilat",
  express: "ekspres",
  semarang: "semarang",
  kalibanteng: "kalibanteng",
  barat: "barat",
  resi: "resi",
  luntur: "luntur",
  rusak: "rusak",
  hujan: "hujan",
  percaya: "perchaya",
  percuma: "perchuma",
  cetak: "chetak",
  ulang: "ulang",
};

function toIndonesianPhonetic(raw: string): string {
  let t = raw.toLowerCase().slice(0, 360);
  t = t.replace(/foto_label_paket\.apk/gi, "foto label paket titik a pe ka");
  t = t.replace(/\.apk\b/gi, " titik a pe ka");
  t = t.replace(/\bapk\b/gi, "a pe ka");
  t = t.replace(/\bcod\b/gi, "che oh de");
  t = t.replace(/\botp\b/gi, "oh te pe");
  t = t.replace(/\b150\b/g, "seratus lima puluh");
  t = t.replace(/rp\s*28\.?500/gi, "dua puluh delapan ribu lima ratus rupiah");
  t = t.replace(/[a-z]+/g, (word) => PHONETIC_DICT[word] ?? word);
  return t.replace(/['"`$\\]/g, " ");
}

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const rawRole = cookieStore.get(PREVIEW_ROLE_COOKIE)?.value;
  if (rawRole !== "student" && rawRole !== "admin") {
    return NextResponse.json(
      { ok: false, error: "Sesi pengguna aktif diperlukan." },
      { status: 401 },
    );
  }
  const actorKey =
    cookieStore.get(PREVIEW_STUDENT_COOKIE)?.value || rawRole;
  if (isLegacyAudioRateLimited(actorKey)) {
    return NextResponse.json(
      { ok: false, error: "Terlalu banyak permintaan audio." },
      { status: 429 },
    );
  }

  const { searchParams } = new URL(request.url);
  const text = (searchParams.get("text") ?? "").trim();
  const voiceIdx = Number(searchParams.get("v") ?? "0");
  const fallbackFile = path.resolve(process.cwd(), "public/audio/call/n2b-entry-1.wav");
  const respondFallbackOr404 = () => {
    if (!fs.existsSync(fallbackFile)) {
      return NextResponse.json(
        { ok: false, error: "Audio cadangan tidak tersedia di server ini." },
        { status: 404 },
      );
    }
    const buf = fs.readFileSync(fallbackFile);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  };

  if (!text || process.platform !== "win32") {
    return respondFallbackOr404();
  }

  const phonetic = toIndonesianPhonetic(text);
  const voicePref = voiceIdx % 2 === 0 ? "Mark" : "David";
  const tmpWav = path.join(
    os.tmpdir(),
    `sim-call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.wav`,
  );

  const psScript = [
    "Add-Type -AssemblyName System.Runtime.WindowsRuntime",
    "$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]",
    "$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]",
    "$asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]",
    "function Await($WinRtTask, $ResultType) { $asTask = $asTaskGeneric.MakeGenericMethod($ResultType); $netTask = $asTask.Invoke($null, @($WinRtTask)); $netTask.Wait(-1) | Out-Null; $netTask.Result }",
    "$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer",
    `$v = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -match '${voicePref}' } | Select-Object -First 1`,
    "if ($v) { $synth.Voice = $v }",
    "$synth.Options.SpeakingRate = 1.18",
    `$stream = Await ($synth.SynthesizeTextToStreamAsync('${phonetic}')) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])`,
    `$size = [uint32]$stream.Size; $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0)); $null = Await ($reader.LoadAsync($size)) ([uint32]); $bytes = New-Object byte[] $size; $reader.ReadBytes($bytes); [System.IO.File]::WriteAllBytes('${tmpWav.replace(/\\/g, "\\\\")}', $bytes); $reader.Dispose(); $stream.Dispose()`,
  ].join("; ");

  try {
    await execFileAsync(
      "powershell",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", psScript],
      { timeout: 6000 },
    );
    const wavBytes = fs.readFileSync(tmpWav);
    try {
      fs.unlinkSync(tmpWav);
    } catch {
      // Abaikan
    }
    return new NextResponse(wavBytes, {
      status: 200,
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return respondFallbackOr404();
  }
}
