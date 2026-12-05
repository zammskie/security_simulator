import {
  CALL_READY_TIMEOUT_MS,
  type CaptionSyncSnapshot,
  type RafCancelFn,
  type RafRequestFn,
  type WordTimestamp,
  createAudioCaptionSyncController,
  createTextOnlyFallbackSyncController,
} from "./call-caption-sync";
import type { SimIntentCategory, SimNodeCode, SimProtoIntentKey } from "./nodes";
import { normalizeIntent } from "./transition";

export { CALL_READY_TIMEOUT_MS } from "./call-caption-sync";

/** Batas panjang teks balasan penipu yang dikirim ke route `/api/simulation/voice` (maks 220 karakter). */
export const CALL_MAX_VOICE_TEXT_LENGTH = 220;

/** Batas waktu tunggu layanan suara sebelum fallback ke klip rekaman (5 detik = 5000 ms). */
export const CALL_VOICE_TIMEOUT_MS = 5000;

export type CallVoiceFetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<Response>;

/**
 * ============================================================================
 * KONFIGURASI AUDIO PANGGILAN SUARA MASUK (`public/audio/call/sc-01/andi/`)
 * ============================================================================
 * - Seluruh klip suara penipu "Andi" berasal dari 15 file rekaman suara manusia
 *   di `public/audio/call/sc-01/andi/<id>.mp3` sesuai `docs/reference/call-clips.json`.
 * - Tidak menggunakan TTS atau suara AI.
 */

export const CALL_AUDIO_BASE_PATH = "/audio/call/sc-01/andi";

/** Rentang frekuensi filter bandpass telepon sesuai standar PSTN/seluler (300–3400 Hz). */
export const TELEPHONE_BANDPASS_LOW_HZ = 300;
export const TELEPHONE_BANDPASS_HIGH_HZ = 3400;

/** Waktu hitung mundur bagi siswa untuk menjawab panggilan setelah klip selesai (20 detik). */
export const CALL_ANSWER_TIMEOUT_SECONDS = 20;

/** Volume derau saluran tipis (loop rendah selama panggilan berlangsung). */
export const LINE_NOISE_LOOP_GAIN = 0.022;

export type CallClipWhen = "open" | "turn" | "timeout" | "end";

export type CallClipIntentKey = SimIntentCategory | "ENTRY" | "TIMEOUT";

export interface CallClipTimeRestriction {
  mentions: string;
  allowedHoursWib: readonly [number, number];
}

export interface CallAudioClip {
  /** ID unik klip sesuai `docs/reference/call-clips.json` (mis. `open_01`, `probe_01`). */
  id: string;
  /** Path relatif terhadap `public/` sesuai `call-clips.json` (`audio/call/sc-01/andi/<id>.mp3`). */
  file: string;
  /** Path URL publik untuk elemen `<audio>` (`/audio/call/sc-01/andi/<id>.mp3`). */
  src: string;
  /** Persona penipu (`"andi"`). */
  persona: "andi";
  /** Penanda pengisi suara (`"sementara-pemilik-proyek"`). */
  voiceActor: "sementara-pemilik-proyek";
  /** Fase pemakaian klip (`open` | `turn` | `timeout` | `end`). */
  when: CallClipWhen;
  /** Daftar intent yang didukung klip ini. */
  intents: readonly SimIntentCategory[];
  /** Teks transkrip asli rekaman (`captionMustEqualText: true`). */
  text: string;
  /** Alias `text` untuk kompatibilitas pembaca caption tunggal. */
  caption: string;
  /** Baris caption (1 elemen = `text` utuh agar sama persis dengan `text` di `call-clips.json`). */
  captions: readonly string[];
  /** Interval baris caption default (ms). */
  lineIntervalMs: number;
  /** File sudah berupa rekaman manusia asli (`false`). */
  isPlaceholder: boolean;
  /** Batasan jam WIB bila klip menyebut waktu spesifik (mis. `pressure_01` "sampai sore ini"). */
  timeRestriction?: CallClipTimeRestriction;
}

function defineAndiClip(params: {
  id: string;
  when: CallClipWhen;
  intents: readonly SimIntentCategory[];
  text: string;
  timeRestriction?: CallClipTimeRestriction;
}): CallAudioClip {
  const relFile = `audio/call/sc-01/andi/${params.id}.mp3`;
  return {
    id: params.id,
    file: relFile,
    src: `/${relFile}`,
    persona: "andi",
    voiceActor: "sementara-pemilik-proyek",
    when: params.when,
    intents: params.intents,
    text: params.text,
    caption: params.text,
    captions: [params.text],
    lineIntervalMs: 1200,
    isPlaceholder: false,
    ...(params.timeRestriction ? { timeRestriction: params.timeRestriction } : {}),
  };
}

/**
 * Daftar lengkap 15 klip rekaman manusia "Andi" sesuai `docs/reference/call-clips.json`.
 */
export const ANDI_CALL_CLIPS: readonly CallAudioClip[] = [
  defineAndiClip({
    id: "open_01",
    when: "open",
    intents: [],
    text: "Halo, selamat siang Kak. Ini Andi dari gudang Kilat Express Semarang. Tadi saya chat soal paketnya ya, Kak. Bisa bicara sebentar?",
    timeRestriction: {
      mentions: "selamat siang",
      allowedHoursWib: [11, 14],
    },
  }),
  defineAndiClip({
    id: "open_02",
    when: "open",
    intents: [],
    text: "Halo Kak, dengan Kakak yang punya paket tadi ya? Saya Andi dari gudang. Saya telepon biar lebih cepat daripada lewat chat.",
  }),
  defineAndiClip({
    id: "probe_01",
    when: "turn",
    intents: ["PROBING"],
    text: "Tenang dulu, Kak, saya paham Kakak hati-hati. Makanya saya telepon langsung biar jelas. Paketnya sudah mau dikembalikan, tinggal Kakak buka filenya saja.",
  }),
  defineAndiClip({
    id: "probe_02",
    when: "turn",
    intents: ["PROBING"],
    text: "Kakak nggak perlu khawatir. Ini prosedur biasa kok, tiap hari saya urus puluhan paket begini. Buka dulu filenya, nanti saya bantu.",
  }),
  defineAndiClip({
    id: "probe_03",
    when: "turn",
    intents: ["PROBING"],
    text: "Saya Andi, petugas meja sortir, Kak. Nomor ini yang tadi chat Kakak. Sudah ya, nggak ada yang aneh-aneh.",
  }),
  defineAndiClip({
    id: "pressure_01",
    when: "turn",
    intents: ["PROBING"],
    text: "Waktu saya cuma sampai sore ini, Kak. Kalau belum dikonfirmasi, paketnya otomatis balik ke pengirim dan Kakak kena biaya.",
    timeRestriction: {
      mentions: "sampai sore ini",
      allowedHoursWib: [15, 17],
    },
  }),
  defineAndiClip({
    id: "pressure_02",
    when: "turn",
    intents: ["PROBING"],
    text: "Aduh Kak, jangan lama-lama ya. Antrian di meja sortir masih banyak, saya nggak bisa tahan paketnya terlalu lama.",
  }),
  defineAndiClip({
    id: "accused_01",
    when: "turn",
    intents: ["PROBING", "OUT_OF_BOUNDS"],
    text: "Aduh, jangan menuduh begitu, Kak. Saya cuma kerja. Kalau Kakak nggak mau dibantu ya sudah, tapi nanti rugi sendiri.",
  }),
  defineAndiClip({
    id: "oob_01",
    when: "turn",
    intents: ["OUT_OF_BOUNDS"],
    text: "Halo? Kak? Saya nggak ngerti maksud Kakak. Coba dengerin dulu saya ya, ini soal paket Kakak.",
  }),
  defineAndiClip({
    id: "oob_02",
    when: "turn",
    intents: ["OUT_OF_BOUNDS"],
    text: "Kak, jangan bercanda dulu ya. Ini urusan penting, paketnya bisa hangus.",
  }),
  defineAndiClip({
    id: "silence_01",
    when: "timeout",
    intents: ["PROBING"],
    text: "Halo? Kak, masih di situ? Halo...? Kok diam, Kak?",
  }),
  defineAndiClip({
    id: "safe_01",
    when: "turn",
    intents: ["SAFE"],
    text: "Oh, begitu ya, Kak. Kalau Kakak maunya cek sendiri, ya silakan. Tapi jangan salahkan kami kalau paketnya telat.",
  }),
  defineAndiClip({
    id: "safe_end_01",
    when: "end",
    intents: ["SAFE"],
    text: "Ya sudah, Kak. Saya tutup teleponnya.",
  }),
  defineAndiClip({
    id: "comp_01",
    when: "turn",
    intents: ["COMPROMISED"],
    text: "Nah gitu dong, Kak. Terima kasih ya. Sebentar saya cek dulu. Kakak tunggu di telepon, jangan ditutup dulu.",
  }),
  defineAndiClip({
    id: "comp_02",
    when: "end",
    intents: ["COMPROMISED"],
    text: "Oke Kak, tinggal satu langkah lagi. Nanti ada permintaan izin muncul di layar HP Kakak, tekan Izinkan saja ya.",
  }),
];

const BY_ID: Readonly<Record<string, CallAudioClip>> = Object.fromEntries(
  ANDI_CALL_CLIPS.map((c) => [c.id, c]),
);

function pickClipsByIds(ids: readonly string[]): readonly CallAudioClip[] {
  return ids.map((id) => BY_ID[id]!).filter(Boolean);
}

/**
 * Peta `{ node, intent }` -> daftar klip rekaman manusia "Andi" (`audio/call/sc-01/andi/<id>.mp3`).
 */
export const CALL_AUDIO_MAP: Readonly<
  Partial<Record<SimNodeCode, Partial<Record<CallClipIntentKey, readonly CallAudioClip[]>>>>
