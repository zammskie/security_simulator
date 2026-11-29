---
name: simulator-ui-design
description: Panduan desain dan responsivitas antarmuka simulator chat penipuan SC-01 (gaya chat seluler, HUD ringkas, kartu file, overlay telepon, mode Edukasi dan Asesmen). Gunakan saat mengubah tampilan halaman simulasi, rapor, atau dasbor agar terasa seperti aplikasi chat sungguhan dan bukan dasbor generik.
---

# Desain antarmuka simulator anti-penipuan

## Tujuan
Siswa SMK kelas X (usia sekitar 15-16 tahun) harus merasa sedang berbalas
pesan dengan orang asing di ponselnya. Imersi adalah segalanya: antarmuka
tidak boleh membocorkan bahwa ini simulasi sampai tahap pengungkapan atau
rapor. Pengecualian: pemberitahuan privasi wajib, tampil kecil dan tidak
mengganggu.

## Sumber visual
- Ambil token warna, font, dan perilaku dari
  docs/reference/prototipe-simulator-akhir.html (blok :root, tema terang
  dan gelap). Jangan menciptakan palet baru tanpa alasan.
- Font: Bricolage Grotesque untuk judul, Plus Jakarta Sans untuk teks.
- Jangan ubah logika, data, API, skor, atau transisi. Hanya tampilan.

## Chat (inti desain)
- Pesan berbentuk GELEMBUNG, bukan kartu kotak. Pesan masuk rata kiri,
  pesan siswa rata kanan, warna berbeda, ekor kecil pada pesan pertama
  di tiap kelompok.
- Pesan berurutan dari pengirim yang sama dikelompokkan: nama pengirim
  hanya di header chat, bukan di setiap pesan. Jam kecil di sudut dalam
  gelembung, bukan baris sendiri. Pesan siswa memakai centang terkirim.
- Teks pesan memakai font teks biasa, BUKAN monospace. Monospace hanya
  untuk nomor telepon dan nilai HUD.
- Latar area chat: wallpaper halus (pola atau warna lembut), bukan
  kotak polos yang sama dengan latar halaman.
- Indikator mengetik ("sedang mengetik...") sebelum balasan penipu muncul,
  dengan jeda yang sebanding panjang balasan (sekitar 0,8 sampai 2,5
  detik). Hormati prefers-reduced-motion.
- Header chat seperti aplikasi pesan: avatar, nama, status, tombol telepon.
- Kotak input menempel di bawah, tetap terlihat saat keyboard HP muncul
  (gunakan 100dvh dan env(safe-area-inset-bottom)). Chat otomatis
  bergulir ke pesan terbaru.

## Jangan bocorkan sistem ke siswa
Sembunyikan dari tampilan siswa: label teknis ("Simulasi di Dalam Halaman",
"Tanpa Unduhan", "Evidence Inspector"), nama intent, nama node, panel
debug (hanya mode pengembangan), dan penjelasan taktik. Penjelasan taktik
dan Coach Note hanya di Mode Edukasi. Mode Asesmen tidak menampilkannya.

## HUD (saldo, integritas data, Panic Meter, poin detektif)
- Ringkas: satu baris tipis di atas chat, bukan empat kartu besar.
- Di HP 390px tinggi HUD maksimal sekitar 56px. Angka memakai angka
  tabular. Detail dibuka lewat ketukan.
- Perubahan nilai dianimasikan singkat saat berubah, tidak berkedip terus.

## Kartu file lampiran
Tampil seperti lampiran di aplikasi pesan: ikon, nama file, ukuran.
Dua aksi jelas: Buka dan Periksa. Tanpa keterangan teknis.

## Overlay telepon
Layar penuh seperti panggilan sungguhan: avatar besar, nama, nomor, timer
durasi, caption teks langsung, tombol bisukan dan volume, tombol tutup
merah. Saat dering: tombol Angkat dan Tolak jelas. Satu ketukan cukup.
Caption boleh dibaca layar dan memakai aria-live.

