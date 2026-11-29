import type { ReactNode } from "react";
import {
  CheckCircle2,
  Circle,
  KeyRound,
  SearchCheck,
  Shield,
  Smartphone,
} from "lucide-react";
import { cn } from "../../lib/cn";
import type { MaterialCategory, MaterialReadingStatus } from "../../types";

export interface MaterialTopicVisualTheme {
  shortLabel: string;
  tileClassName: string;
  badgeClassName: string;
  accentBarClassName: string;
  cardTopBorderClassName: string;
}

/**
 * Palet 6 identitas topik materi (kontras ikon pada latar >= 6.5:1 di mode terang & gelap).
 * Menggunakan ikon garis sederhana tanpa emoji.
 */
export const MATERIAL_TOPIC_THEMES: Record<
  MaterialCategory,
  MaterialTopicVisualTheme
> = {
  DASAR_KEAMANAN_DIGITAL: {
    shortLabel: "Dasar Keamanan",
    tileClassName:
      "bg-[#E8ECFF] text-[#1B36DB] border-[#C9D4FF] dark:bg-[#1A2754] dark:text-[#93ADFF] dark:border-[#2C3F82]",
    badgeClassName:
      "bg-[#E8ECFF] text-[#1B36DB] border-[#C9D4FF] dark:bg-[#1A2754] dark:text-[#93ADFF] dark:border-[#2C3F82]",
    accentBarClassName: "bg-[#2544FF] dark:bg-[#5C7CFA]",
    cardTopBorderClassName: "border-t-[#2544FF] dark:border-t-[#5C7CFA]",
  },
  SOCIAL_ENGINEERING: {
    shortLabel: "Social Engineering",
    tileClassName:
      "bg-[#FFF4CC] text-[#7A4B00] border-[#F4DA84] dark:bg-[#382A0E] dark:text-[#FCD34D] dark:border-[#5C4416]",
    badgeClassName:
      "bg-[#FFF4CC] text-[#7A4B00] border-[#F4DA84] dark:bg-[#382A0E] dark:text-[#FCD34D] dark:border-[#5C4416]",
    accentBarClassName: "bg-[#D99000] dark:bg-[#F7C02B]",
    cardTopBorderClassName: "border-t-[#D99000] dark:border-t-[#F7C02B]",
  },
  PHISHING_DAN_PENIPUAN_DIGITAL: {
    shortLabel: "Phishing",
    tileClassName:
      "bg-[#FDE8EF] text-[#A31645] border-[#F8C2D4] dark:bg-[#3B1726] dark:text-[#FDA4AF] dark:border-[#63263F]",
    badgeClassName:
      "bg-[#FDE8EF] text-[#A31645] border-[#F8C2D4] dark:bg-[#3B1726] dark:text-[#FDA4AF] dark:border-[#63263F]",
    accentBarClassName: "bg-[#D62860] dark:bg-[#FB7185]",
    cardTopBorderClassName: "border-t-[#D62860] dark:border-t-[#FB7185]",
  },
  KEAMANAN_AKUN_DAN_OTP: {
    shortLabel: "Akun dan OTP",
    tileClassName:
      "bg-[#DCF5EC] text-[#0B6144] border-[#B2E8D4] dark:bg-[#113429] dark:text-[#6EE7B7] dark:border-[#1D5644]",
    badgeClassName:
      "bg-[#DCF5EC] text-[#0B6144] border-[#B2E8D4] dark:bg-[#113429] dark:text-[#6EE7B7] dark:border-[#1D5644]",
    accentBarClassName: "bg-[#12805C] dark:bg-[#3DD69E]",
    cardTopBorderClassName: "border-t-[#12805C] dark:border-t-[#3DD69E]",
  },
  KEAMANAN_APLIKASI_DAN_PERANGKAT: {
    shortLabel: "Aplikasi dan Perangkat",
    tileClassName:
      "bg-[#EFE8FF] text-[#5324B5] border-[#D7C6FF] dark:bg-[#271A4A] dark:text-[#C4B5FD] dark:border-[#432C7A]",
    badgeClassName:
      "bg-[#EFE8FF] text-[#5324B5] border-[#D7C6FF] dark:bg-[#271A4A] dark:text-[#C4B5FD] dark:border-[#432C7A]",
    accentBarClassName: "bg-[#6D35DE] dark:bg-[#A78BFA]",
    cardTopBorderClassName: "border-t-[#6D35DE] dark:border-t-[#A78BFA]",
  },
  VERIFIKASI_INFORMASI_DIGITAL: {
    shortLabel: "Verifikasi Informasi",
    tileClassName:
      "bg-[#E0F4FE] text-[#075985] border-[#BAE6FD] dark:bg-[#0F2D44] dark:text-[#7DD3FC] dark:border-[#1B4B70]",
    badgeClassName:
      "bg-[#E0F4FE] text-[#075985] border-[#BAE6FD] dark:bg-[#0F2D44] dark:text-[#7DD3FC] dark:border-[#1B4B70]",
    accentBarClassName: "bg-[#0284C7] dark:bg-[#38BDF8]",
    cardTopBorderClassName: "border-t-[#0284C7] dark:border-t-[#38BDF8]",
  },
};

function PersonChatIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="9" cy="8.5" r="3" />
      <path d="M3.5 19c0-2.9 2.5-5 5.5-5s5.5 2.1 5.5 5" />
      <path d="M14.5 4.5h5a1.5 1.5 0 0 1 1.5 1.5v3.5a1.5 1.5 0 0 1-1.5 1.5H17l-2.5 2v-2h0a1.5 1.5 0 0 1-1.5-1.5V6a1.5 1.5 0 0 1 1.5-1.5Z" />
    </svg>
  );
}

function FishHookIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="15" cy="5" r="2" />
      <path d="M15 7v8.5a4.5 4.5 0 0 1-9 0V13" />
      <path d="m6 13 2.5 2.5" />
      <path d="M15 3V2" />
    </svg>
  );
}

export function HalfCircleStatusIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle
        cx="8"
        cy="8"
        r="6.25"
        stroke="currentColor"
        strokeWidth="1.6"
      />
      <path d="M8 1.75A6.25 6.25 0 0 0 8 14.25V1.75Z" fill="currentColor" />
    </svg>
  );
}

export function renderMaterialTopicIcon(
  category: MaterialCategory,
  iconClassName = "h-5 w-5",
): ReactNode {
  switch (category) {
    case "DASAR_KEAMANAN_DIGITAL":
      return <Shield className={iconClassName} aria-hidden="true" />;
    case "SOCIAL_ENGINEERING":
      return <PersonChatIcon className={iconClassName} />;
    case "PHISHING_DAN_PENIPUAN_DIGITAL":
      return <FishHookIcon className={iconClassName} />;
    case "KEAMANAN_AKUN_DAN_OTP":
      return <KeyRound className={iconClassName} aria-hidden="true" />;
    case "KEAMANAN_APLIKASI_DAN_PERANGKAT":
      return <Smartphone className={iconClassName} aria-hidden="true" />;
    case "VERIFIKASI_INFORMASI_DIGITAL":
      return <SearchCheck className={iconClassName} aria-hidden="true" />;
  }
}

export function MaterialTopicTile({
  category,
  className,
}: {
  category: MaterialCategory;
  className?: string;
}) {
  const theme = MATERIAL_TOPIC_THEMES[category];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border",
        theme.tileClassName,
        className,
      )}
    >
      {renderMaterialTopicIcon(category, "h-5 w-5")}
    </span>
  );
}

export function MaterialTopicPill({
  category,
  className,
}: {
  category: MaterialCategory;
  className?: string;
}) {
  const theme = MATERIAL_TOPIC_THEMES[category];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-5",
        theme.badgeClassName,
        className,
      )}
    >
      {renderMaterialTopicIcon(category, "h-3.5 w-3.5")}
      <span>{theme.shortLabel}</span>
    </span>
  );
}

export function MaterialReadingStatusLabel({
  status,
  progressLabel,
}: {
  status: MaterialReadingStatus;
  progressLabel: string;
}) {
  if (status === "selesai") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-safe">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{progressLabel}</span>
      </span>
    );
  }
  if (status === "sedang") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand">
        <HalfCircleStatusIcon className="h-3.5 w-3.5 shrink-0" />
        <span>{progressLabel}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-fg-muted">
      <Circle className="h-3.5 w-3.5 shrink-0 text-fg-subtle" aria-hidden="true" />
      <span>{progressLabel}</span>
    </span>
  );
}
