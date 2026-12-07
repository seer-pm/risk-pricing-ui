"use client";

import { Suspense } from "react";

import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk quarter page (risk.js), drawn from live data. */
export default function QuartersPage() {
  return (
    <Suspense>
      <RiskPage page="quarter" />
    </Suspense>
  );
}
