"use client";

import { Suspense } from "react";

import RiskPage from "@/infofi/risk/RiskPage";

/** The winner's risk board page (risk.js), drawn from live data. */
export default function Home() {
  return (
    <Suspense>
      <RiskPage page="board" />
    </Suspense>
  );
}
