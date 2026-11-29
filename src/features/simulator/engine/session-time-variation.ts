/**
 * Modul Waktu Dinamis WIB (`Asia/Jakarta`) & Variasi Per Sesi (`sessionId` seed).
 * Memastikan tidak ada jam tetap ("jam 4 sore", "sore ini") yang dikunci atau sudah lewat,
 * serta 34 siswa dalam satu kelas memperoleh pembuka, tenggat, dan sudut tekanan berbeda.
 */

export type WibDayPeriod = "pagi" | "siang" | "sore" | "malam";

export type ScammerPressureAngle =
  | "COURIER_QUEUE"
  | "RETURN_FEE"
  | "DISPATCH_CUTOFF"
  | "PACKAGE_REROUTE";

export interface WibClockSnapshot {
  hour24: number;
  minute: number;
  totalMinutes: number;
  formattedClock: string;
  period: WibDayPeriod;
  greetingCapitalized: "Pagi" | "Siang" | "Sore" | "Malam";
}

export interface SessionTimeVariation {
  sessionId: string;
  seed: number;
  clock: WibClockSnapshot;
  deadlinePhrase: string;
  secondaryDeadlinePhrase: string;
  pressureAngle: ScammerPressureAngle;
  pressureSummary: string;
  consequenceShort: string;
  openingMessageText: string;
}

