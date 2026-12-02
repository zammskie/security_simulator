import type {
  MaterialNewsEvidenceCard,
  MaterialQuizCard,
  MaterialScamDissectCard,
  MaterialVisualFlowCard,
} from "../../types";
import {
  MAT01_NEWS_REFERENCES,
  MAT02_NEWS_REFERENCES,
  MAT03_NEWS_REFERENCES,
} from "./news-references";

export const MAT01_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-01-b1-berita",
  tipe: "berita",
  sumberResmi: "Indonesia Anti-Scam Centre (IASC) - OJK, BI, Komdigi, & Polri",
  periode: "Laporan Publik Nov 2024 - 2025",
  judulBerita:
    "Kerugian Penipuan Digital Tembus Triliunan Rupiah, Kecepatan Lapor dan 2FA Jadi Benteng Utama",
  sorotanData: [
    {
      label: "Laporan kerugian tercatat IASC",
      nilai: "Menembus Rp9,1 triliun",
    },
    {
      label: "Pintu masuk yang sering terjadi",
      nilai: "Pembajakan akun chat & rekayasa sosial",
    },
    {
      label: "Kunci penyelamatan aset",
      nilai: "Verifikasi 2 langkah (2FA) & lapor cepat",
    },
  ],
  ringkasanKasus:
    "Sejak dibentuk Otoritas Jasa Keuangan bersama Satgas PASTI pada November 2024, Indonesia Anti-Scam Centre mencatat ratusan ribu laporan rekening terdampak penipuan daring. Banyak kejadian bermula dari satu akun komunikasi tanpa verifikasi dua langkah yang diambil alih lalu dipakai menghubungi teman dan keluarga korban.",
  pelajaranInti:
    "Satu akun pelajar tanpa verifikasi dua langkah tidak hanya membahayakan pemiliknya, tetapi juga seluruh teman sekelas, guru, dan keluarga di daftar kontaknya.",
  rujukanBerita: MAT01_NEWS_REFERENCES,
};

export const MAT01_ALUR_CARD: MaterialVisualFlowCard = {
  id: "mat-01-b2-alur",
  tipe: "alur_visual",
  judulAlur: "Ilustrasi Efek Domino Saat Satu Akun Pelajar Bocor",
  instruksi:
    "Klik tiap tahap untuk melihat perbedaan antara yang tampak di layar HP korban dan yang terjadi di balik layar.",
  tahap: [
    {
      id: "mat-01-alur-1",
      langkah: "1. Sandi Kembar Bocor",
      tampilanKorban:
        "Kamu mendaftar di situs kuis atau unduh templat gratis memakai email dan kata sandi yang sama dengan akun chat/medsos utama.",
      aksiPenipuDiBalikLayar:
        "Pelaku mencoba pasangan email dan sandi yang bocor itu secara otomatis ke berbagai layanan lain (credential stuffing).",
      titikPutusAman:
        "Bedakan kata sandi untuk akun sekolah, media sosial, dan layanan keuangan.",
    },
    {
      id: "mat-01-alur-2",
      langkah: "2. Masuk Tanpa 2FA",
      tampilanKorban:
        "Tidak ada notifikasi mencurigakan atau tiba-tiba sesi akunmu keluar sendiri saat malam hari.",
      aksiPenipuDiBalikLayar:
        "Karena verifikasi dua langkah (2FA) belum aktif, pelaku langsung masuk dan menguasai akun dari perangkat baru.",
      titikPutusAman:
        "Aktifkan verifikasi dua langkah (2FA) dan PIN akun di aplikasi chat serta email.",
    },
    {
      id: "mat-01-alur-3",
      langkah: "3. Menyamar ke Grup Kelas",
      tampilanKorban:
        "Teman sekelas menerima chat persis dari nomormu dan fotomu yang meminta bantuan dana mendadak.",
      aksiPenipuDiBalikLayar:
        "Pelaku membaca gaya bicaramu di riwayat chat lama lalu mengirim pesan serentak ke daftar kontak terdekat.",
      titikPutusAman:
        "Jika akun terasa diambil alih, segera beri tahu wali kelas dan teman lewat jalur lain.",
    },
    {
      id: "mat-01-alur-4",
      langkah: "4. Targetkan Pinjaman Darurat",
      tampilanKorban:
        "Teman yang iba langsung mentransfer ke nomor e-wallet asing karena mengira benar-benar kamu yang kesulitan.",
      aksiPenipuDiBalikLayar:
        "Begitu dana masuk ke rekening penampung, pelaku langsung memindahkan saldo dan memblokir korban.",
      titikPutusAman:
        "Biasakan menelepon suara langsung ke nomor asli teman sebelum mengirim uang atas permintaan chat.",
    },
  ],
};

