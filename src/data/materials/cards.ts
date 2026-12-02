import type {
  MaterialInteractiveCard,
  MaterialInteractiveDeck,
} from "../../types";
import {
  MAT01_ALUR_CARD,
  MAT01_BERITA_CARD,
  MAT01_KUIS_CARD,
  MAT02_BEDAH_CARD,
  MAT02_BERITA_CARD,
  MAT02_KUIS_CARD,
  MAT03_ALUR_CARD,
  MAT03_BEDAH_CARD,
  MAT03_BERITA_CARD,
  MAT03_KUIS_CARD,
} from "./interactive-extras-1";
import {
  MAT04_BEDAH_CARD,
  MAT04_BERITA_CARD,
  MAT04_KUIS_CARD,
  MAT05_ALUR_CARD,
  MAT05_BEDAH_CARD,
  MAT05_BERITA_CARD,
  MAT05_KUIS_CARD,
  MAT06_ALUR_CARD,
  MAT06_BERITA_CARD,
  MAT06_KUIS_CARD,
} from "./interactive-extras-2";

/**
 * Dek Kartu Pendek Berurutan untuk 6 Materi Keamanan Digital (Tahap 1).
 * Seluruh isi dipetakan langsung dari `part-1.ts` dan `part-2.ts` tanpa membuang bagian
 * dan tanpa menambah fakta baru. Maksimal 3 kalimat per kartu teks atau 4 butir per daftar.
 */
