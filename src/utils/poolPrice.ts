/*
  Outcome prices from a pool's sqrtPriceX96, in plain bigint: the pages that only read do not need ethers and
  the Uniswap SDK, which hooks/liquidity/utils brings. No imports, so the node tests can load it as is.
*/

const SCALE = 10n ** 18n;
const TWO_POW_96 = 2n ** 96n;

/** [token0 price, token1 price], the same numbers as hooks/liquidity/utils sqrtPriceX96ToPrice at full precision */
export const poolPrices = (sqrtPriceX96: bigint): [number, number] => {
  const square = sqrtPriceX96 * sqrtPriceX96;
  const price0 = (square * SCALE) / TWO_POW_96 / TWO_POW_96;
  const price1 =
    (TWO_POW_96 * TWO_POW_96 * SCALE) / sqrtPriceX96 / sqrtPriceX96;
  return [toNumber(price0), toNumber(price1)];
};

/** formatUnits(value, 18), as a number */
const toNumber = (value: bigint) =>
  Number(`${value / SCALE}.${(value % SCALE).toString().padStart(18, "0")}`);
