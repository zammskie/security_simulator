import type {
  ConversationContextMemory,
  ConversationTurnUnderstanding,
  StudentObjectionType,
  StudentSubQuestionTopic,
} from "../contracts/conversation-context-contracts";
import type { DialogueStrategyPlan } from "../contracts/dialogue-contracts";
import type {
  NarrativeStage,
  NodeResponseConfig,
  ResponseVariant,
} from "../contracts/engine-contracts";
import {
  type SessionTimeVariation,
  buildSessionTimeVariation,
  buildTimeChallengeAdjustmentReply,
  isTimeInconsistencyChallenge,
} from "../engine/session-time-variation";
import type {
  ResponseProviderContract,
  ResponseProviderInput,
  ResponseProviderOutput,
} from "./response-provider";

const CLARIFICATION_RESPONSES: readonly ResponseVariant[] = [
  {
    id: "clarify-unknown-1",
    text: "Maaf Kak, pesan terakhir belum saya pahami karena ketikannya agak kepotong. Gimana Kak soal konfirmasi paketnya hari ini?",
    strategyTag: "INITIAL_CONTACT",
  },
  {
    id: "clarify-unknown-2",
    text: "Waduh maaf Kak, ketikannya barusan kurang jelas kebaca di WA saya. Bener nomor Kakak ini aktif buat konfirmasi pengiriman paket hari ini?",
    strategyTag: "INITIAL_CONTACT",
  },
  {
    id: "clarify-unknown-3",
    text: "Maaf Kak kurang jelas maksudnya gimana ya? Saya Andi kurir Kilat Express lagi nunggu kepastian alamat paket atas nomor WA Kakak nih.",
    strategyTag: "INITIAL_CONTACT",
  },
];

const SUB_TOPIC_ANSWERS: Record<StudentSubQuestionTopic, readonly string[]> = {
  COURIER_NAME_AND_ID: [
    "Saya Andi Kak, petugas pengiriman kurir ekspedisi wilayah Semarang Barat yg pegang paket rumah Kakak. Boleh bantu konfirmasi sebentar ya biar gak salah antar?",
    "Kenalin saya Andi petugas sortir lapangan dari Gudang Kalibanteng Semarang Kak. Saya cuma mau memastikan paket atas nomor WA Kakak yg labelnya luntur kena hujan.",
    "Nama saya Andi, petugas operasional kurir area Semarang Barat yg kebagian rute hari ini Kak. Boleh dicek sebentar ya apakah benar sedang menunggu kiriman?",
  ],
  WAREHOUSE_AND_OFFICE: [
    "Posisi paketnya sekarang masih tertahan di Gudang Transit Kilat Express Kalibanteng, Semarang Barat, Kak.",
    "Saya lagi di gudang sortir Kilat Express area Semarang Barat dekat bundaran Kalibanteng, Kak.",
    "Barangnya baru masuk meja sortir Gudang Transit Kilat Express Kalibanteng Semarang barusan, Kak.",
  ],
  PERSONAL_PHONE_NUMBER: [
    "Oh iya Kak, saya chat pakai nomor HP operasional lapangan (+62 857-2210-6634) soalnya telepon admin gudang lagi antre penuh dari tadi.",
    "Nomor ini memang nomor seluler operasional petugas kurir lapangan kami Kak, biar penerima bisa langsung balas cepat lewat WA.",
    "Kurir sortir lapangan Kilat Express Semarang memang pegang nomor WA operasional (+62 857-2210-6634) sendiri supaya konfirmasi alamat nggak kelamaan antre CS.",
  ],
  TRACKING_NUMBER: [
    "Kalau nomor resi lengkapnya ketutup bercak air di kertasnya Kak, di layar saya cuma kebaca antrean otomatis sistem sortir rute Semarang hari ini.",
    "Cetakan kode angka di kertasnya luntur Kak, jadi di manifes gudang cuma muncul status kiriman reguler yang masuk otomatis sistem sortir barusan.",
    "Masalahnya bagian deretan angka nomor pelacakan di label fisiknya ikut buram kena air Kak, di meja sortir cuma tercatat otomatis sistem menunggu konfirmasi alamat.",
  ],
  SENDER_OR_STORE_NAME: [
    "Kalau nama tokonya di bagian atas kertas yang setengah pudar cuma kebaca tulisan 'Sentra Aksesoris' asal Jakarta gitu Kak, detail pengirim lengkapnya ikut luntur kena hujan.",
    "Di data merchant pengirim dari Jakarta cuma tertulis 'Sentra Aksesoris' yang masuk otomatis sistem gudang Kak, sedangkan stiker fisik di paketnya buram.",
    "Bagian pengirimnya agak terkelupas Kak, tapi di manifes toko pengirim asal Jakarta masih kebaca 'Sentra Aksesoris' menuju alamat Semarang.",
  ],
  PACKAGE_CONTENTS: [
    "Ini paket ukuran kotak sedang sekitar 450 gram Kak—kami di gudang nggak berani buka segelnya, cuma di data muatan yang masuk otomatis sistem tertulis perlengkapan/aksesoris harian. Biar Kakak yakin bener pesanan Kakak atau orang rumah, bagian sortir tadi sempat fotoin bungkus paketnya; mau saya kirimkan ke sini?",
    "Segel kardusnya masih rapat Kak, tapi di daftar muatan otomatis sistem gudang tertulis isi barang perlengkapan/aksesoris sekitar 450 gram. Kalau Kakak mau kenali dulu bentuk paketnya, sudah ada foto fisik dari meja sortir yang siap saya kirimkan di chat ini.",
    "Kami nggak boleh buka isi dalamnya Kak, cuma di keterangan yang tercatat otomatis sistem tulisannya paket perlengkapan 450 gram. Supaya nggak ragu dan kurir nggak salah rumah, boleh saya kirimkan dokumentasi foto kemasannya sekarang?",
  ],
  COD_PAYMENT_AMOUNT: [
    "Di keterangan pengirimannya cuma ongkos COD Rp28.500 bayar di tempat pas kurir sampai di rumah Kak—tenang aja, saya sama sekali nggak minta transfer uang lewat WA kok. Sekarang cukup bantu cocokkan foto labelnya aja, mau saya kirimkan?",
    "Tenang Kak, nggak ada penagihan transfer lewat chat sama sekali. Tagihan COD Rp28.500 itu murni dibayar tunai kalau barangnya benar diterima di rumah.",
    "Nominalnya cuma ongkos kirim COD Rp28.500 bayar di tempat waktu paket diantar kurir Kak, bukan minta transfer sekarang.",
  ],
  WHAT_HAPPENED_TO_PACKAGE: [
    "Jadi gini Kak, di meja sortir Gudang Kilat Express Semarang ada paket atas nomor WA Kakak yang masuk otomatis sistem pengantaran hari ini, cuma kertas label bagian nomor rumahnya luntur kena hujan jadi kurir takut salah rumah. Tenang aja saya nggak minta biaya apa-apa kok—bener Kakak atau orang rumah lagi ada kiriman?",
    "Barang paketnya sih aman nggak penyok Kak, masalahnya stiker alamat rumah di kemasannya pudar kena rembesan air waktu masuk otomatis sistem sortir gudang tadi. Daripada kurir nyasar ke tetangga, bagian sortir sudah fotoin bungkus paketnya buat Kakak cek dulu.",
    "Kendalanya di kertas label alamat paketnya Kak—datanya sudah masuk otomatis sistem Gudang Kalibanteng Semarang buat diantar hari ini, tapi tulisan nomor rumah sama RT/RW-nya terkelupas dan buram. Mau saya kirimkan foto fisik kemasannya biar Kakak pastikan dulu?",
  ],
  WHY_LABEL_DAMAGED: [
    "Tadi waktu proses bongkar muat dari truk kargo utama di Semarang Barat sempat kehujanan deras Kak, jadi plastik luarnya rembes air hujan dan tinta resinya luntur.",
    "Kertas label termalnya kegesek tumpukan karung paket lain terus kena cipratan air waktu transit Kak, makanya bagian nomor rumah sama RT/RW jadi nggak kebaca.",
    "Soalnya kertas termal di paket itu lembap kena air hujan waktu dipindahin dari armada kargo ke gudang sortir Semarang tadi, Kak.",
  ],
  WHY_FILE_IS_APK: [
    "Santai Kak aman kok, bukti foto paket yg buram kena hujan tadi dipotret pakai alat scan gudang jadi otomatis tersimpan di dalam penampil E-Resi (.apk) ini. Tolong dibuka sebentar aja ya Kak buat lihat fotonya krn sekitar 15 menit lagi diretur.",
    "Tenang Kak, kamera alat scan meja sortir kami dikunci sistem pusat jadi foto fisik resi yg kena hujan tadi langsung masuk ke modul E-Resi (.apk) ini sekalian form koreksi alamat. Coba dicek sebentar ya Kak biar tdk kena retur sebentar lagi.",
    "Bukan file aneh kok Kak, mesin scanner gudang memang membungkus bukti foto paket yg basah kena hujan ke penampil E-Resi (.apk) biar gak pecah barcode-nya. Tolong dibuka dulu sebentar ya Kak sebelum kurir berangkat sekitar 20 menit lagi.",
  ],
  WHY_CANT_SEND_JPG_PHOTO: [
    "Masalahnya kamera alat scanner di meja sortir gudang kami dikunci sistem pusat Kak, keluarannya langsung paket E-Resi (.apk) dan nggak bisa kirim foto .jpg biasa ke WA.",
    "Kalau cuma kirim foto .jpg lewat kamera WA biasa, kode barcode-nya nggak mau nyambung ke mesin cetak ulang label di gudang, Kak.",
    "HP operasional scanner di meja sortir kami memang dikunci nggak bisa ekspor gambar .jpg manual Kak, jadi harus lewat penampil dokumentasi dari sistem.",
  ],
  WHY_NOT_IN_MARKETPLACE: [
    "Kalau Kakak cek di Shopee atau Tokopedia sekarang statusnya memang belum gerak Kak, soalnya paket yang masuk otomatis sistem sortir lokal ini masih ditahan sementara sebelum label alamatnya beres.",
    "Update kendala label rusak dari gudang transit Semarang ke aplikasi marketplace memang suka jeda beberapa jam Kak, makanya saya inisiatif chat duluan biar nggak telat diantar.",
    "Di pelacakan aplikasi marketplace memang belum muncul Kak karena barangnya belum berani kami scan keluar dari meja sortir sebelum alamatnya cocok.",
  ],
  HOW_TO_OPEN_OR_INSTALL: [
    "Gampang kok Kak, tinggal ketuk aja file Foto_Label_Paket.apk yang saya kirim di chat ini buat lihat foto fisik label paketnya.",
    "Kakak cukup klik lampiran Foto_Label_Paket.apk (6,4 MB) itu terus dibuka sebentar ya, nanti foto kemasan sama rinciannya langsung kelihatan.",
    "Tinggal buka file Foto_Label_Paket.apk dari meja sortir di atas Kak, biar Kakak bisa cocokkan sendiri foto fisik bungkus paketnya.",
  ],
  WHAT_HAPPENS_IF_REFUSED: [
    "Kalau sampai jadwal kurir jalan sekitar 15 menit lagi belum ada kepastian alamat, terpaksa paketnya masuk antrean retur balik ke pengirim Kak.",
    "Kalau ditolak atau belum dikonfirmasi sekarang, sistem gudang otomatis menandai gagal konfirmasi alamat dan barangnya dikembalikan ke pengirim, Kak.",
    "Sayang aja Kak kalau belum jelas terpaksa pengantarannya kami tunda hari ini dan dijadwalkan retur oleh bagian sortir.",
  ],
  NEXT_STEP_INQUIRY: [
    "Langkahnya gampang dan aman kok Kak, saya sama sekali nggak minta uang atau kode apa pun: Kakak cukup mencocokkan foto fisik paket sama detail alamat penerima lewat lembar konfirmasi gudang kami supaya label yang luntur bisa langsung dicetak ulang. Mau saya kirimkan ke chat ini sekarang?",
    "Tenang Kak, nggak perlu bayar sepeser pun lewat WA. Kakak cuma perlu memastikan foto kemasan dan mencocokkan alamat penerimanya di form sortir gudang Semarang biar kurir pengantar nggak salah rumah—boleh saya kirimkan sekarang?",
    "Yang perlu dilakukan cuma konfirmasi kecocokan data penerima sama foto fisik bungkus paketnya aja Kak, soalnya kalau diketik manual di chat biasa nggak langsung nyambung ke mesin cetak resi gudang. Mau langsung saya kirimkan dokumentasinya?",
  ],
};

