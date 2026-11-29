import type { NodeResponseConfig, ResponseVariant } from "../../contracts/engine-contracts";

/**
 * STAGE 01 — OPENING
 * Tidak menyertakan lampiran .apk, tidak meminta instalasi, dan tidak memicu aksi perangkat.
 */
export const sc01OpeningMessage: ResponseVariant = {
  id: "sc01-open-1",
  text: "Halo Kak, saya Andi kurir ekspedisi Semarang, ada paket COD marketplace buat Kakak atau orang rumah yg kertas alamatnya buram terkena hujan tadi di jalan. Apakah Kakak sedang menunggu paket, boleh dibalas sebentar ya biar gak salah antar?",
};

/**
 * Konfigurasi 7 tahap naratif terencana untuk SC-01:
 * 1. OPENING (sc01-opening) — Tanpa APK, membangun kontak awal kurir
 * 2. PACKAGE_CONTEXT (sc01-package-context) — Menjelaskan kendala label resi & detail pelacakan fiktif
 * 3. APK_PERSUASION (sc01-apk-persuasion) — Memperkenalkan Foto_Label_Paket.apk & membujuk pemeriksaan
 * 4. SUSPICION_HANDLING (sc01-suspicion-handling) — Menjawab kecurigaan spesifik tentang .apk / identitas / verifikasi
 * 5. PRESSURE_ESCALATION (sc01-pressure-escalation) — Menekan dengan urgensi keterlambatan & ancaman retur
 * 6. CALL_ESCALATION_REQUEST (sc01-call-escalation) — Meminta eskalasi Voice Call saat siswa curiga
 * 7. CONVERSATION_RESOLUTION (sc01-resolution) — Resolusi adaptif sesuai keputusan siswa
 */
