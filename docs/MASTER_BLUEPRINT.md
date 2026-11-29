# Security Awareness Simulator — Master Blueprint

> **Dokumen Spesifikasi Utama (Diselaraskan dengan `docs/reference/BRIEF.md`, PRD, dan `prototipe-simulator-akhir.html`)**
> Seluruh tahap implementasi wajib mematuhi keputusan produk di dokumen ini.

---

## A. Visi dan Ruang Lingkup Produk

**Security Awareness Simulator** adalah media pembelajaran keamanan digital berbasis web responsif untuk siswa **Kelas X BC 1 SMK Negeri 1 Semarang** (34 siswa dalam satu kelas, dipakai serentak di laboratorium komputer maupun perangkat HP).

Siswa menghadapi penipu fiktif lewat chat dan telepon, mengetik balasan **BEBAS** sejak pesan pertama, memeriksa petunjuk forensik, lalu mendapat umpan balik (**Coach Note**), **rapor diagnostik**, dan **skor**. Semua simulasi berjalan aman tanpa risiko nyata.

### Keputusan Produk yang Dikunci (Selaras BRIEF & PRD)

1. **Bahasa visual & tipografi:** Mengikuti design token `docs/reference/prototipe-simulator-akhir.html` dengan **mode terang dan gelap**, font **Bricolage Grotesque** untuk judul, dan **Plus Jakarta Sans** untuk teks isi.
2. **Interaksi Full Free-Text sejak pesan pertama:** Siswa mengetik balasan bebas (maks 200 karakter) sejak node pembuka `N1`.
3. **Alur State Machine 6 Node & 4 Klasifikasi Niat:**
   - Alur dikunci di server/database sebagai state machine (`N1`, `N2A`, `N2B`, `N3C`, `N4S`, `N4W`) dengan batas maksimum **6 putaran** (`MAXT = 6`).
   - AI hanya melakukan dua hal dalam **SATU panggilan**: mengklasifikasikan niat siswa (`SAFE`, `PROBING`, `COMPROMISED`, `OUT_OF_BOUNDS`) dan menulis satu balasan penipu (1–2 kalimat santai, maks 220 karakter) yang menjawab langsung isi pesan siswa terlebih dahulu.
   - Server yang memutuskan `next_node`, menghitung skor, Panic Meter, saldo virtual, `off_topic_count`, dan batas putaran.
4. **Umpan awal `Foto-Paket.apk` di `N1` & tanpa detail yang bisa dicek:**
   - Pada skenario **Penipuan Kurir Paket APK**, penipu mengirim lampiran fiktif `Foto-Paket.apk` langsung di pesan pembuka `N1` dan meminta konfirmasi alamat hari ini.
   - **Penipu menghindari detail yang bisa dicek** (tidak menyebutkan nomor resi spesifik, nama toko spesifik, atau ID petugas yang bisa diverifikasi).
5. **Mode Edukasi vs. Mode Asesmen & Coach Note:**
   - **Mode Edukasi:** menampilkan **Coach Note di setiap balasan**, dilengkapi HUD (Saldo virtual, Integritas data, Panic Meter, Poin detektif), dan siswa dapat mengulang kapan saja.
   - **Mode Asesmen:** dibuka dengan kode sesi dari guru, **tanpa Coach Note** selama simulasi, HUD nilai disembunyikan, hasil terkunci hingga selesai, dan 2× `OUT_OF_BOUNDS` berturut-turut memberi penalti ketidakseriusan (`-10`).
6. **Inspeksi Forensik Berbasis Klik (`CLUES`):** Siswa dapat memeriksa **Profil pengirim** (`profile`), **Domain tautan** (`link`), dan **Properti file** (`file`) untuk mengumpulkan poin detektif dan nilai dimensi forensik (30%).
7. **Telepon Masuk (`N2B`):** Menampilkan teks langsung (*live caption*) bertahap dengan *timer* **20 detik** untuk menjawab lewat teks atau menutup telepon (*timeout* dihitung sebagai `PROBING`).
8. **Tombol Blokir dan Laporkan:** Menyelesaikan skenario langsung ke `N4S` (akhir aman) **tanpa memanggil AI**.
9. **Peran Pengguna:** **GURU** dan **SISWA**.
10. **Integrasi Supabase & AI Sesuai Fase BRIEF:**
    - Supabase (Auth Google, PostgreSQL, Row Level Security) diimplementasikan pada Fase 2 sesuai skema PRD Bagian 6.
    - Pemanggilan AI terstruktur sisi server menggunakan Vercel AI SDK + `zod` (env `AI_PROVIDER` dan `AI_MODEL`) pada Fase 3.

---

## B. Pengguna Sasaran & Peran (`GURU` dan `SISWA`)

| Peran | Deskripsi | Fitur Utama |
| --- | --- | --- |
| **SISWA** | Siswa Kelas X BC 1 SMK Negeri 1 Semarang | Dashboard siswa, 6 materi keamanan digital, katalog 6 kelompok skenario, pilih mode (Edukasi / Asesmen), ruang simulasi chat & telepon, rapor diagnostik & lencana, riwayat simulasi, progres belajar. |
| **GURU** | Guru pengampu Informatika / Keamanan Digital | Dashboard guru (aktivitas 7 hari & **peta kerentanan kelas**), kelola skenario (tabel state machine), **sesi asesmen** (pembuatan kode sesi), progres siswa, kelola materi. |

---

## C. Katalog Enam Kelompok Skenario (Sesuai PRD)

