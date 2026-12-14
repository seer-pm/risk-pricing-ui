import { formatUnits, parseEther } from "viem";

import { useReadSDaiPreviewRedeem } from "@/generated";

import { DEFAULT_CHAIN } from "@/consts";

export const useSDaiPrice = () => {
  const { data: value, isLoading } = useReadSDaiPreviewRedeem({
    chainId: DEFAULT_CHAIN.id,
    args: [parseEther("1")],
    query: {
      staleTime: 5000,
    },
  });

  const price = parseFloat(formatUnits(value ?? 0n, 18));

  return { price, isLoading };
};
