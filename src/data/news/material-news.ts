/**
 * Kandidat berita asli untuk halaman Materi (mat-01 sampai mat-06).
 * ATURAN KERAS:
 * - Item dengan `terverifikasi: false` TIDAK BOLEH tampil ke siswa.
 * - Seluruh klaim berita dan angka yang sebelumnya tampil langsung telah dipindahkan ke sini
 *   dengan `terverifikasi: false` agar diperiksa terlebih dahulu oleh pemilik proyek.
 * - Ubah ke `terverifikasi: true` hanya setelah tautan, tanggal, dan isi diperiksa manual.
 */

export interface MaterialNewsItem {
  id: string;
  materialId: string;
  outlet: string;
  tanggal: string;
  judulAsli: string;
  ringkasan: string;
  kutipanLangsung?: string;
  catatanVerifikasi: string;
  url: string;
  terverifikasi: boolean;
}

export const MATERIAL_NEWS_ITEMS: readonly MaterialNewsItem[] = [
  {
    id: "news-mat01-1",
    materialId: "mat-01",
    outlet: "CNBC Indonesia",
    tanggal: "11 Mei 2026",
    judulAsli:
      "Duit Warga RI Dimaling Rp9,1 Triliun, Setiap Hari 1.000 Orang Teriak",
    ringkasan:
      "Laporan pengaduan penipuan keuangan digital ke Indonesia Anti-Scam Centre (IASC) mencapai angka kerugian triliunan rupiah. Kecepatan melapor dan perlindungan akun sejak awal menjadi kunci mencegah penyalahgunaan kontak maupun rekening.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Perlu verifikasi manual isi artikel sebelum ubah ke true.",
    url: "https://www.cnbcindonesia.com/market/20260511104836-17-733946/duit-warga-ri-dimaling-rp91-triliun-setiap-hari-1000-orang-teriak",
    terverifikasi: false,
  },
  {
    id: "news-mat01-2",
    materialId: "mat-01",
    outlet: "CNBC Indonesia",
    tanggal: "16 November 2026",
    judulAsli: "Makin Banyak! Laporan Penipuan Digital ke OJK Tembus 700 Ribu",
    ringkasan:
      "Jumlah laporan penipuan daring yang diterima OJK melalui pusat penanganan scam terus meningkat. Banyak kejadian bermula dari celah kebiasaan harian pengguna saat memakai akun komunikasi dan pembayaran.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Perlu verifikasi manual isi artikel sebelum ubah ke true.",
    url: "https://www.cnbcindonesia.com/tech/20261116152838-37-785648/makin-banyak-laporan-penipuan-digital-ke-ojk-tembus-700-ribu",
    terverifikasi: false,
  },
  {
    id: "news-mat02-1",
    materialId: "mat-02",
    outlet: "Perbanas",
    tanggal: "Arsip Publikasi",
    judulAsli:
      "Social Engineering: Ketika Penipu Tak Perlu Membobol Sistem, Cukup Meretas Pikiran Anda",
    ringkasan:
      "Penipu digital sering memanfaatkan rasa panik, urgensi, dan penyamaran otoritas supaya korban sukarela menyerahkan akses. Memberi jeda tenang dan memeriksa lewat saluran resmi mematahkan tekanan tersebut.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Tanggal terbit pasti perlu dicek manual di halaman artikel.",
    url: "https://perbanas.org/publikasi/artikel-perbanas/social-engineering-ketika-penipu-tak-perlu-membobol-sistem-cukup-meretas-pikiran-anda",
    terverifikasi: false,
  },
  {
    id: "news-mat03-1",
    materialId: "mat-03",
    outlet: "DetikNews",
    tanggal: "25 Juni 2024",
    judulAsli: "Polda Metro Bongkar Penipuan Modus Kerja Pencet 'Like' YouTube",
    ringkasan:
      "Kepolisian mengungkap sindikat kerja paruh waktu daring yang memancing korban dengan komisi kecil di awal tugas. Setelah korban percaya, pelaku meminta setoran deposit yang makin besar hingga dana dibawa kabur.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Tanggal terbit perlu diverifikasi manual di halaman artikel.",
    url: "https://news.detik.com/berita/d-7411990/polda-metro-bongkar-penipuan-modus-kerja-pencet-like-youtube",
    terverifikasi: false,
  },
  {
    id: "news-mat04-1",
    materialId: "mat-04",
    outlet: "Suara.com",
    tanggal: "4 Agustus 2026",
    judulAsli:
      "Kenali Modus Customer Service Palsu yang Mengincar OTP dan PIN",
    ringkasan:
      "Akun tiruan layanan pelanggan kerap memantau komentar keluhan pengguna di media sosial lalu menawarkan bantuan cepat lewat pesan pribadi. Petugas resmi tidak pernah meminta kode OTP maupun PIN nasabah.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Perlu verifikasi manual isi artikel sebelum ubah ke true.",
    url: "https://www.suara.com/lifestyle/2026/08/04/215320/kenali-modus-customer-service-palsu-yang-mengincar-otp-dan-pin",
    terverifikasi: false,
  },
  {
    id: "news-mat05-1",
    materialId: "mat-05",
    outlet: "Detik Jatim",
    tanggal: "5 Desember 2022",
    judulAsli: "Waspada! Modus Penipuan Baru Mengaku Kurir Kirim Foto File APK",
    ringkasan:
      "Pelaku menyamar sebagai kurir ekspedisi dan mengirim berkas aplikasi Android (.apk) berkedok foto resi paket. Jika dipasang, aplikasi tersebut dapat menyadap SMS berisi kode verifikasi transaksi korban.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Tanggal terbit perlu dicek manual di halaman artikel.",
    url: "https://www.detik.com/jatim/hukum-dan-kriminal/d-6445497/waspada-modus-penipuan-baru-mengaku-kurir-kirim-foto-file-apk",
    terverifikasi: false,
  },
  {
    id: "news-mat05-2",
    materialId: "mat-05",
    outlet: "CNN Indonesia",
    tanggal: "2 Februari 2023",
    judulAsli:
      "BSSN Ungkap Cara Selamat dari Penipuan Modus Undangan Nikah Palsu",
    ringkasan:
      "Badan Siber dan Sandi Negara mengingatkan bahwa berkas .apk dari ruang obrolan bukan gambar maupun undangan resmi. Mematikan izin pemasangan dari sumber tidak dikenal dan tidak membuka lampiran .apk adalah pencegahan utama.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Perlu verifikasi manual isi artikel sebelum ubah ke true.",
    url: "https://www.cnnindonesia.com/teknologi/20230202143216-192-908117/bssn-ungkap-cara-selamat-dari-penipuan-modus-undangan-nikah-palsu",
    terverifikasi: false,
  },
  {
    id: "news-mat06-1",
    materialId: "mat-06",
    outlet: "DetikFinance",
    tanggal: "20 Juni 2024",
    judulAsli:
      "Waspada QRIS Palsu! BI Bagikan Tips Aman Transaksi Biar Tak Jadi Korban",
    ringkasan:
      "Bank Indonesia mengimbau pengguna untuk selalu memeriksa nama merchant dan nominal pembayaran pada layar konfirmasi sebelum mengetik PIN. Jika nama penerima berbeda dari tujuan resmi, transaksi harus segera dibatalkan.",
    catatanVerifikasi:
      "HTTP 200 saat cek 3 Des 2026; judul HTML cocok. Tanggal terbit perlu diverifikasi manual di halaman artikel.",
    url: "https://finance.detik.com/moneter/d-7400005/waspada-qris-palsu-bi-bagikan-tips-aman-transaksi-biar-tak-jadi-korban",
    terverifikasi: false,
  },
];

export function getVerifiedNewsForMaterial(
  materialId: string,
  items: readonly MaterialNewsItem[] = MATERIAL_NEWS_ITEMS,
): MaterialNewsItem | null {
  const normalized = materialId.trim().toLowerCase();
  return (
    items.find(
      (item) =>
        item.materialId.toLowerCase() === normalized &&
        item.terverifikasi === true,
    ) ?? null
  );
}