export const MATERIAL_CARD_DECKS: readonly MaterialInteractiveDeck[] = [
  {
    id: "mat-01",
    judul: "Fondasi Dasar Keamanan Digital untuk Pelajar",
    bagian: [
      {
        id: "b1",
        judul: "Tiga aset utama yang wajib dijaga",
        kartu: [
          {
            id: "mat-01-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Sebagai siswa Broadcasting dan Perfilman, kamu memakai HP dan laptop setiap hari untuk ngobrol, mengunggah karya, sampai bertransaksi. Keamanan digital bukan cuma urusan programmer, melainkan kebiasaan harian menjaga akun, perangkat, dan data pribadimu.",
          },
          MAT01_BERITA_CARD,
          {
            id: "mat-01-b1-k2",
            tipe: "teks",
            isi: "Penipu biasanya mengincar tiga hal dari pelajar: akses akun komunikasi, akses perangkat, serta data identitas dan keuangan. Begitu satu akun diambil alih, pelaku bisa memakainya untuk menghubungi teman sekelas, guru, atau keluargamu.",
          },
          {
            id: "mat-01-b1-k3",
            tipe: "daftar",
            pengantar: "Tiga aset digital utama milikmu yang perlu dijaga:",
            item: [
              "Akun komunikasi dan media sosial yang terhubung ke kontak sekolah.",
              "Perangkat ponsel dan laptop tempat menyimpan karya serta sesi login.",
              "Data identitas pribadi dan alat pembayaran digital.",
            ],
          },
        ],
      },
      {
        id: "b2",
        judul: "Prinsip pertahanan berlapis",
        kartu: [
          {
            id: "mat-01-b2-k1",
            tipe: "teks",
            isi: "Keamanan yang baik tidak bergantung pada satu penghalang saja. Walau nomor HP kamu diketahui orang lain, akunmu tetap terlindungi kalau verifikasi dua langkah aktif dan kode rahasia tidak pernah kamu bagikan.",
          },
          {
            id: "mat-01-b2-k2",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Seorang siswa memakai kata sandi yang sama di banyak situs dan belum mengaktifkan verifikasi dua langkah. Saat akunnya diambil alih, pelaku mengirim pesan pinjam uang ke teman sekelasnya karena tidak ada lapisan pelindung kedua.",
          },
          MAT01_ALUR_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-01-b3-k1",
            tipe: "daftar",
            pengantar: "Kebiasaan sederhana yang langsung melindungi akunmu:",
            item: [
              "Aktifkan verifikasi dua langkah (2FA) pada chat, email, dan media sosial.",
              "Pisahkan kata sandi untuk akun sekolah, media sosial, dan layanan keuangan.",
              "Jangan langsung menuruti pesan mendesak sebelum memeriksa kebenarannya.",
            ],
          },
          MAT01_KUIS_CARD,
          {
            id: "mat-01-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk membalik dan memeriksa intinya.",
            keping: [
              {
                id: "mat-01-flip-1",
                depan: "Apa kebiasaan pertama saat menerima pesan masuk dari orang asing?",
                belakang:
                  "Keamanan digital dimulai dari kebiasaan memeriksa dulu sebelum mempercayai pesan masuk.",
              },
              {
                id: "mat-01-flip-2",
                depan: "Siapa saja yang ikut terdampak kalau satu akunmu bocor?",
                belakang:
                  "Satu akun yang terkompromi dapat membahayakan teman, guru, dan keluarga di daftar kontakmu.",
              },
              {
                id: "mat-01-flip-3",
                depan: "Apa tiga lapis pertahanan dasar akun pelajar?",
                belakang:
                  "Kata sandi kuat yang berbeda, verifikasi dua langkah (2FA), dan waspada pada permintaan mendadak.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mat-02",
    judul: "Social Engineering: Cara Penipu Memanipulasi Psikologi",
    bagian: [
      {
        id: "b1",
        judul: "Empat pemicu emosi yang sering dipakai",
        kartu: [
          {
            id: "mat-02-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Rekayasa sosial (social engineering) adalah cara memanipulasi seseorang supaya sukarela melakukan hal yang merugikan dirinya sendiri, seperti memasang berkas berbahaya atau menyerahkan kode rahasia. Penipu tidak perlu membobol sistem HP kalau berhasil membujukmu membukakan pintunya.",
          },
          MAT02_BERITA_CARD,
          {
            id: "mat-02-b1-k2",
            tipe: "daftar",
            pengantar: "Begitu merasakan salah satu dorongan ini saat baca chat, berhenti sejenak:",
            item: [
              "Urgensi dan tenggat sempit agar kamu panik dan tidak sempat berpikir.",
              "Pencatutan otoritas, seperti mengaku guru, staf sekolah, atau kurir resmi.",
              "Iming-iming imbalan instan atau keuntungan berlipat ganda.",
              "Tekanan suara langsung lewat telepon saat kamu mulai ragu.",
            ],
          },
        ],
      },
      {
        id: "b2",
        judul: "Mengapa beralih ke panggilan suara",
        kartu: [
          {
            id: "mat-02-b2-k1",
            tipe: "teks",
            isi: "Saat ngobrol lewat chat, kamu punya waktu membaca ulang dan memeriksa profil pengirim. Ketika penipu sadar kamu mulai curiga, mereka sering langsung menelepon supaya kamu terdesak dan menuruti arahan.",
          },
          {
            id: "mat-02-b2-k2",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Pengirim pesan memakai foto profil berseragam dan bicara tegas supaya siswa sungkan menolak atau bertanya. Penipu sengaja memanfaatkan sopan santun siswa untuk melewati proses pengecekan.",
          },
          MAT02_BEDAH_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-02-b3-k1",
            tipe: "daftar",
            pengantar: "Cara mematahkan tekanan psikologis lawan bicara:",
            item: [
              "Tarik napas dan beri jeda waktu sebelum membalas pesan mendesak.",
              "Jangan mau dipandu menekan pengaturan HP secara tergesa-gesa lewat telepon.",
              "Ceritakan pesan mencurigakan kepada wali kelas, guru, atau orang tua.",
            ],
          },
          MAT02_KUIS_CARD,
          {
            id: "mat-02-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk melihat inti yang perlu diingat.",
            keping: [
              {
                id: "mat-02-flip-1",
                depan: "Apa arti rasa terburu-buru saat membaca pesan mendadak?",
                belakang:
                  "Rasa terburu-buru adalah sinyal untuk berhenti sejenak, bukan untuk langsung menuruti perintah.",
              },
              {
                id: "mat-02-flip-2",
                depan: "Apakah nama dan foto profil berseragam menjamin keaslian pengirim?",
                belakang:
                  "Tidak. Nama tampilan dan foto profil di aplikasi chat sangat mudah dipalsukan siapa saja.",
              },
              {
                id: "mat-02-flip-3",
                depan: "Apa hakmu kalau penelepon mulai mendesak?",
                belakang:
                  "Kamu selalu berhak menolak atau menutup panggilan kapan saja saat merasa ditekan.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mat-03",
    judul: "Phishing, Transaksi di Luar Platform, dan Jebakan Finansial",
    bagian: [
      {
        id: "b1",
        judul: "Bahaya keluar dari aplikasi resmi",
        kartu: [
          {
            id: "mat-03-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Jebakan digital sekarang tidak selalu berupa situs palsu. Banyak kasus berawal dari obrolan biasa di marketplace atau chat yang pelan-pelan mengajakmu keluar dari jalur transaksi resmi.",
          },
          MAT03_BERITA_CARD,
          {
            id: "mat-03-b1-k2",
            tipe: "teks",
            isi: "Marketplace punya rekening bersama (escrow) yang menahan uang pembeli sampai barang tiba. Penipu sering memberi iming-iming diskon atau bebas admin supaya kamu membatalkan pesanan dan transfer langsung tanpa perlindungan.",
          },
        ],
      },
      {
        id: "b2",
        judul: "Jebakan komisi awal kerja paruh waktu",
        kartu: [
          {
            id: "mat-03-b2-k1",
            tipe: "teks",
            isi: "Pada modus kerja paruh waktu palsu (task scam), pelaku sengaja membayar komisi kecil di 1 sampai 2 tugas awal agar kamu percaya. Setelah itu, kamu diminta menyetor uang deposit yang makin besar untuk membuka tugas berikutnya.",
          },
          MAT03_ALUR_CARD,
          {
            id: "mat-03-b2-k2",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Penjual perlengkapan kamera menawarkan potongan Rp150.000 asal pembeli membatalkan pesanan di aplikasi dan transfer ke rekening pribadi. Diskon itu dipakai sebagai umpan agar uang keluar dari perlindungan rekening bersama.",
          },
          MAT03_BEDAH_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-03-b3-k1",
            tipe: "daftar",
            pengantar: "Aturan aman saat berbelanja atau mencari kerja sampingan:",
            item: [
              "Selesaikan chat dan pembayaran jual-beli hanya di dalam aplikasi marketplace resmi.",
              "Tolak tawaran kerja paruh waktu yang meminta top-up atau setoran deposit.",
              "Periksa kembali nama penerima dan domain resmi sebelum konfirmasi bayar.",
            ],
          },
          MAT03_KUIS_CARD,
          {
            id: "mat-03-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk membalik dan melihat intinya.",
            keping: [
              {
                id: "mat-03-flip-1",
                depan: "Bolehkah pindah ke transfer pribadi demi diskon ongkir/admin?",
                belakang:
                  "Jangan pernah memindahkan pembayaran marketplace ke transfer pribadi di luar aplikasi.",
              },
              {
                id: "mat-03-flip-2",
                depan: "Bagaimana ciri kerja sampingan yang sah dibanding jebakan?",
                belakang:
                  "Pekerjaan yang sah membayar pekerjanya, bukan meminta pekerja menyetorkan uang deposit.",
              },
              {
                id: "mat-03-flip-3",
                depan: "Apa yang wajib dicek sebelum mengisi data atau membayar?",
                belakang:
                  "Periksa alamat domain situs dan pastikan kamu berada di saluran resmi.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mat-04",
    judul: "Keamanan Akun, Kode OTP, dan Layanan Pelanggan Palsu",
    bagian: [
      {
        id: "b1",
        judul: "Mengapa petugas resmi tidak pernah meminta OTP",
        kartu: [
          {
            id: "mat-04-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Kode OTP (One-Time Password) adalah kode sekali pakai yang dikirim ke SMS atau email untuk memastikan kamulah pemilik sah akun. Siapa pun yang mendapat kode ini bisa mengambil alih akunmu dalam hitungan detik.",
          },
          MAT04_BERITA_CARD,
          {
            id: "mat-04-b1-k2",
            tipe: "teks",
            isi: "Petugas Customer Service resmi tidak pernah butuh kode OTP pengguna untuk mengecek kendala teknis. Jadi, setiap permintaan kode OTP lewat chat maupun telepon pasti merupakan upaya pembajakan akun.",
          },
          {
            id: "mat-04-b1-k3",
            tipe: "daftar",
            pengantar: "Dua aturan mutlak soal kode OTP:",
            item: [
              "SMS OTP resmi selalu mencantumkan peringatan larangan berbagi kode.",
              "OTP hanya diketik sendiri di aplikasi resmi, bukan dikirim atau didiktekan ke orang lain.",
            ],
          },
        ],
      },
      {
        id: "b2",
        judul: "Modus Customer Service tiruan di medsos",
        kartu: [
          {
            id: "mat-04-b2-k1",
            tipe: "teks",
            isi: "Penipu rajin memantau kolom komentar pengguna yang mengeluh di akun resmi. Mereka lalu menghubungi korban memakai akun tiruan berlogo mirip seperti '@bantuan_resmi_id'.",
          },
          {
            id: "mat-04-b2-k2",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Korban dihubungi akun berlogo perusahaan dan diminta menyebut 6 digit kode SMS supaya akunnya tidak terblokir. Padahal kode itu dipakai pelaku untuk login ke akun korban dari HP baru.",
          },
          MAT04_BEDAH_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-04-b3-k1",
            tipe: "daftar",
            pengantar: "Langkah menjaga kunci akun tetap di tanganmu:",
            item: [
              "Abaikan dan laporkan akun yang meminta OTP atau PIN lewat pesan pribadi.",
              "Hubungi pusat bantuan hanya lewat menu resmi di dalam aplikasi.",
              "Cek menu perangkat tertaut dan keluarkan perangkat asing bila merasa curiga.",
            ],
          },
          MAT04_KUIS_CARD,
          {
            id: "mat-04-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk melihat inti yang perlu diingat.",
            keping: [
              {
                id: "mat-04-flip-1",
                depan: "Kepada siapa kode OTP boleh diberikan?",
                belakang:
                  "Tidak kepada siapa pun, termasuk orang yang mengaku petugas Customer Service.",
              },
              {
                id: "mat-04-flip-2",
                depan: "Di mana tempat menghubungi layanan pelanggan yang benar?",
                belakang:
                  "Hanya melalui menu pusat bantuan di dalam aplikasi atau situs web resmi.",
              },
              {
                id: "mat-04-flip-3",
                depan: "Apa pelindung tambahan seandainya SMS OTP sempat terintip?",
                belakang:
                  "PIN verifikasi dua langkah memberi kunci tambahan sebelum akun bisa dibuka di HP baru.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mat-05",
    judul: "Keamanan Aplikasi, Berkas .APK, dan Izin Sensitif Perangkat",
    bagian: [
      {
        id: "b1",
        judul: "Foto dan dokumen tidak pernah berekstensi .apk",
        kartu: [
          {
            id: "mat-05-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Salah satu modus paling marak adalah pengiriman berkas aplikasi (.apk) yang disamarkan menjadi foto paket kurir, undangan, atau surat sekolah. Ada juga modus menyamar teknisi untuk meminta kendali jarak jauh ke HP kamu.",
          },
          MAT05_BERITA_CARD,
          {
            id: "mat-05-b1-k2",
            tipe: "teks",
            isi: "Berkas berekstensi .apk adalah pemasang aplikasi Android, bukan gambar. Kalau seseorang mengirim 'Lihat_Foto_Paket_COD.apk' dan menyuruhmu membukanya, kamu sebenarnya sedang diminta menginstal aplikasi asing ke ponselmu.",
          },
        ],
      },
      {
        id: "b2",
        judul: "Tiga izin berbahaya dan risiko kompromi parsial",
        kartu: [
          {
            id: "mat-05-b2-k1",
            tipe: "daftar",
            pengantar: "Begitu terpasang, aplikasi jebakan mengincar tiga izin sensitif ini:",
            item: [
              "Izin SMS: membaca seluruh SMS masuk termasuk kode OTP bank dan e-wallet.",
              "Izin Notifikasi: mengintip isi chat dan kode rahasia di bilah atas layar.",
              "Izin Aksesibilitas: melihat isi layar dan mengetuk tombol sendiri secara otomatis.",
            ],
          },
          MAT05_ALUR_CARD,
          {
            id: "mat-05-b2-k2",
            tipe: "teks",
            isi: "Aplikasi jahat bekerja otomatis detik itu juga saat izin diaktifkan. Walau izinnya buru-buru kamu cabut lagi, SMS atau notifikasi bisa saja sudah sempat disadap, sehingga sejak awal berkas .apk dari chat tidak boleh dipasang.",
          },
          {
            id: "mat-05-b2-k3",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Pengirim mengaku label paket luntur lalu menyuruh korban membuka file .apk dan menyalakan izin agar foto resi tampil. Padahal menampilkan foto sama sekali tidak butuh izin SMS, Notifikasi, atau Aksesibilitas.",
          },
          MAT05_BEDAH_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-05-b3-k1",
            tipe: "daftar",
            pengantar: "Kebiasaan wajib menjaga keamanan perangkatmu:",
            item: [
              "Pasang aplikasi hanya dari toko resmi seperti Google Play Store.",
              "Selalu cek akhiran ekstensi berkas pada setiap lampiran chat yang masuk.",
              "Pastikan izin pasang dari sumber tidak dikenal (Unknown Sources) tetap mati.",
            ],
          },
          MAT05_KUIS_CARD,
          {
            id: "mat-05-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk membalik dan melihat intinya.",
            keping: [
              {
                id: "mat-05-flip-1",
                depan: "Apa yang harus dilakukan jika dikirimi file .apk lewat chat?",
                belakang:
                  "Jangan pernah membuka atau memasang berkas berekstensi .apk dari aplikasi pesan.",
              },
              {
                id: "mat-05-flip-2",
                depan: "Tiga izin sistem apa yang tidak boleh diberikan sembarangan?",
                belakang:
                  "Izin Akses SMS, Akses Notifikasi, dan Layanan Aksesibilitas.",
              },
              {
                id: "mat-05-flip-3",
                depan: "Bagaimana jika orang asing meminta bagi layar atau kode remote access?",
                belakang:
                  "Tolak tegas setiap permintaan berbagi layar atau kendali jarak jauh dari pihak tak dikenal.",
              },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "mat-06",
    judul: "Teknik Verifikasi Informasi, Saluran Resmi, dan Keamanan QRIS",
    bagian: [
      {
        id: "b1",
        judul: "Verifikasi lewat jalur terpisah",
        kartu: [
          {
            id: "mat-06-b1-k1",
            tipe: "teks",
            label: "Pengantar",
            isi: "Cara paling ampuh mematahkan tipuan adalah mengecek lewat jalur terpisah yang kamu buka sendiri. Jangan pernah memakai nomor atau tautan pemberian pengirim pesan untuk membuktikan keaslian dirinya.",
          },
          MAT06_BERITA_CARD,
          {
            id: "mat-06-b1-k2",
            tipe: "teks",
            isi: "Kalau ada chat mengaku kurir paket, cek status pesanan langsung di aplikasi tempatmu belanja. Kalau mengaku guru atau staf sekolah, tanyakan di grup kelas resmi atau telepon nomor wali kelas yang sudah kamu simpan.",
          },
        ],
      },
      {
        id: "b2",
        judul: "Memeriksa layar konfirmasi QRIS dan klaim uang",
        kartu: [
          {
            id: "mat-06-b2-k1",
            tipe: "daftar",
            pengantar: "Kode QR tidak bisa dibaca mata telanjang, jadi periksa layar aplikasi sebelum ketik PIN:",
            item: [
              "Cocokkan nama merchant dan lokasi pada layar konfirmasi dengan toko/instansi tujuan.",
              "Uji tawaran investasi dengan prinsip 2L: keuntungannya Logis dan penyelenggaranya Legal.",
            ],
          },
          {
            id: "mat-06-b2-k2",
            tipe: "teks",
            label: "Contoh kejadian",
            isi: "Saat memindai QR kiriman chat untuk bayar iuran, layar e-wallet justru menampilkan nama toko pribadi di kota lain. Kebiasaan membaca nama merchant sebelum memasukkan PIN menyelamatkan uang dari salah kirim.",
          },
          MAT06_ALUR_CARD,
        ],
      },
      {
        id: "b3",
        judul: "Langkah pencegahan dan inti bacaan",
        kartu: [
          {
            id: "mat-06-b3-k1",
            tipe: "daftar",
            pengantar: "Langkah verifikasi praktis sehari-hari:",
            item: [
              "Periksa detail nomor pengirim dan ekstensi berkas sebelum membalas pesan penting.",
              "Selalu baca nama penerima di layar pratinjau sebelum konfirmasi bayar QRIS.",
              "Simpan kontak resmi sekolah agar mudah melakukan cek silang kapan saja.",
            ],
          },
          MAT06_KUIS_CARD,
          {
            id: "mat-06-b3-k2",
            tipe: "balik",
            instruksi: "Ketuk tiap kartu untuk melihat inti yang perlu diingat.",
            keping: [
              {
                id: "mat-06-flip-1",
                depan: "Di mana tempat mengecek kebenaran pesan kurir atau CS?",
                belakang:
                  "Gunakan saluran atau aplikasi resmi yang kamu buka sendiri, bukan dari tautan chat.",
              },
              {
                id: "mat-06-flip-2",
                depan: "Tiga bukti apa yang perlu diperiksa sebelum mengambil keputusan?",
                belakang:
                  "Detail profil pengirim, ekstensi berkas lampiran, dan nama penerima pembayaran.",
              },
              {
                id: "mat-06-flip-3",
                depan: "Apa tindakan tepat kalau nama merchant QRIS berbeda dari tujuan?",
                belakang:
                  "Jangan ragu langsung membatalkan transaksi sebelum memasukkan PIN.",
              },
            ],
          },
        ],
      },
    ],
  },
];

export interface FlattenedMaterialCardEntry {
  cardIndex: number;
  totalCards: number;
  sectionIndex: number;
  totalSections: number;
  sectionId: string;
  sectionTitle: string;
  isLastCardInSection: boolean;
  isLastCardInMaterial: boolean;
  card: MaterialInteractiveCard;
}

export function getMaterialCardDeck(
  materialId: string,
): MaterialInteractiveDeck | null {
  const norm = materialId.trim().toLowerCase();
  return (
    MATERIAL_CARD_DECKS.find((d) => d.id.toLowerCase() === norm) ?? null
  );
}

export function flattenMaterialDeck(
  deck: MaterialInteractiveDeck,
): FlattenedMaterialCardEntry[] {
  const entries: FlattenedMaterialCardEntry[] = [];
  const totalSections = deck.bagian.length;
  const totalCards = deck.bagian.reduce((sum, sec) => sum + sec.kartu.length, 0);

  let runningIdx = 0;
  deck.bagian.forEach((sec, secIdx) => {
    sec.kartu.forEach((card, cardInSecIdx) => {
      const isLastCardInSection = cardInSecIdx === sec.kartu.length - 1;
      const isLastCardInMaterial = runningIdx === totalCards - 1;
      entries.push({
        cardIndex: runningIdx,
        totalCards,
        sectionIndex: secIdx,
        totalSections,
        sectionId: sec.id,
        sectionTitle: sec.judul,
        isLastCardInSection,
        isLastCardInMaterial,
        card,
      });
      runningIdx += 1;
    });
  });

  return entries;
}