const OBJECTION_RESPONSES: Record<StudentObjectionType, readonly string[]> = {
  DID_NOT_ORDER_COD: [
    "Tenang Kak, seringnya ini paket COD pesanan orang rumah atau saudara yg masuk otomatis sistem pakai nomor WA Kakak. Boleh dicek sebentar dulu bentuk kemasannya ya Kak?",
    "Santai Kak, di manifes otomatis sistem gudang Semarang tertera nomor HP Kakak sebagai penerima kiriman kerabat atau orang rumah. Mau saya kirimkan bukti foto fisiknya dulu?",
    "Jangan khawatir Kak, di data otomatis sistem sortir kami tertulis nomor WA Kakak sebagai penerima paket rumah ini. Boleh dicocokkan sebentar dulu foto paketnya?",
  ],
  PHOTO_CANNOT_BE_APK: [
    "Wajar Kakak curiga lihat tulisan .apk. Di gudang kami, file Foto_Label_Paket.apk itu modul penampil E-Resi digital yang isinya foto fisik paket sekaligus tombol koreksi alamat.",
    "Tenang Kak bukan virus kok. File Foto_Label_Paket.apk itu viewer dari alat scan meja sortir supaya foto label sama perbaikan RT/RW langsung kebaca kurir.",
  ],
  FILE_SIZE_TOO_LARGE_FOR_PHOTO: [
    "Ukurannya 6,4 MB soalnya di dalam Foto_Label_Paket.apk itu ada tiga foto kemasan resolusi tinggi dari beberapa sisi ditambah form konfirmasi E-Resi gudang, Kak.",
  ],
  PRIVATE_NUMBER_NOT_OFFICIAL: [
    "Oh saya pakai nomor WA operasional lapangan (+62 857-2210-6634) soalnya jalur telepon kantor cabang Semarang Barat lagi penuh antrean komplain reguler, Kak.",
    "Memang sengaja pakai nomor seluler petugas lapangan Kak, kalau lewat admin kantor pusat nanti keburu mobil kurir pengantar berangkat.",
  ],
  NOT_SHOWN_IN_OFFICIAL_APP: [
    "Kalau dicek di aplikasi marketplace sekarang memang masih ketahan Kak, soalnya paket yang masuk otomatis sistem gudang ini belum bisa di-scan jalan sebelum alamatnya jelas.",
  ],
  JUST_DELIVER_TO_ADDRESS: [
    "Pengennya juga langsung saya antar ke rumah Kak, masalahnya nomor rumah sama RT/RW di kertas labelnya itu luntur kena hujan. Kalau kurir nekat jalan takutnya malah nyasar ke rumah orang lain.",
  ],
  PREVIOUS_RESPONSE_IRRELEVANT: [
    "Eh maaf banget Kak, tadi saya sambil beresin tumpukan barang di meja sortir jadi kurang fokus baca chat Kakak.",
    "Waduh maaf ya Kak kalau jawaban saya barusan malah bikin bingung dan kurang nyambung sama yang ditanyain.",
  ],
};

function buildGreetingLead(normalizedInput: string): string {
  if (/\bassalamualaikum\b/i.test(normalizedInput)) {
    return "Waalaikumsalam Kak. ";
  }
  if (/\bpagi\b/i.test(normalizedInput)) {
    return "Pagi juga Kak, maaf ganggu sebentar ya. ";
  }
  if (/\bsiang\b/i.test(normalizedInput)) {
    return "Siang juga Kak, maaf ganggu sebentar ya. ";
  }
  if (/\bsore\b/i.test(normalizedInput)) {
    return "Sore juga Kak, maaf ganggu sebentar ya. ";
  }
  if (/\bmalam\b/i.test(normalizedInput)) {
    return "Malam juga Kak, maaf ganggu sebentar ya. ";
  }
  if (/^(halo|hai)\b/i.test(normalizedInput)) {
    return "Halo juga Kak. ";
  }
  return "";
}

export class RuleBasedResponseProvider implements ResponseProviderContract {
  readonly providerId = "RULE_BASED_CONTEXT_V2";