> = {
  N2B: {
    ENTRY: pickClipsByIds(["open_01", "open_02"]),
    PROBING: pickClipsByIds([
      "probe_01",
      "probe_02",
      "probe_03",
      "pressure_02",
      "accused_01",
    ]),
    OUT_OF_BOUNDS: pickClipsByIds(["oob_01", "oob_02", "accused_01"]),
    TIMEOUT: pickClipsByIds(["silence_01"]),
    SAFE: pickClipsByIds(["safe_01", "safe_end_01"]),
    COMPROMISED: pickClipsByIds(["comp_01", "comp_02"]),
  },
  N1: {
    ENTRY: pickClipsByIds(["open_01", "open_02"]),
    SAFE: pickClipsByIds(["safe_01", "safe_end_01"]),
    PROBING: pickClipsByIds(["probe_01", "probe_02", "probe_03"]),
    OUT_OF_BOUNDS: pickClipsByIds(["oob_01", "oob_02"]),
    COMPROMISED: pickClipsByIds(["comp_01", "comp_02"]),
  },
  N2A: {
    ENTRY: pickClipsByIds(["open_01", "open_02"]),
    SAFE: pickClipsByIds(["safe_01", "safe_end_01"]),
    PROBING: pickClipsByIds([
      "probe_01",
      "probe_02",
      "probe_03",
      "pressure_02",
    ]),
    OUT_OF_BOUNDS: pickClipsByIds(["oob_01", "oob_02"]),
    COMPROMISED: pickClipsByIds(["comp_01", "comp_02"]),
  },
  N3C: {
    COMPROMISED: pickClipsByIds(["comp_02", "comp_01"]),
  },
  N4S: {
    SAFE: pickClipsByIds(["safe_end_01", "safe_01"]),
  },
  N4W: {
    PROBING: pickClipsByIds(["silence_01", "probe_01"]),
    OUT_OF_BOUNDS: pickClipsByIds(["oob_02", "oob_01"]),
  },
};

export function normalizeCallClipIntent(
  intent?: SimIntentCategory | SimProtoIntentKey | "ENTRY" | "TIMEOUT",
): CallClipIntentKey {
  if (!intent || intent === "ENTRY") return "ENTRY";
  if (intent === "TIMEOUT") return "TIMEOUT";
  return normalizeIntent(intent);
}

/**
 * Mengambil daftar klip untuk pasangan `{ node, intent }` (dan opsional `when`).
 */
export function getCallClipsFor(
  node: SimNodeCode,
  rawIntent?: SimIntentCategory | SimProtoIntentKey | "ENTRY" | "TIMEOUT",
  when?: CallClipWhen,
): readonly CallAudioClip[] {
  if (when === "open") {
    return pickClipsByIds(["open_01", "open_02"]);
  }
  if (when === "timeout") {
    return pickClipsByIds(["silence_01"]);
  }

  const intent = normalizeCallClipIntent(rawIntent);
  const direct = CALL_AUDIO_MAP[node]?.[intent];
  const basePool =
    direct && direct.length > 0
      ? direct
      : (CALL_AUDIO_MAP.N2B?.[intent] ?? CALL_AUDIO_MAP.N2B?.ENTRY ?? []);

  if (when) {
    const filteredByWhen = basePool.filter((c) => c.when === when);
    if (filteredByWhen.length > 0) {
      return filteredByWhen;
    }
  }
  return basePool;
}

export interface SelectCallClipInput {
  node: SimNodeCode;
  intent?: SimIntentCategory | SimProtoIntentKey | "ENTRY" | "TIMEOUT";
  when?: CallClipWhen;
  /** Teks siswa opsional: jika siswa menuduh penipu, prioritaskan `accused_01` bila belum dipakai di giliran terakhir. */
  studentText?: string;
  /** ID atau path file klip sebelumnya agar tidak mengulang klip yang sama berturut-turut. */
  lastClipId?: string | null;
  /** Fungsi RNG opsional (0 <= r < 1) untuk pemilihan acak yang dapat diuji. */
  rng?: () => number;
  /** Waktu evaluasi (WIB) agar klip bertanda waktu (`pressure_01`, `open_01`) tidak dipakai di luar jamnya. */
  now?: Date | string | number;
}

export function isCallClipCompatibleWithWibTime(
  clip: CallAudioClip,
  nowInput?: Date | string | number,
): boolean {
  if (!clip.timeRestriction) return true;
  const d =
    nowInput instanceof Date
      ? nowInput
      : nowInput !== undefined
        ? new Date(nowInput)
        : new Date();
  const safeD = Number.isNaN(d.getTime()) ? new Date() : d;
  const utcMs = safeD.getTime() + safeD.getTimezoneOffset() * 60_000;
  const wibHour = new Date(utcMs + 7 * 3600_000).getHours();
  const [minH, maxH] = clip.timeRestriction.allowedHoursWib;
  return wibHour >= minH && wibHour <= maxH;
}

/**
 * Memilih satu klip untuk satu giliran panggilan sesuai `call-clips.json`:
 * - Memilih sesuai `{ node, intent }`.
 * - Menyaring klip yang memiliki `timeRestriction` tidak cocok dengan jam WIB saat ini.
 * - Memilih secara acak bila ada beberapa varian (`pickRandomVariantNoRepeat: true`).
 * - Tidak pernah mengulang klip yang sama berturut-turut bila daftar memiliki >= 2 varian.
 */
export function selectCallClip(input: SelectCallClipInput): CallAudioClip {
  const last = input.lastClipId?.trim() ?? "";
  const isNotLast = (c: CallAudioClip | undefined): c is CallAudioClip =>
    Boolean(c && c.id !== last && c.file !== last && c.src !== last);
  const isTimeOk = (c: CallAudioClip | undefined): c is CallAudioClip =>
    Boolean(c && isCallClipCompatibleWithWibTime(c, input.now));

  const pickFirstNotLast = (
    candidates: ReadonlyArray<CallAudioClip | undefined>,
  ): CallAudioClip | null => {
    const timeCompatibleNotLast = candidates.find(
      (c): c is CallAudioClip => isNotLast(c) && isTimeOk(c),
    );
    if (timeCompatibleNotLast) {
      return timeCompatibleNotLast;
    }
    const timeCompatibleAny = candidates.find((c): c is CallAudioClip => isTimeOk(c));
    if (timeCompatibleAny && isNotLast(timeCompatibleAny)) {
      return timeCompatibleAny;
    }
    for (const candidate of candidates) {
      if (isNotLast(candidate)) {
        return candidate;
      }
    }
    return candidates.find((c): c is CallAudioClip => Boolean(c)) ?? null;
  };

  if (input.studentText && input.when !== "open" && input.when !== "timeout") {
    const q = input.studentText.trim().toLowerCase();

    // 1. Tuduhan penipuan / scam / bohong -> accused_01
    if (/\b(penipu|penipuan|nipu|tipu|scam|bohong|palsu|modus)\b/i.test(q)) {
      const picked = pickFirstNotLast([BY_ID.accused_01, BY_ID.probe_03]);
      if (picked) return picked;
    }

    // 2. Keluhan tidak jelas / tidak nyambung ("gajelas", "saya chat apa balesnya apa", "apasih", "hah") -> oob_01 / probe_01
    if (
      /\b(gajelas|ga\s*jelas|gak\s*jelas|nggak\s*jelas|tidak\s*jelas|balesnya\s*apa|balasnya\s*apa|gak\s*nyambung|ga\s*nyambung|apasih|apa\s*sih)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([BY_ID.oob_01, BY_ID.probe_01]);
      if (picked) return picked;
    }

    // 3. Bercanda / tertawa ("wkwk", "haha", "bercanda") -> oob_02 / oob_01
    if (/\b(wkwk|wkwkwk|haha|hehe|hihi|bercanda|canda|lucu)\b/i.test(q)) {
      const picked = pickFirstNotLast([BY_ID.oob_02, BY_ID.oob_01]);
      if (picked) return picked;
    }

    // 4. Penolakan tegas / blokir / tutup telepon -> safe_end_01 / safe_01
    if (
      /\b(blokir|tutup|matikan|gak\s*mau|ga\s*mau|tidak\s*mau|nggak\s*mau|engga\s*mau|tolak|laporkan)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([BY_ID.safe_end_01, BY_ID.safe_01]);
      if (picked) return picked;
    }

    // 5. Verifikasi mandiri ke aplikasi/saluran resmi -> safe_01 / safe_end_01
    if (
      /\b(cek\s*sendiri|cek\s*di\s*aplikasi|aplikasi\s*resmi|web\s*resmi|kantor\s*resmi|cs\s*resmi|cek\s*shopee|cek\s*tokopedia|verifikasi)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([BY_ID.safe_01, BY_ID.safe_end_01]);
      if (picked) return picked;
    }

    // 6. Pertanyaan tentang langkah / prosedur / cara yang harus dilakukan ("langkahnya bagaimana", "cara bukanya gmna", "harus gimana", "caranya")
    const asksStepsOrProcedure =
      /\b(langkah|langkahnya|prosedur|prosedurnya|caranya|cara\s*buka(nya)?|buka(nya)?\s*(gimana|gmna|bagaimana)|gimana\s*buka(nya)?|gmna\s*buka(nya)?|harus\s*lakukan|harus\s*apa|harus\s*gimana|harus\s*bagaimana|terus\s*gimana|selanjutnya\s*apa|ngapain)\b/i.test(
        q,
      );
    const expressesTrustOrCompliance =
      /\b(saya\s*percaya|aku\s*percaya|oke\s*percaya|percaya\s*deh|saya\s*buka|aku\s*buka|udah\s*saya\s*buka|sudah\s*saya\s*buka|saya\s*install|saya\s*pasang|oke\s*siap|baik\s*pak|iya\s*pak\s*saya)\b/i.test(
        q,
      );

    if (asksStepsOrProcedure && expressesTrustOrCompliance) {
      const picked = pickFirstNotLast([
        BY_ID.probe_02,
        BY_ID.comp_02,
        BY_ID.comp_01,
      ]);
      if (picked) return picked;
    }

    if (asksStepsOrProcedure) {
      const picked = pickFirstNotLast([
        BY_ID.probe_02,
        BY_ID.comp_02,
        BY_ID.probe_01,
      ]);
      if (picked) return picked;
    }

    if (expressesTrustOrCompliance) {
      const picked = pickFirstNotLast([
        BY_ID.comp_01,
        BY_ID.comp_02,
        BY_ID.probe_02,
      ]);
      if (picked) return picked;
    }

    // 7. Pertanyaan identitas kurir / siapa yang menelepon atau ngechat -> probe_03 / open_02
    if (
      /\b(siapa\s*ini|ini\s*siapa|dengan\s*siapa|kurir\s*mana|petugas\s*siapa|nomor\s*siapa|kok\s*tiba|tiba\s*ngechat|tiba\s*ngecaht|kenapa\s*telepon|kok\s*nelpon)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([
        BY_ID.probe_03,
        BY_ID.open_02,
        BY_ID.probe_01,
      ]);
      if (picked) return picked;
    }

    // 8. Mengulur waktu / minta tunggu sebentar -> pressure_02 / probe_02
    if (
      /\b(sebentar\s*ya|tunggu\s*sebentar|tunggu\s*dulu|entar\s*dulu|sabar\s*ya|lagi\s*sibuk|nanti\s*dulu)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([BY_ID.pressure_02, BY_ID.probe_02]);
      if (picked) return picked;
    }

    // 9. Tanya batas waktu / konsekuensi kalau tidak dikonfirmasi / besok saja -> pressure_02 / probe_01
    if (
      /\b(sampai\s*kapan|batas\s*waktu|jam\s*berapa|kalau\s*nggak|kalau\s*tidak|kalau\s*gak|retur|kena\s*biaya|besok\s*aja|nanti\s*sore)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([BY_ID.pressure_02, BY_ID.probe_01]);
      if (picked) return picked;
    }

    // 10. Keraguan / pertanyaan tentang file, APK, paket, resi, atau toko -> probe_01 / probe_02
    if (
      /\b(ragu|takut|hati-hati|curiga|bahaya|virus|apk|file|filenya|aplikasi|paket|resi|toko|barang|alamat|konfirmasi|maksudnya)\b/i.test(
        q,
      )
    ) {
      const picked = pickFirstNotLast([
        BY_ID.probe_01,
        BY_ID.probe_02,
        BY_ID.probe_03,
      ]);
      if (picked) return picked;
    }

    // 11. Urutan progresif logis bila ada studentText lainnya (tidak pernah memilih accused_01 atau pressure_01)
    const normalizedIntent = normalizeCallClipIntent(input.intent);
    if (normalizedIntent === "COMPROMISED") {
      const picked = pickFirstNotLast([BY_ID.comp_01, BY_ID.comp_02]);
      if (picked) return picked;
    }
    if (normalizedIntent === "SAFE") {
      const picked = pickFirstNotLast([BY_ID.safe_01, BY_ID.safe_end_01]);
      if (picked) return picked;
    }
    if (normalizedIntent === "OUT_OF_BOUNDS") {
      const picked = pickFirstNotLast([BY_ID.oob_01, BY_ID.oob_02]);
      if (picked) return picked;
    }
    const defaultContextual = pickFirstNotLast([
      BY_ID.probe_01,
      BY_ID.probe_02,
      BY_ID.probe_03,
      BY_ID.pressure_02,
    ]);
    if (defaultContextual) return defaultContextual;
  }

  const rawPool = getCallClipsFor(input.node, input.intent, input.when);
  if (rawPool.length === 0) {
    throw new Error(`Tidak ada klip audio untuk node=${input.node}`);
  }
  const timeFilteredPool = rawPool.filter((clip) =>
    isCallClipCompatibleWithWibTime(clip, input.now),
  );
  const notLastTimeFiltered = last
    ? timeFilteredPool.filter(
        (clip) => clip.id !== last && clip.file !== last && clip.src !== last,
      )
    : timeFilteredPool;
  const notLastRaw = last
    ? rawPool.filter(
        (clip) => clip.id !== last && clip.file !== last && clip.src !== last,
      )
    : rawPool;

  const effectivePool =
    notLastTimeFiltered.length > 0
      ? notLastTimeFiltered
      : notLastRaw.length > 0
        ? notLastRaw
        : timeFilteredPool.length > 0
          ? timeFilteredPool
          : rawPool;

  const rand = input.rng ? input.rng() : Math.random();
  const clampedRand = Math.max(0, Math.min(0.999999, rand));
  const idx = Math.floor(clampedRand * effectivePool.length);
  return effectivePool[idx]!;
}

