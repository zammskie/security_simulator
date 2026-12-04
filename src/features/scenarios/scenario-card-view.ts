import { getScenarioById } from "../simulator/scenarios/registry";
import { THREAT_CATEGORY_LABEL } from "../../lib/format";
import type { ScenarioId, StudentScenarioState, ThreatCategory } from "../../types";

export type ScenarioListModeSelection = "edu" | "exam" | null;

export const SCENARIO_MODE_STORAGE_KEY = "sas_scenarios_selected_mode";

export function resolveLinkedScenarioPracticeLabel(
  mode: ScenarioListModeSelection,
): string {
  if (mode === "exam") {
    return "Pesan dari kurir";
  }
  return "Kurir Kilat Express";
}

const EDU_SHORT_MODUS_TAG: Record<ThreatCategory, string> = {
  MALWARE_APK: "Paket APK",
  AUTHORITY_IMPERSONATION: "Penyamaran",
  ACCOUNT_OTP_THEFT: "Kode OTP",
  MARKETPLACE_FRAUD: "Belanja Online",
  TASK_SCAM: "Kerja Paruh Waktu",
  INVESTMENT_SCAM: "Investasi",
  QRIS_MANIPULATION: "Kode QRIS",
  REMOTE_ACCESS_SCAM: "Akses Jarak Jauh",
};

const INBOX_CONTACT_META: Partial<
  Record<
    ScenarioId,
    {
      eduSenderName: string;
      initials: string;
      eduChatPreview: string;
    }
  >
> = {
  "SC-01": {
    eduSenderName: "Kurir Kilat Express",
    initials: "KK",
    eduChatPreview:
      "Kak, alamat paketnya nggak kebaca kena hujan. Tolong dibalas sebentar ya...",
  },
  "SC-02": {
    eduSenderName: "Bagian Kesiswaan",
    initials: "BK",
    eduChatPreview:
      "Selamat sore, kami dari bagian kesiswaan sedang rekap cepat peserta praktik kelas X BC 1...",
  },
};

export interface ScenarioCatalogCardView {
  isPlayable: boolean;
  isSpoilerHidden: boolean;
  initials: string;
  cardTitle: string;
  cardSubtitle: string | null;
  cardDescription: string;
  levelBadgeLabel: string;
  categoryLabel: string | null;
  shortModusTag: string | null;
  learningGoalText: string | null;
  primaryCtaLabel: string;
  showBriefingDetailLink: boolean;
  resolvedSimMode: "edu" | "exam";
}

/**
 * Menghasilkan data tampilan kartu skenario yang bebas bocoran pada Mode Asesmen
 * maupun ketika siswa belum memilih mode (`selectedMode === null`).
 */
export function resolveScenarioCatalogCardView(
  entry: StudentScenarioState,
  selectedMode: ScenarioListModeSelection,
): ScenarioCatalogCardView {
  const { scenario } = entry;
  const pkg = getScenarioById(scenario.id);
  const preChat = pkg?.preChatBriefing;
  const contact = INBOX_CONTACT_META[scenario.id];
  const isPlayable = scenario.developmentStatus !== "PLANNED";
  const isSpoilerHidden = selectedMode !== "edu";
  const resolvedSimMode: "edu" | "exam" = selectedMode === "exam" ? "exam" : "edu";

  const neutralTitle = preChat?.neutralCardTitle ?? "Pesan masuk baru";
  const neutralDescription =
    preChat?.neutralCardDescription ??
    "Sebuah nomor baru menghubungimu. Tentukan sendiri langkahmu.";
  const levelBadgeLabel = preChat?.levelBadgeLabel ?? "Level 1";

  const initials = isSpoilerHidden && isPlayable
    ? "PK"
    : contact?.initials ??
      scenario.title
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0] ?? "")
        .join("")
        .toUpperCase();

  if (!isPlayable) {
    return {
      isPlayable: false,
      isSpoilerHidden,
      initials,
      cardTitle: isSpoilerHidden ? `Skenario ${scenario.code}` : scenario.title,
      cardSubtitle: null,
      cardDescription: "Segera hadir",
      levelBadgeLabel,
      categoryLabel: isSpoilerHidden
        ? null
        : THREAT_CATEGORY_LABEL[scenario.category],
      shortModusTag: null,
      learningGoalText: null,
      primaryCtaLabel: "Segera hadir",
      showBriefingDetailLink: !isSpoilerHidden,
      resolvedSimMode,
    };
  }

  if (isSpoilerHidden) {
    return {
      isPlayable: true,
      isSpoilerHidden: true,
      initials,
      cardTitle: neutralTitle,
      cardSubtitle: null,
      cardDescription: neutralDescription,
      levelBadgeLabel,
      categoryLabel: null,
      shortModusTag: null,
      learningGoalText: null,
      primaryCtaLabel: "Mulai simulasi",
      showBriefingDetailLink: false,
      resolvedSimMode,
    };
  }

  return {
    isPlayable: true,
    isSpoilerHidden: false,
    initials,
    cardTitle: contact?.eduSenderName ?? scenario.title,
    cardSubtitle: scenario.title,
    cardDescription: contact?.eduChatPreview ?? scenario.teaser,
    levelBadgeLabel,
    categoryLabel: THREAT_CATEGORY_LABEL[scenario.category],
    shortModusTag:
      EDU_SHORT_MODUS_TAG[scenario.category] ??
      THREAT_CATEGORY_LABEL[scenario.category],
    learningGoalText: scenario.learningGoals[0] ?? null,
    primaryCtaLabel: "Mulai simulasi",
    showBriefingDetailLink: true,
    resolvedSimMode: "edu",
  };
}
