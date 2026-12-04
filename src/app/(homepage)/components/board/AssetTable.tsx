"use client";

import React, { useMemo, useState } from "react";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { assetHref, type BoardAsset, ratingRank } from "@/hooks/useBoardData";

import { CategoryDot, formatPp, ZonePill } from "@/components/infofi";

import { cn, formatPd } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

type SortKey = "name" | "cat" | "pd" | "quarter" | "rating" | "chg";

const SortIcon: React.FC<{ dir?: "asc" | "desc" }> = ({ dir }) => (
  <svg
    viewBox="0 0 24 24"
    className={cn("size-3.5", !dir && "opacity-40")}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    aria-hidden="true"
  >
    {dir === "asc" ? (
      <path d="m7 14 5-5 5 5" />
    ) : dir === "desc" ? (
      <path d="m7 10 5 5 5-5" />
    ) : (
      <path d="m8 9 4-4 4 4M8 15l4 4 4-4" />
    )}
  </svg>
);

/**
 * Every asset, sortable by any column. The whole row opens the asset; the
 * name is the real link, so keyboard and middle-click behave.
 */
const AssetTable: React.FC<{
  assets: BoardAsset[];
  changeLabel?: string;
}> = ({ assets, changeLabel }) => {
  const router = useRouter();
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "pd",
    dir: "desc",
  });

  const rows = useMemo(() => {
    const value = (a: BoardAsset): number | string => {
      switch (sort.key) {
        case "name":
          return a.name.toLowerCase();
        case "cat":
          return a.categoryLabel;
        case "rating": {
          const r = ratingRank(a.rating);
          return r < 0 ? 99 : r;
        }
        case "chg":
          return a.change ?? 0;
        case "quarter":
          return a.pdQuarter;
        default:
          return a.pd;
      }
    };
    return [...assets].sort((a, b) => {
      const va = value(a);
      const vb = value(b);
      const cmp =
        typeof va === "string"
          ? va.localeCompare(vb as string)
          : va - (vb as number);
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [assets, sort]);

  const header = (
    key: SortKey,
    long: string,
    short: string,
    className?: string,
  ) => {
    const active = sort.key === key;
    return (
      <th
        scope="col"
        aria-sort={
          active ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
        }
        className={className}
      >
        <button
          type="button"
          onClick={() =>
            setSort((prev) => ({
              key,
              dir:
                prev.key === key
                  ? prev.dir === "asc"
                    ? "desc"
                    : "asc"
                  : key === "name" || key === "cat" || key === "rating"
                    ? "asc"
                    : "desc",
            }))
          }
          className={cn(
            "hover:text-fg rounded-row inline-flex h-9 cursor-pointer items-center gap-1",
            active && "text-fg",
            FOCUS_RING,
          )}
        >
          <span className="max-md:hidden">{long}</span>
          <span className="md:hidden">{short}</span>
          <SortIcon dir={active ? sort.dir : undefined} />
        </button>
      </th>
    );
  };

  return (
    <div className="rounded-panel overflow-x-auto shadow-[inset_0_0_0_1px_var(--border)]">
      <table className="[&_td]:border-line w-full text-[13px] tabular-nums [&_td]:h-10 [&_td]:border-b [&_td]:px-3 [&_td]:whitespace-nowrap max-md:[&_td]:px-2 [&_th]:px-3 [&_th]:text-left [&_th]:whitespace-nowrap max-md:[&_th]:px-2">
        <caption className="sr-only">
          {assets.length} assets by yearly default risk. Column buttons sort.
        </caption>
        <thead className="text-fg-2 border-line border-b text-xs font-medium">
          <tr>
            {header("name", "Asset", "Asset", "sticky left-0 bg-surface")}
            {header("cat", "Category", "Cat.", "max-md:hidden")}
            {header("pd", "Default risk / yr", "Risk/yr", "text-right!")}
            {header(
              "quarter",
              "Per quarter",
              "Qtr",
              "text-right! max-md:hidden",
            )}
            <th scope="col" className="font-medium">
              Zone
            </th>
            {header("rating", "Credora", "Rating")}
            {changeLabel
              ? header(
                  "chg",
                  changeLabel,
                  "Change",
                  "text-right! max-md:hidden",
                )
              : null}
            <th scope="col" className="w-8 max-md:hidden">
              <span className="sr-only">Open</span>
            </th>
          </tr>
        </thead>
        <tbody className="bg-surface">
          {rows.map((asset) => (
            <tr
              key={asset.name}
              onClick={() => router.push(assetHref(asset.name))}
              className="hover:bg-surface-2 group cursor-pointer transition-colors last:[&_td]:border-b-0"
            >
              <td className="bg-surface group-hover:bg-surface-2 sticky left-0">
                <Link
                  href={assetHref(asset.name)}
                  onClick={(e) => e.stopPropagation()}
                  className={cn(
                    "text-fg rounded-row inline-flex min-h-9 items-center gap-2 font-medium group-hover:underline",
                    FOCUS_RING,
                  )}
                >
                  <CategoryDot category={asset.category} />
                  {asset.name}
                </Link>
              </td>
              <td className="text-fg-2 max-md:hidden">{asset.categoryLabel}</td>
              <td className="text-fg text-right font-mono">
                {formatPd(asset.pd)}
              </td>
              <td className="text-fg-2 text-right font-mono max-md:hidden">
                {formatPd(asset.pdQuarter)}
              </td>
              <td>
                <ZonePill zone={asset.zone} />
              </td>
              <td className={asset.rating ? "text-fg" : "text-fg-2"}>
                {asset.rating ?? "Not rated"}
              </td>
              {changeLabel ? (
                <td className="text-fg-2 text-right font-mono max-md:hidden">
                  {asset.change !== undefined ? formatPp(asset.change) : "–"}
                </td>
              ) : null}
              <td
                className="text-fg-2 text-right max-md:hidden"
                aria-hidden="true"
              >
                →
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default AssetTable;