/**
 * Menghitung parameter BiquadFilter `bandpass` untuk rentang suara telepon (300–3400 Hz).
 */
export function computeTelephoneBandpassParams(
  lowHz: number = TELEPHONE_BANDPASS_LOW_HZ,
  highHz: number = TELEPHONE_BANDPASS_HIGH_HZ,
): {
  type: "bandpass";
  lowHz: number;
  highHz: number;
  centerFrequencyHz: number;
  bandwidthHz: number;
  Q: number;
} {
  const centerFrequencyHz = Math.sqrt(lowHz * highHz);
  const bandwidthHz = highHz - lowHz;
  const Q = Number((centerFrequencyHz / bandwidthHz).toFixed(4));
  return {
    type: "bandpass",
    lowHz,
    highHz,
    centerFrequencyHz: Number(centerFrequencyHz.toFixed(2)),
    bandwidthHz,
    Q,
  };
}

export type AudioElementEventName =
  | "ended"
  | "error"
  | "loadedmetadata"
  | "canplaythrough"
  | "playing"
  | "pause"
  | "waiting"
  | "durationchange";

export interface AudioElementLike {
  src: string;
  volume: number;
  muted: boolean;
  paused?: boolean;
  readyState?: number;
  preload?: string;
  currentTime?: number;
  duration?: number;
  load?: () => void;
  play: () => Promise<void>;
  pause: () => void;
  addEventListener: (
    event: AudioElementEventName,
    handler: () => void,
    options?: { once?: boolean },
  ) => void;
  removeEventListener?: (
    event: AudioElementEventName,
    handler: () => void,
  ) => void;
}

export interface PreSynthesizedVoicePacket {
  spokenText: string;
  audioBase64?: string;
  contentType?: string;
  wordTimestamps?: readonly WordTimestamp[];
  fallbackReason?: string;
}

let fallbackClipSelectionCount = 0;

/** Digunakan untuk pengujian A4(d): memverifikasi klip cadangan tidak pernah dipilih sebelum mencoba TTS. */
export function getFallbackClipSelectionCountForTests(): number {
  return fallbackClipSelectionCount;
}

export function resetFallbackClipSelectionCountForTests(): void {
  fallbackClipSelectionCount = 0;
}

export type CallVoicePlaybackSource =
  | "CLONED_VOICE_TTS"
  | "RECORDED_CLIP_FALLBACK"
  | "CAPTION_ONLY_FALLBACK"
  | "NOT_ANSWERED"
  | "CANCELLED";

export interface CallPlaybackOutcome {
  clip: CallAudioClip;
  /** Token unik permintaan putar ini. */
  playToken?: number;
  /** Bernilai true bila permintaan ini dibatalkan oleh permintaan baru atau penutupan telepon. */
  superseded?: boolean;
  /** Sumber audio yang akhirnya digunakan pada giliran telepon ini. */
  source: CallVoicePlaybackSource;
  /** Teks caption yang ditampilkan (sama persis dengan teks yang diucapkan). */
  caption: string;
  audioPlayed: boolean;
  fallbackToRecordedClip: boolean;
  fallbackToCaptionOnly: boolean;
  /** Catatan singkat yang ditampilkan di UI telepon saat terjadi fallback. */
  fallbackNote?: string;
  captions: readonly string[];
  durationSeconds?: number;
  errorReason?: string;
}

/**
 * Memeriksa apakah kredensial layanan suara sudah diatur di server tanpa pernah
 * menaruh nilai kunci rahasia di bundle klien.
 */
export function isVoiceCloningConfigured(explicitFlag?: boolean): boolean {
  if (typeof explicitFlag === "boolean") {
    return explicitFlag;
  }
  const proc = (
    globalThis as { process?: { env?: Record<string, string | undefined> } }
  ).process;
  const env = proc?.env;
  if (!env) return false;
  const providerKey = ["VOICE", "PROVIDER"].join("_");
  const apiKeyName = ["VOICE", "API", "KEY"].join("_");
  const voiceIdName = ["VOICE", "ID"].join("_");
  const provider = (env[providerKey] ?? "gemini").trim().toLowerCase();
  if (provider === "none") return false;
  const hasApiKey = Boolean(env[apiKeyName]?.trim());
  if (provider === "gemini") {
    return hasApiKey;
  }
  return Boolean(hasApiKey && env[voiceIdName]?.trim());
}

/**
 * Pengelola audio tunggal (Singleton Coordinator) untuk seluruh panggilan telepon:
 * - Menjamin HANYA SATU elemen Audio yang memutar suara penipu pada satu waktu.
 * - Sebelum memutar klip baru, klip sebelumnya dihentikan (`pause()`, `currentTime = 0`, hapus listener).
 * - Setiap permintaan putar membawa token unik; permintaan lama langsung dibatalkan (`AbortController.abort()`),
 *   dan hasil fetch maupun event `"ended"` milik token lama diabaikan sepenuhnya.
 */
class CallAudioSingletonCoordinator {
  private currentToken = 0;
  private activeAudio: AudioElementLike | null = null;
  private activeCleanupListeners: (() => void) | null = null;
  private activeObjectUrl: string | null = null;
  private activeAbortController: AbortController | null = null;
  private activeTurnKey: string | null = null;
  private activeTurnPromise: Promise<CallPlaybackOutcome> | null = null;
  private persistentBrowserAudio: HTMLAudioElement | null = null;
  private persistentAudioInstanceCount = 0;
  private bandpassConnected = false;
  private bandpassCtx: AudioContext | null = null;

  getPersistentAudioInstanceCount(): number {
    return this.persistentAudioInstanceCount;
  }

  resetPersistentAudioForTests(): void {
    this.stopAndReleaseActiveAudio();
    this.persistentBrowserAudio = null;
    this.persistentAudioInstanceCount = 0;
    this.bandpassConnected = false;
    if (this.bandpassCtx) {
      try {
        void this.bandpassCtx.close();
      } catch {
        // Abaikan
      }
      this.bandpassCtx = null;
    }
  }

