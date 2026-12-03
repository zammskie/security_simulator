import type { Material } from "../../types";

export const materialKeamananOtp: Material = {
  id: "mat-04",
  slug: "keamanan-akun-dan-kode-otp",
  order: 4,
  title: "Keamanan Akun, Kode OTP, dan Layanan Pelanggan Palsu",
  summary:
    "Memahami mengapa kode OTP setara dengan kunci pintu akunmu dan bagaimana mengenali akun Customer Service tiruan.",
  ringkasanDaftar:
    "Menjaga kerahasiaan kode OTP dari akun layanan pelanggan tiruan.",
  category: "KEAMANAN_AKUN_DAN_OTP",
  readingMinutes: 6,
  status: "published",
  updatedAt: "2026-11-08T08:00:00+07:00",
  learningObjectives: [
    "Menjelaskan fungsi One-Time Password (OTP) dalam proses masuk dan pemulihan akun.",
    "Mengenali modus akun Customer Service palsu yang membalas keluhan pengguna di media sosial.",
    "Menjaga kerahasiaan OTP, PIN, dan kode pemulihan dalam situasi apa pun.",
  ],
  introduction:
    "Kode OTP (One-Time Password) adalah kode verifikasi sekali pakai yang dikirim ke nomor telepon atau emailmu untuk memastikan bahwa kamulah pemilik sah sebuah akun. Siapa pun yang memperoleh kode tersebut dapat mengambil alih akunmu dalam hitungan detik.",
  sections: [
    {
      heading: "Mengapa petugas resmi tidak pernah meminta OTP",
      paragraphs: [
        "Sistem layanan digital dirancang sehingga petugas Customer Service resmi tidak membutuhkan kode OTP pengguna untuk memeriksa kendala teknis. Oleh karena itu, setiap permintaan kode OTP—baik melalui chat maupun telepon—dapat dipastikan merupakan upaya pengambilalihan akun.",
      ],
      points: [
        "Pesan SMS OTP resmi selalu mencantumkan peringatan larangan berbagi kode.",
        "Kode OTP hanya dimasukkan sendiri oleh pemilik akun pada aplikasi resmi, bukan didiktekan atau dikirim lewat chat.",
      ],
    },
    {
      heading: "Modus Customer Service palsu di media sosial",
      paragraphs: [
        "Penipu memantau komentar pengguna yang mengeluhkan gangguan layanan di akun resmi, lalu menghubungi korban menggunakan akun tiruan dengan nama seperti '@bantuan_resmi_id'.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Akun bantuan tiruan meminta OTP untuk sinkronisasi akun",
      situation:
        "Korban dihubungi akun yang memakai logo perusahaan dan diminta menyebutkan 6 digit kode SMS agar akunnya tidak terblokir.",
      analysis:
        "Kode yang dikirim korban sebenarnya digunakan pelaku untuk masuk ke akun korban dari perangkat baru.",
    },
  ],
  keyTakeaways: [
    "Jangan pernah memberikan kode OTP kepada siapa pun, termasuk pihak yang mengaku Customer Service.",
    "Layanan pelanggan resmi hanya diakses melalui pusat bantuan di dalam aplikasi atau situs resmi.",
    "Verifikasi dua langkah (PIN tambahan) memberikan perlindungan ekstra jika SMS OTP terintip.",
  ],
  preventionRecommendations: [
    "Abaikan dan laporkan akun yang meminta kode OTP atau PIN melalui pesan pribadi.",
    "Hubungi pusat bantuan hanya melalui menu resmi di dalam aplikasi terkait.",
    "Segera cabut perangkat tidak dikenal pada menu perangkat tertaut apabila merasa curiga.",
  ],
  relatedScenarioIds: ["SC-03", "SC-01"],
};

export const materialKeamananAplikasi: Material = {
  id: "mat-05",
  slug: "keamanan-aplikasi-apk-dan-izin-perangkat",
  order: 5,
  title: "Keamanan Aplikasi, Berkas .APK, dan Izin Sensitif Perangkat",
  summary:
    "Membedakan berkas dokumen dengan pemasang aplikasi (.apk), memahami risiko izin SMS/Notifikasi/Aksesibilitas, serta bahaya remote access.",
  ringkasanDaftar:
    "Membedakan berkas foto asli dari aplikasi .apk penyadap pesan SMS.",
  category: "KEAMANAN_APLIKASI_DAN_PERANGKAT",
  readingMinutes: 8,
  status: "published",
  updatedAt: "2026-11-10T09:00:00+07:00",
  learningObjectives: [
    "Membedakan ekstensi berkas gambar/dokumen (.jpg, .png, .pdf) dari paket aplikasi Android (.apk).",
    "Menjelaskan bahaya pemberian izin SMS Access, Notification Access, dan Accessibility Access pada aplikasi tidak resmi.",
    "Memahami mengapa izin yang sempat diberikan tetap meninggalkan risiko kompromi meskipun kemudian dicabut.",
    "Mengenali bahaya membuka akses kendali jarak jauh (remote access) atas permintaan pihak luar.",
  ],
  introduction:
    "Salah satu modus paling berbahaya di Indonesia adalah pengiriman berkas aplikasi (.apk) yang disamarkan sebagai foto paket kurir, surat undangan, atau dokumen sekolah. Selain itu, penipu juga dapat menyamar sebagai teknisi untuk meminta akses kendali jarak jauh ke perangkatmu.",
  sections: [
    {
      heading: "Foto dan dokumen tidak pernah berekstensi .apk",
      paragraphs: [
        "Berkas berekstensi .apk (Android Package Kit) adalah pemasang aplikasi. Apabila seseorang mengirim berkas bernama 'Lihat_Foto_Paket_COD.apk' dan memintamu membukanya, kamu sebenarnya sedang diminta memasang aplikasi ke dalam ponselmu.",
      ],
    },
    {
      heading: "Tiga izin kritis yang diincar aplikasi berbahaya",
      paragraphs: [
        "Begitu aplikasi berbahaya terpasang, ia akan meminta izin sensitif agar dapat menyadap informasi dari perangkatmu:",
      ],
      points: [
        "Izin Akses SMS (SMS Access) — Membaca seluruh SMS masuk, termasuk kode OTP bank dan dompet digital.",
        "Izin Akses Notifikasi (Notification Access) — Membaca pesan chat dan kode rahasia yang muncul di bilah notifikasi atas layar.",
        "Izin Aksesibilitas (Accessibility Access) — Membaca seluruh tampilan layar dan mengetuk tombol secara otomatis tanpa sepengetahuanmu.",
      ],
    },
    {
      heading: "Mengapa mencabut izin setelah diberikan tetap berisiko (Kompromi Parsial)",
      paragraphs: [
        "Aplikasi berbahaya bekerja secara otomatis begitu izin diaktifkan. Meskipun kamu hanya mengaktifkan satu izin sensitif lalu mencabutnya kembali beberapa saat kemudian, aplikasi tersebut mungkin sudah sempat membaca SMS atau notifikasi yang ada. Karena itu, pencegahan harus dilakukan sejak awal dengan tidak memasang berkas .apk dari chat.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Kurir palsu mengirim berkas Lihat_Foto_Paket_COD.apk",
      situation:
        "Pengirim mengaku label paket luntur dan meminta korban membuka berkas .apk serta mengaktifkan izin agar foto resi tampil.",
      analysis:
        "Permintaan izin SMS, Notifikasi, dan Aksesibilitas sama sekali tidak relevan untuk menampilkan sebuah foto.",
    },
  ],
  keyTakeaways: [
    "Jangan pernah membuka atau memasang berkas berekstensi .apk yang dikirim melalui aplikasi chat.",
    "Izin SMS, Notification, dan Accessibility adalah tiga izin kritis yang tidak boleh diberikan sembarangan.",
    "Tolak setiap permintaan berbagi layar atau kode aplikasi kendali jarak jauh (remote access) dari pihak tidak dikenal.",
  ],
  preventionRecommendations: [
    "Pasang aplikasi hanya melalui toko aplikasi resmi seperti Google Play Store.",
    "Periksa ekstensi berkas pada setiap lampiran yang masuk di aplikasi pesan.",
    "Pastikan fitur pemasangan aplikasi dari sumber tidak dikenal (Unknown Sources) selalu nonaktif.",
  ],
  relatedScenarioIds: ["SC-01", "SC-08"],
};

export const materialVerifikasiInformasi: Material = {
  id: "mat-06",
  slug: "verifikasi-informasi-dan-transaksi-digital",
  order: 6,
  title: "Teknik Verifikasi Informasi, Saluran Resmi, dan Keamanan QRIS",
  summary:
    "Langkah praktis memeriksa bukti digital di Evidence Inspector: nomor pengirim, resi, klaim investasi, hingga nama merchant QRIS.",
  ringkasanDaftar:
    "Mengecek klaim lewat jalur resmi terpisah dan membaca konfirmasi QRIS.",
  category: "VERIFIKASI_INFORMASI_DIGITAL",
  readingMinutes: 7,
  status: "published",
  updatedAt: "2026-11-12T10:00:00+07:00",
  learningObjectives: [
    "Menerapkan pemeriksaan bukti secara sistematis (pengirim, isi pesan, tautan/berkas, dan saluran pembanding).",
    "Memverifikasi kebenaran informasi menggunakan saluran resmi yang dikendalikan sendiri (out-of-band verification).",
    "Memeriksa nama merchant dan detail transaksi pada layar pratinjau QRIS sebelum konfirmasi pembayaran.",
  ],
  introduction:
    "Kebiasaan paling efektif untuk mematahkan rekayasa sosial adalah melakukan verifikasi melalui jalur independen. Jangan pernah mengandalkan informasi yang diberikan oleh pihak yang sedang menghubungimu untuk membuktikan keaslian dirinya sendiri.",
  sections: [
    {
      heading: "Verifikasi melalui jalur terpisah (Out-of-Band Verification)",
      paragraphs: [
        "Jika ada pesan mengaku kurir paket, periksa status pesanan langsung di aplikasi marketplace tempat kamu berbelanja. Jika ada pesan mengaku guru atau staf sekolah, tanyakan di grup resmi kelas atau hubungi nomor wali kelas yang sudah kamu simpan sebelumnya.",
      ],
    },
    {
      heading: "Memeriksa pratinjau pembayaran QRIS dan klaim finansial",
      paragraphs: [
        "Kode QR tidak dapat dibaca secara visual oleh manusia. Saat memindai QRIS, layar konfirmasi aplikasi akan menampilkan nama merchant dan lokasi penerima. Pastikan nama tersebut sesuai dengan pihak yang kamu tuju sebelum memasukkan PIN.",
      ],
      points: [
        "Cocokkan nama merchant pada layar pratinjau dengan nama toko atau instansi resmi.",
        "Uji setiap tawaran investasi dengan prinsip 2L: apakah keuntungannya Logis dan apakah penyelenggaranya Legal.",
      ],
    },
  ],
  caseExamples: [
    {
      title: "Nama merchant QRIS berbeda dengan nama koperasi",
      situation:
        "Saat memindai kode QR yang dikirim lewat chat untuk membayar iuran, layar aplikasi menampilkan nama toko pribadi di kota lain.",
      analysis:
        "Pemeriksaan layar konfirmasi sebelum memasukkan PIN mencegah dana terkirim ke rekening yang salah.",
    },
  ],
  keyTakeaways: [
    "Gunakan saluran resmi yang kamu buka sendiri untuk memeriksa kebenaran pesan masuk.",
    "Periksa detail pengirim, ekstensi berkas, dan nama penerima pembayaran sebelum mengambil keputusan.",
    "Jangan ragu membatalkan transaksi apabila data penerima tidak sesuai.",
  ],
  preventionRecommendations: [
    "Biasakan mengeklik dan memeriksa detail bukti sebelum membalas pesan yang meminta tindakan penting.",
    "Selalu baca layar konfirmasi nama merchant saat bertransaksi menggunakan QRIS.",
    "Simpan daftar kontak resmi sekolah dan layanan penting agar mudah melakukan konfirmasi silang.",
  ],
  relatedScenarioIds: ["SC-01", "SC-02", "SC-06", "SC-07"],
};
