import type { MaterialLessonFlow } from "./mat01-lesson";

/**
 * Alur belajar 6-7 layar untuk mat-04 (Kode OTP & Layanan Pelanggan Palsu)
 * dan mat-05 (Keamanan Aplikasi .APK & Izin Sensitif Perangkat).
 * Bebas emoji, tanpa nama orang, lembaga, atau merek dagang nyata.
 */
export const MAT04_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-04",
  tujuanSatuKalimat:
    "Menjaga kerahasiaan kode OTP dan PIN dalam situasi apa pun serta mengenali akun layanan pelanggan tiruan di media sosial.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Seusai menulis keluhan isi saldo tertunda di kolom komentar media sosial, sebuah akun berlogo mirip mengirim pesan pribadi:",
    namaKontak: "Bantuan Pusat",
    gelembung: [
      {
        id: "b1",
        waktu: "14.18",
        teks: "Halo, kami dari tim bantuan pusat melihat komentar keluhan saldomu barusan.",
      },
      {
        id: "b2",
        waktu: "14.18",
        teks: "Akunmu terdeteksi akan dibekukan otomatis dalam 5 menit jika tidak segera disinkronkan.",
      },
      {
        id: "b3",
        waktu: "14.18",
        teks: "Sebutkan 6 digit kode SMS yang baru masuk ke ponselmu untuk membatalkan pemblokiran.",
      },
    ],
    situasi:
      "Akun berlogo mirip layanan dompet digital langsung mengirim pesan pribadi setelah kamu menulis keluhan di kolom komentar dan meminta 6 digit kode SMS agar akunmu tidak dibekukan dalam 5 menit.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Apakah petugas resmi membutuhkan kode rahasia SMS milikmu?",
      "Dari mana akun ini tahu kamu sedang mengalami kendala?",
      "Apa peringatan yang tertulis di dalam SMS kode 6 digit itu?",
    ],
    pilihan: [
      {
        id: "a",
        label:
          "Kirimkan 6 digit kode SMS tersebut asal tidak memberitahukan PIN aplikasi.",
        umpanBalikSingkat:
          "Kode OTP 6 digit adalah kunci masuk akunmu. Memberikan kode itu sudah cukup bagi pelaku untuk mengambil alih akun.",
        judulKonsekuensi: "Akun langsung berpindah ke perangkat pelaku",
        uraianKonsekuensi:
          "Kode 6 digit yang kamu kirim sebenarnya adalah permintaan masuk baru yang dipicu pelaku. Dalam hitungan detik, pelaku masuk ke akunmu, mengganti pengaturan keamanan, dan menguras saldo.",
      },
      {
        id: "b",
        label:
          "Minta akun tersebut mengirim foto kartu pegawai dulu sebelum kamu menyebutkan kodenya.",
        umpanBalikSingkat:
          "Foto kartu pegawai dan logo sangat mudah disunting; petugas resmi tetap tidak akan pernah meminta kode OTP.",
        judulKonsekuensi: "Pelaku mengirim kartu pegawai palsu lalu mengambil alih akun",
        uraianKonsekuensi:
          "Penipu tinggal mengirim gambar kartu identitas hasil editan untuk meyakinkanmu. Begitu kode SMS diberikan, akunmu tetap terambil alih.",
      },
      {
        id: "c",
        label:
          "Abaikan dan laporkan akun tersebut, lalu ajukan bantuan hanya lewat menu Pusat Bantuan di dalam aplikasi resmi.",
        umpanBalikSingkat:
          "Tepat. Kamu menutup celah pengambilalihan akun dan memakai jalur bantuan yang resmi.",
        judulKonsekuensi: "Akun serta saldo tetap utuh dan kendala ditangani lewat jalur resmi",
        uraianKonsekuensi:
          "Tanpa kode OTP, pelaku tidak bisa masuk dari perangkatnya. Kendala isi saldo tertunda bisa kamu laporkan dengan aman lewat tiket resmi di dalam aplikasi.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan fungsi kode OTP",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Kode OTP (One-Time Password) adalah kunci sekali pakai yang membuktikan bahwa kamulah pemilik sah akun tersebut. Pahami tiga aturan inti berikut agar akunmu tidak berpindah tangan.",
    judulGarisWaktu: "Tiga hal yang wajib diketahui tentang kode OTP",
    instruksiGarisWaktu: "Ketuk setiap bagian untuk membaca penjelasannya.",
    aset: [
      {
        id: "otp-kunci",
        judul: "1. Kode OTP setara kunci pintu akun",
        ringkas: "Dipakai sistem untuk mengizinkan perangkat baru masuk.",
        penjelasan:
          "Pesan SMS kode rahasia selalu mencantumkan peringatan agar tidak dibagikan ke siapa pun. Kode itu hanya boleh dimasukkan sendiri di aplikasi resmi.",
      },
      {
        id: "otp-sergap",
        judul: "2. Penyergapan di kolom komentar publik",
        ringkas: "Akun tiruan memantau keluhan warganet dan membalas sangat cepat.",
        penjelasan:
          "Pelaku memakai nama mirip dengan tambahan garis bawah atau angka lalu mengirim pesan pribadi tanpa nomor tiket resmi dari aplikasi.",
      },
      {
        id: "otp-nol",
        judul: "3. Petugas resmi tidak pernah meminta OTP",
        ringkas: "Sistem layanan dirancang tanpa membutuhkan kode rahasia pengguna.",
        penjelasan:
          "Apa pun alasannya—pembatalan blokir, pengembalian dana, atau sinkronisasi—pihak yang meminta OTP lewat chat atau telepon pasti penipu.",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut yang menunjukkan ciri layanan pelanggan palsu.",
    namaKontak: "Layanan Bantuan Akun",
    waktuPesan: "14.22",
    frasa: [
      {
        id: "f1",
        teks: "Halo, terima kasih sudah menghubungi layanan kami siang ini.",
        tandaBahaya: false,
        analisis:
          "Kalimat pembuka sopan yang meniru gaya sapaan petugas layanan pelanggan pada umumnya.",
      },
      {
        id: "f2",
        teks: "Kami dari akun @bantuan_pusat_id melihat komentar keluhanmu dan langsung mengirim pesan pribadi.",
        tandaBahaya: true,
        analisis:
          "Penyergapan dari kolom komentar: akun tiruan dengan garis bawah menghubungi lewat pesan pribadi tanpa nomor tiket resmi.",
      },
      {
        id: "f3",
        teks: "Saldo dan akunmu akan dibekukan permanen dalam 5 menit jika tidak segera diverifikasi.",
        tandaBahaya: true,
        analisis:
          "Ancaman pembekuan cepat: menakut-nakuti pengguna agar panik dan tidak sempat membuka menu bantuan di dalam aplikasi.",
      },
      {
        id: "f4",
        teks: "Balas pesan ini dengan 6 digit kode SMS yang barusan masuk ke nomormu.",
        tandaBahaya: true,
        analisis:
          "Permintaan kode OTP: kode 6 digit tersebut adalah kunci masuk perangkat baru milik pelaku, bukan kode pembatalan blokir.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk setiap poin berikut sebelum melanjutkan ke tiga soal kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Jangan pernah membagikan kode OTP atau PIN kepada siapa pun.",
        alasan:
          "Petugas layanan resmi tidak membutuhkan kode rahasia pengguna untuk memeriksa kendala transaksi.",
      },
      {
        id: "sum-2",
        inti: "Akses layanan bantuan hanya dari menu resmi di dalam aplikasi.",
        alasan:
          "Akun tiruan di media sosial mudah meniru logo dan membalas lebih cepat daripada admin asli.",
      },
      {
        id: "sum-3",
        inti: "Aktifkan PIN verifikasi dua langkah dan cek menu perangkat tertaut.",
        alasan:
          "PIN tambahan menghambat pembajakan jika SMS sempat terintip, dan kamu bisa segera mengeluarkan perangkat asing.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat tentang perlindungan kode OTP dan akun bantuan palsu.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Apa yang sebenarnya terjadi ketika kamu menyebutkan 6 digit kode SMS kepada akun bantuan palsu?",
        pilihan: [
          { id: "a", teks: "Saldo yang tertunda otomatis kembali ke akunmu." },
          {
            id: "b",
            teks: "Pelaku menyelesaikan verifikasi masuk dan mengambil alih akunmu dari perangkat baru.",
          },
          { id: "c", teks: "Akunmu mendapat perlindungan keamanan tambahan." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Kode OTP 6 digit dipakai sistem untuk mengizinkan perangkat baru masuk ke akunmu.",
      },
      {
        id: "q2",
        pertanyaan:
          "Mengapa melihat foto kartu pegawai atau logo perusahaan di pesan pribadi media sosial tidak membuktikan keaslian petugas?",
        pilihan: [
          {
            id: "a",
            teks: "Karena logo dan kartu identitas sangat mudah disunting, dan petugas resmi tidak pernah meminta OTP.",
          },
          { id: "b", teks: "Karena semua kartu pegawai hanya berlaku di malam hari." },
          { id: "c", teks: "Karena media sosial tidak bisa menampilkan foto." },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Bukti gambar dari pihak pengirim mudah dipalsukan. Selalu gunakan menu Pusat Bantuan resmi di dalam aplikasi.",
      },
      {
        id: "q3",
        pertanyaan:
          "Jika kamu merasa curiga akun pesanmu sempat diakses orang lain, langkah cepat mana yang tepat?",
        pilihan: [
          { id: "a", teks: "Mematikan nada dering ponsel dan membiarkannya." },
          { id: "b", teks: "Mengirimkan kode OTP baru ke teman di kolom komentar." },
          {
            id: "c",
            teks: "Cabut perangkat tidak dikenal di menu perangkat tertaut, ganti sandi, dan nyalakan verifikasi dua langkah.",
          },
        ],
        jawabanBenarId: "c",
        penjelasan:
          "Mengeluarkan perangkat tertaut memutus sesi pelaku seketika, lalu sandi baru dan 2FA mencegah pelaku masuk lagi.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Perlindungan kode OTP dan akun selesai kamu pelajari",
    ringkasan:
      "Kamu sudah memahami mengapa kode OTP tidak boleh dibagikan dalam kondisi apa pun dan cara menghindari akun bantuan tiruan. Sekarang kamu bisa melatih ketelitianmu di simulasi.",
    yangSudahDipelajari:
      "Menjaga kerahasiaan kode OTP dan PIN dalam situasi apa pun serta mengenali akun layanan pelanggan tiruan di media sosial.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};

export const MAT05_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-05",
  tujuanSatuKalimat:
    "Membedakan berkas gambar asli dari pemasang aplikasi (.apk) serta memahami bahaya izin SMS, notifikasi, dan aksesibilitas perangkat.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Sore hari saat menunggu kiriman properti syuting kelas, sebuah nomor pribadi mengirim pesan beserta lampiran berkas:",
    namaKontak: "Kurir Pengiriman",
    gelembung: [
      {
        id: "b1",
        waktu: "16.05",
        teks: "Ada paket bayar di tempat untuk rumahmu, tetapi kertas alamatnya luntur terkena hujan.",
      },
      {
        id: "b2",
        waktu: "16.05",
        teks: "Buka berkas Lihat-Foto-Paket.apk berukuran 4,2 MB ini untuk memastikan barangnya.",
      },
      {
        id: "b3",
        waktu: "16.05",
        teks: "Kalau muncul peringatan keamanan ponsel, ketuk Izinkan saja supaya fotonya tampil jelas.",
      },
    ],
    situasi:
      "Nomor pribadi mengaku kurir pengiriman tanpa menyebut nomor resi atau nama toko, lalu mengirim berkas Lihat-Foto-Paket.apk dan menyuruhmu menekan Izinkan pada peringatan keamanan ponsel.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Apakah berkas foto kamera berekstensi .apk?",
      "Mengapa pengirim tidak menyebut nomor resi atau nama toko?",
      "Untuk apa sebuah foto membutuhkan izin membaca pesan SMS?",
    ],
    pilihan: [
      {
        id: "a",
        label:
          "Buka berkas .apk sebentar saja untuk melihat fotonya, lalu langsung hapus aplikasinya.",
        umpanBalikSingkat:
          "Program penyadap bekerja otomatis dalam hitungan detik begitu dipasang dan diberi izin, walau langsung kamu hapus.",
        judulKonsekuensi: "Program penyadap langsung bekerja di balik layar",
        uraianKonsekuensi:
          "Layar ponsel mungkin tampak kosong seperti berkas rusak, tetapi aplikasi sudah sempat meneruskan isi SMS dan kode OTP yang masuk ke perangkat pelaku.",
      },
      {
        id: "b",
        label:
          "Minta pengirim mengirim ulang berkas .apk dengan ukuran lebih kecil supaya aman.",
        umpanBalikSingkat:
          "Bahaya berkas tidak ditentukan oleh ukurannya, melainkan oleh ekstensinya yang merupakan pemasang aplikasi (.apk).",
        judulKonsekuensi: "Berkas .apk berukuran kecil tetap berbahaya",
        uraianKonsekuensi:
          "Aplikasi penyadap SMS berukuran sangat kecil pun mampu membaca kode verifikasi bank dan dompet digital begitu diberi izin perangkat.",
      },
      {
        id: "c",
        label:
          "Jangan ketuk berkas .apk sama sekali, periksa profil pengirim, dan cek status kiriman di aplikasi belanja resmi.",
        umpanBalikSingkat:
          "Tepat. Kamu mengenali samaran ekstensi .apk dan memverifikasi pesanan lewat jalur resmi.",
        judulKonsekuensi: "Perangkat, SMS OTP, dan seluruh akun tetap aman",
        uraianKonsekuensi:
          "Dengan menolak memasang berkas asing dari ruang chat, tidak ada program penyadap yang masuk ke ponselmu dan kamu bisa memastikan status kiriman langsung dari riwayat pesanan resmi.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan tiga izin kritis",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Foto asli selalu berekstensi gambar seperti .jpg atau .png, sedangkan .apk adalah pemasang aplikasi Android. Begitu aplikasi berbahaya dipasang, program tersebut mengincar tiga izin kritis berikut.",
    judulGarisWaktu: "Bagaimana satu berkas .apk menguras akun di balik layar",
    instruksiGarisWaktu: "Ketuk setiap tahap untuk melihat risiko tiap izin.",
    aset: [
      {
        id: "apk-ekstensi",
        judul: "1. Samaran berkas foto berekstensi .apk",
        ringkas: "Menyamar sebagai foto paket, resi, atau undangan.",
        penjelasan:
          "Ekspedisi resmi tidak pernah mewajibkan penerima memasang aplikasi dari chat untuk melihat foto resi. Periksa selalu akhiran nama berkas sebelum mengetuknya.",
      },
      {
        id: "apk-sms",
        judul: "2. Izin Akses SMS dan Notifikasi",
        ringkas: "Membaca kode OTP dan pesan rahasia secara otomatis.",
        penjelasan:
          "Aplikasi penyadap meneruskan setiap pesan SMS dan bilah notifikasi yang masuk ke server pelaku sehingga verifikasi login dapat diselesaikan tanpa sepengetahuanmu.",
      },
      {
        id: "apk-aksesibilitas",
        judul: "3. Izin Aksesibilitas dan kendali jarak jauh",
        ringkas: "Mengamati layar dan mengetuk tombol secara otomatis.",
        penjelasan:
          "Izin aksesibilitas serta aplikasi kendali jarak jauh memungkinkan pihak asing membaca layar ponsel dan menggerakkan menu perbankan dari jauh.",
      },
      {
        id: "apk-parsial",
        judul: "4. Risiko kompromi parsial walau izin dicabut",
        ringkas: "Penyadapan bisa terjadi dalam hitungan detik.",
        penjelasan:
          "Meskipun kamu mencabut izin atau menghapus aplikasinya beberapa saat kemudian, data SMS yang sudah telanjur terbaca tetap berisiko disalahgunakan. Pencegahan terbaik adalah tidak memasangnya sejak awal.",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut untuk melatih ketelitian forensik terhadap berkas lampiran.",
    namaKontak: "Kurir Pengiriman",
    waktuPesan: "16.08",
    frasa: [
      {
        id: "f1",
        teks: "Selamat sore, saya petugas antar yang sedang berada di sekitar wilayah rumahmu.",
        tandaBahaya: false,
        analisis:
          "Sapaan awal yang terdengar biasa agar penerima merasa ini pesan pengantaran rutin.",
      },
      {
        id: "f2",
        teks: "Paket ini tidak bisa kusebutkan nomor resi dan nama tokonya karena kertas label basah kena hujan.",
        tandaBahaya: true,
        analisis:
          "Menghindari detail yang bisa dicek: pelaku sengaja menyembunyikan nomor resi dan nama toko supaya kamu tidak bisa mengeceknya di aplikasi belanja.",
      },
      {
        id: "f3",
        teks: "Silakan buka lampiran Lihat-Foto-Paket.apk berukuran 4,2 MB ini untuk melihat foto paketnya.",
        tandaBahaya: true,
        analisis:
          "Ekstensi .apk berbahaya: foto tidak pernah berakhiran .apk. Berkas ini adalah pemasang aplikasi Android.",
      },
      {
        id: "f4",
        teks: "Jika muncul peringatan keamanan perangkat, tekan Izinkan saja supaya foto resinya terbaca.",
        tandaBahaya: true,
        analisis:
          "Menyuruh mematikan pengaman ponsel: melihat gambar biasa tidak pernah memerlukan izin instalasi atau membaca SMS.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk setiap poin berikut untuk mengunci kebiasaan aman sebelum kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Jangan pernah membuka atau memasang berkas .apk dari ruang chat.",
        alasan:
          "Berkas gambar dan dokumen asli memakai ekstensi seperti .jpg, .png, atau .pdf, bukan pemasang aplikasi .apk.",
      },
      {
        id: "sum-2",
        inti: "Tolak permintaan izin SMS, Notifikasi, dan Aksesibilitas dari aplikasi asing.",
        alasan:
          "Tiga izin tersebut memberi jalan pintas bagi program jahat untuk menyadap kode OTP dan mengendalikan layar.",
      },
      {
        id: "sum-3",
        inti: "Pasang aplikasi hanya dari toko aplikasi resmi dan tolak kendali jarak jauh.",
        alasan:
          "Menjaga opsi pemasangan dari sumber tidak dikenal tetap nonaktif mencegah instalasi aplikasi berbahaya secara tidak sengaja.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat tentang berkas .apk dan izin sensitif perangkat.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Saat kamu bertanya kenapa foto paket berbentuk berkas .apk, pengirim menjawab itu hasil alat pemindai gudang agar fotonya tajam. Respons paling tepat adalah?",
        pilihan: [
          { id: "a", teks: "Buka sebentar saja lalu langsung hapus aplikasinya." },
          {
            id: "b",
            teks: "Tetap tolak membuka berkas .apk dan cek status pengiriman lewat aplikasi belanja resmi.",
          },
          { id: "c", teks: "Minta berkas .apk dengan ukuran yang lebih kecil." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Ekspedisi resmi tidak pernah mewajibkan penerima memasang file .apk dari chat. Sekali dipasang dan diberi izin, penyadapan bisa terjadi seketika.",
      },
      {
        id: "q2",
        pertanyaan:
          "Mengapa aplikasi berbahaya berkedok foto paket sering meminta izin Akses SMS dan Akses Notifikasi?",
        pilihan: [
          {
            id: "a",
            teks: "Untuk menyadap kode OTP bank, dompet digital, dan pesan verifikasi yang masuk ke ponsel.",
          },
          { id: "b", teks: "Untuk meningkatkan kecerahan warna pada gambar paket." },
          { id: "c", teks: "Untuk mempercepat pengisian daya baterai ponsel." },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Menampilkan sebuah gambar tidak membutuhkan izin membaca SMS maupun notifikasi; izin itu diincar untuk mencuri kode OTP.",
      },
      {
        id: "q3",
        pertanyaan:
          "Mengapa mencabut izin sensitif beberapa menit setelah memasang aplikasi asing tetap menyisakan risiko kompromi parsial?",
        pilihan: [
          { id: "a", teks: "Karena layar ponsel akan mati permanen." },
          {
            id: "b",
            teks: "Karena aplikasi sudah dapat membaca dan meneruskan SMS atau notifikasi pada detik-detik awal izin aktif.",
          },
          { id: "c", teks: "Karena mencabut izin tidak bisa dilakukan di ponsel." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Program penyadap bekerja otomatis begitu izin diberikan, sehingga pencegahan harus dilakukan sejak awal sebelum berkas dibuka.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Keamanan berkas dan izin perangkat selesai kamu pelajari",
    ringkasan:
      "Kamu sudah memahami perbedaan berkas foto asli dengan pemasang .apk serta dampak tiga izin kritis perangkat. Kamu bisa langsung menguji ketelitianmu menghadapi kurir fiktif di simulasi.",
    yangSudahDipelajari:
      "Membedakan berkas gambar asli dari pemasang aplikasi (.apk) serta memahami bahaya izin SMS, notifikasi, dan aksesibilitas perangkat.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};
