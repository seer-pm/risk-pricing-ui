"use client";

import { Suspense } from "react";

import { RiskSkeleton } from "@/infofi/risk/parts";
import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk asset page (risk.js), drawn from live data. */
export default function AssetPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="sa-main">
          <RiskSkeleton page="asset" />
        </main>
      }
    >
      <RiskPage page="asset" />
    </Suspense>
  );
}
