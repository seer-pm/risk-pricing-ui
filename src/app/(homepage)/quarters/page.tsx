"use client";

import { Suspense } from "react";

import { RiskSkeleton } from "@/infofi/risk/parts";
import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk quarter page (risk.js), drawn from live data. */
export default function QuartersPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="sa-main">
          <RiskSkeleton page="quarter" />
        </main>
      }
    >
      <RiskPage page="quarter" />
    </Suspense>
  );
}
