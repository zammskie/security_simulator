---
name: materi-design
description: Aturan desain dan interaksi halaman Materi (belajar) Simulator Security. Gunakan skill ini setiap kali membuat, mengubah, mengaudit, atau mendesain ulang apa pun di /student/materials, termasuk daftar materi, layar belajar per langkah, kuis, dan progres, meskipun pengguna tidak menyebut kata "skill" atau "desain". Untuk halaman Materi, skill ini MENANG atas simulator-ui-design bila keduanya bertentangan.
---

# Tujuan
Materi terasa seperti membaca berita dan menonton adegan pendek, bukan bab buku atau dasbor. Pengguna: siswa SMK jurusan Broadcasting dan Perfilman usia 15-16 tahun.

# Hubungan dengan skill lain
- Ambil token warna, font, dan jarak dari sumber yang sama dengan simulator-ui-design (kobalt, kuning sinyal, navy, off-white; Bricolage Grotesque + Plus Jakarta Sans). Jangan membuat palet baru.
- Bedanya: Materi default TERANG bergaya kertas hangat (nyaman untuk membaca panjang). Tema gelap tetap wajib ada dan sama rapi.
- Aksen tetap kobalt. Jangan memakai terakota atau aksen kedua.

# Pola satu layar
- Satu layar = satu ide = satu interaksi.
- Urutan materi: Berita asli > Kamu di posisi itu (pilihan) > Konsekuensi > Konsep singkat > Bedah pesan > Rangkum 3 poin > Kuis kilat > tombol "Latih di Simulasi".
- Maksimal 6 sampai 7 layar per materi. Rangkuman SEBELUM kuis, bukan sesudahnya.

# Larangan (anti-pola)
- Kartu di dalam kartu. Maksimal SATU tingkat kotak per layar.
- Pil atau label kecil di atas judul. Tile statistik tiga kolom. Callout "Pelajaran Penting".
- Garis tepi berwarna di semua kartu. Lebih dari satu warna aksen per layar.
- Deretan chip navigasi. Gunakan penanda progres tipis dan judul langkah aktif saja.
- Mengulang pesan yang sama dalam angka, paragraf, dan callout.
- Emoji. Slogan. Kalimat ala brosur.
- Layout yang sama dipakai untuk semua jenis layar.

# Halaman daftar materi
- Daftar vertikal sederhana, bukan grid kartu berborder. Satu baris per materi: nomor, judul, satu kalimat, durasi, status teks ("Belum mulai", "Bagian 2 dari 5", "Selesai").
- Hanya SATU sorotan: materi yang sedang dilanjutkan (tombol utama "Lanjutkan"). Materi lain memakai tombol sekunder atau teks.
- Tanpa chip kategori bila tiap kategori hanya berisi 1 materi. Tanpa kolom pencarian bila materi kurang dari 10.
- Tanpa pil label format materi. Cukup satu baris teks kecil bila perlu.
- Latihan terkait berupa tautan teks di baris yang sama, bukan kotak di dalam kartu.
- Banner "Lanjutkan belajar" tidak memakai kotak statistik bersarang: judul, posisi, satu tombol.
- Progres diambil dari SATU sumber data. Banner, kartu, dan bar progres tidak boleh saling bertentangan.

# Tipografi dan ruang
- Gaya editorial: judul besar, teks isi 17 sampai 18px, lebar baris maks 65 karakter, jarak antarparagraf lega.
- Hierarki dibuat dari ukuran dan ruang, bukan dari border dan bayangan.

# Berita asli
- Data dari src/data/news (atau lokasi yang disepakati) dengan field: outlet, tanggal, judul asli, ringkasan (kata sendiri, maks 2 kalimat), url, terverifikasi (boolean).
- Dilarang mengarang berita, angka, atau tautan. Item terverifikasi=false TIDAK tampil ke siswa.
- Boleh mencari kandidat berita, tetapi hanya dari tautan yang benar-benar dibuka dan dibaca. Dilarang menebak URL. Semua kandidat diberi terverifikasi=false; laporkan URL, tanggal, dan bagian halaman asal angka. Tautan gagal dilaporkan "gagal dibuka".
- Dilarang menyalin isi artikel. Kutipan langsung maks satu dan di bawah 15 kata.
- Selalu ada tombol "Baca berita aslinya" ke url sumber.

# Interaksi
- Pilih SATU jenis per layar: ketuk-untuk-buka, geser kartu, urutkan, sorot frasa, tebak asli vs palsu, garis waktu, cabang pilihan.
- Jangan memakai jenis yang sama di dua layar berurutan.
- Umpan balik langsung (2-3 detik) setelah memilih. Tidak ada hukuman untuk jawaban salah.
- Poin Detektif dari Materi tetap dihitung di server, idempoten, tidak mengubah saldo atau skor simulator.
- Materi TIDAK PERNAH menjadi syarat membuka simulator.

# Tema
- Semua warna lewat token CSS. Tidak ada hex di komponen.
- Terang dan gelap sama-sama rapi. Default mengikuti sistem, ada tombol ganti.

# Gerak
Transisi antarlangkah dan umpan balik pilihan saja. Hormati prefers-reduced-motion.

# Uji sebelum dianggap selesai
- 390px dan 1280px, kedua tema.
- Target sentuh minimal 44px, kontras WCAG AA, bisa dioperasikan dengan keyboard.
- Tanpa scroll horizontal.
- Memuat ulang di tengah materi menyimpan progres.
- Poin Detektif tidak ganda.