export const MAT01_KUIS_CARD: MaterialQuizCard = {
  id: "mat-01-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Malam hari, akun chat sahabat sekelasmu tiba-tiba mengirim pesan: 'Pinjam Rp200.000 dulu ke nomor e-wallet baru ini ya, besok pagi di sekolah langsung kuganti, darurat banget.' Apa langkah paling aman?",
  pilihan: [
    {
      id: "a",
      teks: "Langsung transfer dulu supaya cepat membantu, nanti baru tanya besok di sekolah.",
    },
    {
      id: "b",
      teks: "Tahan pengiriman uang, lalu hubungi teman itu lewat telepon suara atau tanya di grup kelas untuk memastikan akunnya tidak dibajak.",
    },
    {
      id: "c",
      teks: "Balas chat itu dengan menanyakan nama lengkapnya; kalau jawabannya benar berarti aman.",
    },
  ],
  jawabanBenarId: "b",
  penjelasan:
    "Penipu yang membajak akun bisa membaca riwayat chat lama sehingga tahu nama dan kebiasaan temanmu. Verifikasi paling aman adalah lewat panggilan suara langsung atau saluran terpisah sebelum mengirim uang.",
};

export const MAT02_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-02-b1-berita",
  tipe: "berita",
  sumberResmi: "Satgas PASTI & Otoritas Jasa Keuangan (OJK)",
  periode: "Peringatan Publik Modus Rekayasa Sosial",
  judulBerita:
    "Mayoritas Korban Penipuan Digital Menyerahkan Akses Karena Tekanan Psikologis, Bukan Peretasan Sistem",
  sorotanData: [
    {
      label: "Senjata utama pelaku",
      nilai: "Urgensi sempit & pencatutan otoritas",
    },
    {
      label: "Taktik saat korban ragu",
      nilai: "Panggilan suara mendadak (fake call)",
    },
    {
      label: "Penangkal paling efektif",
      nilai: "Jeda tenang & tutup telepon sepihak",
    },
  ],
  ringkasanKasus:
    "Edukasi resmi OJK dan Satgas PASTI menegaskan bahwa sebagian besar pembobolan rekening maupun akun di Indonesia berawal dari manipulasi psikologis (social engineering). Pelaku menyamar sebagai kurir ekspedisi, petugas bank, atau staf instansi lalu memasang tenggat hitungan menit agar korban panik.",
  pelajaranInti:
    "Semakin keras lawan bicara mendesakmu bertindak detik ini juga tanpa sempat bertanya kepada orang rumah, semakin kuat indikasi bahwa itu adalah rekayasa sosial.",
  rujukanBerita: MAT02_NEWS_REFERENCES,
};

export const MAT02_BEDAH_CARD: MaterialScamDissectCard = {
  id: "mat-02-b2-bedah",
  tipe: "bedah_pesan",
  pengirim: "Admin Gudang Ekspedisi (+62 858-0091-4421)",
  waktu: "19.42 WIB",
  instruksi:
    "Klik potongan kalimat pada pesan berikut untuk menemukan taktik manipulasi psikologi yang dipakai pelaku.",
  segmen: [
    {
      id: "s1",
      teks: "Selamat malam Kak, saya Kepala Bagian Sortir Gudang Pusat.",
      tandaBahaya: true,
      penjelasan:
        "Pencatutan otoritas: menyebut jabatan tinggi dari nomor pribadi agar penerima merasa sungkan membantah atau mengecek ulang.",
    },
    {
      id: "s2",
      teks: "Paket atas nama keluarga Kakak baru tiba di Semarang.",
      tandaBahaya: false,
      penjelasan:
        "Kalimat pembuka yang terdengar wajar dan umum supaya korban terpancing menanggapi.",
    },
    {
      id: "s3",
      teks: "Jika dalam 15 menit tidak dikonfirmasi lewat berkas yang saya kirim, paket langsung hangus dan dikenai denda administrasi.",
      tandaBahaya: true,
      penjelasan:
        "Urgensi buatan dan ancaman kerugian: tenggat 15 menit serta ancaman denda sengaja dibuat agar kamu panik dan melewatkan pemeriksaan.",
    },
    {
      id: "s4",
      teks: "Saya telepon sekarang ya Kak, tolong langsung diangkat supaya saya pandu buka pengaturannya.",
      tandaBahaya: true,
      penjelasan:
        "Eskalasi panggilan suara: pelaku sengaja berpindah ke telepon agar kamu terdesak secara lisan dan menuruti panduan membuka izin HP.",
    },
  ],
};

