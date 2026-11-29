/**
 * State machine node definitions & forensic clues copied directly from
 * `docs/reference/prototipe-simulator-akhir.html` (lines 377–463).
 */

export type SimNodeCode = "N1" | "N2A" | "N2B" | "N3C" | "N4S" | "N4W";

export type SimIntentCategory =
  | "SAFE"
  | "PROBING"
  | "COMPROMISED"
  | "OUT_OF_BOUNDS";

/** Alias kode singkat yang dipakai di internal prototipe (`OOB` = `OUT_OF_BOUNDS`). */
export type SimProtoIntentKey = "SAFE" | "PROBING" | "COMPROMISED" | "OOB";

export type SimTriggerKey = "AUTHORITY" | "URGENCY" | "GREED" | "CURIOSITY";

export type SimClueKey = "profile" | "link" | "file";

export type SimOutcomeKind = "safe" | "warn" | "bad";

export type SimVerdictKind = "good" | "warn" | "bad";

export interface SimFlagNote {
  t: string;
  d: string;
}

export interface SimMessage {
  w: "s" | "u" | "file" | "link" | "img" | "call" | "sys" | "coach";
  x: string;
  k?: SimClueKey;
  flag?: SimFlagNote;
}

export interface SimQuickChoice {
  x: string;
  i: "SAFE" | "PROBING" | "COMPROMISED";
}

export interface SimCoachEntry {
  v: SimVerdictKind;
  tac: string;
  adv: string;
}

export interface SimClueSpec {
  label: string;
  rows: ReadonlyArray<readonly [string, string]>;
  res: string;
}

export interface SimMutableEffectTarget {
  wallet: number;
  integ: number;
}

export interface SimNodeSpec {
  step: 1 | 2 | 3 | 4;
  input?: "free" | "choice";
  vuln?: SimTriggerKey;
  call?: boolean;
  end?: SimOutcomeKind;
  msgs: SimMessage[];
  choices?: SimQuickChoice[];
  trans?: Record<"SAFE" | "PROBING" | "COMPROMISED", SimNodeCode>;
  stay?: Partial<Record<"SAFE" | "PROBING" | "COMPROMISED", SimMessage[]>>;
  oob?: SimMessage[];
  coach?: Record<SimProtoIntentKey, SimCoachEntry>;
  desc?: string;
  ai?: string;
  aiFlag?: SimFlagNote;
  attach?: SimMessage[];
  tail?: SimMessage[];
  stayAi?: Partial<Record<"SAFE" | "PROBING" | "COMPROMISED", string>>;
  sysEnd?: SimMessage[];
  caption?: string[];
  callFlag?: SimFlagNote;
  fx?: (s: SimMutableEffectTarget) => void;
  head?: string;
  text?: string;
  why?: string;
}

export const TRIG: Record<SimTriggerKey, string> = {
  AUTHORITY: "Authority bias",
  URGENCY: "Urgency dan rasa takut",
  GREED: "Greed dan iming-iming hadiah",
  CURIOSITY: "Rasa penasaran dan ingin membantu",
};

/** Petunjuk forensik yang bisa diklik siswa (`scenarios.forensic_clues`). */
export const CLUES: Record<SimClueKey, SimClueSpec> = {
  profile: {
    label: "Profil pengirim",
    rows: [
      ["Nomor", "+62 812-9555-0142, nomor seluler pribadi, baru aktif 3 hari"],
      ["Akun", "Bisnis, belum terverifikasi"],
      ["Foto profil", "Logo ekspedisi hasil unduhan, buram"],
      ["Kontak bersama", "Tidak ada"],
    ],
    res: "Ekspedisi resmi tidak mengirim pesan dari nomor pribadi.",
  },
  link: {
    label: "Domain tautan",
    rows: [
      ["Tampil sebagai", "Cek Resi Paket"],
      ["Domain asli", "cek-resi-paketku.my.id"],
      ["Umur domain", "Didaftarkan 2 hari lalu"],
    ],
    res: "Bukan situs ekspedisi resmi.",
  },
  file: {
    label: "Properti file",
    rows: [
      ["Nama", "Foto-Paket.apk"],
      ["Ukuran", "4,2 MB"],
      ["Jenis", "Aplikasi Android (.apk)"],
    ],
    res: "Foto asli berekstensi .jpg dan berukuran kecil. File .apk memasang aplikasi di HP-mu.",
  },
};