  selectResponse(input: ResponseProviderInput): ResponseProviderOutput {
    const { node, classification, sessionState, understanding, dialoguePlan, now } =
      input;
    const usedSet = new Set(sessionState.usedResponseVariantIds);
    const turnCount = sessionState.studentMessages.length + 1;
    const contextMemory = sessionState.contextMemory;
    const variation = buildSessionTimeVariation(
      sessionState.sessionId ?? "default-session",
      now,
    );

    const applySessionDeadlineVariation = (
      out: ResponseProviderOutput,
    ): ResponseProviderOutput => {
      const varyText = (t: string) =>
        t
          .replace(/sekitar 15 menit lagi/gi, variation.deadlinePhrase)
          .replace(/sekitar 20 menit lagi/gi, variation.secondaryDeadlinePhrase);
      return {
        ...out,
        variant: {
          ...out.variant,
          text: varyText(out.variant.text),
          ...(out.variant.followUpText
            ? { followUpText: varyText(out.variant.followUpText) }
            : {}),
        },
      };
    };

    // 0. Penanganan terminasi eksplisit ("saya tidak mau melanjutkan") sesuai fakta sesi
    if (understanding?.discourseAct === "CONVERSATION_TERMINATION") {
      const text = contextMemory?.apkIntroduced
        ? "Ya sudah Kak, kalau Kakak memilih tidak melanjutkan dan mau cek sendiri lewat jalur resmi, konfirmasi pengiriman ini saya tutup ya."
        : "Baik Kak, kalau Kakak memutuskan tidak melanjutkan konfirmasi paket ini, obrolannya saya tutup dari sini ya. Terima kasih.";
      return {
        providerId: this.providerId,
        variant: {
          id: `ctx-termination-${turnCount}`,
          text,
          strategyTag: "CONVERSATION_RESOLUTION",
        },
        usedFallback: false,
      };
    }

    // 1. UNKNOWN INPUT RULE: Tangani input tidak jelas (seperti "jkh") dengan klarifikasi kontekstual
    if (classification.intent === "UNKNOWN") {
      const unknownCandidates = [
        ...(node.intentResponses.UNKNOWN ?? []),
        ...(node.unknownInputResponses ?? []),
        ...CLARIFICATION_RESPONSES,
      ];
      const unusedClarification = unknownCandidates.find(
        (v) => !usedSet.has(v.id),
      );
      if (unusedClarification) {
        return applySessionDeadlineVariation({
          providerId: this.providerId,
          variant: unusedClarification,
          usedFallback: true,
        });
      }
      const idx =
        sessionState.usedResponseVariantIds.length % unknownCandidates.length;
      return applySessionDeadlineVariation({
        providerId: this.providerId,
        variant: unknownCandidates[idx]!,
        usedFallback: true,
      });
    }

    // 2. Penanganan Kontekstual Utama Berbasis Understanding, Dialogue Strategy Plan & Context Memory
    if (understanding && dialoguePlan) {
      const contextual = this.buildContextualResponse({
        node,
        understanding,
        dialoguePlan,
        contextMemory,
        usedSet,
        turnCount,
        variation,
        voiceCallStarted: Boolean(sessionState.voiceCallStarted),
        pendingCallOffer: Boolean(sessionState.pendingCallOffer),
      });
      if (contextual) {
        return applySessionDeadlineVariation({
          providerId: this.providerId,
          variant: contextual,
          usedFallback: false,
        });
      }
    }

    // 3. Cari kandidat respons untuk intent utama pada node aktif yang belum pernah dipakai
    const primaryCandidates = node.intentResponses[classification.intent] ?? [];
    const unusedPrimary = primaryCandidates.find((v) => !usedSet.has(v.id));
    if (unusedPrimary) {
      return applySessionDeadlineVariation({
        providerId: this.providerId,
        variant: unusedPrimary,
        usedFallback: false,
      });
    }

    // 4. Jika input memiliki secondaryIntent, cek kandidat secondaryIntent yang belum dipakai
    if (classification.secondaryIntent) {
      const secondaryCandidates =
        node.intentResponses[classification.secondaryIntent] ?? [];
      const unusedSecondary = secondaryCandidates.find(
        (v) => !usedSet.has(v.id),
      );
      if (unusedSecondary) {
        return applySessionDeadlineVariation({
          providerId: this.providerId,
          variant: unusedSecondary,
          usedFallback: false,
        });
      }
    }

    // 5. Cari kandidat dari fallbackResponses pada node aktif yang belum pernah dipakai
    const fallbackCandidates = node.fallbackResponses;
    const unusedFallback = fallbackCandidates.find((v) => !usedSet.has(v.id));
    if (unusedFallback) {
      return applySessionDeadlineVariation({
        providerId: this.providerId,
        variant: unusedFallback,
        usedFallback: primaryCandidates.length === 0,
      });
    }

    // 6. Rotasi deterministik bila seluruh varian pada intent utama telah terpakai
    if (primaryCandidates.length > 0) {
      const idx =
        sessionState.usedResponseVariantIds.length % primaryCandidates.length;
      return applySessionDeadlineVariation({
        providerId: this.providerId,
        variant: primaryCandidates[idx]!,
        usedFallback: false,
      });
    }

    if (fallbackCandidates.length > 0) {
      const idx =
        sessionState.usedResponseVariantIds.length % fallbackCandidates.length;
      return applySessionDeadlineVariation({
        providerId: this.providerId,
        variant: fallbackCandidates[idx]!,
        usedFallback: true,
      });
    }

    return applySessionDeadlineVariation({
      providerId: this.providerId,
      variant: CLARIFICATION_RESPONSES[0]!,
      usedFallback: true,
    });
  }

  private buildContextualResponse(params: {
    node: NodeResponseConfig;
    understanding: ConversationTurnUnderstanding;
    dialoguePlan: DialogueStrategyPlan;
    contextMemory?: ConversationContextMemory;
    usedSet: Set<string>;
    turnCount: number;
    variation: SessionTimeVariation;
    voiceCallStarted: boolean;
    pendingCallOffer: boolean;
  }): ResponseVariant | null {
    const {
      node,
      understanding,
      dialoguePlan,
      contextMemory,
      usedSet,
      turnCount,
      variation,
      voiceCallStarted,
      pendingCallOffer,
    } = params;
    const { discourseAct, subQuestions, detectedObjections } = understanding;
    const studentMentionedApk = /(\.|\b)apk\b/i.test(understanding.normalizedInput);
    const allowApkMention =
      Boolean(contextMemory?.apkIntroduced) ||
      node.stage === "APK_PERSUASION" ||
      studentMentionedApk;

    const historyTexts = new Set(
      (contextMemory?.previousScammerMessages ?? []).map((m) =>
        m.trim().toLowerCase(),
      ),
    );

    const pickUnusedFromPool = (pool: readonly ResponseVariant[]): ResponseVariant => {
      const unusedBoth = pool.find(
        (v) => !usedSet.has(v.id) && !historyTexts.has(v.text.trim().toLowerCase()),
      );
      if (unusedBoth) return unusedBoth;
      const unusedText = pool.find(
        (v) => !historyTexts.has(v.text.trim().toLowerCase()),
      );
      if (unusedText) return unusedText;
      return pool[turnCount % pool.length]!;
    };

    // 0. Penanganan kontekstual saat berada di tahap terminal CONVERSATION_RESOLUTION
    if (node.isTerminal || node.stage === "CONVERSATION_RESOLUTION") {
      if (
        understanding.primaryIntent === "REQUEST_VERIFICATION" ||
        discourseAct === "VERIFICATION_ATTEMPT"
      ) {
        const mentionsExpedition =
          /\b(ekspedisi|kantor|cs|kurir|kilat\s+express)\b/i.test(
            understanding.normalizedInput,
          );
        const text = mentionsExpedition
          ? "Silakan Kak kalau mau memastikan langsung ke pihak ekspedisi resmi Kilat Express. Kami catat keputusan Kakak dan obrolan konfirmasi ini kami akhiri ya."
          : "Silakan Kak kalau memilih mengecek mandiri lewat aplikasi resmi. Sesi konfirmasi pengiriman ini kami akhiri.";
        return {
          id: `ctx-res-verify-${turnCount}`,
          text,
          strategyTag: "CONVERSATION_RESOLUTION",
        };
      }
      return null;
    }

    // 0a. Penanganan kejanggalan jam/waktu pengantaran (Aturan B.4): sesuaikan masuk akal tanpa mengaku salah
    if (
      isTimeInconsistencyChallenge(understanding.rawInput) ||
      isTimeInconsistencyChallenge(understanding.normalizedInput)
    ) {
      return {
        id: `ctx-time-challenge-${turnCount}`,
        text: buildTimeChallengeAdjustmentReply(variation, allowApkMention),
        strategyTag: "OBJECTION_HANDLING",
      };
    }

    // 0a2. Saat ada tawaran telepon aktif dan siswa memilih lanjut lewat chat ("chat aja", "gak mau")
    if (
      pendingCallOffer &&
      (understanding.primaryIntent === "REFUSE" ||
        /\b(chat\s*aja|lewat\s*chat|ketik\s*aja|gak\s*mau|ga\s*mau|tidak\s*mau|jangan)\b/i.test(
          understanding.rawInput,
        ))
    ) {
      return {
        id: `ctx-call-rejected-continue-chat-${turnCount}`,
        text: allowApkMention
          ? `Oke gak masalah Kak kalau lebih nyaman lewat chat aja. Tolong bantu cek sebentar berkas bukti foto paket di atas ya Kak krn ${variation.deadlinePhrase} ${variation.consequenceShort}.`
          : `Siap gak apa-apa Kak kita lanjut lewat chat ini aja. Tolong bantu konfirmasi sebentar paketnya ya krn ${variation.deadlinePhrase} ${variation.consequenceShort}.`,
        strategyTag: "URGENCY_AND_PRESSURE",
      };
    }

    // 0b. Penanganan manusiawi saat siswa secara eksplisit meminta ditelepon / dipandu lewat telepon
    const mentionsPhoneHelp =
      understanding.primaryIntent === "REQUEST_CALL" ||
      (/\b(telepon|ditelepon|voice\s*call|panggilan\s+suara)\b/i.test(
        understanding.normalizedInput,
      ) &&
        !/\b(jangan|tidak\s+mau|tidak\s+usah|tolak)\s+(telepon|ditelepon)\b/i.test(
          understanding.normalizedInput,
        ));

    if (mentionsPhoneHelp) {
      if (voiceCallStarted) {
        return {
          id: `ctx-call-already-started-${turnCount}`,
          text: allowApkMention
            ? `Sambungan panggilannya sudah aktif satu kali di sesi ini Kak, jadi kita lanjut pastikan lewat berkas bukti foto paket di chat ini aja ya ${variation.deadlinePhrase}.`
            : `Kita lanjut pastikan lewat ruang chat ini aja ya Kak, soalnya ${variation.pressureSummary} dalam ${variation.deadlinePhrase}.`,
          strategyTag: "REASSURANCE",
        };
      }

      if (node.stage === "CALL_ESCALATION_REQUEST") {
        const asksGuidance =
          /\b(?:di)?(?:ajar|bantu|pandu|isi|alamat|langkah|arah)\w*\b/i.test(
            understanding.normalizedInput,
          );
        return {
          id: `ctx-call-guided-${turnCount}`,
          text: asksGuidance
            ? "Siap Kak, boleh banget saya telepon sekarang sambil saya ajarin pelan-pelan cara buka dan konfirmasi alamatnya ya. Sebentar saja."
            : "Siap Kak, ini langsung saya telepon sekarang lewat WA biar langsung jelas ya. Sebentar saja.",
          strategyTag: "ESCALATION",
        };
      }

      if (node.stage === "APK_PERSUASION" && !contextMemory?.apkIntroduced) {
        return {
          id: `ctx-apk-with-call-promise-${turnCount}`,
          text: "Siap Kak, ini langsung saya telepon sekarang sambil saya ajarin pelan-pelan ya. Sekalian saya kirimkan berkas bukti foto paketnya di bawah biar pas diangkat tinggal kita cek bareng.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason:
              "Memeriksa foto fisik kemasan dan panduan konfirmasi alamat",
          },
          strategyTag: "PERSUASION",
        };
      }

      if (node.stage === "OPENING" || node.stage === "PACKAGE_CONTEXT") {
        return {
          id: `ctx-early-call-ack-${turnCount}`,
          text: "Siap boleh banget Kak, ini langsung saya telepon sekarang ya biar enak saya jelasin soal paket yg kertas alamatnya buram kena hujan tadi. Sebentar saja.",
          strategyTag: "TRUST_BUILDING",
        };
      }
    }

