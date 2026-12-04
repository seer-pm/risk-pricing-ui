"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

import { isNavActive, NAV_ITEMS } from "../seerApps";

const NavLinks: React.FC<{ vertical?: boolean; onNavigate?: () => void }> = ({
  vertical = false,
  onNavigate,
}) => {
  const pathname = usePathname() ?? "/";
  return (
    <nav
      aria-label="Riskline"
      className={cn(vertical ? "grid gap-0.5" : "flex gap-1")}
    >
      {NAV_ITEMS.map(({ label, href }) => {
        const active = isNavActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "rounded-row inline-flex items-center px-3 font-medium transition-colors duration-150",
              vertical ? "text-fg h-12 text-base" : "h-10 text-sm",
              active
                ? "bg-surface-2 text-fg shadow-[inset_0_-2px_0_var(--accent)]"
                : "text-fg-2 hover:text-fg",
              FOCUS_RING,
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
};

export default NavLinks;
