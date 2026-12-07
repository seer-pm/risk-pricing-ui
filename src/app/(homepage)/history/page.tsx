"use client";

import { Suspense } from "react";

import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk history page (risk.js), drawn from live data. */
export default function HistoryPage() {
  return (
    <Suspense>
      <RiskPage page="history" />
    </Suspense>
  );
}
