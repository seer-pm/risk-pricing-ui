/*
  Every 10 minutes, asks the live site for /api/board, so the CDN always holds a copy young enough to serve
  (src/app/api/board/route.ts: 15 minutes). Without it the first visitor after a quiet spell waits a few seconds
  for the market to be read and solved. Netlify runs scheduled functions on the published site only, never on
  deploy previews. To stop it, delete this file.
*/
export default async () => {
  const res = await fetch(`${process.env.URL}/api/board`, {
    signal: AbortSignal.timeout(20_000),
  });
  console.log(`board ${res.status}`, res.headers.get("cache-status"));
};

export const config = { schedule: "*/10 * * * *" };
