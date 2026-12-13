"use client";

import { Suspense } from "react";

import { RiskSkeleton } from "@/infofi/risk/parts";
import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk history page (risk.js), drawn from live data. */
export default function HistoryPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="sa-main">
          <RiskSkeleton page="history" />
        </main>
      }
    >
      <RiskPage page="history" />
    </Suspense>
  );
}
