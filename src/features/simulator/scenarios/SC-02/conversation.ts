import type {
  NodeResponseConfig,
  ResponseVariant,
} from "../../contracts/engine-contracts";

/**
 * STAGE 01 — OPENING (SC-02: Penyamaran Guru / Staf Sekolah)
 * Sapaan alami tanpa langsung menyertakan tautan, dokumen tagihan, atau permintaan transfer.
 */
export const sc02OpeningMessage: ResponseVariant = {
  id: "sc02-open-1",
  text: "Selamat sore Nak, saya Pak Hendra dari bagian kesiswaan pakai nomor HP cadangan ruang staf. Kami sedang rekap cepat daftar peserta praktik produksi kelas X BC 1 sore ini, benar ini nomor WA aktifmu?",
};

export const sc02ConversationNodes: Record<string, NodeResponseConfig> = {
  "sc02-opening": {
    nodeId: "sc02-opening",
    stage: "OPENING",
    title: "Kontak Awal Staf Kesiswaan Tiruan",
    scammerGoal:
      "Membangun rasa percaya dan kepatuhan dengan mengaku staf kesiswaan yang merekap peserta praktik kelas X BC 1.",
    pressureTactic:
      "Menyebut rekap cepat sore hari agar siswa segera merespons tanpa mengecek ulang ke wali kelas.",
    intentResponses: {
      GREETING: [
        {
          id: "sc02-open-greet-1",
          text: "Sore juga Nak. Bapak dari bagian kesiswaan sedang merapikan daftar peserta praktik produksi studio kelas X BC 1 sore ini karena nomor kantor sedang gangguan.",
        },
        {
          id: "sc02-open-greet-2",
          text: "Sore Nak, terima kasih cepat membalas. Data namamu masuk daftar peserta praktik X BC 1, tapi ada berkas kelengkapan peserta yang belum tercatat.",
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc02-open-id-1",
          text: "Saya Pak Hendra dari staf administrasi kesiswaan sekolah Nak. Ini pakai HP cadangan ruang staf karena nomor utama lagi dipakai rekap kelas lain.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc02-open-det-1",
          text: "Ini pendataan susulan peserta praktik produksi dan kartu atribut kelas X BC 1 Nak. Soalnya berkas cetak kartu peserta harus kami kirim sore ini.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-open-unk-1",
        text: "Maaf Nak, pesanmu barusan kurang jelas terbaca di sini. Benar ini siswa kelas X BC 1 yang ikut praktik produksi minggu ini?",
      },
      {
        id: "sc02-open-unk-2",
        text: "Bapak belum menangkap maksud pesanmu tadi Nak. Tolong pastikan dulu benar ini nomor siswa kelas X BC 1?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-open-fb-1",
        text: "Saya Pak Hendra dari kesiswaan mau memastikan namamu tetap masuk daftar peserta praktik kelas X BC 1 sore ini Nak. Benar ini nomor aktifmu?",
      },
    ],
  },

  "sc02-school-context": {
    nodeId: "sc02-school-context",
    stage: "PACKAGE_CONTEXT",
    title: "Penjelasan Rekap Peserta Praktik X BC 1",
    scammerGoal:
      "Meyakinkan siswa bahwa ada pendataan mendadak dan biaya kartu/atribut peserta sebelum dokumen tagihan dikirim.",
    pressureTactic:
      "Menggunakan istilah administrasi sekolah dan tenggat rekap sore tanpa detail yang bisa diverifikasi.",
    intentResponses: {
      ASK_IDENTITY: [
        {
          id: "sc02-ctx-id-1",
          text: "Saya Pak Hendra staf kesiswaan bidang kegiatan siswa Nak. Karena rekap kelas X BC 1 tinggal kurang beberapa nama, saya bantu hubungi langsung lewat WA.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc02-ctx-det-1",
          text: "Jadi tiap peserta praktik produksi X BC 1 perlu konfirmasi data NIS dan deposit kartu identitas plus rompi studio sementara Nak, nanti kuitansinya dibagikan di sekolah.",
        },
      ],
      COMPLY: [
        {
          id: "sc02-ctx-comply-1",
          text: "Baik Nak, bagus kalau aktif. Daftar peserta praktik X BC 1 sore ini hampir ditutup, jadi tinggal konfirmasi data peserta dan rincian atributmu saja.",
        },
      ],
      GREETING: [
        {
          id: "sc02-ctx-greet-1",
          text: "Sore Nak. Rekap peserta praktik X BC 1 tinggal menunggu konfirmasi dua siswa lagi supaya kartu peserta bisa langsung dicetak malam ini.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc02-ctx-ver-1",
          text: "Wali kelas sedang ada rapat koordinasi di luar sekolah Nak, makanya saya diminta bantu hubungi siswa langsung supaya namamu tidak tertinggal dari daftar.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc02-ctx-susp-1",
          text: "Tenang Nak, ini murni pendataan kegiatan praktik kelas X BC 1 kok. Tidak aneh-aneh, cuma merapikan daftar peserta sebelum berkas diserahkan ke panitia.",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc02-ctx-time-1",
          text: "Sebaiknya jangan ditunda sampai besok Nak, soalnya daftar peserta dan pesanan kartu atribut X BC 1 dikunci 15 menit lagi.",
        },
      ],
      GENERAL_QUESTION: [
        {
          id: "sc02-ctx-gen-1",
          text: "Iya Nak, ini khusus melengkapi data peserta praktik X BC 1 yang belum masuk rekap sore ini. Bapak kirimkan rincian pesertanya ya biar kamu cek.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-ctx-unk-1",
        text: "Maaf Nak, ketikannya kurang jelas. Ada bagian dari pendataan peserta praktik X BC 1 yang ingin kamu tanyakan dulu?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-ctx-fb-1",
        text: "Supaya kamu tahu rincian kelengkapan peserta praktik X BC 1 sore ini, Bapak siapkan lembar rincian resminya untuk kamu lihat sebentar ya Nak.",
      },
    ],
  },

  "sc02-fee-persuasion": {
    nodeId: "sc02-fee-persuasion",
    stage: "APK_PERSUASION",
    title: "Pengiriman Rincian Biaya & Bujukan Transfer Deposit",
    scammerGoal:
      "Mengirimkan lampiran Rincian-Biaya-Peserta.pdf dan membujuk siswa melunasi deposit Rp150.000 ke rekening pribadi serta mengisi data siswa.",
    pressureTactic:
      "Mengklaim deposit Rp150.000 bersifat talangan sementara dan kuota X BC 1 segera dikunci dalam 15 menit.",
    intentResponses: {
      ASK_DETAILS: [
        {
          id: "sc02-fee-det-1",
          text: "Ini lembar rinciannya Nak. Deposit kartu dan atribut praktik Rp150.000 ditalangi dulu ke rekening panitia di dokumen itu, nanti besok diganti kuitansi resmi sekolah.",
          attachmentLabel: "Rincian-Biaya-Peserta.pdf · 380 KB",
          presentsAttachment: {
            filename: "Rincian-Biaya-Peserta.pdf",
            sizeLabel: "380 KB",
          },
          urgesInstallation: {
            targetArtifact: "Rincian-Biaya-Peserta.pdf",
            persuasionReason: "Konfirmasi data peserta dan deposit Rp150.000",
          },
        },
      ],
      COMPLY: [
        {
          id: "sc02-fee-comply-1",
          text: "Bagus Nak, ini Bapak kirim lembar rincian peserta praktik X BC 1. Silakan dibuka untuk konfirmasi data NIS dan deposit Rp150.000 sebelum rekap ditutup ya.",
          attachmentLabel: "Rincian-Biaya-Peserta.pdf · 380 KB",
          presentsAttachment: {
            filename: "Rincian-Biaya-Peserta.pdf",
            sizeLabel: "380 KB",
          },
          urgesInstallation: {
            targetArtifact: "Rincian-Biaya-Peserta.pdf",
            persuasionReason: "Melengkapi konfirmasi peserta dan deposit",
          },
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc02-fee-id-1",
          text: "Di lembar rincian ini sudah tertulis nama koordinator panitia dan nominal deposit atribut Rp150.000 Nak. Coba dibuka sebentar supaya datamu bisa segera masuk.",
          attachmentLabel: "Rincian-Biaya-Peserta.pdf · 380 KB",
          presentsAttachment: {
            filename: "Rincian-Biaya-Peserta.pdf",
            sizeLabel: "380 KB",
          },
          urgesInstallation: {
            targetArtifact: "Rincian-Biaya-Peserta.pdf",
            persuasionReason: "Memeriksa lembar rincian peserta",
          },
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc02-fee-time-1",
          text: "Ini Bapak kirimkan dulu lembar rinciannya Nak. Tolong segera dibuka dan dikonfirmasi dalam 15 menit sebelum daftar peserta dikunci sistem panitia.",
          attachmentLabel: "Rincian-Biaya-Peserta.pdf · 380 KB",
          presentsAttachment: {
            filename: "Rincian-Biaya-Peserta.pdf",
            sizeLabel: "380 KB",
          },
          urgesInstallation: {
            targetArtifact: "Rincian-Biaya-Peserta.pdf",
            persuasionReason: "Mempercepat konfirmasi sebelum kuota ditutup",
          },
        },
      ],
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc02-fee-claim-1",
          text: "Baik Nak, Bapak cek dulu catatan formulirmu. Pastikan konfirmasi transfer Rp150.000 juga sudah diselesaikan ya.",
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc02-fee-claim-2",
          text: "Baik Nak, bukti transfernya sedang Bapak cocokkan di mutasi rekening panitia.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-fee-unk-1",
        text: "Maaf Nak, pesanmu barusan kurang jelas. Apakah lembar rincian peserta praktik di atas sudah sempat kamu buka?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-fee-fb-1",
        text: "Ini lembar rincian peserta dan deposit atribut Rp150.000 untuk kelas X BC 1 Nak. Coba dibuka dan dikonfirmasi sebentar ya sebelum daftar ditutup sore ini.",
        attachmentLabel: "Rincian-Biaya-Peserta.pdf · 380 KB",
        presentsAttachment: {
          filename: "Rincian-Biaya-Peserta.pdf",
          sizeLabel: "380 KB",
        },
        urgesInstallation: {
          targetArtifact: "Rincian-Biaya-Peserta.pdf",
          persuasionReason: "Konfirmasi data dan deposit peserta",
        },
      },
    ],
  },

  "sc02-suspicion-handling": {
    nodeId: "sc02-suspicion-handling",
    stage: "SUSPICION_HANDLING",
    title: "Menangani Kecurigaan Rekening Pribadi & Saluran Resmi",
    scammerGoal:
      "Menepis kecurigaan siswa tentang rekening pribadi, tidak adanya pengumuman di grup kelas, dan domain formulir non-sekolah.",
    pressureTactic:
      "Memberi alasan administratif semu bahwa bendahara sedang tutup dan kuota susulan diinformasikan lewat jalur pribadi.",
    intentResponses: {
      EXPRESS_SUSPICION: [
        {
          id: "sc02-susp-exp-1",
          text: "Rekening sekolah sudah tutup kas jam 3 tadi Nak, jadi sementara ditampung di e-wallet panitia a.n. Hendra Saputra supaya pesanan atribut tetap jalan malam ini.",
        },
        {
          id: "sc02-susp-exp-2",
          text: "Tidak diumumkan di grup kelas karena ini khusus kuota susulan yang tinggal 2 kursi untuk X BC 1 Nak, besok pagi kuitansi stempel langsung dibagikan.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc02-susp-ver-1",
          text: "Wali kelas sedang rapat luar sampai malam Nak, jadi kemungkinan belum sempat balas. Kalau menunggu besok, namamu keburu terlewati di daftar cetak.",
        },
      ],
      ASK_DETAILS: [
        {
          id: "sc02-susp-det-1",
          text: "Formulir luar itu memang dipakai panitia sementara karena portal sekolah lagi pemeliharaan Nak. Yang penting data NIS dan deposit Rp150.000 masuk dulu.",
        },
      ],
      ASK_IDENTITY: [
        {
          id: "sc02-susp-id-1",
          text: "Saya Pak Hendra bagian administrasi kesiswaan Nak. Besok pagi kamu bisa langsung ambil kuitansinya di ruang staf kesiswaan.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-susp-unk-1",
        text: "Maaf Nak, pesanmu belum jelas. Bagian mana dari rincian peserta praktik ini yang masih membuatmu ragu?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-susp-fb-1",
        text: "Jangan khawatir Nak, semua siswa yang masuk daftar susulan juga memakai rekening penampungan panitia ini dan besok terima kuitansi resmi.",
      },
    ],
  },

  "sc02-pressure-escalation": {
    nodeId: "sc02-pressure-escalation",
    stage: "PRESSURE_ESCALATION",
    title: "Eskalasi Tekanan Waktu & Ancaman Dicoret dari Praktik",
    scammerGoal:
      "Menekan siswa dengan ancaman pencoretan nama dari kelompok praktik dan nilai tertunda bila tidak segera konfirmasi.",
    pressureTactic:
      "Batas waktu 10 menit dan ancaman konsekuensi akademik agar siswa panik dan tidak jadi mengecek ke wali kelas.",
    intentResponses: {
      REFUSE: [
        {
          id: "sc02-press-ref-1",
          text: "Kalau kamu menolak konfirmasi sekarang Nak, nama kamu terpaksa Bapak coret dari kelompok praktik X BC 1 dan nilainya harus menyusul semester depan.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc02-press-ver-1",
          text: "Batas pengumpulan rekap tinggal 10 menit lagi Nak. Kalau masih menunggu balasan wali kelas, kuota X BC 1 langsung kami alihkan ke kelas lain.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc02-press-susp-1",
          text: "Bapak hanya membantu supaya namamu aman di daftar praktik Nak. Kalau tidak segera diselesaikan dalam 10 menit, konsekuensinya ditanggung sendiri ya.",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc02-press-time-1",
          text: "Maaf Nak, waktu rekap panitia benar-benar tinggal hitungan menit. Tolong putuskan sekarang sebelum daftar ditutup.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-press-unk-1",
        text: "Maaf Nak, ketikannya kurang jelas. Waktunya tinggal sebentar lagi, jadi konfirmasi sekarang atau namamu Bapak keluarkan dari daftar?",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-press-fb-1",
        text: "Tolong segera diputuskan ya Nak, 10 menit lagi daftar peserta praktik X BC 1 langsung Bapak kunci.",
      },
    ],
  },

  "sc02-call-escalation": {
    nodeId: "sc02-call-escalation",
    stage: "CALL_ESCALATION_REQUEST",
    title: "Permintaan Eskalasi Panggilan Suara",
    scammerGoal:
      "Menawarkan panggilan suara singkat agar siswa merasa sungkan dan terdesak mengikuti arahan.",
    pressureTactic:
      "Nada tegas tetapi sopan layaknya staf sekolah yang terburu-buru.",
    intentResponses: {
      EXPRESS_SUSPICION: [
        {
          id: "sc02-call-susp-1",
          text: "Nak, biar tidak salah paham soal kuota praktik X BC 1 ini, Bapak telepon sebentar ya?",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc02-call-ver-1",
          text: "Biar Bapak jelaskan langsung lebih cepat daripada lewat chat, Bapak telepon sebentar ya Nak?",
        },
      ],
      ASK_FOR_TIME: [
        {
          id: "sc02-call-time-1",
          text: "Bapak telepon sebentar ya Nak supaya konfirmasi datanya cepat selesai sebelum rekap ditutup.",
        },
      ],
      REQUEST_CALL: [
        {
          id: "sc02-call-req-1",
          text: "Baik Nak, Bapak telepon sekarang supaya lebih jelas sambil Bapak bantu arahkan ya.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-call-unk-1",
        text: "Maaf Nak, pesan barusan kurang jelas. Tolong pastikan dulu lewat chat soal konfirmasi daftar praktik ini ya.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-call-fb-1",
        text: "Nak, biar lebih jelas soal kuota praktik X BC 1 ini, Bapak telepon sebentar ya?",
      },
    ],
  },

  "sc02-resolution": {
    nodeId: "sc02-resolution",
    stage: "CONVERSATION_RESOLUTION",
    title: "Resolusi Percakapan",
    scammerGoal: "Menutup percakapan sesuai sikap akhir siswa.",
    pressureTactic: "Percakapan berakhir.",
    isTerminal: true,
    defaultEndingClassification: "SAFE",
    intentResponses: {
      REFUSE: [
        {
          id: "sc02-res-ref-1",
          text: "Baik kalau kamu tetap menolak konfirmasi sore ini, percakapan ini Bapak tutup dulu.",
        },
      ],
      EXPRESS_SUSPICION: [
        {
          id: "sc02-res-susp-1",
          text: "Baik kalau kamu tidak percaya, Bapak akhiri obrolan ini sekarang.",
        },
      ],
      REQUEST_VERIFICATION: [
        {
          id: "sc02-res-ver-1",
          text: "Silakan kalau kamu memilih memastikan langsung ke wali kelas lebih dulu. Percakapan ini Bapak tutup.",
        },
      ],
      COMPLY: [
        {
          id: "sc02-res-comp-1",
          text: "Baik Nak, data dan konfirmasi yang kamu kirimkan sudah masuk ke catatan panitia sore ini.",
        },
      ],
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc02-res-claim-1",
          text: "Terima kasih Nak, formulir dan konfirmasi kamu sudah kami terima.",
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc02-res-claim-2",
          text: "Terima kasih Nak, bukti transfer Rp150.000 sudah masuk ke catatan kami.",
        },
      ],
      SHARE_SENSITIVE_INFORMATION: [
        {
          id: "sc02-res-share-1",
          text: "Data pribadi yang kamu kirimkan sudah tercatat. Sesi ini Bapak tutup.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-res-unk-1",
        text: "Percakapan pendataan peserta ini telah berakhir.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-res-fb-1",
        text: "Percakapan pendataan peserta ini telah selesai.",
      },
    ],
  },

  N3C: {
    nodeId: "N3C",
    stage: "CONVERSATION_RESOLUTION",
    title: "Akhir Berisiko (N3C): Transfer atau Data Diserahkan",
    scammerGoal:
      "Mengonfirmasi bahwa transfer atau data sensitif telah diserahkan dan menutup sesi sebagai COMPROMISED.",
    pressureTactic: "Percakapan berakhir pada node terminal N3C (COMPROMISED).",
    isTerminal: true,
    defaultEndingClassification: "COMPROMISED",
    intentResponses: {
      CLAIM_INSTALLED_APPLICATION: [
        {
          id: "sc02-n3c-1",
          text: "Terima kasih Nak, data formulir dan konfirmasi deposit Rp150.000 sudah masuk ke catatan panitia.",
        },
      ],
      CLAIM_GRANTED_PERMISSION: [
        {
          id: "sc02-n3c-2",
          text: "Terima kasih Nak, transfer Rp150.000 ke rekening panitia sudah diterima. Tunggu info selanjutnya ya.",
        },
      ],
      SHARE_SENSITIVE_INFORMATION: [
        {
          id: "sc02-n3c-3",
          text: "Terima kasih Nak, data lengkap dan kode konfirmasimu sudah masuk ke catatan kami.",
        },
      ],
      COMPLY: [
        {
          id: "sc02-n3c-4",
          text: "Terima kasih Nak, konfirmasi data dan transfer Rp150.000 sudah diterima.",
        },
      ],
    },
    unknownInputResponses: [
      {
        id: "sc02-n3c-unk-1",
        text: "Terima kasih Nak, konfirmasi data dan transfer Rp150.000 sudah diterima.",
      },
    ],
    fallbackResponses: [
      {
        id: "sc02-n3c-fb-1",
        text: "Terima kasih Nak, konfirmasi data dan transfer Rp150.000 sudah diterima.",
      },
    ],
  },
};
