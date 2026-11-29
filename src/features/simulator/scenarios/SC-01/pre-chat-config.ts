import type { PreChatBriefingConfig } from "../../engine/types";

/**
 * Sumber kebenaran tunggal untuk saldo awal dan Kartu Pengantar SC-01.
 * Dipakai bersama oleh Kartu Pengantar ("Sebelum mulai"), HUD Simulasi,
 * state sesi jebakan berkas, serta ringkasan hasil akhir.
 */
export const SC01_INITIAL_WALLET_BALANCE = 1_000_000;

export const sc01PreChatBriefing: PreChatBriefingConfig = {
  initialWalletBalance: SC01_INITIAL_WALLET_BALANCE,
  title: "Sebelum mulai",
  items: [
    {
      icon: "wallet",
      textTemplate:
        "Di e-wallet kamu ada {initialWallet}. Itu tabungan hasil jualan dan uang saku yang kamu kumpulkan.",
    },
    {
      icon: "shield",
      textTemplate:
        "Data akunmu masih utuh: PIN, kode OTP, dan nomor rekening cuma kamu yang tahu.",
    },
    {
      icon: "phone",
      textTemplate:
        "Ada nomor tidak dikenal mengirim pesan ke WhatsApp kamu. Balas seperti kamu membalas di kehidupan nyata.",
    },
  ],
  goalText: "Tugasmu: jaga uang dan datamu sampai percakapan selesai.",
  eduModeFootnote:
    "Di layar akan ada Catatan pelatih yang menjelaskan taktik lawan bicara.",
  examModeFootnote:
    "Mode asesmen. Tidak ada petunjuk selama percakapan, hasil dikunci sampai selesai.",
  startButtonLabel: "Mulai",
  backButtonLabel: "Kembali",
  neutralCardTitle: "Pesan dari kurir",
  neutralCardDescription:
    "Sebuah nomor baru menghubungimu. Tentukan sendiri langkahmu.",
  levelBadgeLabel: "Level 1",
};