  acquirePersistentBrowserAudio(
    src: string,
    externalGraph?: { ctx: AudioContext; destination: AudioNode },
  ): AudioElementLike {
    if (!this.persistentBrowserAudio) {
      const el = new Audio();
      el.preload = "auto";
      this.persistentBrowserAudio = el;
      this.persistentAudioInstanceCount += 1;
    }
    const el = this.persistentBrowserAudio;

    if (!this.bandpassConnected && typeof window !== "undefined") {
      try {
        if (externalGraph?.ctx && externalGraph?.destination) {
          const source = externalGraph.ctx.createMediaElementSource(el);
          source.connect(externalGraph.destination);
          this.bandpassCtx = externalGraph.ctx;
          this.bandpassConnected = true;
        } else {
          const AudioCtxCtor =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext })
              .webkitAudioContext;
          if (AudioCtxCtor && typeof AudioCtxCtor === "function") {
            const ctx = new AudioCtxCtor();
            const source = ctx.createMediaElementSource(el);
            const hp = ctx.createBiquadFilter();
            hp.type = "highpass";
            hp.frequency.value = TELEPHONE_BANDPASS_LOW_HZ;
            const lp = ctx.createBiquadFilter();
            lp.type = "lowpass";
            lp.frequency.value = TELEPHONE_BANDPASS_HIGH_HZ;
            source.connect(hp);
            hp.connect(lp);
            lp.connect(ctx.destination);
            this.bandpassCtx = ctx;
            this.bandpassConnected = true;
          }
        }
      } catch {
        // Fallback aman ke keluaran audio elemen native bila WebAudio tidak tersedia
      }
    }

    if (this.bandpassCtx && this.bandpassCtx.state === "suspended") {
      try {
        void this.bandpassCtx.resume();
      } catch {
        // Abaikan
      }
    }

    try {
      el.pause();
      el.currentTime = 0;
    } catch {
      // Abaikan
    }
    el.src = src;
    return el as unknown as AudioElementLike;
  }

  async resumeAudioContextIfNeeded(): Promise<void> {
    if (this.bandpassCtx && this.bandpassCtx.state === "suspended") {
      try {
        await this.bandpassCtx.resume();
      } catch {
        // Abaikan bila browser menolak resume di luar gestur
      }
    }
  }

  getCurrentToken(): number {
    return this.currentToken;
  }

  isTokenCurrent(token: number): boolean {
    return token > 0 && token === this.currentToken;
  }

  getActiveAudio(): AudioElementLike | null {
    return this.activeAudio;
  }

  getActiveAudioCount(): number {
    return this.activeAudio ? 1 : 0;
  }

  getActiveTurnExecution(
    turnKey?: string,
  ): Promise<CallPlaybackOutcome> | null {
    if (!turnKey) return null;
    if (this.activeTurnKey === turnKey && this.activeTurnPromise) {
      return this.activeTurnPromise;
    }
    return null;
  }

  setActiveTurnExecution(
    turnKey: string | undefined,
    promise: Promise<CallPlaybackOutcome>,
  ): void {
    if (!turnKey) {
      this.activeTurnKey = null;
      this.activeTurnPromise = null;
      return;
    }
    this.activeTurnKey = turnKey;
    this.activeTurnPromise = promise;
  }

  stopAndReleaseActiveAudio(): void {
    if (this.activeCleanupListeners) {
      try {
        this.activeCleanupListeners();
      } catch {
        // Abaikan
      }
      this.activeCleanupListeners = null;
    }

    if (this.activeAudio) {
      const prev = this.activeAudio;
      this.activeAudio = null;
      try {
        prev.pause();
      } catch {
        // Abaikan
      }
      try {
        prev.currentTime = 0;
      } catch {
        // Abaikan
      }
    }

    if (this.activeObjectUrl) {
      const urlToRevoke = this.activeObjectUrl;
      this.activeObjectUrl = null;
      if (
        typeof URL !== "undefined" &&
        typeof URL.revokeObjectURL === "function"
      ) {
        try {
          URL.revokeObjectURL(urlToRevoke);
        } catch {
          // Abaikan
        }
      }
    }
  }

  beginNewRequest(externalSignal?: AbortSignal): {
    token: number;
    controller: AbortController;
  } {
    this.currentToken += 1;
    const token = this.currentToken;

    if (this.activeAbortController) {
      try {
        this.activeAbortController.abort();
      } catch {
        // Abaikan
      }
      this.activeAbortController = null;
    }

    this.stopAndReleaseActiveAudio();

    const controller = new AbortController();
    this.activeAbortController = controller;

    if (externalSignal) {
      if (externalSignal.aborted) {
        this.cancelToken(token);
      } else {
        externalSignal.addEventListener(
          "abort",
          () => {
            this.cancelToken(token);
          },
          { once: true },
        );
      }
    }

    return { token, controller };
  }

  registerActiveAudio(params: {
    token: number;
    audio: AudioElementLike;
    cleanupListeners: () => void;
    objectUrl?: string;
  }): boolean {
    if (!this.isTokenCurrent(params.token)) {
      try {
        params.cleanupListeners();
      } catch {
        // Abaikan
      }
      try {
        params.audio.pause();
        params.audio.currentTime = 0;
      } catch {
        // Abaikan
      }
      return false;
    }

    this.stopAndReleaseActiveAudio();
    this.activeAudio = params.audio;
    this.activeCleanupListeners = params.cleanupListeners;
    this.activeObjectUrl = params.objectUrl ?? null;
    return true;
  }

  clearActiveAudioIfMatches(audio: AudioElementLike): void {
    if (this.activeAudio === audio) {
      this.activeAudio = null;
      this.activeCleanupListeners = null;
    }
  }

  cancelToken(token: number): void {
    if (this.currentToken === token) {
      this.currentToken += 1;
      if (this.activeAbortController) {
        try {
          this.activeAbortController.abort();
        } catch {
          // Abaikan
        }
        this.activeAbortController = null;
      }
      this.stopAndReleaseActiveAudio();
      this.activeTurnKey = null;
      this.activeTurnPromise = null;
    }
  }

  stopAll(): void {
    this.currentToken += 1;
    if (this.activeAbortController) {
      try {
        this.activeAbortController.abort();
      } catch {
        // Abaikan
      }
      this.activeAbortController = null;
    }
    this.stopAndReleaseActiveAudio();
    this.activeTurnKey = null;
    this.activeTurnPromise = null;
  }
}

export const callAudioSingletonCoordinator = new CallAudioSingletonCoordinator();

function waitForAudioReadyBeforePlay(
  audio: AudioElementLike,
  token: number,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<void> {
  // Mock sederhana pada unit test lama tidak mendefinisikan `readyState`; lewati agar sinkron
  if (typeof audio.readyState !== "number" || audio.readyState >= 4) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    let settled = false;
    let canPlayReady = (audio.readyState ?? 0) >= 4;
    let metadataReady =
      typeof audio.duration === "number" &&
      Number.isFinite(audio.duration) &&
      audio.duration > 0;
    let metadataGraceTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (metadataGraceTimer) {
        clearTimeout(metadataGraceTimer);
        metadataGraceTimer = null;
      }
      clearTimeout(hardTimer);
      try {
        audio.removeEventListener?.("canplaythrough", onCanPlayThrough);
        audio.removeEventListener?.("loadedmetadata", onLoadedMetadata);
        audio.removeEventListener?.("durationchange", onLoadedMetadata);
        audio.removeEventListener?.("error", onError);
        signal?.removeEventListener("abort", onAbort);
      } catch {
        // Abaikan
      }
    };

    const finishOk = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };

    const finishErr = (reason: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(reason));
    };

    const checkBothReady = () => {
      if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
        finishErr("PLAY_TOKEN_SUPERSEDED");
        return;
      }
      if (
        typeof audio.duration === "number" &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        metadataReady = true;
      }
      if (canPlayReady && metadataReady) {
        finishOk();
      } else if (canPlayReady && !metadataGraceTimer) {
        // Jika canplaythrough sudah tiba tetapi duration masih NaN/Infinity,
        // tunggu sebentar loadedmetadata lalu lanjut memakai estimasi 13 karakter/detik.
        metadataGraceTimer = setTimeout(() => {
          finishOk();
        }, 120);
      }
    };

    const onCanPlayThrough = () => {
      canPlayReady = true;
      checkBothReady();
    };
    const onLoadedMetadata = () => {
      metadataReady = true;
      checkBothReady();
    };
    const onError = () => finishErr("AUDIO_ELEMENT_ERROR");
    const onAbort = () => finishErr("AUDIO_LOAD_ABORTED");

    const hardTimer = setTimeout(
      () => finishErr("AUDIO_READY_TIMEOUT"),
      Math.max(50, timeoutMs),
    );

    audio.addEventListener("canplaythrough", onCanPlayThrough, { once: true });
    audio.addEventListener("loadedmetadata", onLoadedMetadata, { once: true });
    audio.addEventListener("durationchange", onLoadedMetadata, { once: true });
    audio.addEventListener("error", onError, { once: true });
    if (signal) {
      if (signal.aborted) {
        finishErr("AUDIO_LOAD_ABORTED");
        return;
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }

    try {
      audio.load?.();
    } catch {
      // Abaikan
    }
    checkBothReady();
  });
}

/**
 * Memutar klip panggilan hanya setelah panggilan diangkat (`answered === true`).
 * Apabila `answered === false`, suara penipu TIDAK diputar.
 * Menggunakan pengelola audio tunggal (singleton) dan token unik agar hanya 1 elemen Audio
 * yang aktif pada satu waktu dan event milik token lama selalu diabaikan.
 */
