# AGENTS.md — Panduan untuk Agen & Kontributor

Proyek: **Security Awareness Simulator** — media pembelajaran keamanan digital untuk
siswa kelas X BC 1 SMK Negeri 1 Semarang.

Sebelum mengubah apa pun, baca:
1. `docs/reference/BRIEF.md` — acuan utama fitur, aturan emas arsitektur, state machine, dan tahapan kerja.
2. `docs/MASTER_BLUEPRINT.md` — keputusan produk yang telah diselaraskan dengan BRIEF dan PRD.
3. `docs/reference/prototipe-simulator-akhir.html` — acuan tampilan dan perilaku aplikasi akhir.

## Keputusan yang Tidak Boleh Dilanggar

- Simulasi adalah **Full Free-Text Conversation** sejak pesan pertama. Jangan menambahkan tombol
  pilihan jawaban di dalam chat simulasi.
- **Coach Note ditampilkan per balasan pada Mode Edukasi**, dan **disembunyikan pada Mode Asesmen**
  (pada Mode Asesmen hasil terkunci hingga sesi selesai).
- Pada skenario **Penipuan Kurir Paket APK**, pesan pembuka node `N1` berupa sapaan alami kurir tanpa
  lampiran/tautan; lampiran fiktif `Foto-Paket.apk` diperkenalkan bertahap saat percakapan berjalan,
  dan **penipu menghindari detail yang bisa dicek** (nomor resi spesifik, nama toko).
- **Inspeksi bukti forensik berbasis klik** (profil pengirim, domain tautan, properti file)
  menyumbang skor dimensi forensik (30%).
- **Telepon masuk** pada node `N2B` menampilkan teks langsung (*live caption*) dengan *timer* 20 detik
  (*timeout* tanpa jawaban dihitung sebagai `PROBING`).
- Alur dikunci sebagai state machine (`N1`, `N2A`, `N2B`, `N3C`, `N4S`, `N4W`, maks 6 putaran) dengan
  4 kategori niat (`SAFE`, `PROBING`, `COMPROMISED`, `OUT_OF_BOUNDS`).
- Peran pengguna adalah **GURU** dan **SISWA**.
- Role preview (`/login`) **hanya untuk pengembangan**, sedangkan autentikasi produksi memakai
  Supabase Auth (Google).

## Batasan Keamanan

- Jangan membuat berkas APK/eksekusi berbahaya; lampiran simulator hanya visual fiktif.
- Jangan mengakses perangkat siswa (kontak, SMS, lokasi, galeri).
- Jangan melakukan transaksi sungguhan; semua rekening/nomor/tautan fiktif.
- Izin perangkat yang diperbolehkan: mikrofon, hanya saat diminta pengguna.
- Jangan menaruh API key/secret di kode klien atau variabel `NEXT_PUBLIC_*`.

## Konvensi Kode

- TypeScript strict. Hindari `any`; gunakan `unknown` + narrowing bila perlu.
- Halaman dan komponen **tidak mengimpor `src/data/*` langsung** — gunakan `getServices()`
  dari `src/lib/services`.
- Struktur:
  - `src/app` — route, layout, server action (tipis; delegasikan ke `features`)
  - `src/components/ui` — primitif UI reusable tanpa logika domain
  - `src/components/layout` — kerangka aplikasi (shell, navigasi)
  - `src/features/<domain>` — komponen & logika per domain
  - `src/lib` — service layer, utilitas, konfigurasi
  - `src/data` — mock data
  - `src/types` — tipe domain
  - `src/hooks` — React hooks
- Jaga file tetap kecil (idealnya < 250 baris). Pecah komponen besar.
- Server Component secara default; `"use client"` hanya untuk interaktivitas.
- Semua teks antarmuka berbahasa Indonesia yang wajar, tanpa lorem ipsum.
- Format tanggal memakai `src/lib/format.ts` (zona waktu `Asia/Jakarta`).

## Bahasa Visual

- Mengikuti design token `docs/reference/prototipe-simulator-akhir.html` dengan dukungan **mode terang dan gelap**.
- **Bricolage Grotesque** untuk judul dan **Plus Jakarta Sans** untuk teks isi (serta monospace untuk kode/angka).
- Jangan menampilkan statistik palsu sebagai data riil tanpa keterangan; angka simulasi dan rapor harus berasal dari perhitungan server/service.

## Perintah

```bash
npm install      # pasang dependensi
npm run dev      # server pengembangan (http://localhost:3000)
npm run lint     # ESLint
npm run typecheck
npm run build    # build produksi
```

## Larangan Operasional

- Jangan deploy ke Vercel tanpa persetujuan eksplisit pemilik proyek.
- Jangan menghapus file proyek (termasuk mesin lama di `src/features/simulator`) tanpa persetujuan.
- Integrasi Supabase (Auth Google, PostgreSQL, RLS) dan API AI sisi server (Vercel AI SDK + zod)
  diizinkan sesuai urutan fase pada `docs/reference/BRIEF.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
