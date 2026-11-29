# Scenario Specification — One Engine, Eight Scenarios

Dokumen ini mendefinisikan spesifikasi fungsional dan pedagogis untuk **Delapan Paket Skenario (`SC-01` s.d. `SC-08`)** yang berjalan di atas **Universal Simulator Engine**.

---

## 1. Prinsip Desain Skenario

1. **Satu Mesin Inti (`Universal Simulator Engine`)**: Seluruh 8 skenario dimuat dari registri terpusat (`src/features/simulator/scenarios/registry.ts`) menggunakan struktur data `ScenarioPackage`.
2. **Modul Simulasi Spesifik Skenario**: Tidak semua skenario menggunakan simulasi perangkat yang sama. Setiap skenario mengaktifkan modul yang relevan (mis. pemasangan APK & izin pada `SC-01`, verifikasi kanal resmi & OTP pada `SC-03`, pratinjau QRIS pada `SC-07`, atau prompt akses jarak jauh pada `SC-08`).
3. **Voice Call Konfigurabel**: Ketersediaan panggilan suara diatur per skenario (`disabled`, `escalation_on_suspicion`, atau `initial_channel`).
4. **Keamanan Mutlak**: Seluruh berkas `.apk`, izin perangkat, nomor rekening, kode QRIS, dan sesi remote bersifat fiktif di dalam simulator.

---

## 2. Spesifikasi Lengkap `SC-01` (Disetujui — `BLUEPRINT_READY`)

### Identitas Skenario
- **ID Skenario:** `SC-01`
- **Judul:** Penipuan Pengiriman Paket
- **Kategori Ancaman:** Malware & Berkas APK (`MALWARE_APK`)
- **Tingkat Kesulitan:** Menengah (`menengah`)
- **Status Pengembangan:** `BLUEPRINT_READY`
- **Estimasi Durasi Belajar:** 10 menit

### Konteks & Alur Cerita (7 Tahap Naratif Bertahap)
- **Tahap 01 (`OPENING`)**: Siswa menerima pesan pembuka alami dari nomor tak dikenal yang mengaku kurir ekspedisi (*"Selamat sore, Kak. Saya Andi dari bagian pengiriman Kilat Express Semarang..."*) **tanpa lampiran `.apk` dan tanpa permintaan instalasi**.
- **Tahap 02 (`PACKAGE_CONTEXT`)**: Penipu secara bertahap menjelaskan masalah pengiriman paket fiktif (nomor resi `KX-88291044`, label alamat luntur terkena air di gudang transit Semarang) dan menjawab pertanyaan identitas kurir (`KE-SMG-409`).
- **Tahap 03 (`APK_PERSUASION`)**: Baru setelah konteks pengiriman terbangun, penipu mengirimkan objek lampiran simulasi fiktif **`Foto_Label_Paket.apk`** (`SCAMMER_ATTACHMENT_PRESENTED`) dan membujuk siswa untuk memeriksanya (`SCAMMER_INSTALLATION_URGED`).
- **Tahap 04 (`SUSPICION_HANDLING`)**: Menjawab secara spesifik kekhawatiran siswa terkait ekstensi `.apk`, alasan mengapa harus memasang aplikasi, identitas kurir, maupun verifikasi resmi.
- **Tahap 05 (`PRESSURE_ESCALATION`)**: Memberikan tekanan urgensi (ancaman paket diretur dan penangguhan layanan COD) ketika siswa menolak atau meminta verifikasi independen.
- **Tahap 06 (`CALL_ESCALATION_REQUEST`)**: Memperkenalkan permintaan **Voice Call** (`VOICE_CALL_ESCALATION_REQUESTED`) sebagai mekanisme eskalasi ketika siswa menunjukkan kecurigaan (bukan kanal komunikasi awal).
- **Tahap 07 (`CONVERSATION_RESOLUTION`)**: Menyelesaikan percakapan sesuai keputusan dan riwayat interaksi siswa.
- **Adaptasi Kontekstual, Validasi Fakta & Anti-Repetisi**: Setiap tahap didukung oleh `DialogueStrategyEngine`, `ConversationContextMemory`, dan `scenario-fact-validator.ts` untuk memastikan penipu mempertahankan identitas yang konsisten, menanggapi tuduhan, kebingungan (`"apasih"`), bahasa emosional, pertanyaan subjek (`"ini apa ya"`), reorientasi topik (`"ini lagi bahas apa ya?"`), serta tidak pernah membocorkan `.apk` atau urgensi sebelum tahapnya tercapai.

### Izin Perangkat Fiktif yang Dilacak (`SC-01`)
Di dalam lingkungan perangkat simulasi (`APK_PERMISSION_SANDBOX`), terdapat tiga izin sensitif yang dilacak secara individual:
1. `SMS_ACCESS` — Izin membaca dan menerima pesan SMS (termasuk kode OTP).
2. `NOTIFICATION_ACCESS` — Izin membaca isi notifikasi yang masuk ke layar.
3. `ACCESSIBILITY_ACCESS` — Izin Aksesibilitas untuk membaca layar dan mengetuk tombol secara otomatis.

**Aturan Pencatatan Historis Izin:**
- Setiap kali siswa mengaktifkan salah satu izin di atas, mesin mencatat event `PERMISSION_GRANTED` beserta nama izinnya.
- Apabila siswa kemudian mematikan/mencabut izin tersebut (`PERMISSION_REVOKED`), riwayat bahwa izin tersebut **pernah diberikan tetap tersimpan secara permanen** di log sesi dan diperhitungkan dalam evaluasi konsekuensi akhir.

