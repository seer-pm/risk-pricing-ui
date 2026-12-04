"use client";
import React from "react";

import Link from "next/link";

import { RisklineLockup } from "@/components/brand";

import { cn } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

const Logo: React.FC = () => (
  <Link
    href="/"
    aria-label="Riskline by Seer, the board"
    className={cn("text-fg rounded-row flex min-h-11 items-center", FOCUS_RING)}
  >
    <RisklineLockup />
  </Link>
);

export default Logo;
