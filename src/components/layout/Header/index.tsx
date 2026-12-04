"use client";
import { useEffect, useState } from "react";

import clsx from "clsx";
import { useToggle } from "react-use";

import Help from "./Menu/Help";

import DesktopNavbar from "./DesktopNavbar";
import MobileNavbar from "./MobileNavbar";

/**
 * InfoFi top bar: clear over the page glow at the top, frosted once the page
 * scrolls. Sticky, so it stays with the reader on the long board and the
 * prediction list.
 */
const Header: React.FC = () => {
  const [isHelpOpen, toggleIsHelpOpen] = useToggle(false);
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={clsx(
        "sticky top-0 z-30 w-full transition-[background-color,box-shadow] duration-150",
        isScrolled
          ? "bg-canvas/80 shadow-[0_1px_0_var(--border)] backdrop-blur-md"
          : "bg-transparent",
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center px-4 md:px-8">
        <DesktopNavbar {...{ toggleIsHelpOpen }} />
        <MobileNavbar {...{ toggleIsHelpOpen }} />
      </div>

      <Help {...{ toggleIsHelpOpen, isOpen: isHelpOpen }} />
    </header>
  );
};

export default Header;