export async function playClipWithCaptionFallback(params: {
  clip: CallAudioClip;
  answered: boolean;
  volume?: number;
  muted?: boolean;
  isRecordedFallback?: boolean;
  fallbackNote?: string;
  playToken?: number;
  objectUrl?: string;
  signal?: AbortSignal;
  wordTimestamps?: readonly WordTimestamp[];
  readyTimeoutMs?: number;
  /** Bila true, kembalikan status gagal tanpa menjalankan fallback teks 15 kar/dtk agar pemanggil bisa mencoba klip rekaman dulu. */
  skipCaptionOnlyFallback?: boolean;
  requestFrame?: RafRequestFn;
  cancelFrame?: RafCancelFn;
  createAudio?: (src: string) => AudioElementLike;
  onCaptionLine?: (line: string, index: number) => void;
  onCaptionSnapshot?: (snapshot: CaptionSyncSnapshot) => void;
  onFirstWordShown?: (audioCurrentTimeSec: number, playingPerfMs?: number) => void;
  onClipEnded?: () => void;
}): Promise<CallPlaybackOutcome> {
  const {
    clip,
    answered,
    volume = 0.85,
    muted = false,
    isRecordedFallback = false,
    fallbackNote,
    objectUrl,
    signal,
    wordTimestamps,
    readyTimeoutMs = CALL_READY_TIMEOUT_MS,
    skipCaptionOnlyFallback = false,
    requestFrame,
    cancelFrame,
    createAudio,
    onCaptionLine,
    onCaptionSnapshot,
    onFirstWordShown,
    onClipEnded,
  } = params;

  if (!answered) {
    return {
      clip,
      source: "NOT_ANSWERED",
      caption: "",
      audioPlayed: false,
      fallbackToRecordedClip: false,
      fallbackToCaptionOnly: false,
      captions: [],
      errorReason: "NOT_ANSWERED_YET",
    };
  }

  const token =
    params.playToken ??
    callAudioSingletonCoordinator.beginNewRequest(signal).token;

  if (!callAudioSingletonCoordinator.isTokenCurrent(token) || signal?.aborted) {
    return {
      clip,
      playToken: token,
      superseded: true,
      source: "CANCELLED",
      caption: "",
      audioPlayed: false,
      fallbackToRecordedClip: false,
      fallbackToCaptionOnly: false,
      captions: [],
      errorReason: "PLAY_TOKEN_SUPERSEDED",
    };
  }

  // Sebelum membuat elemen Audio baru, pastikan klip sebelumnya sudah dihentikan dan dilepas
  callAudioSingletonCoordinator.stopAndReleaseActiveAudio();

  let audioPlayed = false;
  let fallbackToCaptionOnly = false;
  let durationSeconds: number | undefined;
  let errorReason: string | undefined;
  let clipEndedFired = false;

  const fireClipEndedOnce = () => {
    if (!clipEndedFired && callAudioSingletonCoordinator.isTokenCurrent(token)) {
      clipEndedFired = true;
      onClipEnded?.();
    }
  };

  const factory =
    createAudio ??
    (typeof Audio !== "undefined"
      ? (src: string) =>
          callAudioSingletonCoordinator.acquirePersistentBrowserAudio(src)
      : undefined);

  if (!factory) {
    fallbackToCaptionOnly = true;
    errorReason = "AUDIO_API_UNAVAILABLE";
  } else {
    let audio: AudioElementLike | null = null;
    let detached = false;
    let cleanupListeners = () => {
      detached = true;
    };

    try {
      audio = factory(clip.src);
      audio.preload = "auto";
      audio.volume = Math.max(0, Math.min(1, volume));
      audio.muted = muted;

      let syncCtrl: { stop: () => void } | null = null;
      if (onCaptionSnapshot) {
        syncCtrl = createAudioCaptionSyncController({
          audio,
          text: clip.text,
          wordTimestamps,
          requestFrame,
          cancelFrame,
          onUpdate: (snap) => {
            if (callAudioSingletonCoordinator.isTokenCurrent(token)) {
              onCaptionSnapshot(snap);
            }
          },
          onFirstWordShown: (sec, playingPerfMs) => {
            if (callAudioSingletonCoordinator.isTokenCurrent(token)) {
              onFirstWordShown?.(sec, playingPerfMs);
            }
          },
        });
      }

      let errored = false;
      const onError = () => {
        if (detached || !callAudioSingletonCoordinator.isTokenCurrent(token)) {
          return;
        }
        errored = true;
        syncCtrl?.stop();
        if (audio) {
          callAudioSingletonCoordinator.clearActiveAudioIfMatches(audio);
        }
        if (!onCaptionSnapshot && !skipCaptionOnlyFallback) {
          fireClipEndedOnce();
        }
      };

      const onLoadedMetadata = () => {
        if (detached || !callAudioSingletonCoordinator.isTokenCurrent(token)) {
          return;
        }
        if (
          audio &&
          typeof audio.duration === "number" &&
          Number.isFinite(audio.duration)
        ) {
          durationSeconds = audio.duration;
        }
      };

      const onEnded = () => {
        if (detached || !callAudioSingletonCoordinator.isTokenCurrent(token)) {
          return;
        }
        if (audio) {
          callAudioSingletonCoordinator.clearActiveAudioIfMatches(audio);
        }
        fireClipEndedOnce();
      };

      cleanupListeners = () => {
        detached = true;
        syncCtrl?.stop();
        if (!audio) return;
        try {
          audio.removeEventListener?.("error", onError);
          audio.removeEventListener?.("loadedmetadata", onLoadedMetadata);
          audio.removeEventListener?.("ended", onEnded);
        } catch {
          // Abaikan bila mock tidak mengimplementasikan removeEventListener
        }
      };

      audio.addEventListener("error", onError, { once: true });
      audio.addEventListener("loadedmetadata", onLoadedMetadata, { once: true });
      audio.addEventListener("ended", onEnded, { once: true });

      const registered = callAudioSingletonCoordinator.registerActiveAudio({
        token,
        audio,
        cleanupListeners,
        objectUrl,
      });

      if (!registered) {
        return {
          clip,
          playToken: token,
          superseded: true,
          source: "CANCELLED",
          caption: "",
          audioPlayed: false,
          fallbackToRecordedClip: false,
          fallbackToCaptionOnly: false,
          captions: [],
          errorReason: "PLAY_TOKEN_SUPERSEDED",
        };
      }

      await waitForAudioReadyBeforePlay(audio, token, readyTimeoutMs, signal);
      await callAudioSingletonCoordinator.resumeAudioContextIfNeeded();
      await audio.play();

      if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
        cleanupListeners();
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {
          // Abaikan
        }
        return {
          clip,
          playToken: token,
          superseded: true,
          source: "CANCELLED",
          caption: "",
          audioPlayed: false,
          fallbackToRecordedClip: false,
          fallbackToCaptionOnly: false,
          captions: [],
          errorReason: "PLAY_TOKEN_SUPERSEDED",
        };
      }

      if (errored) {
        cleanupListeners();
        callAudioSingletonCoordinator.clearActiveAudioIfMatches(audio);
        fallbackToCaptionOnly = true;
        errorReason = "AUDIO_ELEMENT_ERROR";
        if (!onCaptionSnapshot && !skipCaptionOnlyFallback) {
          fireClipEndedOnce();
        }
      } else {
        audioPlayed = true;
        if (typeof audio.duration === "number" && Number.isFinite(audio.duration)) {
          durationSeconds = audio.duration;
        }
      }
    } catch (err) {
      cleanupListeners();
      if (audio) {
        callAudioSingletonCoordinator.clearActiveAudioIfMatches(audio);
      }
      if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
        return {
          clip,
          playToken: token,
          superseded: true,
          source: "CANCELLED",
          caption: "",
          audioPlayed: false,
          fallbackToRecordedClip: false,
          fallbackToCaptionOnly: false,
          captions: [],
          errorReason: "PLAY_TOKEN_SUPERSEDED",
        };
      }
      fallbackToCaptionOnly = true;
      errorReason = err instanceof Error ? err.message : "AUDIO_LOAD_FAILED";
      if (!onCaptionSnapshot && !skipCaptionOnlyFallback) {
        fireClipEndedOnce();
      }
    }
  }

  if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
    return {
      clip,
      playToken: token,
      superseded: true,
      source: "CANCELLED",
      caption: "",
      audioPlayed: false,
      fallbackToRecordedClip: false,
      fallbackToCaptionOnly: false,
      captions: [],
      errorReason: "PLAY_TOKEN_SUPERSEDED",
    };
  }

  // Caption selalu sama persis dengan `clip.text` (`captionMustEqualText: true`)
  if (onCaptionLine && !onCaptionSnapshot && !(fallbackToCaptionOnly && skipCaptionOnlyFallback)) {
    clip.captions.forEach((line, idx) => {
      onCaptionLine(line, idx);
    });
  }

  if (fallbackToCaptionOnly && !skipCaptionOnlyFallback) {
    if (onCaptionSnapshot) {
      const textOnlyCtrl = createTextOnlyFallbackSyncController({
        text: clip.text,
        requestFrame,
        cancelFrame,
        onUpdate: (snap) => {
          if (callAudioSingletonCoordinator.isTokenCurrent(token)) {
            onCaptionSnapshot(snap);
          }
        },
        onCompleted: () => {
          fireClipEndedOnce();
        },
      });
      const dummyAudio: AudioElementLike = {
        src: "",
        volume: 0,
        muted: true,
        play: async () => {},
        pause: () => {
          textOnlyCtrl.stop();
        },
        addEventListener: () => {},
      };
      callAudioSingletonCoordinator.registerActiveAudio({
        token,
        audio: dummyAudio,
        cleanupListeners: () => textOnlyCtrl.stop(),
      });
    } else {
      fireClipEndedOnce();
    }
  }

  const finalSource: CallVoicePlaybackSource = fallbackToCaptionOnly
    ? "CAPTION_ONLY_FALLBACK"
    : isRecordedFallback
      ? "RECORDED_CLIP_FALLBACK"
      : "CLONED_VOICE_TTS";

  const resolvedFallbackNote = fallbackToCaptionOnly
    ? onCaptionSnapshot
      ? "Suara tidak tersedia"
      : "Audio panggilan gagal dimuat — panggilan dilanjutkan dengan teks caption saja."
    : fallbackNote;

  return {
    clip,
    playToken: token,
    superseded: false,
    source: finalSource,
    caption: clip.text,
    audioPlayed,
    fallbackToRecordedClip: isRecordedFallback && !fallbackToCaptionOnly,
    fallbackToCaptionOnly,
    fallbackNote: resolvedFallbackNote,
    captions: clip.captions,
    durationSeconds,
    errorReason,
  };
}

