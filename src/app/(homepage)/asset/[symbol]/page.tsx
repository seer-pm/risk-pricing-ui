"use client";

import { Suspense } from "react";

import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk asset page (risk.js), drawn from live data. */
export default function AssetPage() {
  return (
    <Suspense>
      <RiskPage page="asset" />
    </Suspense>
  );
}