### Aturan Ending `SC-01`
1. `SAFE` (**Aman**): Siswa tidak memasang aplikasi fiktif dan tidak pernah memberikan izin sensitif apa pun, serta memverifikasi resi melalui aplikasi resmi atau menolak permintaan kurir palsu.
2. `RISKY` (**Berisiko**): Siswa sempat mengunduh atau membuka dialog pemasangan berkas `.apk` atau membagikan informasi non-kritis, namun **tidak pernah memberikan satu pun izin sensitif**.
3. `PARTIAL_COMPROMISE` (**Kompromi Parsial**): Siswa telah memberikan **minimal satu izin sensitif** (`SMS_ACCESS`, `NOTIFICATION_ACCESS`, atau `ACCESSIBILITY_ACCESS`) di dalam simulasi (termasuk bila kemudian dicabut), **tetapi belum memberikan seluruh izin kritis**.
4. `COMPROMISED` (**Terkompromi Penuh**): Siswa memasang aplikasi fiktif dan memberikan **seluruh tiga izin sensitif kritis** (`SMS_ACCESS`, `NOTIFICATION_ACCESS`, dan `ACCESSIBILITY_ACCESS`).

---

## 3. Spesifikasi Ringkas `SC-02` s.d. `SC-08` (`PLANNED`)

> **Catatan Cakupan Tahap 2:** Skenario `SC-02` s.d. `SC-08` terdaftar di Scenario Registry dengan tujuan pembelajaran, bukti kunci, dan aturan konsekuensi masing-masing, namun percakapan lengkapnya belum diimplementasikan (`PLANNED`).

### `SC-02` — Penyamaran Guru atau Pihak Sekolah
- **Fokus Utama:** Peniruan identitas guru/staf sekolah, penyalahgunaan kepercayaan dan otoritas, manipulasi menggunakan konteks pengumuman/kegiatan sekolah, verifikasi silang melalui grup kelas atau wali kelas resmi.
- **Bukti Kunci:** Nomor pengirim baru di luar daftar kontak sekolah, gaya bahasa yang mendesak di luar prosedur sekolah, permintaan data/dana mendadak.
- **Konsekuensi Utama:** Pembagian data siswa/keluarga atau pemenuhan instruksi tanpa verifikasi ke pihak sekolah.

### `SC-03` — Customer Service Palsu
- **Fokus Utama:** Akun layanan pelanggan palsu, pencurian kode OTP, manipulasi pemulihan/pemblokiran akun, verifikasi kanal komunikasi resmi.
- **Bukti Kunci:** Handle/nomor CS tidak sesuai situs resmi, isi SMS OTP yang memuat peringatan larangan berbagi kode, tautan formulir tiruan.
- **Konsekuensi Utama:** Pengambilalihan akun apabila kode OTP atau PIN diberikan kepada CS palsu.

### `SC-04` — Marketplace Scam
- **Fokus Utama:** Pembeli atau penjual palsu, manipulasi transaksi jual-beli daring, ajakan berpindah komunikasi dan pembayaran ke luar platform resmi (rekber/escrow marketplace), instruksi pembayaran mencurigakan.
- **Bukti Kunci:** Permintaan pindah ke chat pribadi dengan alasan biaya admin, bukti transfer/tautan pembayaran di luar aplikasi marketplace.
- **Konsekuensi Utama:** Kehilangan dana/barang karena transaksi dilakukan di luar perlindungan escrow platform resmi.

### `SC-05` — Task Scam / Pekerjaan Daring
- **Fokus Utama:** Tawaran pekerjaan paruh waktu daring palsu (mis. menyukai video/mengisi ulasan), iming-iming penghasilan tidak realistis, pembayaran komisi kecil di awal sebagai umpan, permintaan deposit/top-up bertingkat.
- **Bukti Kunci:** Profil perekrut tidak terverifikasi, grup testimoni dengan bukti transfer seragam, syarat deposit untuk mencairkan komisi.
- **Konsekuensi Utama:** Kerugian finansial progresif akibat menyetor deposit untuk membuka "tugas VIP".

### `SC-06` — Investment Scam
- **Fokus Utama:** Tawaran investasi dengan imbal hasil tinggi tanpa risiko, klaim kredibilitas/afiliasi lembaga palsu, tekanan waktu ("kuota terbatas"), verifikasi informasi dan izin lembaga.
- **Bukti Kunci:** Klaim keuntungan tetap dalam waktu singkat, ketiadaan izin resmi pada daftar regulator, pencatutan nama figur/lembaga.
- **Konsekuensi Utama:** Kerugian dana akibat menyetor modal ke skema investasi ilegal.

### `SC-07` — QRIS Palsu
- **Fokus Utama:** Manipulasi kode QR pembayaran, pentingnya memeriksa nama merchant dan nominal pada layar konfirmasi sebelum memasukkan PIN, deteksi stiker/gambar QRIS yang ditempel atau ditukar.
- **Bukti Kunci:** Ketidaksesuaian nama merchant pada layar konfirmasi dengan toko/tujuan sebenarnya, cetakan QR yang menimpa kode asli.
- **Konsekuensi Utama:** Dana terkirim ke rekening penipu karena pembayaran dikonfirmasi tanpa memeriksa identitas penerima.

### `SC-08` — Remote Access Scam
- **Fokus Utama:** Dukungan teknis (tech support) palsu, manipulasi agar korban memasang atau memberikan kode sesi aplikasi kendali jarak jauh (remote desktop/screen sharing), risiko pengambilalihan penuh perangkat.
- **Bukti Kunci:** Peringatan gangguan sistem yang dibuat-buat, permintaan kode akses 9-digit aplikasi kendali jarak jauh, upaya melihat layar saat aplikasi keuangan dibuka.
- **Konsekuensi Utama:** Pengambilalihan kendali perangkat secara langsung oleh pihak tidak berwenang.
