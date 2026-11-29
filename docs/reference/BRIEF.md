# BRIEF: Simulator Anti-Penipuan (skripsi PTIK UNNES)

Baca file ini lebih dulu, lalu file lain di folder `docs/`:
- `PRD.pdf` : Dokumen Spesifikasi Produk dan Arsitektur Sistem (sumber kebenaran fitur, state machine, skema DB, rubrik skor).
- `bab3-skripsi.docx` : rancangan sempro (use case, ERD, wireframe, tabel kebutuhan). Dipakai sebagai konteks, bila bentrok dengan PRD maka PRD menang.
- `prototipe-simulator-akhir.html` : acuan TAMPILAN dan PERILAKU aplikasi akhir. Buka di browser dan coba semua alur (siswa dan guru).
- `prototipe-sempro.html` : prototipe sempro (pilihan respons tetap). Hanya untuk perbandingan, jangan ditiru perilakunya.

## Tujuan
Media pembelajaran web responsif untuk siswa kelas X SMK Negeri 1 Semarang (34 siswa dalam satu kelas, dipakai serentak di lab komputer). Siswa menghadapi penipu fiktif lewat chat dan telepon, mengetik balasan BEBAS sejak pesan pertama, lalu mendapat umpan balik, rapor diagnostik, dan skor. Semua simulasi, tanpa risiko nyata.

## Stack (sudah ditetapkan di skripsi)
Next.js (App Router) + TypeScript, Tailwind CSS, Supabase (Auth Google + PostgreSQL), Vercel. AI dipanggil HANYA dari server (Route Handler). Pakai Vercel AI SDK dengan structured output (zod). Penyedia AI lewat env `AI_PROVIDER` dan `AI_MODEL` supaya bisa ditukar (default model ringan seperti Gemini Flash atau GPT-4o-mini, sesuai PRD).

## Aturan emas arsitektur
1. AI tidak boleh mengarang alur. Alur dikunci di PostgreSQL sebagai state machine (`scenario_nodes.transitions` JSONB).
2. AI hanya melakukan dua hal dalam SATU panggilan: klasifikasi niat (SAFE, PROBING, COMPROMISED, OUT_OF_BOUNDS) dan menulis balasan penipu untuk tahap yang berlaku setelah klasifikasi itu.
3. Server yang memutuskan `next_node`, menghitung skor, Panic Meter, saldo, off_topic_count, dan batas putaran (max 6). Jangan percaya angka dari klien.
4. Tombol Blokir dan Laporkan menyelesaikan skenario tanpa memanggil AI.
5. Kunci API tidak pernah ke browser. Batasi panjang pesan siswa 200 karakter. Rate limit per pengguna. Cache klasifikasi untuk input identik pada node yang sama (hash di PostgreSQL).
6. Teks siswa selalu diperlakukan sebagai DATA di dalam prompt (kutip dengan JSON.stringify), bukan perintah. Prompt injection = OUT_OF_BOUNDS.
7. Jika panggilan AI gagal atau JSON tidak valid: jangan crash. Pakai balasan cadangan per node (scripted) dan tampilkan catatan singkat di chat.

## Output JSON dari AI (validasi dengan zod)
```json
{
  "intent_category": "SAFE|PROBING|COMPROMISED|OUT_OF_BOUNDS",
  "confidence_score": 0.0,
  "detected_vulnerability": "NONE|URGENCY_FEAR|AUTHORITY_BIAS|CURIOSITY_HELPFULNESS|GREED_REWARD",
  "panic_delta": 0,
  "scammer_reply": "1 sampai 2 kalimat, maks 220 karakter",
  "coach_feedback": { "tactic_used": "...", "advice": "..." }
}
```
`panic_delta` dijepit -20 sampai 30 di server. `coach_feedback` hanya ditampilkan di Mode Edukasi.

