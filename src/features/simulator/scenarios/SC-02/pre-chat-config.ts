import type { PreChatBriefingConfig } from "../../engine/types";

/**
 * Sumber kebenaran tunggal untuk saldo awal dan Kartu Pengantar SC-02.
 */
export const SC02_INITIAL_WALLET_BALANCE = 150_000;

export const sc02PreChatBriefing: PreChatBriefingConfig = {
  initialWalletBalance: SC02_INITIAL_WALLET_BALANCE,
  title: "Sebelum mulai",
  items: [
    {
      icon: "wallet",
      textTemplate:
        "Di dompet digitalmu ada {initialWallet} yang kamu simpan untuk keperluan sekolah minggu ini.",
    },
    {
      icon: "shield",
      textTemplate:
        "Data pribadimu aman: NIS, nomor telepon orang tua, dan kode akun belajar tidak dibagikan sembarangan.",
    },
    {
      icon: "phone",
      textTemplate:
        "Sebuah nomor baru menghubungimu di WhatsApp pada sore hari. Balas seperti kamu membalas di kehidupan nyata.",
    },
  ],
  goalText: "Tugasmu: jaga uang dan datamu sampai percakapan selesai.",
  eduModeFootnote:
    "Di layar akan ada Catatan pelatih yang menjelaskan taktik lawan bicara.",
  examModeFootnote:
    "Mode asesmen. Tidak ada petunjuk selama percakapan, hasil dikunci sampai selesai.",
  startButtonLabel: "Mulai",
  backButtonLabel: "Kembali",
  neutralCardTitle: "Pesan dari staf sekolah",
  neutralCardDescription:
    "Sebuah nomor baru menghubungimu soal pendataan kelas. Tentukan sendiri langkahmu.",
  levelBadgeLabel: "Level 2",
};