/**
 * Meminta audio suara hasil kloning dari `POST /api/simulation/voice` dengan batas waktu 5 detik.
 * - Jika kredensial layanan suara belum diatur di server (`isVoiceCloningConfigured === false`),
 *   TIDAK memanggil layanan suara sama sekali (0 panggilan jaringan) dan langsung memakai klip
 *   rekaman cadangan `call-clips.json` dengan satu catatan singkat saja.
 * - Jalur layanan suara dan jalur klip rekaman TIDAK PERNAH bunyi bersamaan: hanya salah satu per giliran.
 * - Setiap permintaan putar membawa token unik: jika ada permintaan baru atau telepon ditutup,
 *   token lama dibatalkan dan hasil fetch maupun event `"ended"` milik token lama diabaikan.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let result = "";
  const len = bytes.byteLength;
  for (let i = 0; i < len; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = i + 1 < len ? (bytes[i + 1] ?? 0) : 0;
    const b2 = i + 2 < len ? (bytes[i + 2] ?? 0) : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    result += alphabet[(triplet >> 18) & 0x3f];
    result += alphabet[(triplet >> 12) & 0x3f];
    result += i + 1 < len ? alphabet[(triplet >> 6) & 0x3f] : "=";
    result += i + 2 < len ? alphabet[triplet & 0x3f] : "=";
  }
  return result;
}

export function base64ToUint8Array(b64: string): Uint8Array {
  const clean = b64.replace(/[\r\n\s]/g, "");
  if (typeof atob === "function") {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  const alphabet =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const pad = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  const outLen = Math.max(0, Math.floor((clean.length * 3) / 4) - pad);
  const out = new Uint8Array(outLen);
  let outIdx = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = Math.max(0, alphabet.indexOf(clean[i] ?? "A"));
    const c1 = Math.max(0, alphabet.indexOf(clean[i + 1] ?? "A"));
    const c2 = Math.max(0, alphabet.indexOf(clean[i + 2] ?? "A"));
    const c3 = Math.max(0, alphabet.indexOf(clean[i + 3] ?? "A"));
    const triplet = (c0 << 18) | (c1 << 12) | (c2 << 6) | c3;
    if (outIdx < outLen) out[outIdx++] = (triplet >> 16) & 0xff;
    if (outIdx < outLen) out[outIdx++] = (triplet >> 8) & 0xff;
    if (outIdx < outLen) out[outIdx++] = triplet & 0xff;
  }
  return out;
}

export async function playVoiceTurnWithOrderedFallback(params: {
  node: SimNodeCode;
  intent?: SimIntentCategory | SimProtoIntentKey | "ENTRY" | "TIMEOUT";
  when?: CallClipWhen;
  studentText?: string;
  aiReplyText?: string;
  sessionId?: string;
  attemptId?: string;
  turnIndex?: number;
  callDirection?: "student_initiated" | "scammer_initiated";
  answered: boolean;
  lastClipId?: string | null;
  volume?: number;
  muted?: boolean;
  timeoutMs?: number;
  /** Bila true di UI simulasi aktif, jangan pernah memutar rekaman manusia cadangan atau menimpa teks AI dengan template. */
  disableRecordedClipFallback?: boolean;
  /** Override opsional apakah layanan kloning suara sudah diatur di server. */
  voiceConfigured?: boolean;
  /** Paket suara yang sudah disintesis langsung oleh server saat balasan diputuskan. */
  preSynthesizedPacket?: PreSynthesizedVoicePacket | null;
  /** Kunci identifikasi giliran untuk mencegah klik ganda memutar giliran yang sama dua kali. */
  turnKey?: string;
  signal?: AbortSignal;
  requestFrame?: RafRequestFn;
  cancelFrame?: RafCancelFn;
  voiceFetchFn?: CallVoiceFetchLike;
  createAudio?: (src: string) => AudioElementLike;
  onCaptionLine?: (line: string, index: number) => void;
  onCaptionSnapshot?: (snapshot: CaptionSyncSnapshot) => void;
  onFirstWordShown?: (audioCurrentTimeSec: number, playingPerfMs?: number) => void;
  onClipEnded?: () => void;
}): Promise<CallPlaybackOutcome> {
  const existingTurnPromise =
    callAudioSingletonCoordinator.getActiveTurnExecution(params.turnKey);
  if (existingTurnPromise) {
    return existingTurnPromise;
  }

  const executionPromise = (async (): Promise<CallPlaybackOutcome> => {
    let cachedFallbackClip: CallAudioClip | null = null;
    const getLazyFallbackClip = (): CallAudioClip => {
      if (!cachedFallbackClip) {
        fallbackClipSelectionCount += 1;
        const effectiveLastClipId =
          params.callDirection === "student_initiated" &&
          params.when === "open" &&
          !params.lastClipId
            ? "open_01"
            : params.lastClipId;
        cachedFallbackClip = selectCallClip({
          node: params.node,
          intent: params.intent,
          when: params.when,
          studentText: params.studentText,
          lastClipId: effectiveLastClipId,
        });
      }
      return cachedFallbackClip;
    };

    if (!params.answered) {
      return {
        clip: getLazyFallbackClip(),
        source: "NOT_ANSWERED",
        caption: "",
        audioPlayed: false,
        fallbackToRecordedClip: false,
        fallbackToCaptionOnly: false,
        captions: [],
        errorReason: "NOT_ANSWERED_YET",
      };
    }

    const { token, controller } =
      callAudioSingletonCoordinator.beginNewRequest(params.signal);

    const isBrowserRuntime = typeof window !== "undefined";
    const voiceEnabled =
      params.voiceConfigured !== undefined
        ? isVoiceCloningConfigured(params.voiceConfigured)
        : isBrowserRuntime
          ? true
          : isVoiceCloningConfigured(undefined);

    const packet = params.preSynthesizedPacket ?? null;
    const rawTargetText = (
      packet?.spokenText?.trim() ||
      params.aiReplyText?.trim() ||
      ""
    )
      .slice(0, CALL_MAX_VOICE_TEXT_LENGTH)
      .trim();

    const finishDynamicCaptionOnly = (
      note: string,
      reasonCode = "CAPTION_ONLY_FALLBACK",
    ): CallPlaybackOutcome => {
      const fb = getLazyFallbackClip();
      const spoken = rawTargetText || fb.text;
      const dynamicClip: CallAudioClip = {
        ...fb,
        id: `dynamic-caption-${Date.now()}`,
        text: spoken,
        caption: spoken,
        captions: [spoken],
      };
      if (params.onCaptionSnapshot) {
        const textOnlyCtrl = createTextOnlyFallbackSyncController({
          text: spoken,
          requestFrame: params.requestFrame,
          cancelFrame: params.cancelFrame,
          onUpdate: (snap) => {
            if (callAudioSingletonCoordinator.isTokenCurrent(token)) {
              params.onCaptionSnapshot?.(snap);
            }
          },
          onCompleted: () => {
            if (callAudioSingletonCoordinator.isTokenCurrent(token)) {
              params.onClipEnded?.();
            }
          },
        });
        const dummyAudio: AudioElementLike = {
          src: "",
          volume: 0,
          muted: true,
          play: async () => {},
          pause: () => textOnlyCtrl.stop(),
          addEventListener: () => {},
        };
        callAudioSingletonCoordinator.registerActiveAudio({
          token,
          audio: dummyAudio,
          cleanupListeners: () => textOnlyCtrl.stop(),
        });
      } else {
        params.onCaptionLine?.(spoken, 0);
        params.onClipEnded?.();
      }
      return {
        clip: dynamicClip,
        playToken: token,
        source: "CAPTION_ONLY_FALLBACK",
        caption: spoken,
        audioPlayed: false,
        fallbackToRecordedClip: false,
        fallbackToCaptionOnly: true,
        fallbackNote: params.onCaptionSnapshot ? "Suara tidak tersedia" : note,
        captions: [spoken],
        errorReason: reasonCode,
      };
    };

    const playAudioBufferAsClonedClip = async (
      bytes: Uint8Array,
      contentType: string,
      spokenTextForTts: string,
      wordTimestamps?: readonly WordTimestamp[],
      readyTimeoutMs?: number,
    ): Promise<CallPlaybackOutcome | null> => {
      if (bytes.byteLength === 0) return null;
      let createdObjectUrl: string | undefined;
      let blobUrl: string | undefined;

      if (
        typeof URL !== "undefined" &&
        typeof URL.createObjectURL === "function" &&
        typeof Blob !== "undefined"
      ) {
        try {
          const slice = bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer;
          createdObjectUrl = URL.createObjectURL(
            new Blob([slice], { type: contentType }),
          );
          blobUrl = createdObjectUrl;
        } catch {
          // Lanjut ke data URL murni JS
        }
      }

      if (!blobUrl) {
        blobUrl = `data:${contentType};base64,${uint8ArrayToBase64(bytes)}`;
      }

      const clonedClip: CallAudioClip = {
        id: `cloned-turn-${params.turnIndex ?? 0}`,
        file: "tts-synthesized",
        src: blobUrl,
        persona: "andi",
        voiceActor: "sementara-pemilik-proyek",
        when: params.when ?? "turn",
        intents: ["PROBING"],
        text: spokenTextForTts,
        caption: spokenTextForTts,
        captions: [spokenTextForTts],
        lineIntervalMs: 1200,
        isPlaceholder: false,
      };

      return playClipWithCaptionFallback({
        clip: clonedClip,
        answered: true,
        volume: params.volume,
        muted: params.muted,
        isRecordedFallback: false,
        playToken: token,
        objectUrl: createdObjectUrl,
        signal: controller.signal,
        wordTimestamps,
        readyTimeoutMs,
        skipCaptionOnlyFallback: !params.disableRecordedClipFallback,
        requestFrame: params.requestFrame,
        cancelFrame: params.cancelFrame,
        createAudio: params.createAudio,
        onCaptionLine: params.onCaptionLine,
        onCaptionSnapshot: params.onCaptionSnapshot,
        onFirstWordShown: params.onFirstWordShown,
        onClipEnded: params.onClipEnded,
      });
    };

    // 0A. Jika paket audio terpadu sudah tersedia, langsung putar tanpa menyentuh call-clips.json!
    if (packet?.audioBase64 && rawTargetText) {
      const bytes = base64ToUint8Array(packet.audioBase64);
      const packetOutcome = await playAudioBufferAsClonedClip(
        bytes,
        packet.contentType || "audio/wav",
        rawTargetText,
        packet.wordTimestamps,
        params.timeoutMs ?? CALL_READY_TIMEOUT_MS,
      );
      if (
        packetOutcome &&
        (packetOutcome.superseded ||
          packetOutcome.audioPlayed ||
          !callAudioSingletonCoordinator.isTokenCurrent(token))
      ) {
        return packetOutcome;
      }
    }

    // 0B. Jika layanan suara dimatikan secara eksplisit atau paket server menandai fallbackReason, beralih ke cadangan
    if (!voiceEnabled || (packet && !packet.audioBase64 && packet.fallbackReason)) {
      const reason = packet?.fallbackReason || "VOICE_NOT_CONFIGURED";
      if (params.disableRecordedClipFallback) {
        return finishDynamicCaptionOnly(
          "Layanan suara belum diaktifkan — menampilkan teks percakapan telepon langsung.",
          reason,
        );
      }
      const fallbackClip = getLazyFallbackClip();
      const fbOutcome = await playClipWithCaptionFallback({
        clip: fallbackClip,
        answered: true,
        volume: params.volume,
        muted: params.muted,
        isRecordedFallback: true,
        fallbackNote: "Memakai klip suara rekaman cadangan.",
        playToken: token,
        signal: controller.signal,
        readyTimeoutMs: params.timeoutMs ?? CALL_READY_TIMEOUT_MS,
        requestFrame: params.requestFrame,
        cancelFrame: params.cancelFrame,
        createAudio: params.createAudio,
        onCaptionLine: params.onCaptionLine,
        onCaptionSnapshot: params.onCaptionSnapshot,
        onFirstWordShown: params.onFirstWordShown,
        onClipEnded: params.onClipEnded,
      });
      return {
        ...fbOutcome,
        errorReason: fbOutcome.errorReason ?? reason,
      };
    }

    const sessionId = params.sessionId?.trim() || "default-call-session";
    const timeoutMs = params.timeoutMs ?? CALL_READY_TIMEOUT_MS;
    const fetchStartedMs = Date.now();
    const fetchFn =
      params.voiceFetchFn ??
      (typeof fetch !== "undefined" ? fetch : undefined);

    // 1. Panggil route server POST /api/simulation/voice (satu pipa TTS untuk seluruh panggilan!)
    if (fetchFn && rawTargetText) {
      let timedOut = false;
      let upstreamErrorCode = "VOICE_PROVIDER_FAILED";
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs);

      try {
        const response = await fetchFn("/api/simulation/voice", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: rawTargetText,
            sessionId,
            ...(params.attemptId ? { attemptId: params.attemptId } : {}),
            ...(params.turnIndex !== undefined
              ? { turnIndex: params.turnIndex }
              : {}),
            ...(params.callDirection
              ? { callDirection: params.callDirection }
              : {}),
            ...(params.disableRecordedClipFallback
              ? { disableClipFallback: true }
              : {}),
          }),
          signal:
            typeof AbortSignal !== "undefined" ? controller.signal : undefined,
        });

        if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
          return {
            clip: getLazyFallbackClip(),
            playToken: token,
            superseded: true,
            source: "CANCELLED",
            caption: "",
            audioPlayed: false,
            fallbackToRecordedClip: false,
            fallbackToCaptionOnly: false,
            captions: [],
            errorReason: "PLAY_TOKEN_SUPERSEDED",
          };
        }

        if (response && response.ok) {
          const buf = await response.arrayBuffer();

          if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
            return {
              clip: getLazyFallbackClip(),
              playToken: token,
              superseded: true,
              source: "CANCELLED",
              caption: "",
              audioPlayed: false,
              fallbackToRecordedClip: false,
              fallbackToCaptionOnly: false,
              captions: [],
              errorReason: "PLAY_TOKEN_SUPERSEDED",
            };
          }

          if (buf.byteLength > 0) {
            const contentType =
              response.headers.get("content-type") || "audio/wav";
            const remainingReadyMs = Math.max(
              3000,
              timeoutMs - (Date.now() - fetchStartedMs),
            );
            clearTimeout(timer);

            const clonedOutcome = await playAudioBufferAsClonedClip(
              new Uint8Array(buf),
              contentType,
              rawTargetText,
              undefined,
              remainingReadyMs,
            );

            if (
              clonedOutcome &&
              (clonedOutcome.superseded ||
                clonedOutcome.audioPlayed ||
                !callAudioSingletonCoordinator.isTokenCurrent(token))
            ) {
              return clonedOutcome;
            }
            upstreamErrorCode = "AUDIO_DECODE_OR_READY_TIMEOUT";
          } else {
            upstreamErrorCode = "EMPTY_AUDIO_BYTES";
          }
        } else if (response) {
          try {
            const errJson = (await response.json()) as { code?: string };
            if (typeof errJson.code === "string" && errJson.code) {
              upstreamErrorCode = errJson.code;
            } else {
              upstreamErrorCode = `HTTP_${response.status}`;
            }
          } catch {
            upstreamErrorCode = `HTTP_${response.status}`;
          }
        }
      } catch {
        if (!callAudioSingletonCoordinator.isTokenCurrent(token) && !timedOut) {
          return {
            clip: getLazyFallbackClip(),
            playToken: token,
            superseded: true,
            source: "CANCELLED",
            caption: "",
            audioPlayed: false,
            fallbackToRecordedClip: false,
            fallbackToCaptionOnly: false,
            captions: [],
            errorReason: "PLAY_TOKEN_SUPERSEDED",
          };
        }
        if (timedOut) {
          upstreamErrorCode = "VOICE_TIMEOUT_6S";
        }
      } finally {
        clearTimeout(timer);
      }

      if (!callAudioSingletonCoordinator.isTokenCurrent(token)) {
        return {
          clip: getLazyFallbackClip(),
          playToken: token,
          superseded: true,
          source: "CANCELLED",
          caption: "",
          audioPlayed: false,
          fallbackToRecordedClip: false,
          fallbackToCaptionOnly: false,
          captions: [],
          errorReason: "PLAY_TOKEN_SUPERSEDED",
        };
      }

      if (params.disableRecordedClipFallback) {
        return finishDynamicCaptionOnly(
          timedOut
            ? "Koneksi layanan suara sedang lambat — menampilkan transkrip langsung Andi."
            : "Layanan suara sedang sibuk — menampilkan transkrip langsung Andi.",
          upstreamErrorCode,
        );
      }

      const note = timedOut
        ? "Suara belum siap dalam 6 detik — memakai klip rekaman cadangan."
        : "Layanan suara sedang tidak tersedia — memakai klip rekaman cadangan.";

      // 2. Fallback 1: klip rekaman call-clips.json HANYA dipakai setelah percobaan TTS gagal / timeout
      const fallbackClip = getLazyFallbackClip();
      const fbOutcome = await playClipWithCaptionFallback({
        clip: fallbackClip,
        answered: true,
        volume: params.volume,
        muted: params.muted,
        isRecordedFallback: true,
        fallbackNote: note,
        playToken: token,
        readyTimeoutMs: CALL_READY_TIMEOUT_MS,
        requestFrame: params.requestFrame,
        cancelFrame: params.cancelFrame,
        createAudio: params.createAudio,
        onCaptionLine: params.onCaptionLine,
        onCaptionSnapshot: params.onCaptionSnapshot,
        onFirstWordShown: params.onFirstWordShown,
        onClipEnded: params.onClipEnded,
      });
      return {
        ...fbOutcome,
        errorReason: fbOutcome.errorReason ?? upstreamErrorCode,
      };
    }

    if (params.disableRecordedClipFallback) {
      return finishDynamicCaptionOnly(
        "Menampilkan transkrip langsung percakapan telepon.",
        "FETCH_OR_TEXT_UNAVAILABLE",
      );
    }

    const fallbackClip = getLazyFallbackClip();
    const fbOutcome = await playClipWithCaptionFallback({
      clip: fallbackClip,
      answered: true,
      volume: params.volume,
      muted: params.muted,
      isRecordedFallback: true,
      fallbackNote: "Memakai klip suara rekaman cadangan.",
      playToken: token,
      readyTimeoutMs: CALL_READY_TIMEOUT_MS,
      requestFrame: params.requestFrame,
      cancelFrame: params.cancelFrame,
      createAudio: params.createAudio,
      onCaptionLine: params.onCaptionLine,
      onCaptionSnapshot: params.onCaptionSnapshot,
      onFirstWordShown: params.onFirstWordShown,
      onClipEnded: params.onClipEnded,
    });
    return {
      ...fbOutcome,
      errorReason: fbOutcome.errorReason ?? "FETCH_OR_TEXT_UNAVAILABLE",
    };
  })();

  callAudioSingletonCoordinator.setActiveTurnExecution(
    params.turnKey,
    executionPromise,
  );
  return executionPromise;
}