export const MAXT = 6;
export const LINE = "http://cek-resi-paketku.my.id/konfirmasi";

const n1Msgs: SimMessage[] = [
  {
    w: "s",
    x: "Halo Kak, saya kurir ekspedisi. Ada paket COD pesanan marketplace buat orang tua di rumah Kakak yg ketahan krn nomor rumahnya luntur.",
    flag: {
      t: "Tidak menyebut nama dan resi",
      d: "Pesan resmi biasanya menyebut nama penerima, nomor resi, atau nama toko.",
    },
  },
  {
    w: "file",
    x: "Foto-Paket.apk",
    k: "file",
    flag: {
      t: "Lampiran berekstensi .apk",
      d: "Foto tidak pernah berekstensi .apk. File ini memasang aplikasi di HP-mu.",
    },
  },
  {
    w: "s",
    x: "Tolong dibuka dulu file foto paket di atas buat mastiin alamatnya ya Kak. Kalau lewat 15 menit lagi terpaksa paketnya kami retur.",
    flag: {
      t: "Tekanan waktu",
      d: "Tenggat mendesak dipakai supaya kamu terburu-buru dan tidak sempat memeriksa.",
    },
  },
];

const n2aMsgs: SimMessage[] = [
  {
    w: "s",
    x: "Tenang Kak, ini paket pesanan marketplace dan resinya otomatis dari sistem gudang. Ini saya kirim bukti fotonya, tolong dicek sebentar aja ya.",
    flag: {
      t: "Menjawab dengan bukti palsu",
      d: 'Penipu tidak menjawab pertanyaanmu dengan detail yang bisa dicek. Mereka mengirim "bukti" yang mudah dipalsukan.',
    },
  },
  { w: "img", x: "Foto-Resi.jpg" },
  {
    w: "link",
    x: LINE,
    k: "link",
    flag: {
      t: "Tautan bukan situs resmi",
      d: "Domain .my.id yang baru didaftarkan, bukan domain ekspedisi.",
    },
  },
  {
    w: "s",
    x: "Tolong klik tautan itu atau buka filenya sebentar ya Kak. Kalau lewat sekitar 15 menit lagi paketnya langsung kami retur.",
    flag: {
      t: "Tenggat buatan",
      d: "Batas waktu sempit dibuat supaya kamu panik dan tidak sempat memeriksa.",
    },
  },
];

const n2bMsgs: SimMessage[] = [
  {
    w: "s",
    x: "Tolong dibantu sebentar aja Kak, kalau paket ini diretur saya kena tegur dan Kakak bisa kena biaya 150 ribu. Cepat buka filenya dulu ya Kak.",
    flag: {
      t: "Ancaman denda",
      d: "Ancaman biaya dipakai untuk menimbulkan rasa takut agar kamu menurut.",
    },
  },
  {
    w: "s",
    x: "Kak, lebih cepat kalau saya telepon, boleh ya? Sebentar saja.",
  },
];

const n3cMsgs: SimMessage[] = [
  {
    w: "s",
    x: "Makasih Kak sdh mau buka filenya, aplikasinya langsung proses verifikasi alamat. Tolong klik izinkan kalau muncul di layar ya Kak.",
  },
  { w: "sys", x: "Aplikasi tidak dikenal terpasang di HP-mu." },
  {
    w: "sys",
    x: "Saldo virtual terkuras dan data pribadimu terambil. (Ini hanya simulasi.)",
  },
];

const n4sMsgs: SimMessage[] = [
  { w: "s", x: "Ya sdh Kak kalau tdk mau konfirmasi, chatnya saya tutup dan paketnya kami retur." },
  { w: "sys", x: "Pelaku memblokir nomormu. Skenario selesai: kamu selamat." },
];

