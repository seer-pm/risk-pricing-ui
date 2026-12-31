import { useMemo } from "react";

import { Address } from "viem";

import { foresightCreditsAddress, useReadSDaiPreviewRedeem } from "@/generated";

import { useTokenBalance } from "@/hooks/useTokenBalance";

import { isUndefined } from "@/utils";

import { DEFAULT_CHAIN } from "@/consts";

interface UseCreditsBalanceResult {
  eoaCredits: bigint;
  walletCredits: bigint;
  totalCredits: bigint;
  eoaCreditsEquivalentXDAI: bigint | undefined;
  walletCreditsEquivalentXDAI: bigint | undefined;
  totalCreditsEquivalentXDAI: bigint;
  /** Credits that are not read yet, or could not be, count as 0 above */
  reads: { isPending: boolean; isError: boolean; refetch: () => unknown }[];
}

export function useCreditsBalance({
  account,
  tradeExecutor,
  isXDai = false,
}: {
  account?: Address;
  tradeExecutor?: Address;
  isXDai?: boolean;
}): UseCreditsBalanceResult {
  const eoaRead = useTokenBalance({
    address: account,
    token: foresightCreditsAddress,
  });
  const walletRead = useTokenBalance({
    address: tradeExecutor,
    token: foresightCreditsAddress,
  });

  const eoaCreditsData = eoaRead.data;
  const walletCreditsData = walletRead.data;

  const eoaCredits = eoaCreditsData?.value ?? 0n;
  const walletCredits = walletCreditsData?.value ?? 0n;
  const totalCredits = eoaCredits + walletCredits;

  const { data: eoaCreditsEquivalentXDAI } = useReadSDaiPreviewRedeem({
    chainId: DEFAULT_CHAIN.id,
    args: [eoaCredits],
    query: {
      enabled: !isUndefined(eoaCreditsData) && eoaCredits > 0 && isXDai,
      retry: false,
    },
  });
  const { data: walletCreditsEquivalentXDAI } = useReadSDaiPreviewRedeem({
    chainId: DEFAULT_CHAIN.id,
    args: [walletCredits],
    query: {
      enabled: !isUndefined(walletCreditsData) && walletCredits > 0 && isXDai,
      retry: false,
    },
  });

  const totalCreditsEquivalentXDAI = useMemo(() => {
    if (!isXDai) return undefined;
    const eoa = eoaCreditsEquivalentXDAI ?? 0n;
    const wallet = walletCreditsEquivalentXDAI ?? 0n;
    return eoa + wallet;
  }, [isXDai, eoaCreditsEquivalentXDAI, walletCreditsEquivalentXDAI]);

  return {
    eoaCredits,
    walletCredits,
    totalCredits,
    eoaCreditsEquivalentXDAI,
    walletCreditsEquivalentXDAI,
    totalCreditsEquivalentXDAI: totalCreditsEquivalentXDAI ?? 0n,
    reads: tradeExecutor ? [eoaRead, walletRead] : [eoaRead],
  };
}
