import type { Material } from "../../types";

export const materialDasarKeamanan: Material = {
  id: "mat-01",
  slug: "dasar-keamanan-digital",
  order: 1,
  title: "Fondasi Dasar Keamanan Digital untuk Pelajar",
  summary:
    "Memahami aset digital pribadi, jejak informasi di internet, serta prinsip pertahanan berlapis saat beraktivitas daring.",
  ringkasanDaftar:
    "Menjaga akun chat, perangkat, dan data bayar dari pembajakan berantai.",
  category: "DASAR_KEAMANAN_DIGITAL",
  readingMinutes: 6,
  status: "published",
  updatedAt: "2026-11-01T08:00:00+07:00",
  learningObjectives: [
    "Mengidentifikasi aset digital pribadi yang sering menjadi sasaran penipu.",
    "Memahami hubungan antara kerahasiaan data, kendali perangkat, dan keamanan akun.",
    "Menerapkan kebiasaan jeda verifikasi sebelum merespons pesan dari sumber belum dikenal.",
  ],
  introduction:
    "Sebagai siswa jurusan Broadcasting dan Perfilman, kamu menggunakan ponsel dan laptop setiap hari untuk berkomunikasi, mengunggah karya, hingga bertransaksi. Keamanan digital bukan sekadar urusan teknis programmer, melainkan kebiasaan sehari-hari dalam menjaga akun, perangkat, dan data pribadimu agar tidak disalahgunakan pihak lain.",
  sections: [
    {
      heading: "Tiga aset utama yang wajib dijaga",
      paragraphs: [
        "Dalam dunia digital, penipu umumnya mengincar tiga hal dari seorang pelajar: akses ke akun komunikasi (seperti WhatsApp atau media sosial), akses ke perangkat (melalui aplikasi berbahaya atau kendali jarak jauh), serta data identitas dan keuangan.",
        "Ketika satu akun berhasil diambil alih, penipu dapat menggunakannya untuk menghubungi teman sekelas, guru, atau anggota keluargamu.",
      ],
      points: [
        "Akun komunikasi dan media sosial yang terhubung ke kontak sekolah.",
        "Perangkat ponsel dan laptop tempat menyimpan karya serta sesi login.",
        "Data identitas pribadi dan alat pembayaran digital.",
      ],
    },
    {
      heading: "Prinsip pertahanan berlapis",
      paragraphs: [
        "Keamanan yang baik tidak bergantung pada satu penghalang saja. Meskipun nomor teleponmu diketahui orang lain, akunmu tetap terlindungi apabila kamu mengaktifkan verifikasi dua langkah dan tidak pernah membagikan kode rahasia.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Akun media sosial diambil alih lalu digunakan meminjam uang",
      situation:
        "Seorang siswa menggunakan kata sandi yang sama di berbagai situs dan belum mengaktifkan verifikasi dua langkah. Ketika akunnya diambil alih, pelaku mengirim pesan ke teman-teman sekelasnya.",
      analysis:
        "Ketiadaan verifikasi dua langkah membuat satu kebocoran kata sandi berdampak langsung pada seluruh kontak korban.",
    },
  ],
  keyTakeaways: [
    "Keamanan digital dimulai dari kebiasaan memeriksa sebelum mempercayai pesan masuk.",
    "Satu akun yang terkompromi dapat membahayakan orang-orang di daftar kontakmu.",
    "Gunakan pertahanan berlapis: kata sandi kuat, verifikasi dua langkah, dan kewaspadaan terhadap permintaan mendadak.",
  ],
  preventionRecommendations: [
    "Aktifkan verifikasi dua langkah (2FA) pada aplikasi chat, email, dan media sosial.",
    "Pisahkan kata sandi untuk akun sekolah, media sosial, dan layanan keuangan.",
    "Jangan langsung menindaklanjuti pesan mendesak sebelum memeriksa kebenarannya.",
  ],
  relatedScenarioIds: ["SC-01", "SC-03", "SC-08"],
};

export const materialSocialEngineering: Material = {
  id: "mat-02",
  slug: "memahami-social-engineering",
  order: 2,
  title: "Social Engineering: Cara Penipu Memanipulasi Psikologi",
  summary:
    "Mengenali teknik rekayasa sosial yang memanfaatkan rasa panik, hormat pada otoritas, iming-iming keuntungan, dan rasa sungkan.",
  ringkasanDaftar:
    "Mengenali pemicu panik, otoritas palsu, dan desakan telepon mendadak.",
  category: "SOCIAL_ENGINEERING",
  readingMinutes: 7,
  status: "published",
  updatedAt: "2026-11-03T08:30:00+07:00",
  learningObjectives: [
    "Menjelaskan mengapa penipu lebih sering memanipulasi manusia daripada meretas sistem secara teknis.",
    "Mengenali empat pemicu emosi utama dalam rekayasa sosial: urgensi, otoritas, ketakutan, dan imbalan.",
    "Mengidentifikasi pola eskalasi tekanan, termasuk ketika penipu beralih dari chat ke panggilan suara.",
  ],
  introduction:
    "Rekayasa sosial (social engineering) adalah upaya memanipulasi seseorang agar secara sukarela melakukan tindakan yang merugikan dirinya sendiri—seperti memasang berkas berbahaya, menyerahkan kode rahasia, atau mengirim uang. Penipu tidak perlu membobol sistem keamanan ponselmu apabila mereka berhasil membujukmu membukakan pintunya.",
  sections: [
    {
      heading: "Empat pemicu emosi yang paling sering digunakan",
      paragraphs: [
        "Penipu merancang skenario agar kamu bereaksi cepat secara emosional dan tidak sempat berpikir jernih. Begitu kamu merasakan salah satu dorongan di bawah ini saat membaca pesan, berhentilah sejenak.",
      ],
      points: [
        "Urgensi & batas waktu sempit — 'Jika tidak dikonfirmasi sore ini, paket dikembalikan.'",
        "Pencatutan otoritas — Mengaku sebagai guru, staf sekolah, kurir resmi, atau teknisi aplikasi.",
        "Iming-iming imbalan mudah — Menjanjikan komisi instan atau keuntungan berlipat ganda.",
        "Tekanan suara langsung — Menelepon korban yang mulai ragu agar korban tidak sempat memeriksa bukti.",
      ],
    },
    {
      heading: "Mengapa penipu melakukan eskalasi ke panggilan suara",
      paragraphs: [
        "Saat berkomunikasi lewat chat, kamu memiliki waktu untuk membaca ulang dan memeriksa profil pengirim. Ketika penipu menyadari kamu mulai curiga, mereka kerap menelepon secara langsung agar kamu merasa terdesak dan segera menuruti instruksi mereka.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Penyamaran staf sekolah dan kurir paket",
      situation:
        "Pengirim pesan memakai foto profil berseragam dan berbicara dengan nada tegas agar siswa sungkan menolak atau bertanya lebih lanjut.",
      analysis:
        "Penipu memanfaatkan kebiasaan sopan santun dan kepatuhan siswa untuk melewati proses verifikasi.",
    },
  ],
  keyTakeaways: [
    "Rasa terburu-buru adalah sinyal untuk berhenti sejenak, bukan untuk segera menuruti instruksi.",
    "Identitas di layar chat (nama dan foto profil) sangat mudah dipalsukan.",
    "Kamu selalu berhak menolak atau mengakhiri panggilan ketika merasa ditekan.",
  ],
  preventionRecommendations: [
    "Tarik napas dan beri jeda waktu sebelum merespons pesan yang bersifat mendesak.",
    "Jangan biarkan penelepon memandumu menekan tombol pengaturan di ponsel secara tergesa-gesa.",
    "Diskusikan pesan mencurigakan dengan wali kelas, guru, atau orang tua.",
  ],
  relatedScenarioIds: ["SC-01", "SC-02", "SC-05", "SC-06"],
};

export const materialPhishingPenipuan: Material = {
  id: "mat-03",
  slug: "phishing-dan-penipuan-digital",
  order: 3,
  title: "Phishing, Transaksi di Luar Platform, dan Jebakan Finansial",
  summary:
    "Cara mengenali tautan tiruan, bahaya bertransaksi di luar aplikasi marketplace resmi, serta pola penipuan tugas daring.",
  ringkasanDaftar:
    "Memahami perlindungan rekening bersama dan jebakan deposit tugas daring.",
  category: "PHISHING_DAN_PENIPUAN_DIGITAL",
  readingMinutes: 8,
  status: "published",
  updatedAt: "2026-11-05T09:00:00+07:00",
  learningObjectives: [
    "Membedakan komunikasi resmi di dalam aplikasi dengan ajakan pindah ke jalur pribadi.",
    "Memahami cara kerja perlindungan rekening bersama (escrow) pada marketplace.",
    "Mengenali pola umpan komisi awal dan permintaan deposit pada penipuan pekerjaan daring.",
  ],
  introduction:
    "Penipuan digital modern tidak selalu berbentuk halaman situs palsu. Banyak kasus bermula dari percakapan biasa di marketplace atau aplikasi pesan yang secara perlahan mengarahkan korban keluar dari jalur transaksi yang terlindungi.",
  sections: [
    {
      heading: "Bahaya keluar dari platform resmi (Off-Platform Transaction)",
      paragraphs: [
        "Aplikasi marketplace menyediakan rekening bersama (escrow) yang menahan uang pembeli hingga barang diterima. Penipu sering menawarkan potongan harga atau bebas biaya admin agar pembeli mau membatalkan pesanan di aplikasi dan mentransfer langsung.",
        "Begitu uang dikirim di luar aplikasi resmi, perlindungan transaksi otomatis gugur.",
      ],
    },
    {
      heading: "Jebakan komisi awal pada pekerjaan daring (Task Scam)",
      paragraphs: [
        "Pada modus pekerjaan paruh waktu palsu, penipu sengaja membayar komisi kecil untuk 1–2 tugas pertama agar korban percaya. Setelah itu, korban diminta menyetorkan uang deposit dengan jumlah yang terus meningkat untuk membuka tugas berikutnya.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Tawaran diskon perlengkapan kamera jika transfer langsung",
      situation:
        "Penjual meminta pembeli membatalkan pesanan di marketplace dan mengirim uang langsung ke rekening pribadi dengan iming-iming potongan Rp150.000.",
      analysis:
        "Diskon tersebut digunakan sebagai umpan agar transaksi keluar dari pengawasan sistem escrow marketplace.",
    },
  ],
  keyTakeaways: [
    "Jangan pernah memindahkan pembayaran marketplace ke transfer pribadi di luar aplikasi.",
    "Pekerjaan yang sah membayar pekerjanya, bukan meminta pekerja menyetorkan uang deposit.",
    "Periksa alamat domain dan saluran resmi sebelum mengisi data atau melakukan pembayaran.",
  ],
  preventionRecommendations: [
    "Selesaikan seluruh percakapan dan pembayaran jual-beli hanya di dalam aplikasi marketplace resmi.",
    "Tolak setiap tawaran kerja paruh waktu yang mensyaratkan top-up atau deposit saldo.",
    "Periksa kembali nama penerima pembayaran sebelum menekan tombol konfirmasi.",
  ],
  relatedScenarioIds: ["SC-04", "SC-05", "SC-07"],
};