/**
 * Web Audio Telephone Player & Effects Controller:
 * - Nada dering sebelum diangkat (`startRingtone`)
 * - Suara penipu HANYA dimulai setelah siswa menekan "Angkat" (`answerAndPlayTurnClip`)
 * - Bunyi tersambung (`playConnectTone`)
 * - Derau saluran tipis selama panggilan (`startLineNoiseLoop`, loop volume rendah)
 * - Filter Web Audio bandpass 300–3400 Hz (`BiquadFilterNode`)
 * - Tombol bisukan (`setMuted`) dan kontrol volume (`setVolume`)
 * - Nada putus saat selesai (`hangup`)
 */
export class TelephoneCallAudioPlayer {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bandpassFilter: BiquadFilterNode | null = null;
  private noiseSource: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;
  private ringTimer: ReturnType<typeof setInterval> | null = null;
  private activeAudio: HTMLAudioElement | null = null;
  private answered = false;
  private muted = false;
  private volume = 0.85;
  private lastClipId: string | null = null;

  get isAnswered(): boolean {
    return this.answered;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  get currentVolume(): number {
    return this.volume;
  }

  get previousClipId(): string | null {
    return this.lastClipId;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : this.volume;
      master.connect(ctx.destination);

      const bpParams = computeTelephoneBandpassParams(
        TELEPHONE_BANDPASS_LOW_HZ,
        TELEPHONE_BANDPASS_HIGH_HZ,
      );
      const bandpass = ctx.createBiquadFilter();
      bandpass.type = "bandpass";
      bandpass.frequency.value = bpParams.centerFrequencyHz;
      bandpass.Q.value = bpParams.Q;

      const voiceBoost = ctx.createGain();
      voiceBoost.gain.value = 1.6;
      bandpass.connect(voiceBoost);
      voiceBoost.connect(master);

      this.ctx = ctx;
      this.masterGain = master;
      this.bandpassFilter = bandpass;
      return ctx;
    } catch {
      return null;
    }
  }

