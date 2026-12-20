/*
  What a wallet paid and got, read from the transfers the chain recorded. No imports, so the node tests can load it
  as is.
*/

type Log = { address: string; topics: readonly string[]; data: string };

/** keccak256("Transfer(address,address,uint256)") */
const TRANSFER =
  "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

/** Per token (lowercase address): below zero is paid, above zero received. What only passed through is left out. */
export const netMoves = (
  receipts: { logs: readonly Log[] }[],
  holder: string,
): Map<string, bigint> => {
  const me = holder.toLowerCase();
  const net = new Map<string, bigint>();
  for (const { logs } of receipts) {
    for (const { address, topics, data } of logs) {
      if (topics[0] !== TRANSFER || topics.length !== 3) continue;
      const [from, to] = topics
        .slice(1)
        .map((topic) => `0x${topic.slice(-40)}`.toLowerCase());
      const value = BigInt(data);
      const moved = (to === me ? value : 0n) - (from === me ? value : 0n);
      const token = address.toLowerCase();
      net.set(token, (net.get(token) ?? 0n) + moved);
    }
  }
  return new Map([...net].filter(([, amount]) => amount !== 0n));
};