export const MAT02_KUIS_CARD: MaterialQuizCard = {
  id: "mat-02-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Seseorang berfoto profil seragam meneleponmu dengan nada tegas dan meminta kamu segera mengikuti panduannya membuka menu pengaturan ponsel sebelum batas waktu habis. Apa tindakan terbaik?",
  pilihan: [
    {
      id: "a",
      teks: "Ikuti saja arahannya dulu karena foto profilnya berseragam dan nadanya terdengar resmi.",
    },
    {
      id: "b",
      teks: "Tetap di telepon sambil menuruti sebagian langkah supaya tidak dianggap tidak sopan.",
    },
    {
      id: "c",
      teks: "Tolak dengan tenang, akhiri panggilan, lalu cek kebenaran klaim lewat aplikasi resmi atau tanyakan ke orang tua dan guru.",
    },
  ],
  jawabanBenarId: "c",
  penjelasan:
    "Foto profil berseragam dan nada tegas sangat mudah dipalsukan. Kamu selalu berhak menutup panggilan kapan saja bila merasa ditekan atau diarahkan membuka pengaturan sensitif.",
};

export const MAT03_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-03-b1-berita",
  tipe: "berita",
  sumberResmi: "Dittipidsiber Bareskrim Polri & Satgas PASTI",
  periode: "Pengungkapan Kasus Penipuan Daring",
  judulBerita:
    "Jebakan Komisi Kerja Paruh Waktu dan Transaksi Luar Aplikasi Sasar Pelajar serta Pencari Uang Tambahan",
  sorotanData: [
    {
      label: "Umpan awal task scam",
      nilai: "Komisi kecil cair di 1-2 tugas pertama",
    },
    {
      label: "Titik jebakan utama",
      nilai: "Kewajiban setor deposit bertingkat",
    },
    {
      label: "Risiko bayar di luar aplikasi",
      nilai: "Hilangnya perlindungan rekening bersama",
    },
  ],
  ringkasanKasus:
    "Kepolisian dan Satgas PASTI berulang kali menerima laporan korban yang tergiur pekerjaan paruh waktu menyukai video atau memberi ulasan toko daring, serta pembeli barang murah yang diajak transfer ke rekening pribadi. Begitu dana keluar dari jalur resmi, pelaku memutus komunikasi.",
  pelajaranInti:
    "Diskon besar di luar aplikasi resmi dan komisi instan dari tugas sepele adalah umpan yang sengaja disiapkan penipu untuk mengincar dana yang jauh lebih besar.",
  rujukanBerita: MAT03_NEWS_REFERENCES,
};

