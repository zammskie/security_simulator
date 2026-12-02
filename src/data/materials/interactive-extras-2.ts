import type {
  MaterialNewsEvidenceCard,
  MaterialQuizCard,
  MaterialScamDissectCard,
  MaterialVisualFlowCard,
} from "../../types";
import {
  MAT04_NEWS_REFERENCES,
  MAT05_NEWS_REFERENCES,
  MAT06_NEWS_REFERENCES,
} from "./news-references";

export const MAT04_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-04-b1-berita",
  tipe: "berita",
  sumberResmi: "Bareskrim Polri, Perbankan Nasional, & Kementerian Komdigi",
  periode: "Peringatan Keamanan Akun Digital",
  judulBerita:
    "Sindikat Akun Customer Service Palsu Pantau Keluhan Warganet di Kolom Komentar Media Sosial",
  sorotanData: [
    {
      label: "Target pantauan pelaku",
      nilai: "Komentar keluhan pengguna di medsos",
    },
    {
      label: "Kunci yang diincar",
      nilai: "6 digit kode OTP SMS atau WhatsApp",
    },
    {
      label: "Kebijakan layanan resmi",
      nilai: "Petugas asli 0 kali meminta kode OTP",
    },
  ],
  ringkasanKasus:
    "Berbagai bank nasional, penyedia dompet digital, dan kepolisian memperingatkan maraknya akun tiruan berlogo resmi yang membalas keluhan nasabah lebih cepat daripada admin asli. Pelaku mengarahkan korban ke pesan pribadi atau formulir palsu lalu meminta kode OTP dengan dalih pembatalan transaksi.",
  pelajaranInti:
    "Kecepatan membalas di media sosial dan kemiripan logo bukanlah bukti keaslian; siapa pun yang meminta kode OTP atau PIN pasti sedang mencoba membajak akunmu.",
  rujukanBerita: MAT04_NEWS_REFERENCES,
};

export const MAT04_BEDAH_CARD: MaterialScamDissectCard = {
  id: "mat-04-b2-bedah",
  tipe: "bedah_pesan",
  pengirim: "@bantuan_pusat_id (Pesan Langsung)",
  waktu: "14.18 WIB",
  instruksi:
    "Klik bagian pesan yang menunjukkan ciri akun layanan pelanggan palsu pemburu kode OTP.",
  segmen: [
    {
      id: "s1",
      teks: "Halo Kak, kami dari @bantuan_pusat_id melihat komentar keluhan Kakak tadi.",
      tandaBahaya: true,
      penjelasan:
        "Akun tidak terverifikasi yang menyergap dari kolom komentar: nama akun memakai garis bawah dan langsung mengirim DM tanpa tiket resmi.",
    },
    {
      id: "s2",
      teks: "Kami mendeteksi aktivitas mencurigakan sehingga saldo Kakak akan dibekukan dalam 5 menit.",
      tandaBahaya: true,
      penjelasan:
        "Ancaman pembekuan cepat: menakut-nakuti korban agar panik dan tidak sempat membuka menu bantuan asli di dalam aplikasi.",
    },
    {
      id: "s3",
      teks: "Segera kirim 6 digit kode SMS yang baru masuk ke nomor Kakak untuk membatalkan pemblokiran.",
      tandaBahaya: true,
      penjelasan:
        "Permintaan kode OTP: kode 6 digit di SMS adalah kunci masuk perangkat baru milik pelaku, bukan kode pembatalan blokir.",
    },
  ],
};

export const MAT04_KUIS_CARD: MaterialQuizCard = {
  id: "mat-04-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Setelah menulis keluhan top-up tertunda di komentar media sosial, sebuah akun berlogo perusahaan langsung mengirim DM dan meminta kamu membacakan kode SMS 6 digit agar saldo segera masuk. Apa langkahmu?",
  pilihan: [
    {
      id: "a",
      teks: "Abaikan dan laporkan akun tersebut, lalu ajukan bantuan hanya melalui menu Pusat Bantuan di dalam aplikasi resmi.",
    },
    {
      id: "b",
      teks: "Kirim kode SMS tersebut asal jangan memberitahukan PIN aplikasi.",
    },
    {
      id: "c",
      teks: "Minta akun tersebut mengirim foto kartu pegawai dulu; jika ada kartu pegawai baru kirim kodenya.",
    },
  ],
  jawabanBenarId: "a",
  penjelasan:
    "Kartu pegawai maupun logo perusahaan sangat mudah diedit. Petugas resmi tidak pernah membutuhkan kode OTP pengguna untuk membantu kendala transaksi.",
};

