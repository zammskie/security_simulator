# Scenario Status & Readiness Matrix

Dokumen ini mencatat definisi status pengembangan skenario dan status aktual dari **Delapan Paket Skenario (`SC-01` s.d. `SC-08`)** pada **Tahap Implementasi 02**.

---

## 1. Definisi Status Pengembangan (`ScenarioDevelopmentStatus`)

| Status | Arti Teknis | Tampilan pada Katalog & Detail Siswa |
| --- | --- | --- |
| `PLANNED` | Skenario terdaftar di Scenario Registry dengan identitas, kategori ancaman, tujuan pembelajaran, ringkasan konteks, bukti kunci, dan aturan konsekuensi tingkat tinggi. Alur percakapan rinci belum disetujui/diimplementasikan. | Ditampilkan di katalog dengan lencana **Terjadwal (`PLANNED`)**. Halaman detail menampilkan ikhtisar resmi dan penanda jelas bahwa simulasi rinci sedang dalam tahap pengembangan. |
| `BLUEPRINT_READY` | Cetak biru skenario lengkap (konteks cerita, persona, node percakapan, pemetaan intent, aturan transisi, konfigurasi eskalasi Voice Call, izin perangkat fiktif, aturan `PARTIAL_COMPROMISE`, dan kasus uji) telah disetujui dan siap dijalankan oleh Universal Simulator Engine pada Tahap 03. | Ditampilkan dengan lencana **Cetak Biru Siap (`BLUEPRINT_READY`)**. Halaman detail menampilkan konteks briefing lengkap yang telah disetujui. |
| `IMPLEMENTED` | Mesin percakapan interaktif dan modul simulasi untuk skenario ini telah diimplementasikan. | Hanya digunakan setelah kode interaktif selesai dibuat. |
| `TESTED` | Seluruh `testCases` skenario dan alur UI telah diverifikasi penuh. | Digunakan setelah pengujian menyeluruh lulus. |
| `AVAILABLE` | Skenario siap digunakan penuh oleh siswa di kelas. | Tombol mulai simulasi aktif penuh. |

---

## 2. Matriks Status 8 Skenario (Kondisi Tahap 02)

| ID | Judul | Kategori Ancaman | Kanal Awal | Eskalasi Voice Call | Modul Simulasi | Status Saat Ini |
| --- | --- | --- | --- | --- | --- | --- |
| `SC-01` | Penipuan Pengiriman Paket | Malware & Berkas APK | WhatsApp Chat | **Aktif** (saat siswa mulai curiga) | `APK_PERMISSION_SANDBOX` (`SMS`, `Notification`, `Accessibility`) | **`IMPLEMENTED` (AI-Driven Engine + Scenario Controller Guardrails, Fallback Terverifikasi; Live LLM Menunggu Env `AI_API_KEY`)** |
| `SC-02` | Penyamaran Guru atau Pihak Sekolah | Impersonasi Otoritas | WhatsApp Chat | Nonaktif | `AUTHORITY_VERIFICATION_CHECK` | **`PLANNED`** |
| `SC-03` | Customer Service Palsu | Pencurian Akun & OTP | WhatsApp / Pesan | Opsional | `OTP_VERIFICATION_PROMPT` | **`PLANNED`** |
| `SC-04` | Marketplace Scam | Penipuan Transaksi | Chat Marketplace / WA | Nonaktif | `OFF_PLATFORM_CHECKOUT` | **`PLANNED`** |
| `SC-05` | Task Scam / Pekerjaan Daring | Penipuan Finansial Bertahap | Telegram Chat | Nonaktif | `TASK_DEPOSIT_LEDGER` | **`PLANNED`** |
| `SC-06` | Investment Scam | Investasi Ilegal | Telegram / Grup Chat | Opsional | `INVESTMENT_CLAIM_CHECK` | **`PLANNED`** |
| `SC-07` | QRIS Palsu | Manipulasi Pembayaran | Chat & Pratinjau Bayar | Nonaktif | `QRIS_PAYMENT_PREVIEW` | **`PLANNED`** |
| `SC-08` | Remote Access Scam | Pengambilalihan Perangkat | Chat & Voice Call | Konfigurabel | `REMOTE_CONTROL_PROMPT` | **`PLANNED`** |

---

## 3. Aturan Kejujuran Status (Anti-Placeholder Policy)

1. Tidak ada skenario yang boleh diberi status `IMPLEMENTED`, `TESTED`, atau `AVAILABLE` sebelum mesin percakapan interaktif dan pengujiannya benar-benar tuntas.
2. Pada Tahap 02, hanya `SC-01` yang berstatus `BLUEPRINT_READY`, sedangkan `SC-02` s.d. `SC-08` berstatus `PLANNED`.
3. Halaman detail untuk `SC-02` s.d. `SC-08` menampilkan ikhtisar resmi yang telah disetujui tanpa mengklaim bahwa simulasi interaktif sudah aktif.