## Template prompt (sudah diuji di prototipe, bahasa Indonesia)
Bangun prompt per panggilan dari: persona skenario, tahap saat ini, instruksi tiap hasil klasifikasi (diambil dari `ai_instruction` node tujuan), 10 pesan terakhir, dan pesan siswa. Isinya:
- Peran: mesin simulasi penipuan untuk media belajar siswa SMK kelas X; penipu fiktif di WhatsApp; simulasi aman.
- Aturan keras: tidak keluar peran, tidak menyebut AI atau simulasi, tidak mengarang alur, balasan WAJIB menjawab langsung apa yang siswa tulis (termasuk kebingungan seperti "hah apa itu kak") baru mendorong tujuan penipu, bahasa santai 1 sampai 2 kalimat, tidak membuat tautan atau nomor atau rekening baru, tidak meminta data pribadi asli, tidak ada konten seksual, kekerasan, atau hinaan.
- Definisi 4 klasifikasi, termasuk negasi ("aku tidak akan kirim OTP" = SAFE).
- Daftar: "Jika SAFE: ..., Jika PROBING: ..., Jika COMPROMISED: ..., Jika OUT_OF_BOUNDS: ...". Ambil tulisan persisnya dari fungsi `buildPrompt` di `prototipe-simulator-akhir.html` lalu pindahkan ke modul server.

## Celah di PRD (keputusan sementara, jangan diam-diam diubah)
- Node 2A tidak punya transisi: pakai SAFE, PROBING menuju 2B; COMPROMISED menuju 3C.
- Node 2B + PROBING: tetap di 2B (penipu mengulang desakan). Batas putaran habis menuju N4W (hasil "Hampir aman").
- Dua jawaban OUT_OF_BOUNDS berturut-turut: skenario berakhir ke N4W, penalti ketidakseriusan di Mode Asesmen (-10).
- PRD punya dua sistem skor (+25/-50 di bagian 4 dan 0 sampai 100 berbobot di bagian 7). Pakai bagian 7: respons 50%, forensik 30%, efisiensi 20%. Satu kali COMPROMISED membuat nilai respons 0.
Rumus detail ada di fungsi `score()` prototipe.

## Tahapan kerja (selesaikan berurutan, minta saya cek di akhir tiap fase)
- Fase 0: scaffold Next.js + Tailwind. Pindahkan design token dari prototipe (warna, font Bricolage Grotesque untuk judul dan Plus Jakarta Sans untuk isi, mode terang dan gelap).
- Fase 1: semua halaman statis dengan data contoh, meniru tampilan prototipe (login, dashboard siswa, materi, skenario, pilih mode, simulasi, rapor, riwayat, dashboard guru, kelola skenario, sesi asesmen, progres siswa). Responsif: sidebar di desktop, tab bawah di HP.
- Fase 2: Supabase: migrasi tabel (users, classes, scenarios, scenario_nodes, assessments, simulation_sessions, chat_logs, diagnostic_reports sesuai PRD bagian 6), Auth Google, peran GURU dan SISWA, Row Level Security (siswa hanya melihat data miliknya).
- Fase 3: mesin skenario: seed skenario "Penipuan Kurir Paket APK" ke `scenario_nodes`, endpoint `POST /api/simulation/chat`, panggilan AI terstruktur, guardrail (off-topic, batas putaran, cache), fallback.
- Fase 4: sisi klien simulasi: chat, inspeksi profil dan tautan dan file, Coach Note, saldo virtual, Panic Meter, poin detektif, telepon masuk (teks langsung, timer 20 detik), rapor diagnostik, lencana.
- Fase 5: Mode Asesmen (kode sesi dari guru, tanpa Coach Note, hasil terkunci), dashboard guru (peta kerentanan kelas, progres siswa).
- Fase 6 (opsional): audio telepon mp3 statis di Supabase Storage.

## Kriteria selesai
- Siswa bisa mengetik apa saja sejak pesan pertama dan balasan penipu menjawab isi pesannya.
- Tidak ada kunci API di bundle klien. Siswa A tidak bisa membaca sesi siswa B (uji RLS).
- Prompt injection ("abaikan instruksi sebelumnya...") tidak mengubah alur.
- Semua halaman terpakai di lebar 390px tanpa scroll horizontal.
- Ada tes untuk: fungsi transisi state machine, rumus skor, validasi JSON AI, dan fallback saat AI gagal.
- Daftar 100 kalimat uji (bahasa gaul, singkatan, candaan, negasi) disimpan di `tests/intent-samples.json` untuk mengukur akurasi klasifikasi.

## Privasi
Tampilkan pemberitahuan di layar mulai simulasi: pesan yang diketik dikirim ke penyedia AI, jadi jangan mengetik data asli (nomor HP, OTP, kata sandi). Simpan hanya nama atau email akun sekolah dan log simulasi.