export const MAT05_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-05-b1-berita",
  tipe: "berita",
  sumberResmi: "Dittipidsiber Bareskrim Polri & Badan Siber dan Sandi Negara (BSSN)",
  periode: "Pengungkapan Kasus Malware APK Kurir & Undangan",
  judulBerita:
    "Sindikat Penipuan 'Foto Paket.apk' Ditangkap: Aplikasi Jahat Sadap SMS OTP dari Belakang Layar",
  sorotanData: [
    {
      label: "Kedok berkas berbahaya",
      nilai: "Foto Paket.apk, Cek Resi.apk, Undangan.apk",
    },
    {
      label: "Cara kerja di perangkat",
      nilai: "Menyadap SMS masuk (SMS stealer) otomatis",
    },
    {
      label: "Dampak saat izin aktif",
      nilai: "OTP bank & dompet digital bocor ke pelaku",
    },
  ],
  ringkasanKasus:
    "Bareskrim Polri membongkar jaringan pelaku yang menyebarkan berkas aplikasi Android (.apk) berkedok resi kurir ekspedisi lewat pesan WhatsApp. BSSN menjelaskan bahwa berkas tersebut bukan gambar, melainkan program penyadap SMS yang meneruskan seluruh kode OTP korban ke server pelaku secara diam-diam.",
  pelajaranInti:
    "Foto asli selalu berekstensi .jpg, .png, atau .webp; berkas berakhiran .apk di ruang obrolan adalah pemasang aplikasi yang tidak boleh diketuk atau dipasang.",
  rujukanBerita: MAT05_NEWS_REFERENCES,
};

export const MAT05_ALUR_CARD: MaterialVisualFlowCard = {
  id: "mat-05-b2-alur",
  tipe: "alur_visual",
  judulAlur: "Ilustrasi Cara Kerja Malware 'Foto Paket.apk' Menguras Saldo Korban",
  instruksi:
    "Klik setiap langkah untuk melihat bagaimana satu klik pada berkas .apk bisa berujung kebocoran kode OTP.",
  tahap: [
    {
      id: "mat-05-alur-1",
      langkah: "1. Kirim File .APK",
      tampilanKorban:
        "Di ruang chat muncul lampiran bernama 'Foto-Paket.apk' disertai alasan kurir bahwa resi luntur terkena hujan.",
      aksiPenipuDiBalikLayar:
        "Pelaku tidak mengirim gambar sama sekali, melainkan file pemasang aplikasi Android berbahaya yang disamarkan namanya.",
      titikPutusAman:
        "Periksa akhiran ekstensi berkas: tolak dan jangan ketuk berkas berakhiran .apk dari chat.",
    },
    {
      id: "mat-05-alur-2",
      langkah: "2. Minta Izin SMS & Notifikasi",
      tampilanKorban:
        "Saat dipasang, muncul jendela sistem meminta izin membaca SMS, mengakses notifikasi, atau mengaktifkan aksesibilitas.",
      aksiPenipuDiBalikLayar:
        "Aplikasi tidak butuh izin itu untuk menampilkan foto; izin diminta agar program jahat mendapat akses penuh ke pesan masuk.",
      titikPutusAman:
        "Pastikan opsi 'Pasang aplikasi dari sumber tidak dikenal' tetap mati dan tolak izin SMS.",
    },
    {
      id: "mat-05-alur-3",
      langkah: "3. Sadap OTP di Balik Layar",
      tampilanKorban:
        "Layar HP tampak kosong atau aplikasi langsung menutup sendiri sehingga korban mengira file hanya rusak.",
      aksiPenipuDiBalikLayar:
        "Program bekerja diam-diam di latar belakang meneruskan setiap SMS masuk, termasuk kode OTP bank dan e-wallet, ke perangkat pelaku.",
      titikPutusAman:
        "Jika terlanjur terpasang, segera matikan koneksi internet, hapus aplikasi asing, dan hubungi bank resmi.",
    },
    {
      id: "mat-05-alur-4",
      langkah: "4. Kuras Akun Keuangan",
      tampilanKorban:
        "Korban baru menyadari ada transaksi keluar atau perubahan sandi akun tanpa pernah merasa membagikan kode.",
      aksiPenipuDiBalikLayar:
        "Dengan kode OTP yang tersadap otomatis, pelaku menyelesaikan verifikasi login dan memindahkan saldo korban.",
      titikPutusAman:
        "Selalu cek status paket hanya lewat aplikasi belanja resmi tempatmu memesan.",
    },
  ],
};