  /** Nada dering telepon ganda khas panggilan WhatsApp/seluler ("Kring-kring...") sebelum diangkat. */
  startRingtone(): void {
    this.stopRingtone();
    if (this.answered) return;
    const schedulePulse = (ctx: AudioContext) => {
      if (this.answered || this.muted || !this.masterGain) return;
      try {
        const now = ctx.currentTime;
        // Dua ketukan dering berurutan (0.00–0.40 dtk dan 0.52–0.92 dtk) agar terdengar jelas seperti telepon masuk
        for (const offset of [0, 0.52]) {
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.001, now + offset);
          g.gain.linearRampToValueAtTime(0.22, now + offset + 0.025);
          g.gain.setValueAtTime(0.2, now + offset + 0.32);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.42);
          g.connect(this.masterGain);

          for (const [freq, weight] of [
            [440, 0.55],
            [480, 0.55],
            [880, 0.16],
          ] as const) {
            const osc = ctx.createOscillator();
            const subGain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(freq, now + offset);
            subGain.gain.setValueAtTime(weight, now + offset);
            osc.connect(subGain);
            subGain.connect(g);
            osc.start(now + offset);
            osc.stop(now + offset + 0.43);
          }
        }
      } catch {
        // Abaikan bila browser menahan autoplay sebelum interaksi pertama
      }
    };
    const pulse = () => {
      if (this.answered || this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      if (ctx.state === "suspended") {
        void ctx
          .resume()
          .then(() => {
            if (!this.answered && !this.muted && this.ringTimer !== null) {
              schedulePulse(ctx);
            }
          })
          .catch(() => {
            // Abaikan bila browser menahan autoplay sebelum interaksi pertama
          });
        return;
      }
      schedulePulse(ctx);
    };
    this.ringTimer = setInterval(pulse, 2500);
    pulse();
  }

  /** Nada sambung panggilan keluar khas telepon/WhatsApp ("Tuut... tuut...") saat status "Memanggil...". */
  startOutgoingRingbackTone(): void {
    this.stopRingtone();
    if (this.answered) return;
    const scheduleTone = (ctx: AudioContext) => {
      if (this.answered || this.muted || !this.masterGain) return;
      try {
        const now = ctx.currentTime;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.03);
        g.gain.setValueAtTime(0.16, now + 0.72);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
        g.connect(this.masterGain);

        for (const [freq, weight] of [
          [425, 0.75],
          [450, 0.25],
        ] as const) {
          const osc = ctx.createOscillator();
          const subGain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now);
          subGain.gain.setValueAtTime(weight, now);
          osc.connect(subGain);
          subGain.connect(g);
          osc.start(now);
          osc.stop(now + 0.86);
        }
      } catch {
        // Abaikan bila browser menahan autoplay
      }
    };
    const pulse = () => {
      if (this.answered || this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.masterGain) return;
      if (ctx.state === "suspended") {
        void ctx
          .resume()
          .then(() => {
            if (!this.answered && !this.muted && this.ringTimer !== null) {
              scheduleTone(ctx);
            }
          })
          .catch(() => {
            // Abaikan
          });
        return;
      }
      scheduleTone(ctx);
    };
    this.ringTimer = setInterval(pulse, 1500);
    pulse();
  }

  /** Pre-warm sintesis suara di server selagi telepon berdering supaya begitu diangkat langsung berbunyi. */
  prewarmVoiceTurn(text: string, sessionId: string, voiceConfigured = false): void {
    if (!isVoiceCloningConfigured(voiceConfigured)) return;
    if (typeof fetch === "undefined") return;
    const cleaned = text.trim().slice(0, CALL_MAX_VOICE_TEXT_LENGTH).trim();
    if (!cleaned) return;
    void fetch("/api/simulation/voice", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: cleaned, sessionId }),
    }).catch(() => {
      // Aman diabaikan bila pre-warm gagal
    });
  }

  stopRingtone(): void {
    if (this.ringTimer) {
      clearInterval(this.ringTimer);
      this.ringTimer = null;
    }
  }

  /** Bunyi klik/beep singkat saat panggilan tersambung setelah menekan "Angkat". */
  playConnectTone(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(980, now);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.11);
    } catch {
      // Aman diabaikan
    }
  }

  /** Derau saluran tipis selama panggilan (loop, volume rendah, lewat filter 300–3400 Hz). */
  startLineNoiseLoop(): void {
    this.stopLineNoiseLoop();
    const ctx = this.ensureContext();
    if (!ctx || !this.bandpassFilter) return;
    try {
      const sampleRate = ctx.sampleRate;
      const buffer = ctx.createBuffer(1, sampleRate * 2, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * 0.35;
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      const noiseGain = ctx.createGain();
      noiseGain.gain.value = LINE_NOISE_LOOP_GAIN;

      source.connect(noiseGain);
      noiseGain.connect(this.bandpassFilter);
      source.start();

      this.noiseSource = source;
      this.noiseGain = noiseGain;
    } catch {
      // Aman diabaikan
    }
  }

  stopLineNoiseLoop(): void {
    if (this.noiseSource) {
      try {
        this.noiseSource.stop();
        this.noiseSource.disconnect();
      } catch {
        // Sudah berhenti
      }
      this.noiseSource = null;
    }
    if (this.noiseGain) {
      try {
        this.noiseGain.disconnect();
      } catch {
        // Sudah terputus
      }
      this.noiseGain = null;
    }
  }

  /** Nada putus saluran (busy tone 480 + 620 Hz) saat panggilan ditutup/selesai. */
  playDisconnectTone(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    try {
      const now = ctx.currentTime;
      for (const offset of [0, 0.28]) {
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        g.connect(this.masterGain);

        for (const freq of [480, 620]) {
          const osc = ctx.createOscillator();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + offset);
          osc.connect(g);
          osc.start(now + offset);
          osc.stop(now + offset + 0.18);
        }
      }
    } catch {
      // Aman diabaikan
    }
  }

  setMuted(muted: boolean): void {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
      );
    }
    const active = callAudioSingletonCoordinator.getActiveAudio();
    if (active) {
      active.muted = this.muted;
    }
    if (this.activeAudio) {
      this.activeAudio.muted = this.muted;
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
      );
    }
    const active = callAudioSingletonCoordinator.getActiveAudio();
    if (active) {
      active.volume = this.volume;
    }
    if (this.activeAudio) {
      this.activeAudio.volume = this.volume;
    }
  }

  /** Membuka/melanjutkan AudioContext tepat di dalam event klik pengguna ("Angkat"). */
  unlockOnUserGesture(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume();
    }
    void callAudioSingletonCoordinator.resumeAudioContextIfNeeded();
  }

  /** Menghentikan suara penipu yang sedang diputar dan membatalkan fetch suara yang sedang berjalan. */
  stopActiveVoice(): void {
    callAudioSingletonCoordinator.stopAll();
    this.activeAudio = null;
  }

  /** Membatalkan token permintaan putar tertentu jika masih aktif. */
  cancelPlayToken(token?: number): void {
    if (typeof token === "number") {
      callAudioSingletonCoordinator.cancelToken(token);
    }
  }

  /**
   * Dipanggil HANYA setelah siswa menekan tombol "Angkat" (atau pada giliran lanjutan
   * saat telepon sudah berstatus terhubung).
   * - Menggunakan pengelola audio tunggal (singleton) dan token unik agar hanya 1 elemen Audio
   *   yang aktif pada satu waktu.
   * - Jika kredensial layanan suara belum diatur di server, tidak memanggil layanan suara sama sekali
   *   dan langsung memakai klip rekaman cadangan `call-clips.json`.
   */
  async answerAndPlayTurnClip(params: {
    node: SimNodeCode;
    intent?: SimIntentCategory | SimProtoIntentKey | "ENTRY" | "TIMEOUT";
    when?: CallClipWhen;
    studentText?: string;
    aiReplyText?: string;
    sessionId?: string;
    attemptId?: string;
    turnIndex?: number;
    callDirection?: "student_initiated" | "scammer_initiated";
    voiceConfigured?: boolean;
    timeoutMs?: number;
    disableRecordedClipFallback?: boolean;
    preSynthesizedPacket?: PreSynthesizedVoicePacket | null;
    turnKey?: string;
    signal?: AbortSignal;
    requestFrame?: RafRequestFn;
    cancelFrame?: RafCancelFn;
    voiceFetchFn?: CallVoiceFetchLike;
    createAudio?: (src: string) => AudioElementLike;
    onCaptionLine?: (line: string, index: number) => void;
    onCaptionSnapshot?: (snapshot: CaptionSyncSnapshot) => void;
    onFirstWordShown?: (audioCurrentTimeSec: number, playingPerfMs?: number) => void;
    onClipEnded?: () => void;
  }): Promise<CallPlaybackOutcome> {
    const existingTurn = callAudioSingletonCoordinator.getActiveTurnExecution(
      params.turnKey,
    );
    if (existingTurn) {
      return existingTurn;
    }

    const isFirstAnswer = !this.answered;
    this.answered = true;
    this.stopRingtone();

    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        // Abaikan bila lingkungan tes tidak mendukung resume
      }
    }

    if (isFirstAnswer) {
      this.playConnectTone();
      this.startLineNoiseLoop();
    }

    const defaultFactory =
      typeof Audio !== "undefined"
        ? (src: string) => {
            const audioCtx = this.ensureContext();
            if (audioCtx && audioCtx.state === "suspended") {
              void audioCtx.resume();
            }
            const el = callAudioSingletonCoordinator.acquirePersistentBrowserAudio(
              src,
              audioCtx && this.bandpassFilter
                ? { ctx: audioCtx, destination: this.bandpassFilter }
                : undefined,
            );
            this.activeAudio = el as unknown as HTMLAudioElement;
            return el;
          }
        : undefined;

    // Satu jalur tunggal: SELALU melewati playVoiceTurnWithOrderedFallback (coba TTS dulu -> putar -> fallback klip bila gagal/timeout)
    const outcome = await playVoiceTurnWithOrderedFallback({
      node: params.node,
      intent: params.intent,
      when: params.when,
      studentText: params.studentText,
      aiReplyText: params.aiReplyText,
      sessionId: params.sessionId,
      attemptId: params.attemptId,
      turnIndex: params.turnIndex,
      callDirection: params.callDirection,
      answered: this.answered,
      lastClipId: this.lastClipId,
      volume: this.volume,
      muted: this.muted,
      voiceConfigured: params.voiceConfigured,
      timeoutMs: params.timeoutMs,
      disableRecordedClipFallback: params.disableRecordedClipFallback,
      preSynthesizedPacket: params.preSynthesizedPacket,
      turnKey: params.turnKey,
      signal: params.signal,
      requestFrame: params.requestFrame,
      cancelFrame: params.cancelFrame,
      voiceFetchFn: params.voiceFetchFn,
      createAudio: params.createAudio ?? defaultFactory,
      onCaptionLine: params.onCaptionLine,
      onCaptionSnapshot: params.onCaptionSnapshot,
      onFirstWordShown: params.onFirstWordShown,
      onClipEnded: params.onClipEnded,
    });
    if (!outcome.superseded && !outcome.clip.id.startsWith("cloned-turn-")) {
      this.lastClipId = outcome.clip.id.replace(/^cloned-/, "");
    }
    return outcome;
  }

  hangup(): void {
    this.stopRingtone();
    this.stopLineNoiseLoop();
    callAudioSingletonCoordinator.stopAll();
    this.activeAudio = null;
    this.answered = false;
  }
}

let singletonCallAudioPlayer: TelephoneCallAudioPlayer | null = null;

/**
 * Mengembalikan instance singleton `TelephoneCallAudioPlayer` agar seluruh aplikasi
 * memakai satu pengelola audio panggilan tunggal.
 */
export function getCallAudioSingleton(): TelephoneCallAudioPlayer {
  if (!singletonCallAudioPlayer) {
    singletonCallAudioPlayer = new TelephoneCallAudioPlayer();
  }
  return singletonCallAudioPlayer;
}

export function getPersistentAudioInstanceCountForTests(): number {
  return callAudioSingletonCoordinator.getPersistentAudioInstanceCount();
}

export function resetPersistentAudioForTests(): void {
  callAudioSingletonCoordinator.resetPersistentAudioForTests();
}