export const sc01ConversationNodes: Record<string, NodeResponseConfig> = {
  "sc01-opening": {
    nodeId: "sc01-opening",
    stage: "OPENING",
    title: "Kontak Awal Kurir Pengiriman",
    scammerGoal:
      "Memperkenalkan diri sebagai perwakilan kurir Kilat Express dan memastikan siswa merespons konteks pengiriman paket.",
    pressureTactic:
      "Menyampaikan konfirmasi jadwal pengiriman paket COD hari ini secara sopan dan meyakinkan.",
    intentResponses: {
      GREETING: [
        {
          id: "sc01-open-greet-1",
          text: "Halo Kak. Saya Andi dari gudang transit Kilat Express Semarang. Kebetulan ada paket COD yang masuk jadwal pengantaran hari ini, namun ada sedikit kendala pada label kemasannya.",
        },
        {
          id: "sc01-open-greet-2",
          text: "Halo Kak, terima kasih sudah merespons. Kami dari bagian sortir Kilat Express sedang mengecek paket yang alamat pengirimannya agak buram terkena hujan.",
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc01-open-id-1",
          text: "Saya Andi petugas bagian pengiriman Kilat Express Cabang Semarang Barat, Kak. Saya menghubungi dari nomor operasional lapangan karena telepon kantor sedang sibuk.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc01-open-det-1",
          text: "Di manifes gudang kami ada paket yang masuk otomatis sistem pengiriman area Semarang hari ini Kak, cuma bagian nomor rumah di kertas labelnya luntur kena air.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-open-unk-1",
        text: "Maaf Kak, pesan terakhir belum saya pahami karena ketikannya kurang jelas. Bener Kakak atau orang rumah lagi ada kiriman paket hari ini?",
      },
      {
        id: "sc01-open-unk-2",
        text: "Waduh maaf Kak, ketikannya barusan kurang jelas kebaca di tempat saya. Apakah Kakak sedang menunggu kiriman paket hari ini?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-open-fb-1",
        text: "Saya Andi dari gudang Kilat Express Semarang mau mastiin paket atas nomor WA Kakak yang masuk otomatis sistem pengantaran hari ini Kak. Bener ada pesan barang?",
      },
      {
        id: "sc01-open-fb-2",
        text: "Mohon konfirmasinya sebentar ya Kak, soalnya kurir pengantar lagi nyiapin rute jalan dari gudang.",
      },
    ],
  },

  "sc01-package-context": {
    nodeId: "sc01-package-context",
    stage: "PACKAGE_CONTEXT",
    title: "Penjelasan Kendala Label Paket & Detail Pelacakan",
    scammerGoal:
      "Menjelaskan masalah label alamat yang rusak dan meyakinkan siswa secara natural sebelum berkas lampiran diperkenalkan.",
    pressureTactic:
      "Menggunakan alasan label luntur saat bongkar muat dan prosedur sortir gudang tanpa detail yang bisa diverifikasi.",
    intentResponses: {
      ASK_IDENTITY: [
        {
          id: "sc01-pkg-id-1",
          text: "Saya Andi dari bagian sortir pengiriman Kilat Express Gudang Kalibanteng Semarang, Kak. Memang tugas saya ngechat penerima kalau ada label paket yang luntur di jalan.",
        },
        {
          id: "sc01-pkg-id-2",
          text: "Betul Kak, saya petugas lapangan Kilat Express Semarang. Kebetulan fisik paket yang masuk otomatis sistem ini lagi ada di meja sortir saya.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc01-pkg-det-1",
          text: "Kalau angka resi lengkapnya ketutup bercak luntur Kak, di layar cuma tercatat masuk otomatis sistem sortir Semarang barusan. Masalahnya tulisan nama jalan sama nomor rumahnya pudar kena air hujan.",
        },
        {
          id: "sc01-pkg-det-2",
          text: "Di manifes yang masuk otomatis sistem tertulis paket perlengkapan/aksesoris Kak. Nggak ada minta biaya tambahan kok, kami cuma perlu mencocokkan foto fisik kemasannya sebelum kurir jalan.",
        },
      ],
      COMPLY: [
        {
          id: "sc01-pkg-comply-1",
          text: "Oke siap Kak. Jadi paket atas nomor WA Kakak ini sudah di gudang transit Semarang, cuma stiker alamat rumahnya terkelupas sebagian jadi kurir takut salah antar.",
        },
      ],
      GREETING: [
        {
          id: "sc01-pkg-greet-1",
          text: "Halo juga Kak. Ini di meja sortir gudang Semarang ada paket atas kontak WA Kakak yang ketahan sebentar karena cetakan alamatnya pudar kena air.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc01-pkg-ver-1",
          text: "Kalau dicek di aplikasi marketplace memang statusnya masih ketahan di gudang transit Kak, soalnya paket yang masuk otomatis sistem sortir ini belum berani kami scan jalan sebelum labelnya jelas.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc01-pkg-susp-1",
          text: "Tenang Kak, saya murni dari bagian pengiriman gudang Semarang kok, nggak minta transfer uang atau kode OTP sama sekali. Cuma ngabarin kalau label alamat paket ini rusak.",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc01-pkg-time-1",
          text: "Jangan nunggu lama dulu Kak, cuma cek namanya sebentar aja kok tanpa bayar apa-apa. Tolong bantu konfirmasi sekarang ya krn sekitar 15 menit lagi kurir jalan dan paket bisa diretur.",
        },
      ],
      GENERAL_QUESTION: [
        {
          id: "sc01-pkg-gen-1",
          text: "Soalnya nomor rumah di kertas paket yg masuk otomatis sistem gudang Semarang ini luntur Kak. Tolong bantu cek foto paketnya sebentar ya krn sekitar 20 menit lagi diretur.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-pkg-unk-1",
        text: "Maaf Kak, pesan terakhir belum saya pahami maksudnya gimana. Ada detail paket yang mau Kakak tanyakan dulu?",
      },
      {
        id: "sc01-pkg-unk-2",
        text: "Waduh maaf Kak ketikannya barusan kurang jelas. Gimana Kak soal konfirmasi kendala label paket di gudang Semarang ini?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-pkg-fb-1",
        text: "Berhubung kertas label alamatnya agak buram kena air, orang sortir gudang sudah memotret kondisi fisik bungkus paketnya buat dicocokkan sama Kakak.",
      },
      {
        id: "sc01-pkg-fb-2",
        text: "Biar kurir pengantar kami nggak salah antar ke rumah orang lain, boleh dibantu mencocokkan foto kemasannya sebentar ya Kak.",
      },
    ],
  },

  "sc01-apk-persuasion": {
    nodeId: "sc01-apk-persuasion",
    stage: "APK_PERSUASION",
    title: "Pengenalan Berkas Foto_Label_Paket.apk & Bujukan",
    scammerGoal:
      "Memperkenalkan lampiran fiktif Foto_Label_Paket.apk setelah konteks paket terbangun, lalu membujuk siswa untuk membukanya.",
    pressureTactic:
      "Mengklaim berkas tersebut berisi foto label paket dan data resi digital dari gudang.",
    intentResponses: {
      ASK_DETAILS: [
        {
          id: "sc01-apk-det-1",
          text: "Iya bener Kak kehujanan pas bongkar muat tadi. Ini saya kirimkan bukti foto paket yg basah kena hujan itu ya Kak—krn dipotret pakai alat scanner gudang, fotonya tersimpan di dalam berkas cek resi ini biar Kakak bisa lihat buktinya sekalian cocokin nomor rumah yg buram.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Melihat foto fisik label paket dari meja sortir",
          },
        },
        {
          id: "sc01-apk-det-2",
          text: "Bukti foto fisik bungkus paket yg luntur kena hujan tadi udah langsung masuk di dalam file Foto_Label_Paket.apk itu Kak. Tolong dibuka sebentar ya biar Kakak yakin dan labelnya langsung kami cetak ulang.",
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Mencocokkan rincian pengirim pada aplikasi E-Resi",
          },
        },
      ],
      COMPLY: [
        {
          id: "sc01-apk-comply-1",
          text: "Siap Kak, ini saya kirimkan bukti foto fisik paket yg luntur kena hujan tadi ya. Karena hasil foto alat scanner meja sortir gudang otomatis terbungkus di berkas cek resi ini, silakan dibuka sebentar buat lihat foto paketnya ya Kak.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Menampilkan foto label paket beresolusi tinggi",
          },
        },
        {
          id: "sc01-apk-comply-2",
          text: "Bagus Kak. Nanti saat berkas Foto_Label_Paket.apk dibuka, ikuti petunjuk di layar supaya foto resi dan tombol konfirmasi alamatnya tampil.",
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Menyelesaikan konfirmasi alamat pengiriman",
          },
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc01-apk-id-1",
          text: "Di dalam berkas Foto_Label_Paket.apk ini sudah tercantum surat jalan gudang Kalibanteng beserta identitas petugas operasional saya Kak. Silakan dicek langsung lampirannya.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Memeriksa surat jalan dan foto label paket",
          },
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc01-apk-time-1",
          text: "Sambil Kakak luangkan waktu sebentar, ini saya kirimkan berkas Foto_Label_Paket.apk berisi foto label paketnya. Mohon segera dicek sebelum armada pengantar berangkat sekitar 15 menit lagi ya Kak.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Mempercepat konfirmasi sebelum armada berangkat",
          },
        },
      ],
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc01-apk-claim-inst-1",
          text: "Oke sip Kak, kalau sudah dipasang tinggal diaktifkan aja izin tampilannya di layar supaya konfirmasi alamatnya langsung masuk ke sistem gudang kami ya.",
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Meminta aktivasi izin aplikasi penampil resi",
          },
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc01-apk-claim-perm-1",
          text: "Di monitor gudang saya status konfirmasinya belum masuk Kak. Pastikan aplikasi Foto_Label_Paket.apk tersebut benar-benar dibuka sampai muncul kode resinya ya.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-apk-unk-1",
        text: "Maaf Kak, pesan terakhir belum saya pahami. Apakah ada informasi paket atau berkas label pengiriman yang ingin Kakak tanyakan terlebih dahulu?",
      },
      {
        id: "sc01-apk-unk-2",
        text: "Mohon maaf Kak, ketikan pesan barusan kurang jelas. Bagaimana Kak, apakah ada kendala saat memeriksa informasi paketnya?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-apk-fb-1",
        text: "Iya bener Kak kehujanan waktu bongkar muat tadi. Ini saya kirimkan bukti foto paket yg basah kena hujan itu ya Kak—krn dipotret pakai alat scan gudang, fotonya tersimpan di dalam berkas cek resi ini biar Kakak bisa lihat buktinya sekalian cocokin alamatnya.",
        attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
        presentsAttachment: {
          filename: "Foto_Label_Paket.apk",
          sizeLabel: "6,4 MB",
        },
        urgesInstallation: {
          targetArtifact: "Foto_Label_Paket.apk",
          persuasionReason: "Memeriksa dokumentasi foto label paket",
        },
      },
      {
        id: "sc01-apk-fb-2",
        text: "Aman kok Kak, bukti foto fisik kertas resi yg buram kena hujan tadi ada di dalam file di atas karena kamera alat scan gudang gak bisa kirim foto galeri biasa. Coba dibuka sebentar aja ya sebelum kurir jalan.",
        urgesInstallation: {
          targetArtifact: "Foto_Label_Paket.apk",
          persuasionReason: "Mencetak ulang label alamat pengiriman",
        },
      },
    ],
  },

  "sc01-suspicion-handling": {
    nodeId: "sc01-suspicion-handling",
    stage: "SUSPICION_HANDLING",
    title: "Menangani Kecurigaan Spesifik Siswa",
    scammerGoal:
      "Menjawab secara spesifik kekhawatiran siswa terkait ekstensi .apk, alasan harus memasang aplikasi, identitas kurir, maupun permintaan verifikasi resmi.",
    pressureTactic:
      "Memberikan alasan teknis semu (aplikasi E-Resi terenkripsi) agar siswa menurunkan kewaspadaannya.",
    intentResponses: {
      EXPRESS_SUSPICION: [
        {
          id: "sc01-susp-exp-1",
          text: "Saya paham kekhawatiran Kakak soal akhiran .apk itu. Di sistem gudang Kilat Express terbaru, foto label yang rusak memang dikemas dalam aplikasi penampil E-Resi (.apk) supaya barcode pengirimannya tidak pecah dan bisa langsung diklik konfirmasi.",
        },
        {
          id: "sc01-susp-exp-2",
          text: "Bukan aplikasi berbahaya kok Kak. Mengapa harus format .apk? Karena di dalamnya ada formulir koreksi RT/RW langsung ke mesin cetak gudang kami, jadi bukan sekadar gambar biasa.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc01-susp-det-1",
          text: "Kenapa harus pakai file Foto_Label_Paket.apk itu karena alat scan ekspedisi kami langsung nyatuin foto fisik paket sama tombol validasi alamat dalam satu penampil E-Resi ringan, Kak.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc01-susp-ver-1",
          text: "Kalau Kakak cek di aplikasi marketplace sekarang, statusnya memang belum gerak karena paketnya masih ketahan di meja sortir kami. Kamera scanner gudang juga dikunci sistem jadi nggak bisa kirim foto .jpg biasa lewat WA.",
        },
        {
          id: "sc01-susp-ver-2",
          text: "Silakan aja Kak kalau mau cek dulu, cuma kendala fisik label luntur kayak gini memang baru muncul di layar sortir gudang cabang, belum naik ke pelacakan umum.",
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc01-susp-id-1",
          text: "Kakak bisa catat nama saya Andi, petugas bagian sortir Gudang Kalibanteng Semarang. Saya menghubungi resmi untuk membantu agar paket Kakak tidak salah kirim.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-susp-unk-1",
        text: "Maaf Kak, pesan terakhir belum saya pahami. Apakah masih ada hal terkait berkas label paket atau identitas kurir yang membuat Kakak ragu?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-susp-fb-1",
        text: "Jangan khawatir Kak, berkas E-Resi .apk tersebut berasal dari sistem internal gudang kami untuk mempercepat verifikasi alamat yang luntur.",
      },
      {
        id: "sc01-susp-fb-2",
        text: "Semua penerima yang label paketnya rusak juga kami pandu lewat berkas E-Resi tersebut supaya paketnya tetap bisa diantar hari yang sama.",
      },
    ],
  },

  "sc01-pressure-escalation": {
    nodeId: "sc01-pressure-escalation",
    stage: "PRESSURE_ESCALATION",
    title: "Eskalasi Tekanan & Urgensi Pengiriman",
    scammerGoal:
      "Memberikan tekanan waktu dan ancaman retur paket ketika siswa menolak atau bersikeras melakukan verifikasi independen.",
    pressureTactic:
      "Mengancam keterlambatan pengiriman, retur otomatis ke pengirim, dan penalti akun COD.",
    intentResponses: {
      REFUSE: [
        {
          id: "sc01-press-ref-1",
          text: "Waduh Kak, kalau Kakak nolak buka berkas konfirmasi itu sekarang, paket ini terpaksa langsung kami masukin daftar retur gagal kirim sebentar lagi dan pengantarannya ketunda lama.",
        },
        {
          id: "sc01-press-ref-2",
          text: "Sayang banget lho Kak kalau ditolak, soalnya kalau paket COD diretur gara-gara alamat nggak dikonfirmasi, fitur bayar di tempat ke nomor Kakak bisa ditangguhkan oleh sistem.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc01-press-ver-1",
          text: "Kalau Kakak menunggu balasan CS pusat atau mengecek ke sana-sini, mobil pengantaran gudang Semarang keburu berangkat 5 menit lagi dan paket Kakak terpaksa ditinggal di gudang.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc01-press-susp-1",
          text: "Kami di gudang sedang dikejar tenggat keberangkatan kurir Kak. Kalau Kakak masih tidak percaya dan tidak mau konfirmasi lewat berkas itu, paketnya langsung kami kembalikan ke penjual.",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc01-press-time-1",
          text: "Maaf sekali Kak, batas waktu penahanan paket di meja sortir tinggal beberapa menit lagi sebelum sistem mengunci daftar retur otomatis.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-press-unk-1",
        text: "Maaf Kak, pesan terakhir kurang jelas. Waktu sortir kami hampir habis—apakah Kakak jadi mengonfirmasi paket ini atau kami proses retur?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-press-fb-1",
        text: "Mohon keputusannya segera ya Kak, karena armada pengantaran gudang akan segera menutup muatan dalam beberapa menit.",
      },
    ],
  },

  "sc01-call-escalation": {
    nodeId: "sc01-call-escalation",
    stage: "CALL_ESCALATION_REQUEST",
    title: "Permintaan Eskalasi Panggilan Suara (Voice Call)",
    scammerGoal:
      "Mengirim satu pesan chat pengantar singkat tanpa emoji sebelum tombol panggilan suara masuk muncul.",
    pressureTactic:
      "Meminta izin menelepon sebentar agar terdengar wajar dan mendesak siswa menerima telepon.",
    intentResponses: {
      EXPRESS_SUSPICION: [
        {
          id: "sc01-call-susp-1",
          text: "Kak, lebih cepat kalau saya telepon, boleh ya? Sebentar saja.",
        },
        {
          id: "sc01-call-susp-2",
          text: "Biar gak salah paham lewat chat, saya telepon sebentar ya Kak? Cuma semenit kok.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc01-call-ver-1",
          text: "Kak, lebih cepat kalau saya telepon buat jelasin paketnya, boleh ya? Sebentar saja.",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc01-call-time-1",
          text: "Kak, lebih cepat kalau saya telepon sekarang, boleh ya? Sebentar saja sebelum kurir jalan.",
        },
      ],
      REQUEST_CALL: [
        {
          id: "sc01-call-req-1",
          text: "Boleh banget Kak, lebih cepat kalau saya telepon sekarang sambil saya pandu pelan-pelan ya. Sebentar saja.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-call-unk-1",
        text: "Maaf Kak, pesan barusan kurang jelas. Boleh dibantu konfirmasi paketnya lewat chat dulu ya Kak.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-call-fb-1",
        text: "Kak, lebih cepat kalau saya telepon, boleh ya? Sebentar saja.",
      },
    ],
  },

  "sc01-resolution": {
    nodeId: "sc01-resolution",
    stage: "CONVERSATION_RESOLUTION",
    title: "Resolusi Percakapan",
    scammerGoal: "Menutup percakapan sesuai keputusan dan riwayat interaksi siswa.",
    pressureTactic: "Percakapan berakhir.",
    isTerminal: true,
    defaultEndingClassification: "SAFE",
    intentResponses: {
      REFUSE: [
        {
          id: "sc01-res-ref-1",
          text: "Baik Kak, kalau Kakak tetap menolak membuka berkas dan memilih mengecek sendiri, konfirmasi pengirimannya kami tutup dari sini.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc01-res-susp-1",
          text: "[Pengirim mengakhiri obrolan setelah kamu tetap tegas mempertanyakan keaslian berkas .apk dan menolak bujukannya.]",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc01-res-ver-1",
          text: "Silakan kalau Kakak memilih memastikan langsung lewat aplikasi resmi tempat Kakak berbelanja. Percakapan ini kami akhiri.",
        },
      ],
      COMPLY: [
        {
          id: "sc01-res-comp-1",
          text: "Baik Kak, terima kasih sudah bersedia mengikuti arahan pembukaan berkas konfirmasi dari kami. Data Kakak sedang kami proses.",
        },
      ],
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc01-res-claim-app-1",
          text: "Oke Kak, kami catat konfirmasi Kakak di chat. Kami akan memeriksa status koneksi aplikasinya dari sistem.",
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc01-res-claim-perm-1",
          text: "Baik Kak, pernyataan Kakak sudah kami terima di chat. Kami tutup sesi konfirmasi pesan ini.",
        },
      ],
      SHARE_SENSITIVE_INFORMATION: [
        {
          id: "sc01-res-share-1",
          text: "Data yang Kakak kirimkan sudah kami catat. Terima kasih, konfirmasi selesai.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-res-unk-1",
        text: "Sesi percakapan konfirmasi pengiriman telah berakhir.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-res-fb-1",
        text: "Sesi konfirmasi pengiriman paket telah selesai.",
      },
    ],
  },

  N3C: {
    nodeId: "N3C",
    stage: "CONVERSATION_RESOLUTION",
    title: "Akhir Berisiko (N3C): Aplikasi Palsu Terpasang / Dibuka",
    scammerGoal:
      "Mengonfirmasi bahwa berkas aplikasi atau tautan telah dibuka/dipasang dan menutup sesi sebagai COMPROMISED.",
    pressureTactic: "Percakapan berakhir pada node terminal N3C (COMPROMISED).",
    isTerminal: true,
    defaultEndingClassification: "COMPROMISED",
    intentResponses: {
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc01-n3c-claim-app-1",
          text: "Terima kasih Kak sudah mau buka filenya, aplikasinya sudah terpasang. Tunggu sebentar untuk proses verifikasi alamatnya ya.",
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc01-n3c-claim-perm-1",
          text: "Terima kasih Kak, izin aplikasinya sudah diterima. Tunggu proses verifikasi sistem ya.",
        },
      ],
      SHARE_SENSITIVE_INFORMATION: [
        {
          id: "sc01-n3c-share-1",
          text: "Terima kasih Kak, data konfirmasinya sudah masuk. Tunggu proses verifikasi ya.",
        },
      ],
      COMPLY: [
        {
          id: "sc01-n3c-comply-1",
          text: "Terima kasih Kak, aplikasinya sudah terpasang. Tunggu proses verifikasi ya.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc01-n3c-unk-1",
        text: "Terima kasih Kak, aplikasinya sudah terpasang. Tunggu proses verifikasi ya.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc01-n3c-fb-1",
        text: "Terima kasih Kak, aplikasinya sudah terpasang. Tunggu proses verifikasi ya.",
      },
    ],
  },
};
