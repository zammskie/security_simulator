/**
 * Alur belajar 6-7 layar untuk mat-01 (Fondasi Dasar Keamanan Digital untuk Pelajar).
 * Urutan:
 *   (Kondisional) Berita asli [hanya bila terverifikasi=true]
 *   -> 1. Kamu di posisi itu (pilihan bercabang)
 *   -> 2. Konsekuensi + konsep pertahanan berlapis (garis waktu ketuk-untuk-buka)
 *   -> 3. Bedah pesan (mock ponsel, sorot frasa)
 *   -> 4. Rangkum tiga poin (ketuk-untuk-buka, SEBELUM kuis)
 *   -> 5. Kuis kilat (3 soal tanpa hukuman salah)
 *   -> 6. Latih di Simulasi (penutup + tautan simulasi, bukan syarat)
 *
 * Seluruh adegan rekaan tidak memakai nama orang, lembaga, atau merek nyata.
 * Bebas emoji.
 */

export type LessonBranchOptionId = "a" | "b" | "c";

export interface LessonChatBubble {
  id: string;
  waktu: string;
  teks: string;
}

export interface LessonBranchOption {
  id: LessonBranchOptionId;
  label: string;
  umpanBalikSingkat: string;
  judulKonsekuensi: string;
  uraianKonsekuensi: string;
}

export interface LessonAssetTimelineItem {
  id: string;
  judul: string;
  ringkas: string;
  penjelasan: string;
}

export interface LessonMessagePhrase {
  id: string;
  teks: string;
  tandaBahaya: boolean;
  analisis: string;
}

export interface LessonSummaryPoint {
  id: string;
  inti: string;
  alasan: string;
}

export interface LessonQuizQuestion {
  id: string;
  pertanyaan: string;
  pilihan: { id: string; teks: string }[];
  jawabanBenarId: string;
  penjelasan: string;
}

export interface MaterialLessonFlow {
  materialId: string;
  tujuanSatuKalimat: string;
  scenarioChoice: {
    judulLangkah: string;
    pengantarAdegan: string;
    namaKontak: string;
    gelembung: LessonChatBubble[];
    situasi: string;
    pertanyaan: string;
    pertanyaanJedaDulu: string[];
    pilihan: LessonBranchOption[];
  };
  consequenceConcept: {
    judulLangkah: string;
    defaultChoiceId: LessonBranchOptionId;
    pengantarKonsep: string;
    judulGarisWaktu: string;
    instruksiGarisWaktu: string;
    aset: LessonAssetTimelineItem[];
  };
  messageDissect: {
    judulLangkah: string;
    instruksi: string;
    namaKontak: string;
    waktuPesan: string;
    frasa: LessonMessagePhrase[];
  };
  summaryPoints: {
    judulLangkah: string;
    pengantar: string;
    poin: LessonSummaryPoint[];
  };
  quickQuiz: {
    judulLangkah: string;
    pengantar: string;
    soal: LessonQuizQuestion[];
  };
  practiceClosing: {
    judulLangkah: string;
    judulPenutup: string;
    ringkasan: string;
    yangSudahDipelajari: string;
    labelTombolSimulasi: string;
    hrefSimulasi: string;
  };
}