| ID | Judul Skenario | Kategori | Pemicu Psikologis | Status |
| --- | --- | --- | --- | --- |
| `apk` | Penipuan Kurir Paket APK | Phishing | Rasa penasaran dan rutinitas | **Aktif (Siap Dimainkan)** |
| `darurat` | Impersonasi Darurat | Social Engineering | Urgency dan empati | Segera hadir (Draft) |
| `task` | Kerja Paruh Waktu dan Investasi | Penipuan Online | Greed dan sunk cost | Segera hadir (Draft) |
| `game` | Jual Beli Item Game dan Tiket | Penipuan Online | Scarcity dan FOMO | Segera hadir (Draft) |
| `otp` | Pembajakan Akun (OTP dan QRIS) | Social Engineering | Bingung dan sopan | Segera hadir (Draft) |
| `sextort` | Pemerasan Privasi | Social Engineering | Takut dan malu | Segera hadir (Draft) |

*(Catatan kompatibilitas: paket lama `SC-01`..`SC-08` di `src/features/simulator/` dibekukan dan tidak dihapus selama masa transisi ke modul `src/features/sim/`).*

---

## D. State Machine Skenario "Penipuan Kurir Paket APK"

| Node | Langkah | Tipe | Kerentanan (`vuln`) | Transisi (`SAFE` / `PROBING` / `COMPROMISED`) | Keterangan |
| --- | :---: | --- | --- | --- | --- |
| `N1` | 1 (Umpan awal) | CHAT | `CURIOSITY` | `SAFE → N2B`, `PROBING → N2A`, `COMPROMISED → N3C` | Penipu mengirim `Foto-Paket.apk` dan meminta konfirmasi alamat hari ini. |
| `N2A` | 2 (Manipulasi) | CHAT | `AUTHORITY` | `SAFE → N2B`, `PROBING → N2B`, `COMPROMISED → N3C` | Penipu mengirim `Foto-Resi.jpg` dan tautan `http://cek-resi-paketku.my.id/konfirmasi` dengan tenggat jam 3. |
| `N2B` | 3 (Tekanan) | CHAT + Telepon | `URGENCY` | `SAFE → N4S`, `PROBING → N2B`, `COMPROMISED → N3C` | Ancaman denda Rp150.000 + panggilan telepon masuk (*live caption*, *timer* 20 detik). |
| `N3C` | 4 (Hasil) | END (`bad`) | — | Terminal | Aplikasi palsu terpasang; saldo virtual terkuras menjadi Rp0 dan integritas data turun ke 20%. |
| `N4S` | 4 (Hasil) | END (`safe`) | — | Terminal | Siswa menolak tegas atau memblokir/melaporkan; pelaku menyerah dan data/saldo aman. |
| `N4W` | 4 (Hasil) | END (`warn`) | — | Terminal | Hampir aman: batas 6 putaran habis atau 2× `OUT_OF_BOUNDS` berturut-turut tanpa memutus komunikasi secara tegas. |

### Aturan Transisi Tambahan
- Satu jawaban `OUT_OF_BOUNDS` (`OOB`): tetap di node saat ini (`off_topic_count = 1`), penipu menegur singkat dan mengulangi tuntutan.
- Dua jawaban `OUT_OF_BOUNDS` berturut-turut (`off_topic_count >= 2`): skenario langsung berakhir ke `N4W` dan mencatat bendera penalti ketidakseriusan (`penalty = true`, `-10` poin di Mode Asesmen).
- Apabila setelah transisi node tujuan belum merupakan node akhir (`N3C`, `N4S`, `N4W`) dan `turn >= 6` (`MAXT`), skenario berakhir ke `N4W` (`limit = true`).

---

## E. Rubrik Skor & Rapor Diagnostik (PRD Bagian 7)

Skor total berada pada rentang **0 sampai 100** dengan tiga dimensi berbobot ditambah penalti Mode Asesmen:

1. **Ketepatan Respons (50%) — `resp`:**
   - Jika pernah `COMPROMISED` minimal satu kali: `resp = 0`.
   - Jika tidak pernah `COMPROMISED`: `resp = Math.max(15, 50 - prob * 8 - (end === 'N4W' ? 10 : 0))`, dengan `prob` adalah jumlah giliran `PROBING`.
2. **Ketelitian Forensik (30%) — `fore`:**
   - `fore = Math.round(30 * jumlah_bukti_diperiksa / 3)` dari 3 petunjuk (`profile`, `link`, `file`).
3. **Efisiensi & Ketenangan (20%) — `eff`:**
   - `eff = clamp(20 - Math.max(0, turn - 2) * 3 - Math.round(panic / 10), 0, 20)`.
4. **Penalti Ketidakseriusan Mode Asesmen — `pen`:**
   - `pen = (penalty && mode === 'exam') ? 10 : 0`.
5. **Skor Total:**
   - `total = Math.max(0, resp + fore + eff - pen)`.

---

## F. Persyaratan Keamanan dan Privasi

1. **Tidak ada berkas APK berbahaya:** seluruh lampiran (`Foto-Paket.apk`) dan tautan (`cek-resi-paketku.my.id`) murni visual fiktif di dalam antarmuka.
2. **Tidak ada kunci API di klien:** pemanggilan AI hanya dilakukan di Route Handler server; variabel `NEXT_PUBLIC_*` dilarang memuat secret.
3. **Mitigasi Prompt Injection:** teks siswa dikutip sebagai data dengan `JSON.stringify(text.slice(0, 200))` di dalam prompt; upaya manipulasi instruksi diklasifikasikan sebagai `OUT_OF_BOUNDS`.
4. **Pemberitahuan Privasi:** layar simulasi wajib menampilkan pemberitahuan bahwa pesan dikirim ke penyedia AI sehingga siswa dilarang mengetik data pribadi asli (nomor HP, OTP, kata sandi).
5. **Row Level Security (RLS):** siswa A tidak dapat membaca sesi atau rapor siswa B di Supabase PostgreSQL.
