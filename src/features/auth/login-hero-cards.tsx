interface IncomingChatTeaserItem {
  id: string;
  initials: string;
  avatarBg: string;
  avatarText: string;
  sender: string;
  timeAgo: string;
  preview: string;
  tiltClass: string;
}

const INCOMING_CHAT_TEASERS: readonly IncomingChatTeaserItem[] = [
  {
    id: "kurir",
    initials: "KK",
    avatarBg: "bg-[#F7C02B]",
    avatarText: "text-[#141B2D]",
    sender: "Kurir Kilat Express",
    timeAgo: "baru saja",
    preview:
      "Kak, alamat paketnya nggak kebaca. Tolong dibuka dulu fotonya ya.",
    tiltClass: "-rotate-[1.4deg] mr-2 sm:mr-5",
  },
  {
    id: "hadiah",
    initials: "AH",
    avatarBg: "bg-[#C2F0DC]",
    avatarText: "text-[#0E4F37]",
    sender: "Admin Hadiah Pelajar",
    timeAgo: "2 mnt",
    preview:
      "Selamat! Kamu terpilih dapat saldo gratis Rp500.000. Klaim sekarang.",
    tiltClass: "rotate-[1.2deg] ml-3 sm:ml-7",
  },
  {
    id: "papa",
    initials: "PA",
    avatarBg: "bg-[#FFD8D8]",
    avatarText: "text-[#6E1D1D]",
    sender: "Papa (nomor baru)",
    timeAgo: "5 mnt",
    preview:
      "Ini Papa. HP lama rusak, tolong transfer dulu ya, nanti diganti.",
    tiltClass: "-rotate-[0.8deg] mr-1 sm:mr-3",
  },
];

export function LoginShieldLogo({
  lightText = true,
}: {
  lightText?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F7C02B] text-[#141B2D]"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
        </svg>
      </span>
      <span
        className={`font-display text-lg font-bold tracking-tight ${
          lightText ? "text-white" : "text-fg"
        }`}
      >
        Simulator Security
      </span>
    </div>
  );
}

export function GoogleMarkSvg() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0"
      fill="none"
    >
      <path
        d="M21.6 12.23c0-.72-.06-1.4-.19-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.35z"
        fill="#4285F4"
      />
      <path
        d="M12 22c2.7 0 4.96-.9 6.62-2.42l-3.24-2.5c-.9.6-2.04.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.58A9.99 9.99 0 0 0 12 22z"
        fill="#34A853"
      />
      <path
        d="M6.41 13.92a6 6 0 0 1 0-3.84V7.5H3.06a9.99 9.99 0 0 0 0 9l3.35-2.58z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.96c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.95 2.98 14.7 2 12 2A9.99 9.99 0 0 0 3.06 7.5l3.35 2.58C7.2 7.72 9.4 5.96 12 5.96z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function IncomingNotificationStack() {
  return (
    <div
      aria-label="Contoh pesan penipuan sehari-hari"
      className="space-y-3"
    >
      {INCOMING_CHAT_TEASERS.map((item) => (
        <div
          key={item.id}
          className={`flex items-start gap-3 rounded-[20px] rounded-tl-md bg-surface p-3.5 shadow-md transition-transform ${item.tiltClass}`}
        >
          <div
            aria-hidden="true"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-extrabold ${item.avatarBg} ${item.avatarText}`}
          >
            {item.initials}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <p className="truncate text-[13.5px] font-bold text-fg">
                {item.sender}
              </p>
              <span className="shrink-0 text-[11px] font-medium text-fg-subtle">
                {item.timeAgo}
              </span>
            </div>
            <p className="mt-0.5 text-[13px] leading-snug text-fg-muted">
              {item.preview}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