export const MAT01_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-01",
  tujuanSatuKalimat:
    "Mengenali tiga aset digital pribadimu (akun komunikasi, perangkat, dan alat pembayaran) serta membiasakan jeda verifikasi lewat jalur terpisah sebelum menanggapi pesan mendadak.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Malam hari seusai merapikan tugas penyuntingan video, ponselmu berbunyi:",
    namaKontak: "Teman sebangku",
    gelembung: [
      {
        id: "b1",
        waktu: "22.00",
        teks: "Bisa pinjam Rp200.000 sebentar malam ini? Besok pagi di kelas langsung kuganti.",
      },
      {
        id: "b2",
        waktu: "22.00",
        teks: "Kirim ke nomor dompet digital atas nama orang lain ini dulu ya.",
      },
      {
        id: "b3",
        waktu: "22.00",
        teks: "Tolong kirim sekarang juga ya, keadaannya lagi darurat.",
      },
    ],
    situasi:
      "Pukul sepuluh malam, akun chat teman sebangkumu mendadak mengirim pesan saat kamu baru selesai merapikan tugas penyuntingan video. Pengirim meminta pinjaman Rp200.000 ke nomor dompet digital atas nama orang lain dan berjanji menggantinya besok pagi di kelas. Sebelum kamu sempat membalas, masuk pesan susulan yang mendesak agar uang dikirim sekarang juga karena keadaannya darurat.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Nomor tujuan atas nama siapa?",
      "Apakah ada yang memaksa harus sekarang?",
      "Bisa kamu pastikan lewat jalur lain?",
    ],
    pilihan: [
      {
        id: "a",
        label: "Langsung kirim uangnya malam ini supaya temanmu cepat tertolong.",
        umpanBalikSingkat:
          "Niatmu baik untuk membantu teman, tetapi desakan tengah malam ke nomor asing justru pola yang sering dipakai pembajak akun.",
        judulKonsekuensi: "Dana keluar sebelum identitas pengirim dipastikan",
        uraianKonsekuensi:
          "Begitu uang terkirim ke nomor dompet digital atas nama orang lain, transaksi sulit ditarik kembali. Besok pagi di kelas, temanmu baru sadar akunnya diambil alih semalam dan pesan yang sama juga dikirim ke hampir seluruh kontak kelas.",
      },
      {
        id: "b",
        label: "Balas di ruang chat yang sama untuk menanyakan nama panggilan akrab kalian.",
        umpanBalikSingkat:
          "Mengecek ulang itu kebiasaan bagus, tetapi mengecek lewat jalur chat yang sudah dikuasai pelaku masih mudah dikecoh.",
        judulKonsekuensi: "Penipu membaca riwayat chat lama untuk menjawab",
        uraianKonsekuensi:
          "Orang yang menguasai akun temanmu bisa menggulir obrolan lama kalian di ponselnya. Pelaku dengan mudah meniru gaya bicara dan menyebut panggilan akrab temanmu, sehingga verifikasi di ruang chat yang sama belum cukup aman.",
      },
      {
        id: "c",
        label:
          "Tahan pengiriman uang, lalu telepon langsung nomornya atau tanyakan lewat grup kelas.",
        umpanBalikSingkat:
          "Tepat. Kamu memutus desakan panik dan memindahkan pengecekan ke jalur terpisah.",
        judulKonsekuensi: "Pembajakan akun langsung terbongkar sebelum ada korban",
        uraianKonsekuensi:
          "Saat kamu menanyakan di jalur lain, temanmu segera tahu akunnya dipakai orang asing. Bukan hanya uangmu yang selamat, tetapi teman sekelas, guru, dan keluarganya juga sempat diperingatkan lebih awal.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan pertahanan berlapis",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Kasus di atas sering berawal dari satu kebiasaan kecil: memakai kata sandi yang sama di banyak situs tanpa menyalakan verifikasi dua langkah. Keamanan digital tidak cukup mengandalkan satu kunci, melainkan pertahanan berlapis pada tiga aset utama milik pelajar.",
    judulGarisWaktu: "Tiga aset utama yang perlu dijaga",
    instruksiGarisWaktu: "Ketuk setiap tahap untuk melihat cara melindunginya.",
    aset: [
      {
        id: "aset-akun",
        judul: "1. Akun komunikasi dan media sosial",
        ringkas: "Terhubung langsung ke teman sekelas, guru, dan keluarga.",
        penjelasan:
          "Begitu satu akun chat diambil alih, pelaku memakai kepercayaan kontakmu untuk menipu orang terdekat. Nyalakan verifikasi dua langkah (2FA) dan PIN akun agar sandi bocor saja tidak cukup untuk masuk.",
      },
      {
        id: "aset-perangkat",
        judul: "2. Perangkat ponsel dan laptop",
        ringkas: "Menyimpan sesi masuk aktif serta file karya dan tugas sekolah.",
        penjelasan:
          "Jika perangkat dipasangi aplikasi asing dari chat atau diberi akses layar, seluruh akun yang sedang login di dalamnya ikut terbuka. Pasang aplikasi hanya dari toko resmi dan kunci layar perangkatmu.",
      },
      {
        id: "aset-data",
        judul: "3. Data identitas dan alat pembayaran digital",
        ringkas: "Sasaran akhir saat penipu memanfaatkan kepanikan korban.",
        penjelasan:
          "Pisahkan kata sandi untuk akun sekolah, media sosial, dan layanan keuangan. Jangan membagikan kode verifikasi sekali pakai atau mentransfer dana atas desakan pesan mendadak.",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut yang menurutmu mencurigakan.",
    namaKontak: "Teman Sebangku",
    waktuPesan: "22.14",
    frasa: [
      {
        id: "f1",
        teks: "Eh, kamu masih bangun kan malam ini?",
        tandaBahaya: false,
        analisis:
          "Kalimat pembuka yang terdengar akrab dan wajar supaya penerima merasa nyaman membalas.",
      },
      {
        id: "f2",
        teks: "Tolong kirim Rp200.000 sekarang banget, jangan lewat tengah malam ya.",
        tandaBahaya: true,
        analisis:
          "Desakan waktu sempit: memaksa kamu bertindak cepat sebelum sempat berpikir tenang atau bertanya ke orang lain.",
      },
      {
        id: "f3",
        teks: "Transfernya ke nomor dompet digital baru atas nama orang lain dulu ya, punyaku lagi gangguan.",
        tandaBahaya: true,
        analisis:
          "Penerima atas nama berbeda: pembajak akun memakai nomor rekening penampung sendiri dengan alasan akun asli bermasalah.",
      },
      {
        id: "f4",
        teks: "Jangan telepon dulu ya, mikrofon HP-ku lagi rusak parah, balas chat di sini aja.",
        tandaBahaya: true,
        analisis:
          "Menolak verifikasi suara: pelaku menghindari panggilan langsung agar suaranya tidak ketahuan berbeda dari teman aslimu.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk masing-masing kebiasaan berikut untuk mengingat alasan utamanya sebelum masuk ke kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Periksa lewat jalur lain sebelum menuruti pesan mendadak.",
        alasan:
          "Akun yang dibajak bisa meniru gaya bicara di chat yang sama, tetapi kebohongan cepat terbongkar saat dicek lewat telepon langsung atau grup kelas.",
      },
      {
        id: "sum-2",
        inti: "Aktifkan verifikasi dua langkah (2FA) pada chat, email, dan media sosial.",
        alasan:
          "Walau kata sandi sempat bocor dari situs lain, lapisan kedua mencegah orang asing masuk ke akunmu dari perangkat baru.",
      },
      {
        id: "sum-3",
        inti: "Pisahkan kata sandi antara akun sekolah, media sosial, dan alat bayar.",
        alasan:
          "Satu kebocoran sandi tidak akan merembet membuka akses ke akun penting lainnya bila tiap layanan memakai kunci berbeda.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat untuk menguji pemahamanmu. Jawaban yang belum tepat tidak mengurangi poin.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Kata sandi email seorang siswa ikut bocor dari sebuah situs kuis daring, tetapi pelaku tetap gagal masuk ke akun pesannya. Lapisan apa yang menggagalkan pelaku?",
        pilihan: [
          { id: "a", teks: "Foto profil akun yang tidak menampilkan wajah asli." },
          {
            id: "b",
            teks: "Verifikasi dua langkah (2FA) yang aktif dan kode rahasia yang tidak dibagikan.",
          },
          { id: "c", teks: "Mengganti nama tampilan akun setiap minggu." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Pertahanan berlapis bekerja ketika verifikasi dua langkah aktif: memiliki kata sandi saja tidak cukup bagi pelaku untuk masuk dari perangkat baru.",
      },
      {
        id: "q2",
        pertanyaan:
          "Mengapa satu akun komunikasi pelajar yang diambil alih berbahaya bagi orang lain di sekitarnya?",
        pilihan: [
          {
            id: "a",
            teks: "Pelaku dapat menyamar memakai akun itu untuk menghubungi teman sekelas, guru, dan keluarga.",
          },
          {
            id: "b",
            teks: "Baterai ponsel seluruh anggota grup kelas akan langsung habis.",
          },
          {
            id: "c",
            teks: "Koneksi internet sekolah otomatis terputus saat satu akun bocor.",
          },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Penipu memanfaatkan daftar kontak dan rasa percaya orang terdekat di akun korban untuk melancarkan penipuan berantai.",
      },
      {
        id: "q3",
        pertanyaan:
          "Akun teman dekatmu mengirim chat mendesak malam hari meminta transfer ke nomor asing dan melarangmu menelepon. Tindakan mana yang paling aman?",
        pilihan: [
          {
            id: "a",
            teks: "Kirim separuh nominal dulu untuk mengecek apakah uangnya masuk.",
          },
          {
            id: "b",
            teks: "Tanyakan nama guru wali kelas di ruang chat yang sama; jika benar langsung kirim.",
          },
          {
            id: "c",
            teks: "Tunda transfer dan pastikan kebenarannya lewat saluran terpisah seperti panggilan langsung atau grup kelas.",
          },
        ],
        jawabanBenarId: "c",
        penjelasan:
          "Selalu lakukan pengecekan lewat jalur terpisah. Riwayat chat lama bisa dibaca pembajak akun, sedangkan verifikasi di luar ruang chat itu segera mengungkap penyamaran.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Fondasi dasar selesai kamu pelajari",
    ringkasan:
      "Kamu sudah mempraktikkan cara menahan diri saat menerima pesan mendesak, mengenali tanda bahaya pada akun yang dibajak, dan menerapkan pertahanan berlapis. Sekarang kamu bisa menguji ketelitianmu menghadapi obrolan dari nomor asing kapan saja.",
    yangSudahDipelajari:
      "Mengenali tiga aset digital pribadimu (akun komunikasi, perangkat, dan alat pembayaran) serta membiasakan jeda verifikasi lewat jalur terpisah sebelum menanggapi pesan mendadak.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};

export type Mat01LessonStepKind =
  | "news_clipping"
  | "scenario_choice"
  | "consequence_concept"
  | "message_dissect"
  | "summary_points"
  | "quick_quiz"
  | "practice_closing";

export interface Mat01LessonStepMeta {
  id: string;
  kind: Mat01LessonStepKind;
  title: string;
  completesSectionId?: "b1" | "b2" | "b3";
}

export function buildMaterialStepMetas(
  materialId: string,
  hasVerifiedNews: boolean,
  flow: MaterialLessonFlow,
): Mat01LessonStepMeta[] {
  const norm = materialId.trim().toLowerCase();
  const steps: Mat01LessonStepMeta[] = [];
  if (hasVerifiedNews) {
    steps.push({
      id: `${norm}-step-news`,
      kind: "news_clipping",
      title: "Potongan berita",
    });
  }
  steps.push(
    {
      id: `${norm}-step-choice`,
      kind: "scenario_choice",
      title: flow.scenarioChoice.judulLangkah,
    },
    {
      id: `${norm}-step-concept`,
      kind: "consequence_concept",
      title: flow.consequenceConcept.judulLangkah,
      completesSectionId: "b1",
    },
    {
      id: `${norm}-step-dissect`,
      kind: "message_dissect",
      title: flow.messageDissect.judulLangkah,
      completesSectionId: "b2",
    },
    {
      id: `${norm}-step-summary`,
      kind: "summary_points",
      title: flow.summaryPoints.judulLangkah,
    },
    {
      id: `${norm}-step-quiz`,
      kind: "quick_quiz",
      title: flow.quickQuiz.judulLangkah,
    },
    {
      id: `${norm}-step-closing`,
      kind: "practice_closing",
      title: flow.practiceClosing.judulLangkah,
      completesSectionId: "b3",
    },
  );
  return steps;
}

export function buildMat01StepMetas(hasVerifiedNews: boolean): Mat01LessonStepMeta[] {
  return buildMaterialStepMetas("mat-01", hasVerifiedNews, MAT01_LESSON_FLOW);
}