export const MAT05_BEDAH_CARD: MaterialScamDissectCard = {
  id: "mat-05-b2-bedah",
  tipe: "bedah_pesan",
  pengirim: "Kurir Pengiriman (+62 857-2210-6634)",
  waktu: "16.05 WIB",
  instruksi:
    "Klik setiap bagian pesan kurir fiktif berikut untuk melatih ketelitian forensik sebelum menghadapi simulasi.",
  segmen: [
    {
      id: "s1",
      teks: "Halo Kak, paket COD rumah Kakak tidak ada nomor resi dan nama tokonya karena label basah kena hujan.",
      tandaBahaya: true,
      penjelasan:
        "Menghindari detail yang bisa dicek: penipu sengaja tidak menyebut nomor resi atau nama toko agar kamu tidak bisa mengeceknya di aplikasi belanja.",
    },
    {
      id: "s2",
      teks: "Tolong cek dulu barangnya lewat lampiran ini: [Berkas: Lihat_Foto_Paket_COD.apk - 4,2 MB].",
      tandaBahaya: true,
      penjelasan:
        "Ekstensi .apk berbahaya: berkas foto tidak pernah berekstensi .apk maupun berukuran beberapa megabita seperti pemasang aplikasi.",
    },
    {
      id: "s3",
      teks: "Nanti kalau muncul peringatan keamanan HP, tekan Izinkan saja supaya foto resinya terbuka.",
      tandaBahaya: true,
      penjelasan:
        "Menyuruh mematikan pengaman perangkat: membuka gambar di chat tidak pernah membutuhkan izin keamanan atau instalasi.",
    },
  ],
};

export const MAT05_KUIS_CARD: MaterialQuizCard = {
  id: "mat-05-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Saat kamu bertanya kenapa foto paket berbentuk file .apk, pengirim menjawab: 'Itu aplikasi resmi dari alat scanner gudang supaya fotonya HD.' Apa respons paling tepat?",
  pilihan: [
    {
      id: "a",
      teks: "Buka sebentar saja untuk melihat fotonya, lalu langsung hapus aplikasinya setelah selesai.",
    },
    {
      id: "b",
      teks: "Tetap tolak membuka file .apk dan cek status pengiriman langsung di aplikasi belanja resmi tempat memesan.",
    },
    {
      id: "c",
      teks: "Minta pengirim mengirim file .apk yang ukurannya lebih kecil agar lebih aman.",
    },
  ],
  jawabanBenarId: "b",
  penjelasan:
    "Sekali berkas .apk dipasang dan diberi izin, penyadapan SMS atau notifikasi dapat terjadi dalam hitungan detik meski langsung dihapus. Ekspedisi resmi tidak pernah mewajibkan penerima memasang file .apk dari chat.",
};

export const MAT06_BERITA_CARD: MaterialNewsEvidenceCard = {
  id: "mat-06-b1-berita",
  tipe: "berita",
  sumberResmi: "Bank Indonesia (BI), OJK, & Kementerian Komdigi",
  periode: "Pedoman Transaksi Aman & Cek Saluran Resmi",
  judulBerita:
    "Kasus Penempelan dan Pengiriman QRIS Palsu Ingatkan Pentingnya Membaca Nama Merchant Sebelum Ketik PIN",
  sorotanData: [
    {
      label: "Celah yang dimanfaatkan",
      nilai: "Langsung ketik PIN tanpa baca nama penerima",
    },
    {
      label: "Prinsip cek tawaran uang OJK",
      nilai: "2L: Pastikan Legal dan keuntungannya Logis",
    },
    {
      label: "Standar verifikasi pesan",
      nilai: "Cek silang lewat saluran terpisah",
    },
  ],
  ringkasanKasus:
    "Bank Indonesia bersama aparat penegak hukum mengungkap kasus penggantian stiker kode QRIS di tempat umum serta pengiriman gambar QR pembayaran palsu melalui chat. Korban yang terburu-buru menekan bayar tanpa mencocokkan nama merchant pada layar pratinjau akhirnya mengirim dana ke rekening pelaku.",
  pelajaranInti:
    "Mata manusia tidak bisa membaca isi pola kotak kode QR, sehingga layar pratinjau nama penerima sebelum mengetik PIN adalah benteng terakhir uangmu.",
  rujukanBerita: MAT06_NEWS_REFERENCES,
};

