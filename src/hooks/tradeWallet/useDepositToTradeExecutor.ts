import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Address, erc20Abi } from "viem";

import { sDaiAdapterAddress } from "@/generated";
import { config } from "@/wagmiConfig";

import { writeContract } from "@/utils/onGnosis";
import { waitForTransaction } from "@/utils/waitForTransaction";

import { sDAIAdapterAbi } from "@/abi/sDAIAdapter";
import { DEFAULT_CHAIN } from "@/consts";

interface DepositProps {
  /** The account this was started with: the Trade Wallet is its own */
  account: Address;
  tradeExecutor: Address;
  token: Address;
  amount: bigint;
  isXDai: boolean;
}

async function depositToTradeExecutor({
  account,
  tradeExecutor,
  token,
  amount,
  isXDai,
}: DepositProps) {
  const writePromise = isXDai
    ? writeContract(config, {
        account,
        address: sDaiAdapterAddress,
        abi: sDAIAdapterAbi,
        functionName: "depositXDAI",
        chainId: DEFAULT_CHAIN.id,
        args: [tradeExecutor],
        value: amount,
      })
    : writeContract(config, {
        account,
        address: token,
        abi: erc20Abi,
        functionName: "transfer",
        chainId: DEFAULT_CHAIN.id,
        args: [tradeExecutor, amount],
      });

  const result = await waitForTransaction(() => writePromise);
  if (!result.status) {
    throw result.error;
  }
  return result;
}

export const useDepositToTradeExecutor = (onSuccess?: () => unknown) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (props: DepositProps) => depositToTradeExecutor(props),
    onSuccess() {
      onSuccess?.();
      queryClient.refetchQueries({ queryKey: ["useTokenBalance"] });
      // wagmi's useBalance: an xDAI deposit leaves the account's native
      // balance stale, and the predict popup then counts the deposit twice
      queryClient.invalidateQueries({ queryKey: ["balance"] });
    },
  });
};
