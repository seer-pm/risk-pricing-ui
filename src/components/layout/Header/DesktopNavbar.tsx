import ConnectWallet from "@/components/ConnectWallet";
import EmailUpdates from "@/components/EmailUpdates";
import LightButton from "@/components/LightButton";
import QuickGuideButton from "@/components/QuickGuideButton";
import ThemeToggle from "@/components/ThemeToggle";

import HelpIcon from "@/assets/menu-icons/help.svg";

import { cn } from "@/utils";

import { FOCUS_RING } from "@/consts/styles";

import Logo from "./Logo";
import NavLinks from "./NavLinks";

interface IDesktopNavbar {
  toggleIsHelpOpen: () => void;
}

const DesktopNavbar: React.FC<IDesktopNavbar> = ({ toggleIsHelpOpen }) => {
  return (
    <div className="relative hidden h-16 w-full items-center gap-6 lg:flex">
      <Logo />
      <NavLinks />

      <div className="ml-auto flex items-center gap-2">
        <a
          href="https://app.seer.pm"
          target="_blank"
          rel="noreferrer noopener"
          className={cn(
            "text-fg-2 hover:text-fg rounded-row inline-flex h-10 items-center px-3 text-sm",
            FOCUS_RING,
          )}
        >
          Seer app
        </a>
        <QuickGuideButton />
        <span
          className="text-fg-2 inline-flex items-center gap-1.5 px-1 text-xs whitespace-nowrap"
          title="Every market here runs on Gnosis"
        >
          <span className="size-2 rounded-full bg-[#04795b] dark:bg-[#2fb088]" />
          Gnosis
        </span>
        <ConnectWallet text="Connect wallet" variant="pill" />
        <div className="flex items-center">
          <EmailUpdates />
          <LightButton
            ariaLabel="Help"
            text=""
            onPress={toggleIsHelpOpen}
            icon={<HelpIcon className="size-4" />}
            className="flex min-h-8 items-center"
          />
          <ThemeToggle />
        </div>
      </div>
    </div>
  );
};

export default DesktopNavbar;
