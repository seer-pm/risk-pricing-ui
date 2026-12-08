# User guides

Riskline's user guides, shown in the app at:

| Page | File |
|---|---|
| `/guide/beginner` (Help menu "App guide" and "FAQ", Quick guide, "How it works") | `beginner.md` |
| `/guide/advanced` ("Under the hood": Quick guide, "How the market prices default", position links) | `advanced.md` |

Edit the Markdown and the page updates; nothing else needs to change. The page is drawn by
`src/app/(homepage)/guide/[slug]/page.tsx` with the Riskline prose styles (`.rl-guide` in `src/app/riskline-app.css`).

- Headings get anchors from their text: `## Common questions` can be linked as `/guide/beginner#common-questions`
  (the Help menu's FAQ item uses that one, so keep the heading or update `src/components/layout/Header/Menu/Help.tsx`).
- Links starting with `http` open in a new tab with ↗; links like `/quarters` stay in the app.
- Screenshots live in `public/guide/` and are referenced as `/guide/name.png`. Take them at desktop width
  (2x pixel density), cropped to the part being explained, with no wallet address or personal data visible.
- A small picture (a dialog) can be capped in width: `![Alt text](/guide/help-menu.png "=400")`.
- Tables use the usual Markdown pipes; they scroll sideways on a phone.
