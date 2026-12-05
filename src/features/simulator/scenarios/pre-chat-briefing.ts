import type { SimMode } from "../../sim/score";
import type { PreChatBriefingConfig, PreChatBriefingIconKey, ScenarioPackage } from "../engine/types";
import type { SimulationIdentityCardConfig } from "./form-config-types";
import { sc01PreChatBriefing } from "./SC-01/pre-chat-config";

export interface ResolvedPreChatBriefingItem {
  icon: PreChatBriefingIconKey;
  text: string;
}

export interface ResolvedPreChatBriefingView {
  initialWalletBalance: number;
  formattedInitialWallet: string;
  title: string;
  items: ResolvedPreChatBriefingItem[];
  goalText: string;
  modeFootnote: string;
  startButtonLabel: string;
  backButtonLabel: string;
  neutralCardTitle: string;
  neutralCardDescription: string;
  levelBadgeLabel: string;
  simulationCard?: SimulationIdentityCardConfig;
}

export function formatRupiahAmount(amount: number): string {
  return `Rp${Math.max(0, Math.round(amount)).toLocaleString("id-ID")}`;
}

export function formatFinalWalletSummaryLine(
  initialWalletBalance: number,
  finalWalletBalance: number,
): string {
  return `Saldo awal ${formatRupiahAmount(initialWalletBalance)}, saldo akhir ${formatRupiahAmount(finalWalletBalance)}`;
}

export function getScenarioPreChatBriefingConfig(
  pkg: Pick<ScenarioPackage, "preChatBriefing"> | null | undefined,
): PreChatBriefingConfig {
  return pkg?.preChatBriefing ?? sc01PreChatBriefing;
}

export function resolvePreChatBriefingView(
  pkg: Pick<ScenarioPackage, "preChatBriefing" | "formConfiguration"> | null | undefined,
  mode: SimMode,
): ResolvedPreChatBriefingView {
  const cfg = getScenarioPreChatBriefingConfig(pkg);
  const formattedInitialWallet = formatRupiahAmount(cfg.initialWalletBalance);

  return {
    initialWalletBalance: cfg.initialWalletBalance,
    formattedInitialWallet,
    title: cfg.title,
    items: cfg.items.map((item) => ({
      icon: item.icon,
      text: item.textTemplate.replaceAll("{initialWallet}", formattedInitialWallet),
    })),
    goalText: cfg.goalText,
    modeFootnote: mode === "exam" ? cfg.examModeFootnote : cfg.eduModeFootnote,
    startButtonLabel: cfg.startButtonLabel,
    backButtonLabel: cfg.backButtonLabel,
    neutralCardTitle: cfg.neutralCardTitle,
    neutralCardDescription: cfg.neutralCardDescription,
    levelBadgeLabel: cfg.levelBadgeLabel,
    ...(pkg?.formConfiguration?.simulationCard
      ? { simulationCard: pkg.formConfiguration.simulationCard }
      : {}),
  };
}
