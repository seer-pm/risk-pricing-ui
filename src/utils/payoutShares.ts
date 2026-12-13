/**
 * Each outcome's share of the collateral once the market has resolved (numerator / denominator), or undefined
 * before that. Until the Seer API reports the payouts, the winners found on-chain split it equally.
 */
export const payoutShares = (
  numerators: readonly (bigint | string)[] | undefined,
  winningOutcomes: readonly boolean[] | null | undefined,
) => {
  const total = (numerators ?? []).reduce<bigint>(
    (sum, n) => sum + BigInt(n),
    0n,
  );
  if (numerators && total > 0n)
    return numerators.map((n) => Number(n) / Number(total));
  const winners = winningOutcomes?.filter(Boolean).length;
  return winners
    ? winningOutcomes!.map((won) => (won ? 1 / winners : 0))
    : undefined;
};
