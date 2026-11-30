"use client";

import { Lightbulb } from "lucide-react";
import type { NarrativeStage } from "../contracts/engine-contracts";

export interface CoachCardMessageLike {
  attachmentLabel?: string;
  coachHint?: string;
  stage?: NarrativeStage;
}

function resolveCoachNoteText({
  latestScammerMessage,
  pendingCallOffer,
}: {
  latestScammerMessage: CoachCardMessageLike;
  pendingCallOffer: boolean;
}): string {
  if (latestScammerMessage.coachHint) {
    return latestScammerMessage.coachHint;
  }

  if (pendingCallOffer || latestScammerMessage.stage === "CALL_ESCALATION_REQUEST") {
    return "Panggilan telepon dipakai agar kamu terburu-buru dan menuruti arahan tanpa sempat memeriksa berkas.";
  }

  if (latestScammerMessage.attachmentLabel) {
    return "Foto paket asli berformat .jpg atau .png, bukan .apk. Tekan Periksa terlebih dulu sebelum membuka berkas asing.";
  }

  if (
    latestScammerMessage.stage === "PRESSURE_ESCALATION" ||
    latestScammerMessage.stage === "SUSPICION_HANDLING" ||
    latestScammerMessage.stage === "APK_PERSUASION"
  ) {
    return "Tenggat singkat bikin kamu nggak sempat berpikir. Penipu sering memakai tekanan waktu.";
  }

  return "Kurir resmi bisa menyebut nomor resi dan nama toko asal. Penipu sengaja menghindar dari detail yang bisa dicek.";
}

export function SimulatorCoachCard({
  latestScammerMessage,
  pendingCallOffer = false,
}: {
  latestScammerMessage: CoachCardMessageLike;
  pendingCallOffer?: boolean;
}) {
  const tip = resolveCoachNoteText({ latestScammerMessage, pendingCallOffer });

  return (
    <div
      role="note"
      aria-label="Catatan pelatih"
      className="flex items-start gap-2.5 rounded-2xl border border-[#F0CA5E] bg-[#FFF3C4] px-3.5 py-3 text-[13px] leading-relaxed text-[#2B1F04] dark:border-[#6E5314] dark:bg-[#32260A] dark:text-[#FDE68A]"
    >
      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-[#8A5B00] dark:text-[#F7C02B]" />
      <p className="min-w-0">
        <strong className="font-bold">Catatan pelatih.</strong> {tip}
      </p>
    </div>
  );
}