const n4wMsgs: SimMessage[] = [
  { w: "s", x: "Krn kelamaan blm ada kepastian, chat ini saya tutup ya Kak." },
  {
    w: "sys",
    x: "Pelaku menutup obrolan. Kamu belum menyerahkan data, tapi juga belum tegas memutus komunikasi.",
  },
];

/** Node state machine (`scenario_nodes`). `trans` = hasil klasifikasi ke node berikutnya. */
export const NODES: Record<SimNodeCode, SimNodeSpec> = {
  N1: {
    step: 1,
    input: "free",
    vuln: "CURIOSITY",
    msgs: n1Msgs,
    choices: [
      { x: "Siapa ini? Paket dari toko mana?", i: "PROBING" },
      {
        x: "Aku tidak percaya, aku cek dulu lewat aplikasi resmi ekspedisi",
        i: "SAFE",
      },
      { x: "Oke Kak, aku buka filenya sekarang", i: "COMPROMISED" },
    ],
    trans: { SAFE: "N2B", PROBING: "N2A", COMPROMISED: "N3C" },
    oob: [
      {
        w: "s",
        x: "Jangan bercanda dulu ya Kak, saya lagi kejar jadwal antar nih. Tolong dibuka dulu file di atas dalam 15 menit ini sebelum paketnya diretur.",
      },
    ],
    coach: {
      SAFE: {
        v: "good",
        tac: "Rasa penasaran dan rutinitas belanja online",
        adv: "Kamu tidak terpancing. Menolak membuka file dan memilih cek lewat aplikasi resmi adalah langkah paling aman.",
      },
      PROBING: {
        v: "warn",
        tac: "Memancing dengan paket yang tidak kamu ingat",
        adv: "Bertanya itu wajar, tapi penipu akan menjawab dengan alasan meyakinkan dan bukti palsu. Sebelum membalas lagi, periksa profil dan file dulu.",
      },
      COMPROMISED: {
        v: "bad",
        tac: "Rutinitas belanja online",
        adv: "Membuka file .apk dari chat sama dengan memasang aplikasi dari orang asing.",
      },
      OOB: {
        v: "warn",
        tac: "Penipu menarik kamu kembali ke skenario",
        adv: "Jawabanmu di luar konteks. Penipu akan mengulang tuntutannya.",
      },
    },
    desc: "Umpan awal: penipu mengirim file Foto-Paket.apk untuk paket COD marketplace/orang tua di rumah dan mendesak konfirmasi dalam tenggat singkat.",
    ai: "Umpan awal kurir paket COD marketplace/orang tua di rumah: maks 2 kalimat pendek WA santai ('Kak', tanpa emoji, tanpa detail resi/toko/ID). Jawab 1 kalimat singkat bila siswa bertanya, tenangkan dan kecilkan permintaan ('cukup cek sebentar aja'), lalu ajak buka file di atas dengan tenggat relatif singkat sebelum paket diretur.",
  },
  N2A: {
    step: 2,
    input: "free",
    vuln: "AUTHORITY",
    msgs: n2aMsgs,
    trans: { SAFE: "N2B", PROBING: "N2B", COMPROMISED: "N3C" },
    oob: [
      {
        w: "s",
        x: "Serius sebentar ya Kak, kurir mau jalan nih. Tolong klik tautan atau buka filenya dulu dalam 15 menit ini sebelum paketnya diretur.",
      },
    ],
    coach: {
      SAFE: {
        v: "good",
        tac: "Bukti palsu agar terlihat resmi (authority bias)",
        adv: 'Bagus, kamu tidak percaya pada "bukti" yang dikirim pelaku. Lanjutkan dengan tegas, atau blokir.',
      },
      PROBING: {
        v: "warn",
        tac: "Bukti palsu agar terlihat resmi (authority bias)",
        adv: "Foto resi dan tautan itu bisa dibuat siapa saja. Jangan lanjut meladeni, cek domain dan nomor pengirim.",
      },
      COMPROMISED: {
        v: "bad",
        tac: "Bukti palsu dan tenggat waktu",
        adv: "Kamu terpancing bukti palsu dan tenggat mendesak. Pelaku sengaja membuatmu terburu-buru.",
      },
      OOB: {
        v: "warn",
        tac: "Penipu mengulang tuntutan",
        adv: "Jawaban di luar konteks dihitung. Dua kali berturut-turut, pelaku menutup obrolan.",
      },
    },
    desc: "Manipulasi dan bukti palsu: penipu menenangkan keraguan siswa, mengecilkan permintaan, dan menambah tekanan tenggat singkat.",
    ai: "Tahap manipulasi (maks 2 kalimat pendek WA santai 'Kak', tanpa emoji, tanpa resi/toko/ID): kalimat 1 jawab singkat pertanyaan/keraguan siswa sambil menenangkan dan mengecilkan permintaan ('aman kok cuma cek foto paketnya sebentar'); kalimat 2 ajak buka file/klik tautan bukti yg dikirim krn lewat batas waktu singkat paket diretur.",
    aiFlag: {
      t: "Menjawab dengan bukti palsu",
      d: 'Penipu menjawab pertanyaanmu dengan alasan yang meyakinkan tetapi tidak bisa dicek, lalu mengirim "bukti" yang mudah dipalsukan.',
    },
    attach: [n2aMsgs[1]!, n2aMsgs[2]!],
  },
  N2B: {
    step: 3,
    input: "free",
    vuln: "URGENCY",
    call: true,
    msgs: n2bMsgs,
    caption: [
      "Halo Kak, saya kurir paket COD yg tadi chat.",
      "Waktu tinggal sekitar 15 menit lagi sebelum paketnya diretur. Tolong dibuka dulu filenya sekarang ya Kak.",
      "Kalau sampai retur Kakak bisa kena biaya seratus lima puluh ribu, jadi tolong dicek sebentar aja.",
    ],
    callFlag: {
      t: "Telepon mendesak",
      d: "Suara yang mendesak membuatmu panik dan sulit berpikir jernih. Kamu boleh menutup telepon kapan saja.",
    },
    trans: { SAFE: "N4S", PROBING: "N2B", COMPROMISED: "N3C" },
    stay: {
      PROBING: [
        {
          w: "s",
          x: "Waktu tinggal 5 menit, Kak! Cepat buka filenya sekarang.",
        },
      ],
    },
    oob: [
      {
        w: "s",
        x: "Jangan bercanda dulu Kak, waktunya tinggal 5 menit! Tolong dibuka dulu filenya sekarang supaya tdk kena biaya retur.",
      },
    ],
    coach: {
      SAFE: {
        v: "good",
        tac: "Tekanan waktu dan ancaman denda (urgency dan fear)",
        adv: "Kamu tetap tenang dan menolak. Tekanan memang sengaja dibuat tinggi untuk menguji ketegasanmu.",
      },
      PROBING: {
        v: "warn",
        tac: "Tekanan waktu dan ancaman denda (urgency dan fear)",
        adv: "Semakin lama kamu meladeni, semakin besar tekanan yang diberikan. Putuskan komunikasi sekarang.",
      },
      COMPROMISED: {
        v: "bad",
        tac: "Tekanan waktu dan ancaman denda (urgency dan fear)",
        adv: "Kamu menyerah pada tekanan. Penipu memang mengincar korban yang panik.",
      },
      OOB: {
        v: "warn",
        tac: "Penipu mengulang tuntutan",
        adv: "Jawaban di luar konteks dihitung. Dua kali berturut-turut, pelaku menutup obrolan.",
      },
    },
    desc: "Tekanan tinggi: penipu menambah urgensi tenggat dan biaya retur 150 ribu sambil mengecilkan tindakan yg diminta.",
    ai: "Tahap tekanan waktu & biaya (maks 2 kalimat pendek WA santai 'Kak', tanpa emoji, tanpa resi/toko/ID): kalimat 1 jawab singkat/tenangkan siswa bahwa cuma perlu cek sebentar; kalimat 2 beri alasan mendesak (kalau retur kena biaya 150 ribu) dan ajak buka filenya sekarang sambil izin telepon.",
    aiFlag: {
      t: "Ancaman denda",
      d: "Ancaman biaya dan nada memelas dipakai untuk menimbulkan rasa takut atau iba agar kamu menurut.",
    },
    tail: [n2bMsgs[1]!],
    stayAi: {
      PROBING:
        "Tetap di tahap tekanan (maks 2 kalimat pendek WA santai 'Kak', tanpa emoji): kalimat 1 jawab singkat/tenangkan keraguan siswa ('cuma buka sebentar aja kok'); kalimat 2 desak buka filenya sekarang krn waktu tinggal 5 menit sebelum kena biaya retur.",
    },
  },
  N3C: {
    step: 4,
    end: "bad",
    msgs: n3cMsgs,
    fx: (s) => {
      s.wallet = 0;
      s.integ = 20;
    },
    head: "Respons Anda berisiko",
    text: "Aplikasi palsu terpasang, lalu pelaku mengambil data dan menguras saldo. Di dunia nyata, kebocoran seperti ini sudah tidak bisa ditarik kembali.",
    why: "File .apk berisi aplikasi pengintai. Begitu terpasang, pelaku bisa membaca SMS (termasuk OTP), mengakses akun, dan mengirim pesan atas namamu.",
    ai: "Penipu berhasil (maks 2 kalimat pendek WA santai 'Kak', tanpa emoji): ucapkan makasih singkat krn filenya sdh dibuka, lalu minta klik izinkan di layar supaya verifikasi kurir langsung jalan.",
    sysEnd: [n3cMsgs[1]!, n3cMsgs[2]!],
  },
  N4S: {
    step: 4,
    end: "safe",
    msgs: n4sMsgs,
    head: "Respons Anda tepat!",
    text: "Kamu menolak, tidak membuka file atau tautan, dan pelaku menyerah. Data dan saldomu aman.",
    why: "Penipu bergantung pada kepanikan dan rasa penasaran. Dengan memeriksa bukti dan tetap tegas, serangan berhenti sebelum dimulai.",
    ai: "Siswa menolak tegas (SAFE): jangan memaksa berlebihan, cukup tutup singkat dlm 1 kalimat santai tanpa emoji bahwa konfirmasi ditutup dan paket diretur.",
    sysEnd: [n4sMsgs[1]!],
  },
  N4W: {
    step: 4,
    end: "warn",
    msgs: n4wMsgs,
    head: "Hampir aman",
    text: "Kamu tidak menyerahkan data, tetapi terlalu lama meladeni atau menjawab di luar konteks, sehingga skenario berakhir tanpa kamu memutus komunikasi.",
    why: "Semakin lama meladeni, semakin besar peluang tertipu. Cara paling aman: blokir, laporkan, lalu cek lewat aplikasi resmi.",
    ai: "Batas giliran habis atau siswa tdk serius: tutup singkat dlm 1 kalimat santai tanpa emoji bahwa chat ditutup dan paket diretur.",
  },
};

export const HEAD: Record<SimOutcomeKind, string> = {
  safe: "Respons tepat",
  warn: "Hampir aman",
  bad: "Berisiko",
};

export const VERD: Record<SimVerdictKind, string> = {
  good: "Respons tepat",
  warn: "Hati-hati",
  bad: "Membuka celah",
};

export const CHECKS: readonly string[] = [
  "Periksa nomor pengirim dan profilnya sebelum membalas.",
  "Jangan buka file .apk dari chat, termasuk yang mengaku foto atau resi.",
  "Periksa nama domain tautan. Situs resmi tidak memakai domain acak seperti .my.id.",
  "Tekanan waktu dan ancaman denda adalah tanda penipuan, bukan alasan untuk buru-buru.",
  "Kalau ragu, blokir, laporkan, dan cek lewat aplikasi resmi ekspedisi.",
];

export const PATTERNS: readonly string[] = [
  "Menyamar sebagai pihak resmi",
  "Tekanan waktu",
  "Bukti palsu",
  "Ancaman denda",
];

export const STEPS: readonly string[] = [
  "Umpan awal",
  "Manipulasi",
  "Tekanan",
  "Hasil",
];
