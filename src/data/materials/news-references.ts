import type { MaterialNewsReference } from "../../types";

/**
 * Seluruh tautan di bawah ini telah dibuka dan diperiksa (status 200 dengan judul halaman sesuai)
 * menggunakan scripts/qa/check-news-links.mjs. Jangan menambah tautan tanpa memverifikasinya lebih dulu.
 */

export const MAT01_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat01-1",
    media: "CNBC Indonesia",
    judul: "Duit Warga RI Dimaling Rp9,1 Triliun, Setiap Hari 1.000 Orang Teriak",
    url: "https://www.cnbcindonesia.com/market/20260511104836-17-733946/duit-warga-ri-dimaling-rp91-triliun-setiap-hari-1000-orang-teriak",
    keterangan: "Angka kerugian dan jumlah laporan harian ke IASC",
  },
  {
    id: "ref-mat01-2",
    media: "CNBC Indonesia",
    judul: "Makin Banyak! Laporan Penipuan Digital ke OJK Tembus 700 Ribu",
    url: "https://www.cnbcindonesia.com/tech/20261116152838-37-785648/makin-banyak-laporan-penipuan-digital-ke-ojk-tembus-700-ribu",
    keterangan: "Perkembangan jumlah laporan penipuan digital",
  },
  {
    id: "ref-mat01-3",
    media: "Portal Resmi OJK",
    judul: "Indonesia Anti-Scam Centre (IASC) - Pelaporan Penipuan Keuangan",
    url: "https://iasc.ojk.go.id",
    keterangan: "Kanal resmi pelaporan penipuan transaksi keuangan",
  },
];

export const MAT02_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat02-1",
    media: "Perbanas",
    judul:
      "Social Engineering: Ketika Penipu Tak Perlu Membobol Sistem, Cukup Meretas Pikiran Anda",
    url: "https://perbanas.org/publikasi/artikel-perbanas/social-engineering-ketika-penipu-tak-perlu-membobol-sistem-cukup-meretas-pikiran-anda",
    keterangan: "Penjelasan manipulasi psikologis dalam penipuan digital",
  },
  {
    id: "ref-mat02-2",
    media: "DetikFinance",
    judul: "Awas Jadi Korban Penipuan! Ini Tips Amankan Rekening",
    url: "https://finance.detik.com/moneter/d-7965098/awas-jadi-korban-penipuan-ini-tips-amankan-rekening",
    keterangan: "Langkah praktis menghindari penipuan",
  },
  {
    id: "ref-mat02-3",
    media: "CNBC Indonesia",
    judul: "Scam Makin Marak, Nyaris Rp1 Triliun Duit Warga Raib",
    url: "https://www.cnbcindonesia.com/market/20261105165843-17-782711/scam-makin-marak-nyaris-rp1-triliun-duit-warga-raib",
    keterangan: "Data dana korban yang berhasil diamankan",
  },
];

export const MAT03_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat03-1",
    media: "DetikNews",
    judul: "Polda Metro Bongkar Penipuan Modus Kerja Pencet 'Like' YouTube",
    url: "https://news.detik.com/berita/d-7411990/polda-metro-bongkar-penipuan-modus-kerja-pencet-like-youtube",
    keterangan: "Pengungkapan kasus kerja paruh waktu palsu",
  },
  {
    id: "ref-mat03-2",
    media: "DetikNews",
    judul: "Korban Penipuan Pencet Like Buat Aduan ke Bareskrim, Klaim Rugi Rp 35 M",
    url: "https://news.detik.com/berita/d-6832439/korban-penipuan-pencet-like-buat-aduan-ke-bareskrim-klaim-rugi-rp-35-m",
    keterangan: "Laporan korban task scam ke Bareskrim Polri",
  },
  {
    id: "ref-mat03-3",
    media: "ANTARA News Bali",
    judul: "Korban penipuan daring kerja paruh waktu sambangi Bareskrim Polri",
    url: "https://bali.antaranews.com/berita/320826/korban-penipuan-daring-kerja-paruh-waktu-sambangi-bareskrim-polri",
    keterangan: "Kronologi korban penipuan kerja paruh waktu",
  },
];