## Responsivitas
- Uji di 390px (HP) dan 1280px (laptop). Tidak boleh ada scroll
  horizontal. Gutter minimal 16px. Target sentuh minimal 44px.
- HP: satu kolom, navigasi bawah. Laptop: tata letak dua area (daftar
  atau panel samping dan chat), chat tidak melebar lebih dari sekitar
  720px.
- Pakai unit relatif, flex/grid yang membungkus, min-width: 0 pada
  anak yang berisi teks panjang. Tabel lebar hanya di dalam wadah
  overflow-x: auto.

## Hindari ciri tampilan "buatan AI"
- Kartu seragam dengan sudut dan bayangan yang sama di mana-mana.
- Label huruf kapital berjarak di atas setiap judul.
- Font monospace untuk label kecil.
- Gradien dekoratif, efek kaca, kilau neon.
- Emoji di antarmuka dan di teks penipu.
- Animasi masuk geser-naik pada setiap bagian. Satu momen animasi
  yang disengaja (misalnya dering telepon) lebih baik.
Pilih satu hal yang menjadi ciri khas (gelembung chat yang terasa asli),
biarkan sisanya tenang dan rapi.

## Konteks pengguna dan arah desain seluruh aplikasi
- Pengguna: siswa kelas X SMK (15-16 tahun), memakai HP dan laptop
  sekolah, kadang lewat proyektor. Mereka tidak tertarik pada tampilan
  dasbor kampus. Targetnya terasa seperti aplikasi yang mereka pakai
  sehari-hari (chat, game), tetapi tetap jelas, rapi, dan tidak norak.
- Tema terang sebagai default (kelas terang, proyektor), gelap opsional.
  Kontras kuat.
- Warna: satu aksen berani, satu pendamping, netral hangat. Hindari
  kombinasi hijau-teal di atas hitam yang terkesan "hacker" atau "AI".
  Tentukan palet dari rencana desain, bukan dari bawaan.
- Bentuk dan tipografi: sudut membulat ramah tetapi bervariasi menurut
  peran komponen, judul tebal dan besar (Bricolage Grotesque), tombol
  besar dan jelas.
- Gamifikasi ringan dari data yang sudah ada: level atau lencana
  "Detektif", progres per skenario, poin. Jangan menambah logika baru.
- Metafora ponsel: daftar skenario seperti daftar chat (avatar tokoh,
  pratinjau pesan, lencana belum dibaca), halaman login seperti layar
  kunci, rapor seperti kartu hasil.
- Ilustrasi: SVG sederhana buatan sendiri. Jangan memakai karakter,
  logo, atau merek yang sudah ada.
- Teks antarmuka: bahasa Indonesia sehari-hari, tegas, tanpa istilah
  teknis berlebihan, tombol berisi kata kerja.
- Satu sistem komponen (tombol, kartu, input, navigasi) dipakai ulang
  di semua halaman supaya konsisten.

## Urutan halaman
Login, dasbor siswa, daftar skenario, briefing, simulasi SC-01,
hasil dan rapor, halaman siswa lainnya, lalu area guru.

## Aksesibilitas
Kontras teks memadai di tema terang dan gelap, fokus keyboard terlihat,
aria-live untuk pesan masuk, caption untuk semua suara, dan hormati
prefers-reduced-motion.

## Cara kerja
1. Baca prototipe dan halaman saat ini. Tulis rencana singkat: token,
   tata letak, dan satu ciri khas. Periksa apakah rencana itu hanya
   tampilan generik, lalu perbaiki.
2. Kerjakan satu halaman atau satu komponen per giliran.
3. Ambil tangkapan layar sebelum dan sesudah di 390px dan 1280px, tema
   terang dan gelap.
4. Jalankan tes dan build. Tidak boleh ada tes yang rusak.
5. Berhenti dan tunjukkan perbandingan. Jangan lanjut ke halaman lain
   tanpa persetujuan.