export const MAT03_ALUR_CARD: MaterialVisualFlowCard = {
  id: "mat-03-b2-alur",
  tipe: "alur_visual",
  judulAlur: "Ilustrasi Skema Umpan Komisi pada Jebakan Kerja Paruh Waktu (Task Scam)",
  instruksi:
    "Telusuri tiap tahap untuk memahami mengapa banyak korban baru sadar setelah menyetor uang berkali-kali.",
  tahap: [
    {
      id: "mat-03-alur-1",
      langkah: "1. Tawaran Tugas Mudah",
      tampilanKorban:
        "Kamu diajak masuk grup kerja paruh waktu: cukup tekan suka pada tautan toko atau video lalu kirim tangkapan layar.",
      aksiPenipuDiBalikLayar:
        "Pelaku mengumpulkan calon korban sebanyak mungkin dan menanamkan kesan pekerjaan itu mudah serta menguntungkan.",
      titikPutusAman:
        "Curigai tawaran penghasilan besar hanya dari menekan tombol suka atau komentar.",
    },
    {
      id: "mat-03-alur-2",
      langkah: "2. Komisi Kecil Cair",
      tampilanKorban:
        "Setelah 1 sampai 2 tugas ringan, uang Rp20.000 sampai Rp30.000 benar-benar masuk ke rekeningmu.",
      aksiPenipuDiBalikLayar:
        "Pembayaran awal ini adalah biaya umpan agar rasa curigamu hilang dan kamu yakin grup tersebut terpercaya.",
      titikPutusAman:
        "Jangan jadikan pencairan komisi kecil di awal sebagai bukti bahwa program itu aman.",
    },
    {
      id: "mat-03-alur-3",
      langkah: "3. Wajib Setor Deposit",
      tampilanKorban:
        "Untuk membuka tugas bernilai besar, admin meminta kamu mentransfer uang deposit ratusan ribu rupiah terlebih dahulu.",
      aksiPenipuDiBalikLayar:
        "Di tahap inilah penipuan dimulai: pelaku memanen setoran dari korban yang sudah terlanjur percaya.",
      titikPutusAman:
        "Pekerjaan yang sah membayar pekerjanya, bukan meminta pekerja menyetorkan uang deposit.",
    },
    {
      id: "mat-03-alur-4",
      langkah: "4. Dana Tertahan & Top-Up Lagi",
      tampilanKorban:
        "Admin mengaku ada kesalahan sistem dan uangmu hanya bisa cair jika menyetor paket tambahan yang lebih besar.",
      aksiPenipuDiBalikLayar:
        "Pelaku memanfaatkan rasa sayang atas uang sebelumnya (sunk cost) agar korban terus mentransfer sampai kehabisan dana.",
      titikPutusAman:
        "Segera berhenti mentransfer, simpan seluruh bukti percakapan, dan laporkan ke orang tua atau aparat.",
    },
  ],
};

export const MAT03_BEDAH_CARD: MaterialScamDissectCard = {
  id: "mat-03-b2-bedah",
  tipe: "bedah_pesan",
  pengirim: "Toko Lensa Kamera Murah (Chat Pribadi)",
  waktu: "15.10 WIB",
  instruksi:
    "Klik kalimat pada penawaran jual-beli berikut untuk mengenali ciri ajakan keluar dari sistem rekening bersama.",
  segmen: [
    {
      id: "s1",
      teks: "Halo Kak, stok lensa kamera yang Kakak tanyakan masih tersedia 1 unit lagi.",
      tandaBahaya: false,
      penjelasan:
        "Informasi ketersediaan stok merupakan percakapan jual-beli yang wajar.",
    },
    {
      id: "s2",
      teks: "Kalau mau hemat potongan Rp150.000 dan bebas biaya admin, batalkan saja pesanan di aplikasi marketplace.",
      tandaBahaya: true,
      penjelasan:
        "Iming-iming diskon bersyarat membatalkan pesanan: tujuan utamanya mengeluarkan transaksimu dari perlindungan rekening bersama (escrow).",
    },
    {
      id: "s3",
      teks: "Langsung transfer ke rekening pribadi admin kami sekarang ya, mumpung belum diambil pembeli lain.",
      tandaBahaya: true,
      penjelasan:
        "Desakan transfer ke rekening perorangan: begitu uang berpindah langsung, marketplace tidak bisa lagi menahan atau mengembalikan danamu.",
    },
  ],
};

export const MAT03_KUIS_CARD: MaterialQuizCard = {
  id: "mat-03-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Sebuah grup kerja paruh waktu online sudah mentransfer komisi Rp30.000 dari dua tugas pertamamu. Kini admin meminta kamu menyetor deposit Rp300.000 untuk membuka tugas berhadiah Rp420.000. Apa keputusan yang tepat?",
  pilihan: [
    {
      id: "a",
      teks: "Ikut setor karena sebelumnya komisi Rp30.000 terbukti benar-benar dibayar.",
    },
    {
      id: "b",
      teks: "Tolak setoran deposit dan keluar dari grup karena itu pola khas jebakan task scam.",
    },
    {
      id: "c",
      teks: "Setor separuhnya dulu sambil melihat apakah anggota grup lain berhasil mencairkan.",
    },
  ],
  jawabanBenarId: "b",
  penjelasan:
    "Komisi kecil di awal dan testimoni anggota grup lain (yang sering kali akun buatan komplotan) sengaja dipakai sebagai umpan. Tolak setiap pekerjaan yang meminta setoran uang dari pekerja.",
};
