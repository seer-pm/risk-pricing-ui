import { useReadGnosisRouterGetWinningOutcomes } from "@/generated";

import { DEFAULT_CHAIN } from "@/consts";

export const useGetWinningOutcomes = (
  conditionId: `0x${string}` | undefined,
) => {
  return useReadGnosisRouterGetWinningOutcomes({
    chainId: DEFAULT_CHAIN.id,
    args: conditionId ? [conditionId] : undefined,
    query: { enabled: !!conditionId },
  });
};