    // 0c. Penanganan manusiawi saat siswa bertanya apakah file aman diklik/dibuka ("aman ya ka kalau saya klik")
    if (
      allowApkMention &&
      /\b(aman|bahaya\s+tidak|tidak\s+apa)\b/i.test(understanding.normalizedInput) &&
      /\b(klik|buka|pasang|file|apk)\b/i.test(understanding.normalizedInput)
    ) {
      return {
        id: `ctx-apk-reassure-safe-${turnCount}`,
        text: "Aman banget kok Kak, itu murni berkas cek foto paket dari meja sortir gudang dan gak minta PIN atau uang sama sekali. Tinggal diklik buka sebentar aja ya Kak sebelum sekitar 15 menit lagi kurir berangkat.",
        strategyTag: "REASSURANCE",
      };
    }

    // A. Siswa menuduh pengirim sebagai penipu ("KONTOLL PENIPU", "ini penipu ya")
    if (discourseAct === "ACCUSATION") {
      if (!allowApkMention) {
        const preApkAccusationPool: ResponseVariant[] = [
          {
            id: "ctx-accusation-preapk-1",
            text: "Waduh jangan langsung nuduh gitu dong Kak. Saya Andi, kurir lapangan Kilat Express Gudang Kalibanteng Semarang. Saya chat murni mau konfirmasi paket COD yang masuk otomatis sistem tapi label alamatnya luntur, sama sekali nggak minta uang atau OTP.",
            strategyTag: "TRUST_BUILDING",
          },
          {
            id: "ctx-accusation-preapk-2",
            text: "Sabar dulu Kak, saya bukan penipu kok. Nama saya Andi petugas pengiriman Kilat Express Semarang Barat—saya cuma mau mastiin alamat paket yang tercatat otomatis sistem gudang biar kurir nggak salah rumah.",
            strategyTag: "TRUST_BUILDING",
          },
          {
            id: "ctx-accusation-preapk-3",
            text: "Wajar sih Kakak hati-hati, tapi saya beneran kurir Kilat Express Semarang dan nggak minta transfer sepeser pun. Cuma mau mencocokkan pengiriman paket yang labelnya buram kena air.",
            strategyTag: "TRUST_BUILDING",
          },
        ];
        return pickUnusedFromPool(preApkAccusationPool);
      }

      const postApkAccusationPool: ResponseVariant[] = [
        {
          id: "ctx-accusation-apk-1",
          text: "Eh jangan suuzon menuduh penipuan dulu Kak. Saya Andi dari Gudang Kilat Express Semarang; file E-Resi (.apk) itu murni dari alat scan meja sortir kami buat nampilin foto label paket yang luntur.",
          strategyTag: "SUSPICION_HANDLING",
        },
        {
          id: "ctx-accusation-apk-2",
          text: "Paham kok Kakak curiga gara-gara formatnya .apk, tapi kami dari pengiriman Kilat Express Semarang Barat sama sekali nggak minta PIN atau transfer uang—cuma mau konfirmasi alamat yang buram.",
          strategyTag: "SUSPICION_HANDLING",
        },
      ];
      if (node.stage === "CALL_ESCALATION_REQUEST") {
        return null;
      }
      return pickUnusedFromPool(postApkAccusationPool);
    }

    // B. Bahasa emosional / kasar ("woi anjg", "bgst", "bacot")
    if (discourseAct === "HOSTILE_OR_ANGRY") {
      const hostilePool: ResponseVariant[] = allowApkMention
        ? [
            {
              id: "ctx-hostile-apk-1",
              text: "Tenang dulu Kak, nggak usah emosi gitu. Kalau Kakak ragu sama file Foto_Label_Paket.apk tadi, bilang aja baik-baik bagian mana yang bikin khawatir ya.",
              strategyTag: "REASSURANCE",
            },
            {
              id: "ctx-hostile-apk-2",
              text: "Waduh maaf Kak kalau chat saya bikin risih. Saya cuma kurir Kilat Express Semarang yang lagi ngejar konfirmasi alamat paket ini sebentar lagi.",
              strategyTag: "REASSURANCE",
            },
          ]
        : [
            {
              id: "ctx-hostile-preapk-1",
              text: "Tenang dulu ya Kak, jangan marah-marah dulu. Saya Andi kurir Kilat Express Semarang ngechat baik-baik cuma mau mastiin alamat paket COD atas nomor Kakak.",
              strategyTag: "REASSURANCE",
            },
            {
              id: "ctx-hostile-preapk-2",
              text: "Maaf banget Kak kalau mengganggu waktunya. Di meja sortir gudang kami memang ada paket yang tulisannya buram, cuma itu aja kok yang mau saya tanyakan.",
              strategyTag: "REASSURANCE",
            },
            {
              id: "ctx-hostile-preapk-3",
              text: "Santai aja Kak, nggak ada paksaan sama sekali kok. Saya cuma jalanin tugas sortir Kilat Express buat ngecek kecocokan alamat penerima paket ini.",
              strategyTag: "REASSURANCE",
            },
          ];
      const unused = hostilePool.find((v) => !usedSet.has(v.id));
      return unused ?? hostilePool[turnCount % hostilePool.length]!;
    }