export const MAT04_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat04-1",
    media: "Suara.com",
    judul: "Kenali Modus Customer Service Palsu yang Mengincar OTP dan PIN",
    url: "https://www.suara.com/lifestyle/2026/08/04/215320/kenali-modus-customer-service-palsu-yang-mengincar-otp-dan-pin",
    keterangan: "Ciri akun CS palsu yang memburu kode OTP",
  },
  {
    id: "ref-mat04-2",
    media: "Detik Sumbagsel",
    judul: "Nasabah Perbankan Diminta Waspadai Modus Kejahatan Digital",
    url: "https://www.detik.com/sumbagsel/berita/d-8650921/nasabah-perbankan-diminta-waspadai-modus-kejahatan-digital",
    keterangan: "Imbauan perbankan soal data rahasia nasabah",
  },
  {
    id: "ref-mat04-3",
    media: "Portal Satgas PASTI",
    judul: "SIPASTI OJK - Cek & Lapor Aktivitas Keuangan Ilegal",
    url: "https://sipasti.ojk.go.id",
    keterangan: "Laman resmi pengaduan dan verifikasi Satgas PASTI",
  },
];

export const MAT05_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat05-1",
    media: "Detik Jatim",
    judul: "Waspada! Modus Penipuan Baru Mengaku Kurir Kirim Foto File APK",
    url: "https://www.detik.com/jatim/hukum-dan-kriminal/d-6445497/waspada-modus-penipuan-baru-mengaku-kurir-kirim-foto-file-apk",
    keterangan: "Modus lampiran .apk berkedok foto paket",
  },
  {
    id: "ref-mat05-2",
    media: "Kompas.com",
    judul: "Viral, Unggahan Penipuan Modus Kurir Paket, Saldo Rekening Bisa Ludes",
    url: "https://www.kompas.com/tren/read/2022/12/05/150000465/viral-unggahan-penipuan-modus-kurir-paket-saldo-rekening-bisa-ludes",
    keterangan: "Bahaya saldo terkuras setelah memasang berkas .apk",
  },
  {
    id: "ref-mat05-3",
    media: "CNN Indonesia",
    judul: "BSSN Ungkap Cara Selamat dari Penipuan Modus Undangan Nikah Palsu",
    url: "https://www.cnnindonesia.com/teknologi/20230202143216-192-908117/bssn-ungkap-cara-selamat-dari-penipuan-modus-undangan-nikah-palsu",
    keterangan: "Penjelasan BSSN tentang aplikasi .apk berbahaya",
  },
];

export const MAT06_NEWS_REFERENCES: MaterialNewsReference[] = [
  {
    id: "ref-mat06-1",
    media: "Detik Bali",
    judul: "QRIS Palsu Makin Marak, BI Wanti-wanti Pemilik Usaha Agar Tak Tertipu!",
    url: "https://www.detik.com/bali/bisnis/d-8009615/qris-palsu-makin-marak-bi-wanti-wanti-pemilik-usaha-agar-tak-tertipu",
    keterangan: "Imbauan Bank Indonesia soal QRIS palsu",
  },
  {
    id: "ref-mat06-2",
    media: "DetikFinance",
    judul: "Waspada QRIS Palsu! BI Bagikan Tips Aman Transaksi Biar Tak Jadi Korban",
    url: "https://finance.detik.com/moneter/d-7400005/waspada-qris-palsu-bi-bagikan-tips-aman-transaksi-biar-tak-jadi-korban",
    keterangan: "Tips aman bertransaksi memakai QRIS",
  },
  {
    id: "ref-mat06-3",
    media: "CNBC Indonesia",
    judul: "Awas Pencuri Masuk Lewat QRIS Palsu, Jangan Bayar Jika Muncul Ciri Ini",
    url: "https://www.cnbcindonesia.com/tech/20251101161343-37-681344/awas-pencuri-masuk-lewat-qris-palsu-jangan-bayar-jika-muncul-ciri-ini",
    keterangan: "Ciri QRIS palsu dan cek nama merchant",
  },
];
