import { RiskAssetData, RiskProfile } from "@/consts/markets";

const CREDORA_GRAPHQL_URL = "https://api.staging.credora.io/graphql";

// Canonical ordering, same as the display_order values in the hardcoded
// RiskAssetDetailsMapping. The risk panel reorders these for display, so this
// is only the baseline order; icons are keyed by metric name.
const METRIC_ORDER = [
  "Asset Quality",
  "Governance",
  "Peg Track Record",
  "Protocol Security",
  "Reserves Management",
  "Regulatory/Legal Profile",
];

/**
 * Assets this market lists that Credora doesn't rate under that name. Confirmed
 * with Credora: weETH is the wrapped form of eETH and satUSD+ of satUSD, and
 * they assign the same risk to each pair. BUIDL-I is listed as plain BUIDL.
 * Keys and values are lowercased names.
 */
const ASSET_RATING_ALIASES: Record<string, string> = {
  weeth: "eeth",
  "satusd+": "satusd",
  "buidl-i": "buidl",
};

interface CredoraRatingItem {
  id: string;
  address: string;
  name: string;
  ratingType: string;
  Metrics?: {
    rating: string;
    psl: number | null;
    publishDate: string | null;
    totalNotches: number | null;
  } | null;
  riskProfiles: {
    metric_name: string;
    score: number | null;
    max_score: number;
    content: string;
  }[];
}

interface CredoraGraphqlResponse {
  data?: {
    ratings?: {
      totalCount: number;
      items: CredoraRatingItem[];
    } | null;
  };
  errors?: unknown;
}

const buildQuery = () => `
query {
ratings(filter: { product: ["assets"], chainId: 1, address: [] }, page: 0, limit: 100) {
totalCount
items {
id
address
name
chainId
protocol
ratingType
product
curator {
name
}
Metrics {
rating
psl
publishDate
}
riskProfiles {
metric_name
score
max_score
content
}
modifiers {
code
name
enabled
factors {
code
fields {
key
value
}
}
}
anchor {
pd
atsr_enabled
aqcr_enabled
aqcr {
fields {
key
value
}
}
atsr {
fields {
key
value
}
}

}
}
}
}
`;

function toRiskProfiles(
  items: CredoraRatingItem["riskProfiles"],
): RiskProfile[] {
  const sorted = [...items].sort((a, b) => {
    const ai = METRIC_ORDER.indexOf(a.metric_name);
    const bi = METRIC_ORDER.indexOf(b.metric_name);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return sorted.map((p, index) => ({
    score: p.score,
    content: p.content,
    max_score: p.max_score,
    metric_name: p.metric_name,
    display_order: index,
  }));
}

/**
 * Null rather than 0 when nothing is scored: Credora publishes the rating for
 * many assets before the metric breakdown, and a computed 0 was rendered as if
 * the asset had actually scored zero.
 */
function averageScore(profiles: RiskProfile[]): number | null {
  const scores = profiles
    .map((p) => p.score)
    .filter((s): s is number => s !== null && s !== undefined);
  if (!scores.length) return null;
  const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  return Math.round(avg * 100) / 100;
}

/** Every asset Credora rates, by lowercased name. Throws when Credora does not answer with ratings. */
export async function fetchCredoraAssets(): Promise<
  Record<string, RiskAssetData>
> {
  const clientSecret = process.env.CREDORA_API;
  if (!clientSecret) throw new Error("CREDORA_API is not set");
  const upstream = await fetch(CREDORA_GRAPHQL_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ClientSecret: clientSecret,
    },
    body: JSON.stringify({ query: buildQuery() }),
    cache: "no-store",
    signal: AbortSignal.timeout(6_000),
  });
  if (!upstream.ok)
    throw new Error(`Credora request failed (${upstream.status})`);

  const json: CredoraGraphqlResponse = await upstream.json();
  const items = json.data?.ratings?.items ?? [];
  // GraphQL reports its errors with a 200: an empty list is a failure, not "nothing is rated"
  if (!items.length) throw new Error("Credora sent no ratings");

  const result: Record<string, RiskAssetData> = {};
  for (const item of items) {
    const risk_profiles = toRiskProfiles(item.riskProfiles ?? []);
    const credora_slug = item.name.toLowerCase();
    result[credora_slug] = {
      metrics_rating: item.Metrics?.rating ?? "",
      address: item.address,
      rating_type: item.ratingType,
      avg_risk_score: averageScore(risk_profiles),
      risk_profiles,
      credora_slug,
    };
  }

  // Credora ships no entry for these, so they inherit the source asset's
  // rating. A real entry always wins, in case Credora starts listing them
  // directly. The spread keeps credora_slug pointing at the rated asset, so
  // the panel's "View on Credora" link still resolves.
  for (const [alias, source] of Object.entries(ASSET_RATING_ALIASES)) {
    if (result[alias] || !result[source]) continue;
    result[alias] = { ...result[source] };
  }

  return result;
}