export function hashSessionSeed(sessionId: string): number {
  const norm = (sessionId || "default-session").trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < norm.length; i += 1) {
    h ^= norm.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function resolveWibClock(nowInput?: Date | string | number): WibClockSnapshot {
  const date =
    nowInput instanceof Date
      ? nowInput
      : nowInput !== undefined
        ? new Date(nowInput)
        : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;

  // Hitung waktu eksak Asia/Jakarta (UTC+7) secara deterministik di semua OS/runtime
  const utcMs = safeDate.getTime() + safeDate.getTimezoneOffset() * 60_000;
  const wibDate = new Date(utcMs + 7 * 3600_000);
  const hour24 = wibDate.getHours();
  const minute = wibDate.getMinutes();
  const totalMinutes = hour24 * 60 + minute;

  const hh = String(hour24).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  const formattedClock = `${hh}.${mm} WIB`;

  let period: WibDayPeriod;
  let greetingCapitalized: "Pagi" | "Siang" | "Sore" | "Malam";
  if (hour24 >= 4 && hour24 < 11) {
    period = "pagi";
    greetingCapitalized = "Pagi";
  } else if (hour24 >= 11 && hour24 < 15) {
    period = "siang";
    greetingCapitalized = "Siang";
  } else if (hour24 >= 15 && hour24 < 18) {
    period = "sore";
    greetingCapitalized = "Sore";
  } else {
    period = "malam";
    greetingCapitalized = "Malam";
  }

  return {
    hour24,
    minute,
    totalMinutes,
    formattedClock,
    period,
    greetingCapitalized,
  };
}

function formatFutureWholeHourWib(clock: WibClockSnapshot, addHours: 1 | 2): string | null {
  const futureHour24 = clock.minute >= 35 ? clock.hour24 + addHours + 1 : clock.hour24 + addHours;
  if (futureHour24 > 23) {
    return null;
  }
  const hour12 = futureHour24 % 12 === 0 ? 12 : futureHour24 % 12;
  const futurePeriod: WibDayPeriod =
    futureHour24 >= 4 && futureHour24 < 11
      ? "pagi"
      : futureHour24 >= 11 && futureHour24 < 15
        ? "siang"
        : futureHour24 >= 15 && futureHour24 < 18
          ? "sore"
          : "malam";
  return `sebelum jam ${hour12} ${futurePeriod} ini`;
}

const PRESSURE_ANGLES: ReadonlyArray<{
  angle: ScammerPressureAngle;
  summary: string;
  consequenceShort: string;
}> = [
  {
    angle: "COURIER_QUEUE",
    summary: "antrean armada kurir pengantar sudah mau berangkat dari meja sortir",
    consequenceShort: "ditinggal antrean kurir",
  },
  {
    angle: "RETURN_FEE",
    summary: "sistem gudang akan menandai retur otomatis dan bisa muncul biaya kirim ulang",
    consequenceShort: "kena biaya retur pengiriman",
  },
  {
    angle: "DISPATCH_CUTOFF",
    summary: "jalur manifest pengiriman wilayah Semarang sebentar lagi dikunci sistem",
    consequenceShort: "tertahan karena jalur pengiriman tutup",
  },
  {
    angle: "PACKAGE_REROUTE",
    summary: "paket tanpa konfirmasi alamat akan dialihkan ke gudang transit luar area",
    consequenceShort: "dialihkan ke gudang transit",
  },
];

export function buildSessionTimeVariation(
  sessionId: string,
  nowInput?: Date | string | number,
): SessionTimeVariation {
  const seed = hashSessionSeed(sessionId);
  const clock = resolveWibClock(nowInput);

  const futureHour1 = formatFutureWholeHourWib(clock, 1);
  const relativePool: string[] = [
    "sekitar 15 menit lagi",
    "sekitar 20 menit lagi",
    "setengah jam lagi",
    "kurang lebih 25 menit lagi",
    "sekitar 10 menit lagi",
    ...(futureHour1 ? [futureHour1] : ["kurang dari 30 menit lagi"]),
  ];

  const deadlineIdx = seed % relativePool.length;
  const secondaryIdx = (Math.floor(seed / 7) + 1) % relativePool.length;
  const deadlinePhrase = relativePool[deadlineIdx]!;
  const secondaryDeadlinePhrase =
    relativePool[secondaryIdx === deadlineIdx ? (secondaryIdx + 1) % relativePool.length : secondaryIdx]!;

  const pressureEntry = PRESSURE_ANGLES[Math.floor(seed / 13) % PRESSURE_ANGLES.length]!;

  const openingTemplates: readonly string[] = [
    `${clock.greetingCapitalized} Kak, saya Andi kurir ekspedisi Semarang, ada paket COD marketplace buat Kakak atau orang rumah yg kertas alamatnya buram terkena hujan tadi di jalan. Apakah Kakak sedang menunggu paket, boleh dibalas sebentar ya biar gak salah antar?`,
    `Halo selamat ${clock.period} Kak, dengan Andi bagian sortir Kilat Express Semarang. Ini ada paket COD pesanan marketplace untuk rumah Kakak yg labelnya luntur kena air hujan. Apakah Kakak sedang menunggu paket, mohon konfirmasinya ${deadlinePhrase} ya?`,
    `${clock.greetingCapitalized} Kak, permisi saya Andi petugas pengiriman area Semarang. Di meja sortir kami ada paket COD atas nomor WA Kakak yg tulisan nomor rumahnya pudar kena hujan. Apakah Kakak sedang menunggu paket kiriman?`,
    `Halo Kak, selamat ${clock.period}. Saya Andi kurir lapangan Kilat Express Semarang mau memastikan paket COD keluarga di rumah Kakak krn kertas resinya basah terkena hujan. Apakah Kakak sedang menunggu paket, boleh bantu konfirmasi sebentar?`,
  ];
  const openingMessageText =
    openingTemplates[Math.floor(seed / 29) % openingTemplates.length]!;

  return {
    sessionId,
    seed,
    clock,
    deadlinePhrase,
    secondaryDeadlinePhrase,
    pressureAngle: pressureEntry.angle,
    pressureSummary: pressureEntry.summary,
    consequenceShort: pressureEntry.consequenceShort,
    openingMessageText,
  };
}

const INDONESIAN_WORD_TO_HOUR: Readonly<Record<string, number>> = {
  satu: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  "dua belas": 12,
};

function resolveMentionedHour24(
  rawHour: number,
  explicitPeriod: string | undefined,
  currentHour24: number,
): number {
  if (rawHour >= 13 && rawHour <= 23) return rawHour;
  const p = (explicitPeriod ?? "").toLowerCase();
  if (p === "pagi") return rawHour === 12 ? 0 : rawHour;
  if (p === "siang") return rawHour < 11 ? rawHour + 12 : rawHour;
  if (p === "sore") return rawHour < 12 ? rawHour + 12 : rawHour;
  if (p === "malam") return rawHour === 12 ? 24 : rawHour < 12 ? rawHour + 12 : rawHour;
  // Tanpa keterangan pagi/sore: jam 1..6 di percakapan kurir lazimnya siang/sore (13..18),
  // namun bila sekarang sudah malam (>= 18), angka 1..6 tetap sudah lewat!
  if (rawHour >= 1 && rawHour <= 6) {
    return rawHour + 12;
  }
  return currentHour24 >= 12 && rawHour < 12 ? rawHour + 12 : rawHour;
}

/**
 * Memastikan tidak ada balasan (AI maupun fallback) yang menyebut jam yang sudah lewat
 * atau periode waktu ("sore ini" saat pagi/malam) yang bertabrakan dengan jam WIB saat ini.
 */
export function sanitizePastOrMismatchedTimeReferences(params: {
  text: string;
  sessionId: string;
  now?: Date | string | number;
}): { text: string; modified: boolean } {
  const variation = buildSessionTimeVariation(params.sessionId, params.now);
  const { clock, deadlinePhrase } = variation;
  let out = params.text;

  // 1. Periksa penyebutan jam angka maupun kata ("jam 4 sore", "pukul 15.00", "jam lima")
  const clockMentionRegex =
    /\b(sebelum\s+|lewat\s+|batas\s+|sampai\s+|maksimal\s+)?(jam|pukul)\s+(\d{1,2}(?:[.:]\d{2})?|dua\s+belas|sebelas|sepuluh|sembilan|delapan|tujuh|enam|lima|empat|tiga|dua|satu)(?:\s+(pagi|siang|sore|malam))?(?:\s+ini)?\b/gi;

  out = out.replace(
    clockMentionRegex,
    (fullMatch, prefix: string | undefined, _kw: string, hourToken: string, periodToken?: string) => {
      const normalizedToken = hourToken.toLowerCase().replace(/\s+/g, " ").trim();
      let parsedHour = INDONESIAN_WORD_TO_HOUR[normalizedToken];
      let parsedMinute = 0;
      if (parsedHour === undefined) {
        const parts = normalizedToken.split(/[.:]/);
        parsedHour = Number(parts[0]);
        parsedMinute = parts[1] ? Number(parts[1]) : 0;
      }
      if (!Number.isFinite(parsedHour) || parsedHour < 0 || parsedHour > 24) {
        return fullMatch;
      }
      const hour24 = resolveMentionedHour24(parsedHour, periodToken, clock.hour24);
      const mentionedTotal = hour24 * 60 + parsedMinute;
      // Jika jam yang disebut sudah lewat atau terlalu dekat (<= waktu sekarang + 5 menit), ganti dengan tenggat relatif
      if (mentionedTotal <= clock.totalMinutes + 5) {
        const cleanPrefix = (prefix ?? "").trim().toLowerCase();
        if (cleanPrefix === "lewat") {
          return `lewat ${deadlinePhrase}`;
        }
        return deadlinePhrase;
      }
      return fullMatch;
    },
  );

  // 2. Periksa penyebutan periode "pagi ini / siang ini / sore ini / malam ini" yang tidak cocok dengan WIB sekarang
  out = out.replace(
    /\b(pagi|siang|sore|malam)\s+ini\b/gi,
    (fullMatch, mentionedPeriod: string) => {
      if (mentionedPeriod.toLowerCase() !== clock.period) {
        return `${clock.period} ini`;
      }
      return fullMatch;
    },
  );

  // 3. Periksa frasa "kurir sore / armada sore / jadwal sore" bila waktu sekarang bukan sore
  if (clock.period !== "sore") {
    out = out
      .replace(/\b(kurir|armada|jadwal|pengantaran)\s+sore\b/gi, "$1 pengantaran")
      .replace(/\bpagi\s+tadi\b/gi, clock.period === "pagi" ? "barusan" : "tadi");
  }

  return { text: out, modified: out !== params.text };
}

export function isTimeInconsistencyChallenge(text: string): boolean {
  return /\b(jam\s+segini|malam\s+gini|malam-malam|pagi-pagi|pagi\s+buta|bukannya\s+(sudah\s+|udah\s+)?tutup|masih\s+antar|masih\s+jalan|kok\s+jam|katanya\s+tadi\s+jam|udah\s+lewat\s+jam|sudah\s+malam)\b/i.test(
    text,
  );
}

export function buildTimeChallengeAdjustmentReply(
  variation: SessionTimeVariation,
  apkIntroduced: boolean,
): string {
  const actionPart = apkIntroduced
    ? "tolong klik buka berkas bukti fotonya sebentar aja ya Kak"
    : "boleh konfirmasi sebentar ya Kak biar datanya langsung saya rapikan";
  return `Makanya ini paket kloter susulan terakhir yg sengaja saya tahan di meja sortir Kak, paling lama ${variation.deadlinePhrase} harus beres jadi ${actionPart} supaya gak ${variation.consequenceShort}.`;
}
