import type { ReactNode } from "react";
import { SimulationCallRootProvider } from "@/features/simulator/components/simulation-call-context";

export default function StudentScenarioSimulateLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <SimulationCallRootProvider>{children}</SimulationCallRootProvider>;
}
