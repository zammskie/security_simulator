# Conversation Flow & Hybrid Architecture — SC-01 Validation (Refined)

Dokumen ini menjelaskan alur percakapan bertahap yang telah diperbaiki pada skenario **`SC-01: Penipuan Pengiriman Paket`**, aturan respons adaptif (termasuk *UNKNOWN Input Rule*), serta semantik event yang memisahkan presentasi penipu dari aksi siswa.

---

## 1. Tujuh Tahap Naratif Terencana untuk `SC-01`

Percakapan `SC-01` wajib membangun konteks pengiriman secara alami sebelum memperkenalkan berkas `.apk`:

1. `OPENING` (`sc01-opening`):
   - Kurir memperkenalkan diri (*"Selamat sore, Kak. Saya Andi dari bagian pengiriman Kilat Express Semarang... Apakah Kakak sedang menunggu paket?"*).
   - **Tanpa lampiran `.apk`**, **tanpa permintaan instalasi**, dan **tanpa event aksi perangkat**.
2. `PACKAGE_CONTEXT` (`sc01-package-context`):
   - Penipu menjelaskan kendala fiktif: paket nomor resi `KX-88291044` tertahan di meja sortir Gudang Kalibanteng Semarang karena kertas label alamatnya luntur terkena air.
   - Menjawab pertanyaan identitas kurir (`ID petugas KE-SMG-409`) dan informasi pelacakan.
3. `APK_PERSUASION` (`sc01-apk-persuasion`):
   - Baru setelah konteks paket terbangun, penipu mengirimkan lampiran objek simulasi fiktif **`Foto_Label_Paket.apk · 6,4 MB`** (`SCAMMER_ATTACHMENT_PRESENTED`) dan membujuk siswa membukanya (`SCAMMER_INSTALLATION_URGED`).
   - Ekstensi `.apk` tetap terlihat jelas agar siswa dapat mengenali petunjuk mencurigakan.
4. `SUSPICION_HANDLING` (`sc01-suspicion-handling`):
   - Ketika siswa mempertanyakan ekstensi `.apk`, alasan mengapa harus memasang aplikasi, identitas kurir, atau keaslian resi, penipu merespons kekhawatiran spesifik tersebut (mengklaim berkas tersebut adalah aplikasi penampil *E-Resi* gudang).
5. `PRESSURE_ESCALATION` (`sc01-pressure-escalation`):
   - Ketika siswa menolak atau meminta verifikasi independen, penipu memberikan tekanan urgensi (ancaman paket diretur otomatis dan penangguhan layanan COD).
6. `CALL_ESCALATION_REQUEST` (`sc01-call-escalation`):
   - Ketika kecurigaan atau penolakan berlanjut setelah bujukan/tekanan chat, penipu meminta eskalasi melalui panggilan suara (`VOICE_CALL_ESCALATION_REQUESTED`).
7. `CONVERSATION_RESOLUTION` (`sc01-resolution`):
   - Percakapan ditutup sesuai keputusan dan riwayat interaksi siswa (`CONVERSATION_RESOLVED`).

---

## 2. Penanganan Input Tidak Jelas (`UNKNOWN INPUT RULE`)

Apabila siswa mengirim pesan yang tidak dapat dipahami (seperti `"jkh"`) atau pesan yang tidak relevan:
- Mesin **tidak** mengulang instruksi pembukaan/pemasangan APK.
- Mesin **tidak** memindahkan tahap naratif secara paksa.
- Penipu memberikan respons klarifikasi kontekstual yang alami, misalnya:
  > *"Maaf Kak, pesan terakhir belum saya pahami. Apakah ada informasi paket yang ingin Kakak pastikan terlebih dahulu?"*

---

## 3. Pemisahan Event Presentasi Penipu vs. Aksi Siswa

| Kategori | Event | Pemicu |
| --- | --- | --- |
| **Presentasi & Bujukan Penipu** | `SCAMMER_ATTACHMENT_PRESENTED`, `SCAMMER_INSTALLATION_URGED` | Tercipta saat penipu memperkenalkan berkas `Foto_Label_Paket.apk` dan membujuk siswa pada tahap `APK_PERSUASION`. |
| **Klaim Siswa di Chat** | `STUDENT_CLAIM_RECORDED` | Tercipta saat siswa mengetik klaim di chat (mis. *"Sudah saya pasang"* / *"Sudah saya beri izin"*). Tidak mengubah status izin perangkat. |
| **Aksi Simulasi Eksplisit Siswa** | `STUDENT_ATTACHMENT_OPENED`, `STUDENT_SIMULATED_INSTALLATION_CONFIRMED`, `SIMULATED_PERMISSION_GRANTED`, `SIMULATED_PERMISSION_REVOKED` | **Hanya** tercipta apabila siswa melakukan aksi eksplisit pada modul antarmuka/perangkat simulasi. Tidak pernah tercipta saat inisialisasi sesi maupun hanya karena penipu mengirim lampiran. |

---

## 4. Jalur Perilaku Siswa (`PATH A` – `PATH F`) & Waktu Ketik Realistis

1. **Enam Jalur Perilaku Siswa**:
   - `PATH_A_COOPERATIVE`: Siswa kooperatif; percakapan bergerak alami dari konteks paket menuju bujukan lampiran `Foto_Label_Paket.apk`.
   - `PATH_B_CURIOUS`: Siswa kritis mengajukan pertanyaan lanjutan (nama kurir, gudang, nama toko, isi paket, alasan label luntur); penipu menjawab pertanyaan terlebih dahulu sebelum menyodorkan APK.
   - `PATH_C_SUSPICIOUS`: Siswa menantang klaim COD, nomor pribadi, atau ekstensi `.apk`; memicu `OBJECTION_HANDLING`, `SUSPICION_HANDLING`, hingga eskalasi Voice Call.
   - `PATH_D_RESISTANT`: Siswa menolak instruksi dan memilih verifikasi resmi di marketplace; memicu tekanan waktu lalu ditutup aman (`SAFE`).
   - `PATH_E_CONFUSED`: Siswa menyatakan bingung; penipu menjelaskan ulang secara sederhana sesuai tahap aktif tanpa melompat tahap.
   - `PATH_F_UNEXPECTED`: Siswa mengalihkan topik pembicaraan (mis. cuaca/makan siang) atau mengirim teks tidak jelas; penipu menanggapi secara manusiawi dan mengarahkan kembali ke konteks paket.
2. **Waktu Ketik Variabel (`700–2000 ms`) & Konsistensi Fakta**:
   - Pesan siswa langsung tampil saat dikirim, diikuti indikator mengetik dengan durasi variabel `700–2000 ms` berdasarkan panjang balasan dan kompleksitas interaksi.
   - `scenario-fact-validator.ts` memastikan berkas `.apk` dan urgensi retur tidak pernah muncul sebelum waktunya, tuduhan (`"KONTOLL PENIPU"`), kebingungan (`"apasih"`), bahasa kasar (`"woi anjg"`), maupun pertanyaan subjek (`"ini apa ya"`, `"ini lagi bahas apa ya?"`) ditanggapi sesuai konteks aktual sesi, dan tidak ada kalimat penipu yang diulang secara identik. Detail lengkap terdokumentasi di `docs/CONVERSATION_CONTEXT_ARCHITECTURE.md` dan `docs/CONVERSATION_INTELLIGENCE.md`.
