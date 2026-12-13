import type { Metadata } from "next";

import { Marked, Renderer } from "marked";
import Link from "next/link";
import { notFound } from "next/navigation";

import advanced from "@/content/guides/advanced.md";
import beginner from "@/content/guides/beginner.md";

import { pageMetadata } from "@/consts/metadata";

/*
  The user guides, written in Markdown in src/content/guides and drawn here in the winner's prose style.
  To change a guide, edit its .md file; screenshots live in public/guide/.
*/
const GUIDES = {
  beginner: {
    title: "Beginner guide",
    description:
      "How to read Riskline's default risks and make your first prediction, step by step.",
    source: beginner,
  },
  advanced: {
    title: "Under the hood",
    description:
      "How Riskline turns one market's prices into a default risk for each DeFi asset.",
    source: advanced,
  },
} as const;

type Slug = keyof typeof GUIDES;

export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.keys(GUIDES).map((slug) => ({ slug }));

export const generateMetadata = ({
  params,
}: {
  params: { slug: string };
}): Metadata => {
  const guide = GUIDES[params.slug as Slug];
  return guide
    ? pageMetadata({
        title: guide.title,
        description: guide.description,
        path: `/guide/${params.slug}`,
      })
    : {};
};

const slugify = (text: string) =>
  text
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;|&#\d+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const renderer = new Renderer();
// Headings get ids, so a section can be linked (/guide/beginner#getting-help)
renderer.heading = (text, depth, raw) =>
  `<h${depth} id="${slugify(raw)}">${text}</h${depth}>\n`;
// Links that leave Riskline open in a new tab
renderer.link = (href, title, text) => {
  const external = /^https?:\/\//.test(href);
  return `<a href="${href}"${title ? ` title="${title}"` : ""}${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${text}${external ? " ↗" : ""}</a>`;
};
// ![alt](/guide/x.png "=440") draws the picture at most 440px wide (for small dialogs); any other title is a tooltip
renderer.image = (href, title, text) => {
  const width = title?.match(/^=(\d+)$/)?.[1];
  const tip = title && !width ? ` title="${title}"` : "";
  const size = width ? ` style="width:${width}px"` : "";
  return `<img src="${href}" alt="${text}"${tip}${size} loading="lazy">`;
};
// Tables scroll sideways on a phone instead of widening the page
renderer.table = (header, body) =>
  `<div class="ef-table-wrap"><table class="ef-table"><thead>${header}</thead><tbody>${body}</tbody></table></div>\n`;

const markdown = new Marked({ renderer, gfm: true });

export default function GuidePage({ params }: { params: { slug: string } }) {
  const guide = GUIDES[params.slug as Slug];
  if (!guide) notFound();
  const html = markdown.parse(guide.source, { async: false }) as string;
  const others = (Object.keys(GUIDES) as Slug[]).filter(
    (s) => s !== params.slug,
  );

  return (
    <main id="main" className="sa-main">
      <nav className="rp-crumbs" aria-label="Breadcrumb">
        <ol>
          <li>
            <Link href="/">Board</Link>
          </li>
          <li>
            <span aria-current="page">{guide.title}</span>
          </li>
        </ol>
      </nav>
      <article
        className="ef-prose rl-guide"
        dangerouslySetInnerHTML={{ __html: html }}
      />
      <p className="rp-quiet">
        {others.map((s) => (
          <Link key={s} href={`/guide/${s}`}>
            {GUIDES[s].title} →
          </Link>
        ))}
        <Link href="/">The board →</Link>
      </p>
    </main>
  );
}
