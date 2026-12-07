/*
  The winner's icon element (<svg class="ef-icon">, ui.js icon()) for the few icons the kit's EfIcon does not
  carry. Lucide geometry (ISC) on a 24 grid, as ui.js draws them; book and mail are Lucide's own.
*/
const PATHS = {
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
    </>
  ),
  book: (
    <path
      d={
        "M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13" +
        "a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"
      }
    />
  ),
  mail: (
    <>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </>
  ),
  download: (
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
  ),
  upload: (
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
  ),
  wallet: (
    <>
      <path
        d={
          "M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3" +
          "a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"
        }
      />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </>
  ),
  external: (
    <path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
  ),
} as const;

export type WinnerIconName = keyof typeof PATHS;

export const WinnerIcon: React.FC<{
  name: WinnerIconName;
  size?: 14 | 16 | 20;
  className?: string;
}> = ({ name, size, className }) => (
  <svg
    className={[
      "ef-icon",
      size === 20 ? "ef-icon--20" : size === 14 ? "ef-icon--14" : "",
      className,
    ]
      .filter(Boolean)
      .join(" ")}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    {PATHS[name]}
  </svg>
);
