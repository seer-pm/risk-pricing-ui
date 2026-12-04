import { Button, Modal } from "@kleros/ui-components-library";
import clsx from "clsx";
import { useToggle } from "react-use";
import { useAccount, useDisconnect } from "wagmi";

import ConnectWallet from "@/components/ConnectWallet";
import { CopiableAddressDisplay } from "@/components/ConnectWallet/AccountDetails";
import {
  ChainDisplay,
  IdenticonOrAvatar,
} from "@/components/ConnectWallet/AccountDisplay";
import EmailUpdates from "@/components/EmailUpdates";
import LightButton from "@/components/LightButton";
import QuickGuideButton from "@/components/QuickGuideButton";
import ThemeToggle from "@/components/ThemeToggle";

import HelpIcon from "@/assets/menu-icons/help.svg";
import HamburgerIcon from "@/assets/svg/hamburger.svg";

import { SEER_APPS } from "../seerApps";

import Logo from "./Logo";
import NavLinks from "./NavLinks";

interface IMobileNavbar {
  toggleIsHelpOpen: () => void;
}

/** Below 1024px the nav, the Seer apps and the account move into a sheet. */
const MobileNavbar: React.FC<IMobileNavbar> = ({ toggleIsHelpOpen }) => {
  const { isConnected } = useAccount();
  const [isMenuOpen, toggleIsMenuOpen] = useToggle(false);
  const { disconnect } = useDisconnect();

  return (
    <>
      <div className="relative flex h-16 w-full items-center justify-between lg:!hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LightButton
            ariaLabel="Open menu"
            text=""
            icon={<HamburgerIcon />}
            onPress={toggleIsMenuOpen}
          />
        </div>
      </div>
      <Modal
        className={clsx(
          "mt-16 h-auto max-h-[80vh] w-full overflow-y-auto px-4 py-6",
          "absolute top-0 left-0 flex flex-col gap-5",
          "rounded-panel bg-surface shadow-overlay border-none",
          "animate-slide-in-top",
        )}
        isOpen={isMenuOpen}
        onOpenChange={toggleIsMenuOpen}
        isDismissable
      >
        <p className="text-fg text-base font-medium">Riskline by Seer</p>
        <NavLinks vertical onNavigate={toggleIsMenuOpen} />

        <div>
          <p className="text-fg-2 mb-2 text-xs">Seer apps</p>
          <ul className="grid gap-0.5">
            {SEER_APPS.map((app) => (
              <li key={app.name}>
                <a
                  href={app.href}
                  target={"current" in app ? undefined : "_blank"}
                  rel="noreferrer noopener"
                  aria-current={"current" in app ? "page" : undefined}
                  className={clsx(
                    "text-fg rounded-row flex min-h-11 items-center justify-between gap-3 px-3 text-sm",
                    "current" in app ? "bg-surface-2" : "hover:bg-surface-2",
                  )}
                >
                  <b className="font-medium">{app.name}</b>
                  <span className="text-fg-2 text-xs">{app.note}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <hr className="border-line w-full" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          {isConnected ? (
            <>
              <div className="flex flex-col items-start gap-4 md:items-center">
                <div className="flex gap-2">
                  <IdenticonOrAvatar size={24} />
                  <CopiableAddressDisplay />
                </div>
                <ChainDisplay />
              </div>
              <Button
                small
                variant="secondary"
                text="Disconnect"
                onPress={() => disconnect()}
              />
            </>
          ) : (
            <ConnectWallet text="Connect wallet" className="w-full" />
          )}
        </div>

        <hr className="border-line w-full" />
        <div>
          <QuickGuideButton
            className={clsx(
              "[&_.button-text]:text-fg! [&_.button-text]:text-base",
              "[&>svg_path]:fill-fg-2 [&_.button-svg]:mr-2",
              "hover:[&>svg_path]:fill-fg",
            )}
          />
          <LightButton
            className={clsx("[&>p]:text-fg [&>p]:ml-2 [&>p]:font-normal")}
            text="Help"
            icon={<HelpIcon className={clsx("size-4")} />}
            onPress={toggleIsHelpOpen}
          />
          <EmailUpdates withText />
          <ThemeToggle withText />
        </div>
      </Modal>
    </>
  );
};

export default MobileNavbar;
