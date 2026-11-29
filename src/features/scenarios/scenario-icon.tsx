import {
  ClipboardList,
  GraduationCap,
  Headset,
  MonitorSmartphone,
  Package,
  QrCode,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import type { ScenarioIconKey } from "@/types";

export function ScenarioIcon({
  iconKey,
  className = "h-4 w-4",
}: {
  iconKey: ScenarioIconKey;
  className?: string;
}) {
  switch (iconKey) {
    case "package":
      return <Package className={className} />;
    case "graduation_cap":
      return <GraduationCap className={className} />;
    case "headset":
      return <Headset className={className} />;
    case "shopping_bag":
      return <ShoppingBag className={className} />;
    case "clipboard_list":
      return <ClipboardList className={className} />;
    case "trending_up":
      return <TrendingUp className={className} />;
    case "qr_code":
      return <QrCode className={className} />;
    case "monitor_smartphone":
      return <MonitorSmartphone className={className} />;
  }
}