export const MAT06_ALUR_CARD: MaterialVisualFlowCard = {
  id: "mat-06-b2-alur",
  tipe: "alur_visual",
  judulAlur: "Ilustrasi 4 Langkah Verifikasi Jalur Terpisah (Out-of-Band Verification)",
  instruksi:
    "Ikuti urutan langkah berikut setiap kali menerima pesan mendadak yang mengaku dari pihak resmi.",
  tahap: [
    {
      id: "mat-06-alur-1",
      langkah: "1. Terima Klaim Mendesak",
      tampilanKorban:
        "Masuk pesan mengatasnamakan sekolah, kurir, atau bank yang meminta pembayaran atau verifikasi cepat.",
      aksiPenipuDiBalikLayar:
        "Pelaku berharap kamu memercayai nomor atau tautan yang langsung mereka sediakan di dalam pesan itu.",
      titikPutusAman:
        "Berhenti sejenak dan anggap setiap klaim dari nomor asing perlu dibuktikan terlebih dulu.",
    },
    {
      id: "mat-06-alur-2",
      langkah: "2. Jangan Pakai Jalur Kiriman",
      tampilanKorban:
        "Di pesan tersedia tautan pendek, gambar QR, atau nomor telepon 'admin pusat' yang ditawarkan pengirim.",
      aksiPenipuDiBalikLayar:
        "Semua tautan dan nomor yang diberikan pengirim mengarah ke komplotan atau situs tiruan milik pelaku sendiri.",
      titikPutusAman:
        "Jangan klik tautan dan jangan menelepon nomor kontak yang tertulis di dalam pesan mencurigakan.",
    },
    {
      id: "mat-06-alur-3",
      langkah: "3. Buka Saluran Resmi Sendiri",
      tampilanKorban:
        "Kamu membuka sendiri aplikasi marketplace, grup kelas resmi, atau menghubungi nomor wali kelas yang sudah tersimpan.",
      aksiPenipuDiBalikLayar:
        "Begitu korban mengecek lewat jalur resmi yang terpisah, skenario kebohongan pelaku langsung terbongkar.",
      titikPutusAman:
        "Simpan kontak resmi sekolah dan selalu akses layanan keuangan langsung dari aplikasinya.",
    },
    {
      id: "mat-06-alur-4",
      langkah: "4. Cocokkan Bukti & Putuskan",
      tampilanKorban:
        "Nama merchant, status pesanan, atau konfirmasi guru tidak cocok dengan cerita pengirim pesan.",
      aksiPenipuDiBalikLayar:
        "Pelaku gagal menipu dan kehilangan kesempatan mencuri data maupun uang korban.",
      titikPutusAman:
        "Batalkan transaksi sebelum ketik PIN, blokir pengirim asing, dan laporkan agar teman lain waspada.",
    },
  ],
};

export const MAT06_KUIS_CARD: MaterialQuizCard = {
  id: "mat-06-b3-kuis",
  tipe: "kuis",
  pertanyaan:
    "Kamu memindai gambar QRIS yang dikirim di chat untuk membayar iuran kegiatan, tetapi layar pratinjau e-wallet menampilkan nama toko pribadi di kota lain. Apa tindakan yang benar?",
  pilihan: [
    {
      id: "a",
      teks: "Tetap bayar dulu karena mungkin panitia sedang meminjam QRIS milik saudara mereka.",
    },
    {
      id: "b",
      teks: "Langsung batalkan sebelum memasukkan PIN, lalu konfirmasi ulang langsung kepada bendahara kelas atau wali kelas.",
    },
    {
      id: "c",
      teks: "Bayar nominal kecil dulu Rp10.000 untuk mengetes apakah uangnya masuk ke panitia.",
    },
  ],
  jawabanBenarId: "b",
  penjelasan:
    "Jangan pernah melanjutkan pembayaran QRIS bila nama merchant atau lokasi penerima tidak sesuai dengan tujuan resmi. Batalkan sebelum memasukkan PIN dan lakukan pengecekan lewat kontak resmi.",
};
