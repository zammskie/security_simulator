import { MAT01_LESSON_FLOW, type MaterialLessonFlow } from "./mat01-lesson";
import { MAT02_LESSON_FLOW, MAT03_LESSON_FLOW } from "./lessons-part-1";
import { MAT04_LESSON_FLOW, MAT05_LESSON_FLOW } from "./lessons-part-2";

/**
 * Alur belajar 6-7 layar untuk mat-06 (Teknik Verifikasi Informasi & Keamanan QRIS)
 * sekaligus registri terpadu seluruh 6 materi (mat-01 s.d. mat-06).
 * Bebas emoji, tanpa nama orang, lembaga, atau merek dagang nyata.
 */
export const MAT06_LESSON_FLOW: MaterialLessonFlow = {
  materialId: "mat-06",
  tujuanSatuKalimat:
    "Menerapkan verifikasi jalur terpisah (out-of-band) dan memeriksa nama penerima pada layar pratinjau QRIS sebelum memasukkan PIN pembayaran.",
  scenarioChoice: {
    judulLangkah: "Kamu di posisi itu",
    pengantarAdegan:
      "Menjelang penutupan patungan sewa kamera kelas, nomor asing yang mengaku panitia mengirim gambar kode bayar:",
    namaKontak: "Panitia Peralatan",
    gelembung: [
      {
        id: "b1",
        waktu: "18.40",
        teks: "Kode QR pembayaran iuran sewa alat kelas diganti ke gambar terbaru ini ya.",
      },
      {
        id: "b2",
        waktu: "18.40",
        teks: "Saat dipindai akan tertulis nama toko kelontong luar kota, abaikan saja karena itu rekening titipan.",
      },
      {
        id: "b3",
        waktu: "18.40",
        teks: "Langsung masukkan PIN sekarang supaya namamu tercatat lunas malam ini.",
      },
    ],
    situasi:
      "Nomor asing mengirim gambar kode QRIS pengganti untuk iuran sewa alat kelas, namun saat dipindai layar pratinjau menampilkan nama toko kelontong luar kota yang berbeda dari nama bendahara atau koperasi kelas.",
    pertanyaan: "Langkah mana yang kamu ambil lebih dulu?",
    pertanyaanJedaDulu: [
      "Mengapa nama penerima di layar pratinjau berbeda dari tujuan iuran?",
      "Sudahkah perubahan kode bayar ini dipastikan ke bendahara kelas asli?",
      "Bisakah mata telanjang membaca isi gambar kode QR tanpa memeriksa pratinjau?",
    ],
    pilihan: [
      {
        id: "a",
        label:
          "Langsung masukkan PIN pembayaran supaya namamu cepat tercatat lunas malam ini.",
        umpanBalikSingkat:
          "Mengabaikan perbedaan nama penerima pada layar pratinjau QRIS membuat dana langsung terkirim ke rekening orang asing.",
        judulKonsekuensi: "Dana iuran masuk ke rekening penampung penipu",
        uraianKonsekuensi:
          "Pembayaran QRIS bersifat instan. Begitu PIN dimasukkan, uang langsung berpindah ke rekening toko tidak dikenal tersebut sementara iuran kelasmu belum terbayar.",
      },
      {
        id: "b",
        label:
          "Tanyakan ke nomor pengirim itu apakah uangnya benar-benar akan diteruskan ke bendahara.",
        umpanBalikSingkat:
          "Meminta kepastian kepada pihak yang sedang kamu curigai tidak membuktikan kebenaran klaimnya.",
        judulKonsekuensi: "Pelaku tinggal meyakinkanmu lagi dengan alasan buatan",
        uraianKonsekuensi:
          "Penipu tentu akan mengiyakan pertanyaanmu di ruang chat yang sama. Verifikasi baru sah apabila dilakukan melalui saluran resmi yang terpisah dari pengirim.",
      },
      {
        id: "c",
        label:
          "Batalkan pembayaran di layar pratinjau QRIS, lalu pastikan langsung ke bendahara atau grup resmi kelas.",
        umpanBalikSingkat:
          "Tepat. Kamu memakai layar pratinjau sebagai benteng terakhir dan mengecek lewat jalur terpisah.",
        judulKonsekuensi: "Uang selamat dan penipuan QRIS palsu langsung terhenti",
        uraianKonsekuensi:
          "Bendahara kelas segera mengonfirmasi bahwa tidak ada pergantian kode QR pembayaran. Seluruh anggota kelas pun selamat dari pengiriman gambar QRIS palsu tersebut.",
      },
    ],
  },
  consequenceConcept: {
    judulLangkah: "Konsekuensi dan verifikasi jalur terpisah",
    defaultChoiceId: "a",
    pengantarKonsep:
      "Kebiasaan paling kuat untuk mematahkan penipuan adalah tidak pernah mengandalkan bukti yang disodorkan oleh pihak pengirim sendiri. Terapkan tiga langkah pemeriksaan independen berikut.",
    judulGarisWaktu: "Tiga pilar verifikasi informasi dan transaksi",
    instruksiGarisWaktu: "Ketuk setiap pilar untuk melihat penerapannya.",
    aset: [
      {
        id: "ver-oob",
        judul: "1. Verifikasi jalur terpisah (out-of-band)",
        ringkas: "Buka sendiri saluran resmi tanpa memakai tautan kiriman.",
        penjelasan:
          "Untuk klaim kurir, buka langsung aplikasi belanja resmi tempatmu memesan. Untuk klaim sekolah, hubungi wali kelas atau tanyakan di grup resmi kelas yang sudah ada.",
      },
      {
        id: "ver-qris",
        judul: "2. Membaca layar pratinjau QRIS sebelum PIN",
        ringkas: "Cocokkan nama merchant, lokasi, dan nominal pembayaran.",
        penjelasan:
          "Mata manusia tidak bisa membaca pola kotak kode QR secara langsung. Layar konfirmasi sebelum mengetik PIN adalah kesempatan terakhir untuk membatalkan transaksi yang janggal.",
      },
      {
        id: "ver-2l",
        judul: "3. Prinsip Legal dan Logis (2L) pada tawaran uang",
        ringkas: "Uji kejelasan penyelenggara dan kewajaran imbal hasil.",
        penjelasan:
          "Setiap ajakan investasi atau iming-iming keuntungan cepat wajib diuji dengan dua pertanyaan: apakah penyelenggaranya resmi (Legal) dan apakah keuntungannya masuk akal (Logis).",
      },
    ],
  },
  messageDissect: {
    judulLangkah: "Bedah pesan",
    instruksi:
      "Ketuk potongan kalimat di layar pesan berikut yang menunjukkan ciri pengalihan pembayaran QRIS palsu.",
    namaKontak: "Admin Pembayaran Kegiatan",
    waktuPesan: "18.45",
    frasa: [
      {
        id: "f1",
        teks: "Selamat malam, pengingat bahwa batas patungan sewa kamera kelas ditutup malam ini.",
        tandaBahaya: false,
        analisis:
          "Informasi latar yang terdengar sesuai jadwal kegiatan kelas agar penerima langsung percaya.",
      },
      {
        id: "f2",
        teks: "Gunakan gambar kode QR baru yang kukirim lewat pesan pribadi ini, bukan yang di grup kelas.",
        tandaBahaya: true,
        analisis:
          "Memindah jalur pembayaran ke pesan pribadi: perubahan rekening resmi kegiatan tidak pernah diumumkan diam-diam dari nomor asing.",
      },
      {
        id: "f3",
        teks: "Kalau di layar pratinjau muncul nama toko kelontong luar kota, lanjut saja karena sedang pinjam akun.",
        tandaBahaya: true,
        analisis:
          "Menyuruh mengabaikan nama merchant: ketidaksesuaian nama penerima pada layar konfirmasi QRIS adalah tanda paling jelas bahwa kode QR sudah diganti.",
      },
      {
        id: "f4",
        teks: "Segera masukkan PIN sekarang tanpa perlu bertanya ke bendahara supaya datamu cepat tercatat.",
        tandaBahaya: true,
        analisis:
          "Menghalangi verifikasi jalur terpisah: pelaku takut kebohongannya langsung terbongkar jika kamu mengecek ke bendahara asli.",
      },
    ],
  },
  summaryPoints: {
    judulLangkah: "Rangkum tiga poin",
    pengantar:
      "Ketuk setiap poin berikut sebelum mengerjakan tiga soal kuis kilat.",
    poin: [
      {
        id: "sum-1",
        inti: "Selalu verifikasi klaim mendesak lewat saluran resmi yang kamu buka sendiri.",
        alasan:
          "Jangan pernah memakai tautan, nomor telepon, atau gambar bukti yang disodorkan langsung oleh pihak pengirim.",
      },
      {
        id: "sum-2",
        inti: "Baca nama merchant dan nominal pada layar pratinjau QRIS sebelum ketik PIN.",
        alasan:
          "Jika nama penerima tidak sesuai dengan toko atau bendahara yang dituju, segera batalkan transaksi.",
      },
      {
        id: "sum-3",
        inti: "Uji tawaran keuntungan finansial dengan prinsip Legal dan Logis (2L).",
        alasan:
          "Janji untung besar tanpa risiko yang tidak jelas penyelenggaranya hampir pasti merupakan jebakan.",
      },
    ],
  },
  quickQuiz: {
    judulLangkah: "Kuis kilat",
    pengantar:
      "Tiga pertanyaan singkat tentang verifikasi silang dan keamanan QRIS.",
    soal: [
      {
        id: "q1",
        pertanyaan:
          "Apa yang dimaksud dengan verifikasi jalur terpisah (out-of-band verification)?",
        pilihan: [
          {
            id: "a",
            teks: "Memastikan kebenaran informasi lewat saluran resmi lain yang kamu buka sendiri, bukan jalur kiriman pengirim.",
          },
          { id: "b", teks: "Membalas pesan pengirim dengan huruf kapital semua." },
          { id: "c", teks: "Mengeklik tautan yang dikirim pengirim menggunakan peramban lain." },
        ],
        jawabanBenarId: "a",
        penjelasan:
          "Verifikasi jalur terpisah memutus kendali pelaku atas informasi karena kamu mengecek langsung ke sumber resmi independen.",
      },
      {
        id: "q2",
        pertanyaan:
          "Saat memindai kode QRIS untuk membayar iuran koperasi sekolah, layar pratinjau menampilkan nama toko pribadi di kota lain. Apa yang harus dilakukan?",
        pilihan: [
          { id: "a", teks: "Tetap masukkan PIN lalu simpan tangkapan layar buktinya." },
          {
            id: "b",
            teks: "Batalkan pembayaran seketika dan konfirmasikan kode QR asli kepada petugas koperasi atau bendahara.",
          },
          { id: "c", teks: "Kurangi nominal pembayaran menjadi separuh dulu." },
        ],
        jawabanBenarId: "b",
        penjelasan:
          "Nama merchant yang tidak sesuai adalah tanda kuat kode QR palsu atau sudah tertukar. Batalkan sebelum memasukkan PIN.",
      },
      {
        id: "q3",
        pertanyaan:
          "Prinsip 2L digunakan untuk menguji tawaran investasi atau imbal hasil daring. Kepanjangan dari 2L adalah?",
        pilihan: [
          { id: "a", teks: "Lancar dan Langsung." },
          { id: "b", teks: "Lengkap dan Luas." },
          { id: "c", teks: "Legal (resmi terdaftar) dan Logis (imbal hasil masuk akal)." },
        ],
        jawabanBenarId: "c",
        penjelasan:
          "Prinsip Legal dan Logis membantu pelajar menyaring tawaran keuntungan instan yang tidak masuk akal atau tidak berizin.",
      },
    ],
  },
  practiceClosing: {
    judulLangkah: "Latih di Simulasi",
    judulPenutup: "Teknik verifikasi silang dan transaksi aman selesai kamu pelajari",
    ringkasan:
      "Kamu sudah melatih kebiasaan verifikasi jalur terpisah, membaca pratinjau QRIS dengan teliti, dan menguji klaim keuangan. Seluruh keterampilan ini siap kamu pakai di ruang simulasi.",
    yangSudahDipelajari:
      "Menerapkan verifikasi jalur terpisah (out-of-band) dan memeriksa nama penerima pada layar pratinjau QRIS sebelum memasukkan PIN pembayaran.",
    labelTombolSimulasi: "Latih di Simulasi",
    hrefSimulasi: "/student/scenarios",
  },
};

export const MATERIAL_LESSON_FLOWS: Readonly<Record<string, MaterialLessonFlow>> = {
  "mat-01": MAT01_LESSON_FLOW,
  "mat-02": MAT02_LESSON_FLOW,
  "mat-03": MAT03_LESSON_FLOW,
  "mat-04": MAT04_LESSON_FLOW,
  "mat-05": MAT05_LESSON_FLOW,
  "mat-06": MAT06_LESSON_FLOW,
};

export function getMaterialLessonFlow(
  materialId: string,
): MaterialLessonFlow | null {
  const norm = materialId.trim().toLowerCase();
  return MATERIAL_LESSON_FLOWS[norm] ?? null;
}