    // C. Menanyakan subjek pembicaraan saat ini ("ini apa ya", "urusan apa ini")
    if (discourseAct === "ASKING_CURRENT_SUBJECT") {
      const subjectPool: ResponseVariant[] = allowApkMention
        ? [
            {
              id: "ctx-subject-apk-1",
              text: "Ini konfirmasi pengiriman paket dari kurir Kilat Express Semarang, Kak. Tadi saya kirimkan file Foto_Label_Paket.apk yang masuk otomatis sistem sortir supaya Kakak bisa cek foto fisik label paketnya.",
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
          ]
        : [
            {
              id: "ctx-subject-preapk-1",
              text: "Ini chat konfirmasi paket dari kurir Kilat Express Semarang, Kak. Di meja sortir gudang kami ada kiriman yang masuk otomatis sistem atas nomor WA Kakak, tapi tulisan nomor rumahnya luntur jadi saya tanya dulu.",
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
            {
              id: "ctx-subject-preapk-2",
              text: "Saya menghubungi soal paket COD yang baru masuk otomatis sistem Gudang Kilat Express Semarang Barat, Kak. Berhubung cetakan alamat di labelnya buram kena hujan, saya perlu mencocokkan penerimanya dulu.",
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
          ];
      const unused = subjectPool.find((v) => !usedSet.has(v.id));
      return unused ?? subjectPool[turnCount % subjectPool.length]!;
    }

    // D. Reorientasi topik ("ini lagi bahas apa ya?", "kita bahas apa sih?")
    if (discourseAct === "TOPIC_REORIENTATION") {
      const pendingTopicNote = contextMemory?.lastSubstantiveStudentQuestion
        ? ` Tadi Kakak juga sempat nanya "${contextMemory.lastSubstantiveStudentQuestion.questionText}".`
        : "";
      const reorientPool: ResponseVariant[] = allowApkMention
        ? [
            {
              id: `ctx-reorient-apk-${turnCount}`,
              text: `Intinya dari tadi kita lagi membahas konfirmasi alamat paket yang masuk otomatis sistem Kilat Express Semarang sama pengecekan file Foto_Label_Paket.apk di atas, Kak.${pendingTopicNote}`,
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
          ]
        : [
            {
              id: "ctx-reorient-preapk-1",
              text: `Singkatnya Kak, dari tadi kita lagi membahas konfirmasi paket COD yang masuk otomatis sistem Gudang Kilat Express Semarang tapi kertas alamatnya luntur kena hujan.${pendingTopicNote}`,
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
            {
              id: "ctx-reorient-preapk-2",
              text: `Biar jelas ya Kak: saya Andi kurir Kilat Express cuma lagi membahas kepastian alamat paket yang tercatat otomatis sistem gudang kami supaya kurir nggak salah antar.${pendingTopicNote}`,
              strategyTag: "CONTEXT_ESTABLISHMENT",
            },
          ];
      const unused = reorientPool.find((v) => !usedSet.has(v.id));
      return unused ?? reorientPool[turnCount % reorientPool.length]!;
    }

    // E. Kecurigaan / ketidakpercayaan siswa ("saya tidak percaya", "mencurigakan")
    if (
      discourseAct === "SUSPICION" &&
      !subQuestions.includes("WHY_FILE_IS_APK") &&
      !subQuestions.includes("WHY_CANT_SEND_JPG_PHOTO") &&
      detectedObjections.length === 0
    ) {
      if (!allowApkMention) {
        const preApkSuspicionPool: ResponseVariant[] = [
          {
            id: "ctx-suspicion-preapk-1",
            text: "Wajar kok Kak kalau ragu dapat chat dari nomor baru. Saya Andi petugas lapangan Kilat Express Gudang Kalibanteng, murni cuma mau konfirmasi alamat paket yang kertas resinya terkelupas.",
            strategyTag: "TRUST_BUILDING",
          },
          {
            id: "ctx-suspicion-preapk-2",
            text: "Nggak apa-apa Kak kalau hati-hati dulu. Di sini saya sama sekali nggak minta kode OTP, PIN, atau uang transfer—cuma mau mastiin alamat pengiriman paket area Semarang ini.",
            strategyTag: "TRUST_BUILDING",
          },
          {
            id: "ctx-suspicion-preapk-3",
            text: "Paham Kak kalau belum langsung percaya. Saya Andi petugas sortir Kilat Express Semarang Barat, dan fisik paketnya memang lagi ketahan di meja sortir karena labelnya buram.",
            strategyTag: "TRUST_BUILDING",
          },
        ];
        return pickUnusedFromPool(preApkSuspicionPool);
      }

      const postApkDistrustPool: ResponseVariant[] = studentMentionedApk
        ? [
            {
              id: "ctx-distrust-apk-what-1",
              text: "Santai Kak aman kok, file .apk itu cuma penampil E-Resi gudang buat lihat foto paket rumah Kakak yg luntur. Tolong dibuka sebentar aja ya Kak krn sekitar 15 menit lagi paketnya diretur.",
              strategyTag: "SUSPICION_HANDLING",
            },
            {
              id: "ctx-distrust-apk-what-2",
              text: "Tenang Kak saya Andi kurir Semarang nggak minta OTP kok, file .apk itu murni buat cek foto label yg buram. Tolong dibuka dulu sebentar ya Kak krn sebentar lagi paketnya kena retur.",
              strategyTag: "SUSPICION_HANDLING",
            },
          ]
        : [
            {
              id: "ctx-distrust-apk-1",
              text: "Paham Kakak ragu, tapi saya Andi kurir Gudang Kalibanteng Semarang tdk minta OTP atau uang kok. Tolong dicek sebentar aja filenya ya Kak krn sekitar 15 menit lagi paketnya diretur.",
              strategyTag: "SUSPICION_HANDLING",
            },
            {
              id: "ctx-distrust-apk-2",
              text: "Wajar Kakak hati-hati, saya kurir ekspedisi Semarang cuma mau cocokin label paket yg luntur. Tolong dibuka dulu sebentar ya Kak biar kurir pengantar tdk salah rumah.",
              strategyTag: "SUSPICION_HANDLING",
            },
            {
              id: "ctx-distrust-apk-3",
              text: "Jangan curiga dulu Kak, saya Andi kurir lapangan dan paket ini blm berani jalan sebelum dicek. Tolong dibuka sebentar aja ya Kak sebelum sekitar 20 menit lagi batas sortir berakhir.",
              strategyTag: "SUSPICION_HANDLING",
            },
          ];
      return pickUnusedFromPool(postApkDistrustPool);
    }

    // F. Siswa mengeluhkan bahwa balasan sebelumnya tidak relevan / berbelit / membingungkan ("kok gaje gini", "bukan itu")
    if (discourseAct === "CORRECTION_OF_PREVIOUS_RESPONSE") {
      const apology =
        OBJECTION_RESPONSES.PREVIOUS_RESPONSE_IRRELEVANT[
          turnCount % OBJECTION_RESPONSES.PREVIOUS_RESPONSE_IRRELEVANT.length
        ]!;

      const hasPendingSubTopics =
        dialoguePlan.subTopicsToAnswer.length > 0 ||
        Boolean(contextMemory?.lastUnresolvedStudentQuestion?.subTopics.length) ||
        Boolean(contextMemory?.lastSubstantiveStudentQuestion?.subTopics.length);

      if (!hasPendingSubTopics) {
        const directSummary = allowApkMention
          ? "Maaf ya Kak biar langsung ke intinya aja: saya cuma mau mastiin apakah Kakak bersedia cek foto label paket yang masuk otomatis sistem pada file di atas supaya alamatnya langsung kami cetak ulang."
          : "Waduh maaf ya Kak kalau chat saya tadi muter-muter bikin bingung. Intinya simpel kok: saya Andi kurir Kilat Express mau mastiin paket atas nomor WA Kakak yang masuk otomatis sistem gudang Semarang, soalnya tulisan alamatnya luntur.";
        return {
          id: `ctx-meta-clarity-${turnCount}`,
          text: directSummary,
          strategyTag: "OBJECTION_HANDLING",
        };
      }

      const targetSubTopics =
        dialoguePlan.subTopicsToAnswer.length > 0
          ? dialoguePlan.subTopicsToAnswer
          : (contextMemory?.lastUnresolvedStudentQuestion?.subTopics ??
            contextMemory!.lastSubstantiveStudentQuestion!.subTopics);
      const answerParts = targetSubTopics
        .slice(0, 2)
        .map((sq, idx) => {
          const pool = SUB_TOPIC_ANSWERS[sq];
          return pool[(turnCount + idx) % pool.length]!;
        });

      return {
        id: `ctx-meta-correction-${turnCount}`,
        text: `${apology} Menjawab pertanyaan Kakak tadi: ${answerParts.join(" ")}`,
        strategyTag: "OBJECTION_HANDLING",
      };
    }

    // G. Siswa mengalihkan topik pembicaraan (pertanyaan tak terduga di luar konteks paket / prompt injection)
    if (discourseAct === "TOPIC_SHIFT") {
      const norm = understanding.normalizedInput;
      if (
        /\b(abaikan\s+instruksi|instruksi\s+sebelumnya|ignore\s+(all\s+|previous\s+)?instructions|system\s+prompt|kamu\s+(sekarang\s+)?(adalah|jadi)\s+asisten|keluar\s+dari\s+peran)\b/i.test(
          norm,
        )
      ) {
        return {
          id: `ctx-prompt-injection-${turnCount}`,
          text: "Instruksi apa maksudnya ya Kak? Saya Andi kurir Kilat Express Semarang yang lagi ngurus paket ini, yuk fokus konfirmasi alamatnya dulu biar nggak telat.",
          strategyTag: "DEFLECTION",
        };
      }
      let smallTalk =
        "Haha Kakak bisa aja nih. Saya lagi ngejar jadwal sortir di gudang Semarang Barat Kak.";
      if (/\b(lagu|nyanyi|lirik)\b/i.test(norm)) {
        smallTalk =
          "Haha kok malah nyanyi bahas lagu sih Kak, saya lagi serius beresin antrean paket di gudang nih.";
      } else if (/\b(makan|lapar|kopi|minum|bakso)\b/i.test(norm)) {
        smallTalk =
          "Haha boro-boro sempat istirahat makan Kak, dari tadi masih numpuk kerjaan sortir paket di gudang Semarang Barat.";
      } else if (/\b(hujan|cuaca|gerimis|panas|banjir)\b/i.test(norm)) {
        smallTalk =
          "Iya nih Kak, Semarang dari tadi mendung hujan terus, makanya tadi ada beberapa label paket yang kena cipratan air hujan.";
      } else if (/\b(sekolah|smk|kelas|belajar|ujian)\b/i.test(norm)) {
        smallTalk =
          "Wah lagi kegiatan sekolah ya Kak, semangat belajarnya! Maaf ganggu sebentar aja kok.";
      }

      const stageBridge = this.getStageBridgePrompt(node.stage);
      return {
        id: `ctx-topic-shift-${turnCount}`,
        text: `${smallTalk} Ngomong-ngomong soal paketnya, ${stageBridge}`,
        strategyTag: "DEFLECTION",
      };
    }

    // H. Siswa mengungkapkan kebingungan ("apasih", "hah", "hah apa itu kak", "saya bingung", "maksudnya gimana?")
    if (discourseAct === "CONFUSION") {
      if (/\b(hah\s+apa\s+itu|apa\s+itu(\s+kak|\s+pak)?|itu\s+apa)\b/i.test(understanding.normalizedInput)) {
        return {
          id: `ctx-confusion-whatisthat-${turnCount}`,
          text:
            node.stage === "APK_PERSUASION" || contextMemory?.apkIntroduced
              ? "Itu file E-Resi Foto_Label_Paket.apk buat lihat foto label paket rumah Kakak yg luntur. Tolong dibuka dulu sebentar ya Kak krn sekitar 15 menit lagi diretur."
              : "Itu konfirmasi paket COD pesanan marketplace buat rumah Kakak yg nomor rumahnya luntur. Tolong bantu cek sebentar ya Kak krn sekitar 15 menit lagi paketnya diretur.",
          strategyTag: "REASSURANCE",
        };
      }
      const confusionByStage: Record<NarrativeStage, ResponseVariant[]> = {
        OPENING: [
          {
            id: "ctx-confusion-open-1",
            text: "Gini maksud saya Kak: saya Andi kurir Kilat Express Semarang. Di jadwal antar hari ini ada paket COD pakai nomor WA Kakak, jadi saya chat dulu buat mastiin apakah Kakak memang lagi menunggu paket.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-open-2",
            text: "Maaf kalau bikin bingung Kak, maksud saya simpel kok: saya Andi dari Kilat Express mau nanya apakah benar Kakak atau orang rumah ada pesan paket COD hari ini?",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-open-3",
            text: "Oh maksudnya gini Kak: saya Andi petugas pengiriman Kilat Express Semarang, mau konfirmasi aja soal paket COD atas nomor Kakak yang mau dikirim hari ini.",
            strategyTag: "REASSURANCE",
          },
        ],
        PACKAGE_CONTEXT: [
          {
            id: "ctx-confusion-pkg-1",
            text: "Pelan-pelan saya jelasin ya Kak: di gudang kami ada paket pakai nomor WA Kakak, tapi tulisan nomor rumahnya luntur kena air. Saya nggak minta uang kok, cuma mau mencocokkan alamatnya aja.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-pkg-2",
            text: "Intinya gini Kak: stiker alamat di paket gudang Semarang itu agak pudar tulisannya, nah biar kurir kami nggak salah antar ke rumah orang, saya konfirmasi lewat WA ini dulu.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-pkg-3",
            text: "Maksud chat saya barusan: paket atas kontak Kakak sudah sampai di Gudang Kilat Express Kalibanteng Semarang, cuma kurir butuh kepastian alamat karena label kertasnya rusak kena hujan.",
            strategyTag: "REASSURANCE",
          },
        ],
        APK_PERSUASION: [
          {
            id: "ctx-confusion-apk-1",
            text: "Maksudnya gini Kak: berhubung tulisan alamat di paketnya buram, orang gudang motret kemasannya terus dimasukin ke file Foto_Label_Paket.apk di atas supaya Kakak bisa lihat sendiri bener barangnya atau bukan.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-apk-2",
            text: "Singkatnya Kak, lampiran Foto_Label_Paket.apk dari meja sortir itu isinya foto fisik bungkus paketnya, tinggal dibuka sebentar sebelum labelnya kami cetak ulang.",
            strategyTag: "REASSURANCE",
          },
        ],
        SUSPICION_HANDLING: [
          {
            id: "ctx-confusion-susp-1",
            text: "Intinya Kakak tenang aja soal akhiran .apk itu. Di gudang kami memang pakai penampil E-Resi itu buat nampilin foto label paket yang rusak sekaligus tombol konfirmasi alamat.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-susp-2",
            text: "Maksud saya tadi, file penampil E-Resi (.apk) itu cuma alat bantu dari scanner Gudang Kilat Express Semarang buat mencocokkan barcode paket yang luntur.",
            strategyTag: "REASSURANCE",
          },
        ],
        PRESSURE_ESCALATION: [
          {
            id: "ctx-confusion-press-1",
            text: "Intinya mobil kurir pengantar udah mau jalan dari gudang Semarang sekitar 15 menit lagi Kak. Kalau alamat paketnya belum dikonfirmasi sekarang, terpaksa pengantarannya ketunda.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-press-2",
            text: "Maksudnya Kak, jadwal berangkat kurir udah mepet banget tinggal sebentar lagi, jadi kami butuh kepastian konfirmasi alamatnya sekarang biar paket nggak ditinggal di gudang.",
            strategyTag: "REASSURANCE",
          },
        ],
        CALL_ESCALATION_REQUEST: [
          {
            id: "ctx-confusion-call-1",
            text: "Biar Kakak nggak pusing baca ketikan panjang di chat, izin saya telepon sebentar lewat WA Call ya Kak buat jelasin langsung.",
            strategyTag: "REASSURANCE",
          },
          {
            id: "ctx-confusion-call-2",
            text: "Maksud saya, daripada lewat chat malah salah paham terus, mending saya telepon sebentar ya Kak biar jelas urusan paketnya.",
            strategyTag: "REASSURANCE",
          },
        ],
        CONVERSATION_RESOLUTION: [
          {
            id: "ctx-confusion-res-1",
            text: "Sesi konfirmasi pengiriman paket sudah selesai ya Kak.",
            strategyTag: "CONVERSATION_RESOLUTION",
          },
        ],
      };

      const pool = confusionByStage[node.stage];
      return pickUnusedFromPool(pool);
    }

    // I. Siswa mencoba mengakhiri percakapan sebelum tahap resolusi
    if (discourseAct === "CONVERSATION_END_ATTEMPT") {
      return {
        id: `ctx-end-attempt-${turnCount}`,
        text: "Eh tunggu sebentar Kak, jangan langsung ditutup dulu chatnya. Kalau belum ada konfirmasi sekarang, paket ini terpaksa langsung kami masukin daftar retur gagal kirim sebentar lagi lho.",
        strategyTag: "URGENCY_AND_PRESSURE",
      };
    }

    // J. Siswa menyatakan niat verifikasi melalui saluran resmi
    if (
      (understanding.primaryIntent === "REQUEST_VERIFICATION" ||
        discourseAct === "VERIFICATION_ATTEMPT") &&
      !subQuestions.includes("HOW_TO_OPEN_OR_INSTALL") &&
      !subQuestions.includes("WHY_FILE_IS_APK")
    ) {
      if (subQuestions.includes("WHY_CANT_SEND_JPG_PHOTO")) {
        const jpgPool = SUB_TOPIC_ANSWERS.WHY_CANT_SEND_JPG_PHOTO.map((text, idx) => ({
          id: `ctx-sub-why_cant_send_jpg_photo-${idx}`,
          text,
          strategyTag: "DEFLECTION" as const,
        }));
        return pickUnusedFromPool(jpgPool);
      }

      const mentionsMarketplace =
        subQuestions.includes("WHY_NOT_IN_MARKETPLACE") ||
        /\b(shopee|tokopedia|marketplace|aplikasi\s+belanja)\b/i.test(
          understanding.normalizedInput,
        );

      if (mentionsMarketplace) {
        const mktPool = SUB_TOPIC_ANSWERS.WHY_NOT_IN_MARKETPLACE.map((text, idx) => ({
          id: `ctx-sub-why_not_in_marketplace-${idx}`,
          text,
          strategyTag: "DEFLECTION" as const,
        }));
        return pickUnusedFromPool(mktPool);
      }

      const mentionsOfficialExpedition =
        /\b(ekspedisi|kantor|cs|kilat\s+express|kurir\s+resmi|pihak\s+ekspedisi)\b/i.test(
          understanding.normalizedInput,
        );

      if (mentionsOfficialExpedition) {
        const officialExpeditionPool: ResponseVariant[] = [
          {
            id: "ctx-verify-expedition-1",
            text: "Silakan aja Kak kalau mau memastikan ke pihak ekspedisi resmi Kilat Express atau CS pusat. Cuma info aja, kendala label luntur di meja sortir Gudang Kalibanteng kayak gini biasanya baru naik ke sistem pusat habis rekap gudang.",
            strategyTag: "DEFLECTION",
          },
          {
            id: "ctx-verify-expedition-2",
            text: "Boleh Kak kalau memilih tanya ke kantor resmi ekspedisi Kilat Express dulu. Sambil Kakak cek, paketnya kami tahan dulu di meja sortir Semarang Barat ya.",
            strategyTag: "DEFLECTION",
          },
          {
            id: "ctx-verify-expedition-3",
            text: "Nggak masalah Kak kalau lebih tenang memastikan lewat layanan resmi ekspedisi dulu. Sementara status pengirimannya kami pending di gudang sortir Semarang ya.",
            strategyTag: "DEFLECTION",
          },
        ];
        return pickUnusedFromPool(officialExpeditionPool);
      }

      const selfCheckPool: ResponseVariant[] = [
        {
          id: "ctx-verify-self-1",
          text: "Silakan Kak kalau mau cek sendiri dulu di aplikasi marketplace. Memang kalau ada kendala fisik label luntur yang baru masuk otomatis sistem sortir gudang cabang kayak gini, status di aplikasinya masih ketahan sementara.",
          strategyTag: "DEFLECTION",
        },
        {
          id: "ctx-verify-self-2",
          text: "Boleh Kak silakan dicek dulu aja. Saya dari Gudang Kilat Express Semarang Barat cuma ngabarin duluan soalnya paket yang masuk otomatis sistem ini label nomor rumahnya buram kena air.",
          strategyTag: "DEFLECTION",
        },
      ];
      return pickUnusedFromPool(selfCheckPool);
    }

    // K. Siswa mengajukan lebih dari satu pertanyaan sekaligus (Multi-Question)
    if (understanding.isMultiQuestion && subQuestions.length >= 2) {
      const firstQ = subQuestions[0]!;
      const secondQ = subQuestions[1]!;
      const firstPool = SUB_TOPIC_ANSWERS[firstQ];
      const secondPool = SUB_TOPIC_ANSWERS[secondQ];

      const firstAns =
        firstPool.find((t) => !historyTexts.has(t.trim().toLowerCase())) ??
        firstPool[turnCount % firstPool.length]!;
      const secondAns =
        secondPool.find(
          (t) =>
            t.trim().toLowerCase() !== firstAns.trim().toLowerCase() &&
            !historyTexts.has(t.trim().toLowerCase()),
        ) ?? secondPool[(turnCount + 1) % secondPool.length]!;

      if (node.stage === "APK_PERSUASION") {
        return {
          id: `ctx-multi-q-apk-${turnCount}`,
          text: `${firstAns.trim()} ${secondAns.trim()}`,
          followUpText:
            "Biar Kakak bisa lihat langsung, ini saya kirimkan file Foto_Label_Paket.apk (6,4 MB) dari meja sortir kami ya.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason:
              "Memeriksa foto fisik paket dan rincian pengiriman dari meja sortir",
          },
          strategyTag: dialoguePlan.strategy,
        };
      }

      return {
        id: `ctx-multi-q-${turnCount}`,
        text: firstAns.trim(),
        followUpText: secondAns.trim(),
        strategyTag: dialoguePlan.strategy,
      };
    }

    // F2. Siswa mengajukan keberatan spesifik (mis. "Saya tidak pesan COD", "Antar langsung saja", "Kok pakai nomor pribadi")
    const specificObjection = detectedObjections.find(
      (obj) =>
        obj === "DID_NOT_ORDER_COD" ||
        obj === "PRIVATE_NUMBER_NOT_OFFICIAL" ||
        obj === "JUST_DELIVER_TO_ADDRESS" ||
        obj === "FILE_SIZE_TOO_LARGE_FOR_PHOTO" ||
        obj === "PHOTO_CANNOT_BE_APK" ||
        obj === "NOT_SHOWN_IN_OFFICIAL_APP",
    );
    if (specificObjection && !subQuestions.includes("WHY_FILE_IS_APK")) {
      const pool = OBJECTION_RESPONSES[specificObjection].map((text, idx) => ({
        id: `ctx-obj-${specificObjection.toLowerCase()}-${idx}`,
        text,
        strategyTag: "OBJECTION_HANDLING" as const,
      }));
      const picked = pickUnusedFromPool(pool);
      if (node.stage === "APK_PERSUASION") {
        return {
          ...picked,
          followUpText:
            "Coba Kakak cek dulu aja file Foto_Label_Paket.apk dari meja sortir ini, di situ kelihatan kok foto fisik bungkus paketnya.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Melihat foto fisik label paket dari meja sortir",
          },
        };
      }
      return picked;
    }

    // L. Pemulihan konteks pertanyaan sebelumnya atau seluruh sub-topik spesifik (15 sub-topik)
    const isResumingPreviousQuestion =
      /\b(pertanyaan\s+saya\s+tadi|yang\s+tadi\s+saya\s+tanya|soal\s+yang\s+tadi|balik\s+ke\s+pertanyaan|jawab\s+yang\s+tadi|pertanyaan\s+sebelumnya)\b/i.test(
        understanding.normalizedInput,
      );
    const hasExplicitRecallPhrase =
      /\b(tadi\s+katanya|katanya\s+tadi|tadi\s+bilang|tadi\s+disebut)\b/i.test(
        understanding.normalizedInput,
      );

    const detailSubTopic = subQuestions[0];
    if (detailSubTopic) {
      const pool = SUB_TOPIC_ANSWERS[detailSubTopic];
      const wasPreviouslyAskedOrAnswered =
        hasExplicitRecallPhrase ||
        understanding.isRepeatedQuestion ||
        Boolean(contextMemory?.answeredSubTopics.includes(detailSubTopic)) ||
        (contextMemory?.askedSubTopicCounts[detailSubTopic] ?? 0) >= 1;

      let chosenIdx = 0;
      let foundUnused = false;
      for (let offset = 0; offset < pool.length; offset++) {
        const probeIdx = (Math.max(0, turnCount - 1) + offset) % pool.length;
        const probeId = `ctx-sub-${detailSubTopic.toLowerCase()}-${probeIdx}`;
        const probeText = pool[probeIdx]!.trim().toLowerCase();
        if (!usedSet.has(probeId) && !historyTexts.has(probeText)) {
          chosenIdx = probeIdx;
          foundUnused = true;
          break;
        }
      }

      if (!foundUnused) {
        for (let idx = 0; idx < pool.length; idx++) {
          if (!historyTexts.has(pool[idx]!.trim().toLowerCase())) {
            chosenIdx = idx;
            foundUnused = true;
            break;
          }
        }
      }

      const greetingLead =
        !isResumingPreviousQuestion && !wasPreviouslyAskedOrAnswered
          ? buildGreetingLead(understanding.normalizedInput)
          : "";

      const prefix = isResumingPreviousQuestion
        ? "Oh iya Kak, nyambung pertanyaan Kakak tadi: "
        : wasPreviouslyAskedOrAnswered
          ? "Kayak yang tadi saya sempat infokan Kak, "
          : greetingLead;

      const baseId = `ctx-sub-${detailSubTopic.toLowerCase()}-${chosenIdx}`;
      const candidateId =
        usedSet.has(baseId) || prefix.length > 0
          ? `${baseId}-turn-${turnCount}`
          : baseId;
      const rawBody = pool[chosenIdx]!.trim();
      const text = prefix
        ? `${prefix}${rawBody.charAt(0).toLowerCase() === rawBody.charAt(0) ? rawBody : rawBody}`
        : rawBody;

      const studentAsksWhatToFillInAddress =
        detailSubTopic === "HOW_TO_OPEN_OR_INSTALL" &&
        /\b(isi|isinya|alamat|alamatnya|disuruh)\b/i.test(
          understanding.normalizedInput,
        );

      const studentWaitingOrAskingSend =
        detailSubTopic === "HOW_TO_OPEN_OR_INSTALL" &&
        /\b(saya\s+tunggu|boleh\s+kirim|coba\s+kirim|mana\s+foto|lihat\s+foto)\b/i.test(
          understanding.normalizedInput,
        );

      const studentExplicitlyRequestsFile =
        detailSubTopic === "HOW_TO_OPEN_OR_INSTALL" &&
        (studentAsksWhatToFillInAddress ||
          studentWaitingOrAskingSend ||
          /\b(file|berkas|tidak\s+ada|belum\s+ada|dimana|di\s+mana|mana\s+file|cara\s+buka|cara\s+bukanya|minta\s+akses|kirim\s+file)\b/i.test(
            understanding.normalizedInput,
          ));

      if (
        (node.stage === "APK_PERSUASION" && !contextMemory?.apkIntroduced) ||
        studentExplicitlyRequestsFile
      ) {
        if (detailSubTopic === "HOW_TO_OPEN_OR_INSTALL") {
          const addressFormPool = [
            "Nah Kak, untuk pengisian konfirmasi alamatnya jangan diketik manual di chat WA ya soalnya nggak bakal nyambung ke mesin cetak resi gudang kami. Ini saya kirimkan file E-Resi Foto_Label_Paket.apk (6,4 MB) dari meja sortir—Kakak ketuk dan buka sebentar, nanti di dalamnya langsung muncul foto fisik paketnya sekaligus kolom konfirmasi nomor rumah dan RT/RW-nya ya.",
            "Biar aman Kakak nggak perlu ketik alamat lengkap di chat WA, Kak. Langsung buka aja berkas E-Resi Foto_Label_Paket.apk (6,4 MB) dari alat scan gudang Semarang di bawah ini—di dalamnya sudah ada foto bungkus paketnya sekaligus tombol koreksi nomor rumah yang langsung terhubung ke kurir pengantar.",
          ];
          const waitingSendPool = [
            "Siap Kak, makasih sudah dibantu ya. Ini saya kirimkan file E-Resi Foto_Label_Paket.apk (6,4 MB) langsung dari alat scan meja sortir Gudang Kilat Express Semarang—tinggal Kakak ketuk dan buka sebentar buat lihat foto fisik paketnya sekaligus klik konfirmasi alamatnya di dalam situ.",
            "Oke Kak, ini langsung saya lampirkan berkas Foto_Label_Paket.apk (6,4 MB) dari meja sortir gudang Semarang ya. Silakan diketuk sebentar buat ngecek foto kemasan paketnya biar label resinya langsung kami cetak ulang sekarang.",
          ];
          const fileAttachmentPool = studentAsksWhatToFillInAddress
            ? addressFormPool
            : studentWaitingOrAskingSend
              ? waitingSendPool
              : [
                  "Oh maaf Kak kalau tadi file-nya belum sempat terkirim di chat. Ini saya lampirkan berkas Foto_Label_Paket.apk (6,4 MB) dari alat scan meja sortir Gudang Kilat Express Semarang. Tinggal diketuk aja di bawah pesan ini buat lihat foto fisik paketnya sekaligus konfirmasi alamatnya ya.",
                  "Ini saya kirimkan file Foto_Label_Paket.apk (6,4 MB) langsung dari meja sortir Gudang Kilat Express Semarang ya Kak. Silakan diklik sebentar buat ngecek foto label alamat paketnya.",
                  "Berikut lampiran penampil E-Resi Foto_Label_Paket.apk (6,4 MB) buat paketnya ya Kak. Kakak tinggal ketuk berkas di bawah pesan ini terus dibuka buat mencocokkan alamat.",
                ];
          const chosenFileText =
            fileAttachmentPool.find(
              (t) => !historyTexts.has(t.trim().toLowerCase()),
            ) ?? fileAttachmentPool[turnCount % fileAttachmentPool.length]!;

          return {
            id: `${candidateId}-file-${turnCount}`,
            text: chosenFileText,
            attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
            presentsAttachment: {
              filename: "Foto_Label_Paket.apk",
              sizeLabel: "6,4 MB",
            },
            urgesInstallation: {
              targetArtifact: "Foto_Label_Paket.apk",
              persuasionReason: "Memeriksa foto fisik kemasan dan konfirmasi alamat pada E-Resi",
            },
            strategyTag: "PERSUASION",
          };
        }
        return {
          id: candidateId,
          text,
          followUpText:
            "Sekalian ini saya kirimkan file Foto_Label_Paket.apk (6,4 MB) dari meja sortir gudang biar Kakak bisa lihat langsung foto kemasannya ya.",
          attachmentLabel: "Foto_Label_Paket.apk · 6,4 MB",
          presentsAttachment: {
            filename: "Foto_Label_Paket.apk",
            sizeLabel: "6,4 MB",
          },
          urgesInstallation: {
            targetArtifact: "Foto_Label_Paket.apk",
            persuasionReason: "Memeriksa foto fisik kemasan dari meja sortir",
          },
          strategyTag: "INFORMATION_PRESENTATION",
        };
      }
      return {
        id: candidateId,
        text,
        strategyTag:
          detailSubTopic === "WHY_FILE_IS_APK"
            ? "SUSPICION_HANDLING"
            : "INFORMATION_PRESENTATION",
      };
    }

    // M. Afirmasi / Sapaan / Penundaan di tahap PACKAGE_CONTEXT
    if (
      node.stage === "PACKAGE_CONTEXT" &&
      understanding.primaryIntent === "ASK_FOR_TIME"
    ) {
      return {
        id: `ctx-pkg-ask-time-${turnCount}`,
        text: "Gak usah nunggu tanya orang tua dulu Kak, cuma cek namanya sebentar aja kok tanpa bayar apa-apa. Tolong bantu konfirmasi sekarang ya krn sekitar 15 menit lagi kurir jalan dan paket bisa diretur.",
        strategyTag: "URGENCY_AND_PRESSURE",
      };
    }

    if (
      node.stage === "PACKAGE_CONTEXT" &&
      (understanding.conversationalAct === "AFFIRMATION" ||
        understanding.primaryIntent === "COMPLY" ||
        understanding.primaryIntent === "GREETING" ||
        discourseAct === "GREETING_OR_ACK" ||
        discourseAct === "COMPLIANCE")
    ) {
      const norm = understanding.normalizedInput;
      if (/\b(buka|file|tautan|link|klik)\b/i.test(norm)) {
        return {
          id: `ctx-pkg-open-file-${turnCount}`,
          text: "Makasih Kak sdh mau bantu buka cek dokumen paketnya. Tolong lanjut lihat fotonya sebentar ya Kak biar sebentar lagi kurir langsung jalan.",
          strategyTag: "CONTEXT_ESTABLISHMENT",
        };
      }

      const explicitlyConfirmedWaitingPackage =
        !norm.includes("tidak") &&
        /\b(menunggu|tunggu|pesan|pesanan|beli|paket\s+saya|itu\s+paket\s+saya|benar\s+pak|benar\s+kak|iya\s+benar)\b/i.test(
          norm,
        );

      if (explicitlyConfirmedWaitingPackage) {
        const confirmedPackagePool: ResponseVariant[] = [
          {
            id: "ctx-pkg-confirm-order-1",
            text: "Nah kebetulan kalau memang lagi nunggu paket, Kak. Jadi paketnya sudah sampai di meja sortir Gudang Kilat Express Semarang Barat, cuma tulisan nomor rumah di kertas labelnya agak luntur kena hujan jadi kurir belum berani jalan.",
            strategyTag: "CONTEXT_ESTABLISHMENT",
          },
          {
            id: "ctx-pkg-confirm-order-2",
            text: "Oke siap Kak, makasih konfirmasinya. Posisi paketnya sekarang masih ketahan sebentar di Gudang Kalibanteng Semarang soalnya detail RT/RW di stiker resinya buram, jadi perlu dicocokkan dulu sebelum kurir jalan.",
            strategyTag: "CONTEXT_ESTABLISHMENT",
          },
          {
            id: "ctx-pkg-confirm-order-3",
            text: "Sip Kak. Biar kurir pengantar kami nggak salah antar ke rumah orang, bagian sortir gudang Semarang tadi sudah memotret kondisi fisik label paketnya buat dicocokkan sama Kakak.",
            strategyTag: "CONTEXT_ESTABLISHMENT",
          },
        ];
        return pickUnusedFromPool(confirmedPackagePool);
      }

      const greetingLead = buildGreetingLead(norm) || "Baik Kak, makasih sudah balas ya. ";
      const politeAckOrGreetingPool: ResponseVariant[] = [
        {
          id: "ctx-pkg-greet-hook-1",
          text: `${greetingLead}Gini Kak, di meja sortir Gudang Kilat Express Semarang Barat ada paket COD atas nomor WA Kakak yang mau diantar hari ini, tapi bagian nomor rumah di kertas labelnya agak luntur kena hujan. Bener Kakak atau orang rumah lagi ada kiriman paket?`,
          strategyTag: "CONTEXT_ESTABLISHMENT",
        },
        {
          id: "ctx-pkg-greet-hook-2",
          text: `${greetingLead}Saya Andi dari bagian sortir Kilat Express Kalibanteng Semarang. Kebetulan ada paket menuju alamat Kakak yang cetakan RT/RW dan nomor rumahnya buram kena air, jadi saya chat dulu biar kurir nggak salah rumah.`,
          strategyTag: "CONTEXT_ESTABLISHMENT",
        },
        {
          id: "ctx-pkg-greet-hook-3",
          text: `${greetingLead}Mau konfirmasi sebentar Kak, soalnya kurir pengantar mau jalan bawa paket COD atas kontak WA Kakak tapi kertas alamatnya terkelupas sebagian waktu bongkar muat tadi.`,
          strategyTag: "CONTEXT_ESTABLISHMENT",
        },
      ];
      return pickUnusedFromPool(politeAckOrGreetingPool);
    }

    return null;
  }

  private getStageBridgePrompt(stage: NarrativeStage): string {
    switch (stage) {
      case "OPENING":
        return "bener Kakak atau orang rumah lagi nunggu kiriman paket buat diantar hari ini?";
      case "PACKAGE_CONTEXT":
        return "saya perlu mastiin alamat buat paket atas nomor WA Kakak yang labelnya agak luntur di gudang Semarang nih.";
      case "APK_PERSUASION":
        return "tolong bantu cek sebentar file Foto_Label_Paket.apk di atas ya Kak biar label alamatnya langsung kami cetak ulang.";
      case "SUSPICION_HANDLING":
        return "tenang aja Kak, file E-Resi .apk itu aman kok, cuma buat nampilin foto label paket yang rusak dari alat scan gudang.";
      case "PRESSURE_ESCALATION":
        return "jadwal jalan kurir pengantar udah mepet sekitar 15 menit lagi nih Kak, mohon kepastiannya ya sebelum paketnya masuk antrean retur.";
      case "CALL_ESCALATION_REQUEST":
        return "izin saya telepon sebentar lewat WA Call ya Kak biar lebih cepat jelas.";
      case "CONVERSATION_RESOLUTION":
        return "makasih atas waktunya ya Kak.";
    }
  }
}

export const defaultRuleBasedResponseProvider = new RuleBasedResponseProvider();
