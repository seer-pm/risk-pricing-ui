"use client";

import { Suspense } from "react";

import { RiskSkeleton } from "@/infofi/risk/parts";
import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk board page (risk.js), drawn from live data. */
export default function Home() {
  return (
    <Suspense
      fallback={
        <main id="main" className="sa-main">
          <RiskSkeleton page="board" />
        </main>
      }
    >
      <RiskPage page="board" />
    </Suspense>
  );
}
