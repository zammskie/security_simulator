import type { MaterialLessonFlow } from "./mat01-lesson";

/**
 * Alur belajar 6-7 layar untuk mat-02 (Social Engineering) dan mat-03 (Phishing & Jebakan Finansial).
 * Bebas emoji, tanpa nama orang, lembaga, atau merek dagang nyata.
 */
export const MAT02_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-02",
  tujuanSatuKalimat:
    "Mengenali pemicu psikologis rekayasa sosial (urgensi, otoritas tiruan, dan eskalasi telepon) serta menahan diri sebelum menuruti arahan mendesak.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Sore hari seusai praktik pengambilan gambar, muncul pesan dari nomor baru berfoto profil rapi:",
    namaKontak: "Staf Kesiswaan",
    gelembung: [
      {
        id: "b1",
        waktu: "16.30",
        teks: "Selamat sore, saya koordinator administrasi kesiswaan yang mendata peserta praktik produksi.",
      },
      {
        id: "b2",
        waktu: "16.30",
        teks: "Data kartu pelajarmu belum sinkron. Isi formulir verifikasi ini dalam 10 menit agar namamu tidak dicoret.",
      },
      {
        id: "b3",
        waktu: "16.30",
        teks: "Jangan tanya di grup kelas dulu supaya tidak gaduh, angkat telepon saya sekarang untuk dipandu.",
      },
    ],
    situasi:
      "Nomor baru yang memakai foto profil rapi mengaku sebagai koordinator kesiswaan dan mengancam mencoret namamu dari daftar praktik bila tidak mengisi formulir dalam 10 menit sambil melarangmu bertanya di grup kelas.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Apakah nomor ini pernah diumumkan wali kelas?",
      "Mengapa pengirim melarangmu bertanya di grup resmi?",
      "Apa ruginya berhenti lima menit untuk mengecek dulu?",
    ],
    pilihan: [
      {
        id: "a",
        label:
          "Langsung angkat teleponnya dan ikuti panduannya supaya namamu tidak dicoret.",
        umpanBalikSingkat:
          "Rasa takut dicoret dan nada tegas memang sengaja dipakai agar kamu menuruti arahan tanpa sempat memeriksa kebenaran identitas pengirim.",
        judulKonsekuensi: "Kamu diarahkan membuka data dan pengaturan sensitif",
        uraianKonsekuensi:
          "Lewat panggilan suara yang terburu-buru, pelaku menekanmu agar mengisi tautan palsu atau membuka izin perangkat sebelum kamu sempat mengecek kebenaran pengumuman ke wali kelas.",
      },
      {
        id: "b",
        label:
          "Balas di ruang chat yang sama untuk meminta foto kartu identitas petugas.",
        umpanBalikSingkat:
          "Mengecek identitas itu niat yang baik, tetapi foto kartu pegawai di ruang chat yang sama sangat mudah direkayasa oleh pelaku.",
        judulKonsekuensi: "Penipu mengirim foto kartu tiruan lalu kembali mendesak",
        uraianKonsekuensi:
          "Pelaku sudah menyiapkan gambar kartu identitas dan logo yang mudah diedit. Selama pengecekan tetap dilakukan lewat jalur yang dikendalikan pengirim, kamu masih mudah terkecoh.",
      },
      {
        id: "c",
        label:
          "Tolak tekanan waktu, abaikan panggilan mendadak, lalu tanyakan ke wali kelas atau grup resmi kelas.",
        umpanBalikSingkat:
          "Tepat. Kamu mematahkan tekanan panik dan mengembalikan pengecekan ke jalur resmi sekolah.",
        judulKonsekuensi: "Penyamaran terbongkar dan satu kelas ikut terlindungi",
        uraianKonsekuensi:
          "Wali kelas langsung memastikan tidak ada pendataan mendadak lewat nomor pribadi. Teman sekelasmu juga segera mendapat peringatan agar tidak meladeni nomor tersebut.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan empat pemicu emosi",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Rekayasa sosial tidak membobol sistem ponselmu secara teknis, melainkan memanipulasi emosi agar kamu sendiri yang membukakan pintu. Begitu merasakan salah satu dorongan berikut saat membaca pesan, berhentilah sejenak.",
    judulGarisWaktu: "Empat pemicu yang paling sering dipakai penipu",
    instruksiGarisWaktu: "Ketuk setiap pemicu untuk melihat pola kerjanya.",
    aset: [
      {
        id: "se-urgensi",
        judul: "1. Urgensi dan batas waktu sempit",
        ringkas: "Menekan dengan tenggat hitungan menit agar kamu panik.",
        penjelasan:
          "Kalimat seperti 'tinggal 10 menit sebelum dicoret atau kena denda' dipakai agar logika tertutup oleh rasa takut kehilangan.",
      },
      {
        id: "se-otoritas",
        judul: "2. Pencatutan otoritas",
        ringkas: "Memakai gelar staf, guru, kurir, atau petugas resmi.",
        penjelasan:
          "Penipu memanfaatkan rasa hormat dan sungkan siswa agar penerima enggan menolak atau mempertanyakan keaslian pengirim.",
      },
      {
        id: "se-isolasi",
        judul: "3. Larangan bertanya ke pihak lain",
        ringkas: "Meminta rahasia agar kebohongan tidak cepat terbongkar.",
        penjelasan:
          "Pengumuman resmi sekolah tidak pernah melarang siswa bertanya ke wali kelas atau orang tua. Larangan cek silang adalah tanda bahaya kuat.",
      },
      {
        id: "se-telepon",
        judul: "4. Eskalasi ke panggilan suara mendadak",
        ringkas: "Menelepon saat kamu mulai ragu di chat.",
        penjelasan:
          "Di telepon, kamu punya waktu lebih sempit untuk berpikir. Kamu selalu berhak menolak atau menutup panggilan kapan saja saat merasa ditekan.",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut untuk menemukan taktik manipulasi psikologi.",
    namaKontak: "Admin Gudang",
    waktuPesan: "19.42",
    frasa: [
      {
        id: "f1",
        teks: "Paket atas nama keluargamu baru tiba di gudang kota malam ini.",
        tandaBahaya: false,
        analisis:
          "Kalimat pembuka yang terdengar umum dan wajar agar penerima terpancing membalas.",
      },
      {
        id: "f2",
        teks: "Saya Kepala Bagian Sortir Gudang Pusat yang menghubungi langsung dari nomor pribadi ini.",
        tandaBahaya: true,
        analisis:
          "Pencatutan otoritas: menyebut jabatan tinggi dari nomor pribadi agar penerima merasa sungkan memeriksa ulang.",
      },
      {
        id: "f3",
        teks: "Jika dalam 15 menit tidak dikonfirmasi lewat berkas kiriman saya, paket hangus dan kena denda.",
        tandaBahaya: true,
        analisis:
          "Urgensi buatan dan ancaman kerugian: tenggat singkat sengaja dipasang supaya kamu panik dan melewati pemeriksaan.",
      },
      {
        id: "f4",
        teks: "Saya telepon sekarang ya, langsung angkat supaya saya pandu buka pengaturannya.",
        tandaBahaya: true,
        analisis:
          "Eskalasi panggilan suara: pelaku memaksa pindah ke suara langsung agar kamu terdesak mengikuti arahan membuka izin perangkat.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk setiap poin berikut untuk mengingat cara mematahkan tekanan psikologis sebelum masuk ke kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Rasa terburu-buru adalah sinyal berhenti, bukan sinyal menurut.",
        alasan:
          "Tenggat hitungan menit sengaja diciptakan penipu supaya kamu melewatkan jeda berpikir dan tidak sempat mengecek bukti.",
      },
      {
        id: "sum-2",
        inti: "Nama tampilan, foto seragam, dan kartu identitas di chat mudah dipalsukan.",
        alasan:
          "Keaslian staf sekolah atau kurir hanya bisa dipastikan lewat jalur resmi terpisah, bukan dari gambar yang dikirim nomor asing.",
      },
      {
        id: "sum-3",
        inti: "Kamu selalu berhak menutup telepon kapan saja saat merasa ditekan.",
        alasan:
          "Menutup panggilan sepihak tidak melanggar kesopanan ketika lawan bicara memaksamu membuka tautan atau pengaturan ponsel.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat tentang pola rekayasa sosial. Jawaban yang belum tepat tidak mengurangi poin.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Mengapa pelaku rekayasa sosial lebih sering memanipulasi emosi korban daripada meretas sistem perangkat?",
        pilihan: [
          {
            id: "a",
            teks: "Karena membujuk manusia yang panik agar menyerahkan akses jauh lebih mudah daripada membobol sistem keamanan.",
          },
          { id: "b", teks: "Karena ponsel pelajar tidak terhubung ke jaringan internet." },
          { id: "c", teks: "Karena penipu tidak mengetahui nama aplikasi pesan." },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Rekayasa sosial menyasar sisi manusia—panik, takut, atau sungkan—supaya korban sendiri yang membuka pintu keamanan perangkatnya.",
      },
      {
        id: "q2",
        pertanyaan:
          "Mengapa penipu sering tiba-tiba menelepon ketika korban mulai ragu di ruang chat?",
        pilihan: [
          { id: "a", teks: "Agar kuota internet korban menjadi lebih hemat." },
          {
            id: "b",
            teks: "Agar korban terdesak secara lisan dan tidak punya waktu membaca ulang atau memeriksa bukti.",
          },
          { id: "c", teks: "Karena suara telepon otomatis memverifikasi keaslian identitas." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Panggilan suara mempersempit waktu berpikir korban sehingga pelaku lebih mudah memandu korban mengambil tindakan berisiko.",
      },
      {
        id: "q3",
        pertanyaan:
          "Seseorang berfoto profil seragam menelepon dengan nada tegas dan menyuruhmu segera membuka pengaturan ponsel sebelum waktu habis. Apa tindakan terbaik?",
        pilihan: [
          { id: "a", teks: "Ikuti sebagian langkahnya supaya tidak dianggap tidak sopan." },
          { id: "b", teks: "Minta foto kartu pegawainya lewat chat lalu lanjutkan arahan." },
          {
            id: "c",
            teks: "Tolak dengan tenang, akhiri panggilan, lalu cek klaimnya ke wali kelas, orang tua, atau aplikasi resmi.",
          },
        ],
        jawabanBenarId: "c",
        penjelasan:
          "Foto seragam dan nada tegas bukan bukti keaslian. Akhiri panggilan dan lakukan pengecekan lewat saluran resmi.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Pola rekayasa sosial selesai kamu pelajari",
    ringkasan:
      "Kamu sudah mengenali empat pemicu psikologis yang dipakai penipu dan cara memutus eskalasi telepon mendesak. Sekarang kamu siap mempraktikkan ketenanganmu langsung di ruang simulasi.",
    yangSudahDipelajari:
      "Mengenali pemicu psikologis rekayasa sosial (urgensi, otoritas tiruan, dan eskalasi telepon) serta menahan diri sebelum menuruti arahan mendesak.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};

export const MAT03_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-03",
  tujuanSatuKalimat:
    "Memahami perlindungan rekening bersama di aplikasi belanja resmi serta mengenali jebakan diskon luar aplikasi dan setoran deposit pada tugas daring.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Saat kamu mencari lampu rekaman bekas untuk tugas kelompok di aplikasi belanja, penjual mengirim pesan:",
    namaKontak: "Penjual Alat Studio",
    gelembung: [
      {
        id: "b1",
        waktu: "19.15",
        teks: "Stok lampu studionya tinggal satu unit malam ini, sudah ada pembeli lain yang menawar.",
      },
      {
        id: "b2",
        waktu: "19.15",
        teks: "Kalau batalkan pesanan di aplikasi lalu transfer langsung ke rekening pribadiku, kuberi potongan Rp150.000.",
      },
      {
        id: "b3",
        waktu: "19.15",
        teks: "Kabari dalam 10 menit ya supaya barangnya langsung kukemas malam ini.",
      },
    ],
    situasi:
      "Penjual perlengkapan kamera menawarkan potongan Rp150.000 dengan syarat kamu membatalkan transaksi di aplikasi belanja resmi dan mentransfer langsung ke rekening pribadi dalam 10 menit.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Siapa yang menjamin uangmu jika bayar di luar aplikasi?",
      "Mengapa penjual menghindari sistem rekening bersama?",
      "Apakah potongan harga sebanding dengan risiko kehilangan seluruh dana?",
    ],
    pilihan: [
      {
        id: "a",
        label:
          "Batalkan pesanan di aplikasi lalu transfer langsung supaya mendapat potongan Rp150.000.",
        umpanBalikSingkat:
          "Potongan besar di luar aplikasi justru menjadi umpan utama agar kamu keluar dari perlindungan transaksi resmi.",
        judulKonsekuensi: "Perlindungan rekening bersama gugur seketika",
        uraianKonsekuensi:
          "Begitu uang dikirim ke rekening pribadi di luar aplikasi belanja, pihak platform tidak dapat menahan atau mengembalikan dana saat penjual menghilang dan barang tidak pernah dikirim.",
      },
      {
        id: "b",
        label:
          "Tawar untuk transfer uang muka separuh dulu ke rekening pribadi penjual sebagai tanda jadi.",
        umpanBalikSingkat:
          "Mengirim separuh dana tetap menghilangkan perlindungan resmi atas uang yang sudah telanjur berpindah.",
        judulKonsekuensi: "Uang muka tetap raib tanpa jaminan barang datang",
        uraianKonsekuensi:
          "Penipu tetap mengambil uang muka yang dikirim, lalu memblokir kontakmu atau kembali memancing pembayaran pelunasan dengan alasan biaya pengiriman.",
      },
      {
        id: "c",
        label:
          "Tolak ajakan pindah jalur dan selesaikan pembayaran hanya lewat rekening bersama di dalam aplikasi resmi.",
        umpanBalikSingkat:
          "Tepat. Kamu menjaga transaksi tetap berada di bawah perlindungan sistem rekening bersama.",
        judulKonsekuensi: "Dana aman sampai barang benar-benar diterima sesuai pesanan",
        uraianKonsekuensi:
          "Dengan bertahan di jalur resmi, uangmu ditahan oleh sistem aplikasi hingga barang tiba dan diperiksa. Jika penjual menolak jalur resmi, kamu tahu lebih aman mencari penjual lain.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan jebakan finansial",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Banyak jebakan keuangan modern tidak berupa peretasan rumit, melainkan ajakan halus keluar dari jalur aman atau iming-iming penghasilan instan dari pekerjaan sepele.",
    judulGarisWaktu: "Tiga pola jebakan finansial yang perlu dikenali",
    instruksiGarisWaktu: "Ketuk tiap tahap untuk memahami cara kerjanya.",
    aset: [
      {
        id: "fin-escrow",
        judul: "1. Perlindungan rekening bersama (escrow)",
        ringkas: "Menahan uang pembeli sampai barang tiba sesuai pesanan.",
        penjelasan:
          "Di dalam aplikasi belanja resmi, penjual baru menerima uang setelah barang dikonfirmasi tiba. Memindahkan pembayaran ke transfer pribadi langsung menghapus jaminan ini.",
      },
      {
        id: "fin-umpan",
        judul: "2. Umpan komisi kecil pada tugas daring",
        ringkas: "Membayar tugas ringan di awal untuk menumbuhkan rasa percaya.",
        penjelasan:
          "Pada penipuan tugas paruh waktu, pelaku sengaja mencairkan Rp20.000 sampai Rp30.000 pada satu atau dua tugas menyukai video agar rasa curigamu hilang.",
      },
      {
        id: "fin-deposit",
        judul: "3. Jebakan setoran deposit bertingkat",
        ringkas: "Meminta top-up saldo dengan nominal yang terus membesar.",
        penjelasan:
          "Setelah korban percaya, pelaku mewajibkan setoran deposit agar saldo bisa dicairkan. Setiap kali korban menyetor, muncul syarat setoran baru yang lebih besar hingga dana terkuras.",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut yang menunjukkan ciri jebakan pekerjaan paruh waktu daring.",
    namaKontak: "Koordinator Tugas Harian",
    waktuPesan: "15.20",
    frasa: [
      {
        id: "f1",
        teks: "Halo, terima kasih sudah membalas pesan informasi kegiatan harian kami.",
        tandaBahaya: false,
        analisis:
          "Sapaan pembuka yang terdengar ramah untuk membangun kenyamanan sebelum menawarkan jebakan.",
      },
      {
        id: "f2",
        teks: "Cukup tekan suka pada tiga video dan kirim tangkapan layar, komisi Rp30.000 langsung cair.",
        tandaBahaya: true,
        analisis:
          "Umpan imbalan tidak wajar: bayaran instan untuk tugas sangat sepele dipakai membangun kepercayaan palsu di awal.",
      },
      {
        id: "f3",
        teks: "Untuk membuka misi lanjutan berhadiah Rp500.000, setor dulu saldo deposit Rp250.000 ke rekening admin.",
        tandaBahaya: true,
        analisis:
          "Syarat setor deposit: pekerjaan yang sah membayar pekerjanya, bukan meminta pekerja menyetorkan uang di muka.",
      },
      {
        id: "f4",
        teks: "Jika lewat 15 menit tidak menyelesaikan setoran, seluruh saldo tugasmu sebelumnya hangus.",
        tandaBahaya: true,
        analisis:
          "Tekanan rugi buatan: memaksa korban terus menyetor uang lebih besar karena takut kehilangan modal awal.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk setiap prinsip berikut sebelum mengerjakan tiga soal kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Selesaikan jual-beli hanya lewat rekening bersama di dalam aplikasi resmi.",
        alasan:
          "Diskon besar untuk transfer pribadi di luar aplikasi adalah umpan untuk melepas perlindungan uangmu.",
      },
      {
        id: "sum-2",
        inti: "Pekerjaan sah membayar pekerja, bukan meminta setoran deposit.",
        alasan:
          "Komisi kecil yang cair di tugas awal adalah modal umpan pelaku agar kamu bersedia menyetor uang jauh lebih besar.",
      },
      {
        id: "sum-3",
        inti: "Periksa alamat domain tautan sebelum mengisi data atau membayar.",
        alasan:
          "Situs tiruan sering memakai domain asing atau ejaan mirip untuk mencuri data masuk dan detail pembayaran.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat tentang transaksi luar platform dan jebakan tugas daring.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Apa fungsi utama rekening bersama (escrow) saat membeli perlengkapan di aplikasi belanja resmi?",
        pilihan: [
          {
            id: "a",
            teks: "Menahan dana pembeli hingga barang benar-benar diterima sesuai pesanan.",
          },
          { id: "b", teks: "Mempercepat pengiriman barang tanpa melalui kurir." },
          { id: "c", teks: "Menghapus kewajiban memeriksa ulasan toko." },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Rekening bersama melindungi pembeli karena dana baru diteruskan ke penjual setelah barang dikonfirmasi tiba dengan aman.",
      },
      {
        id: "q2",
        pertanyaan:
          "Mengapa pelaku penipuan tugas daring benar-benar membayar komisi kecil pada satu atau dua tugas pertama?",
        pilihan: [
          { id: "a", teks: "Karena perusahaan tersebut kelebihan anggaran promosi." },
          {
            id: "b",
            teks: "Sebagai umpan agar korban percaya dan bersedia menyetor uang deposit yang jauh lebih besar.",
          },
          { id: "c", teks: "Karena tugas menyukai video menghasilkan keuntungan besar secara otomatis." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Pencairan awal yang kecil adalah teknik membangun kepercayaan sebelum pelaku menjebak korban pada kewajiban deposit bertingkat.",
      },
      {
        id: "q3",
        pertanyaan:
          "Penjual alat rekaman menawarimu potongan harga besar jika kamu membatalkan pesanan di aplikasi dan mentransfer langsung. Sikap paling aman adalah?",
        pilihan: [
          { id: "a", teks: "Kirim uang muka dulu agar potongan harga tidak hangus." },
          { id: "b", teks: "Minta foto KTP penjual lalu langsung transfer penuh." },
          {
            id: "c",
            teks: "Tolak transfer di luar aplikasi dan tetap gunakan pembayaran resmi di dalam platform.",
          },
        ],
        jawabanBenarId: "c",
        penjelasan:
          "Tetap berada di sistem pembayaran resmi memastikan uangmu terlindungi dari penjual fiktif.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Jebakan transaksi dan tautan tiruan selesai kamu pelajari",
    ringkasan:
      "Kamu sudah memahami cara kerja perlindungan rekening bersama dan pola umpan komisi pada jebakan finansial. Sekarang kamu dapat menguji kewaspadaanmu di ruang simulasi.",
    yangSudahDipelajari:
      "Memahami perlindungan rekening bersama di aplikasi belanja resmi serta mengenali jebakan diskon luar aplikasi dan setoran deposit pada tugas daring.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};
