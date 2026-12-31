import { Button, Card, Tooltip } from "@kleros/ui-components-library";
import clsx from "clsx";
import { useToggle } from "react-use";
import { useAccount } from "wagmi";

import { useOpenConnect } from "@/hooks/useOpenConnect";
import { usePredictionMarkets } from "@/hooks/usePredictionMarkets";

import EnsureChain from "@/components/EnsureChain";
import { NetworkNote, useOtherNetwork } from "@/components/GnosisAction";
import { Spin } from "@/components/StateBox";

import CheckOutline from "@/assets/svg/check-outline-button.svg";

import { PredictAllPopup } from "./PredictAllPopup";

const MaybeTooltip: React.FC<{
  enabled: boolean;
  text: string;
  children: React.ReactNode;
}> = ({ enabled, text, children }) =>
  enabled ? (
    <Tooltip text={text} place="top" small className="[&_small]:text-xs">
      {children}
    </Tooltip>
  ) : (
    <>{children}</>
  );

/**
 * The asset page's trade card (the winner's .if-trade): the same connect / switch / predict steps, as the
 * card's one full-width primary button (.if-trade-go) instead of a card of its own.
 */
const TradeGo: React.FC<{ enabled: boolean; onPredict: () => void }> = ({
  enabled,
  onPredict,
}) => {
  const { isConnected } = useAccount();
  const { openConnect, isOpening } = useOpenConnect();
  const { isElsewhere, network, problem, isAsking, askToSwitch, label } =
    useOtherNetwork();
  const cls = "ef-btn ef-btn--primary if-trade-go";
  if (!isConnected)
    return (
      <button
        type="button"
        className={cls}
        onClick={openConnect}
        aria-busy={isOpening || undefined}
      >
        {isOpening ? <Spin className="mr-2" /> : null}
        Connect to predict
      </button>
    );
  // Only once there is something to send: until then the card reads the same on every network
  if (isElsewhere && enabled)
    return (
      <>
        <NetworkNote isAsking={isAsking} problem={problem}>
          Your wallet is on {network}. Predicting needs Gnosis.
        </NetworkNote>
        <button type="button" className={cls} onClick={askToSwitch}>
          {label}
        </button>
      </>
    );
  return (
    <button
      type="button"
      className={cls}
      disabled={!enabled}
      title={
        enabled
          ? undefined
          : "Move a slider away from the market estimate to make a prediction."
      }
      onClick={onPredict}
    >
      Predict selected
    </button>
  );
};

const PredictAll = ({
  enabled,
  variant = "card",
}: {
  enabled: boolean;
  variant?: "card" | "trade";
}) => {
  const [isOpen, toggleIsOpen] = useToggle(false);
  const markets = usePredictionMarkets();

  if (variant === "trade")
    return (
      <>
        <TradeGo enabled={enabled} onPredict={toggleIsOpen} />
        {isOpen ? <PredictAllPopup {...{ isOpen, toggleIsOpen }} /> : null}
      </>
    );

  return (
    <Card
      round
      className={clsx(
        "border-gradient-purple-blue h-auto w-full rounded-xl border-none px-4 py-6 md:px-8",
        "flex flex-wrap items-start justify-center gap-x-8 gap-y-4",
        "md:flex-row md:items-center md:justify-between",
      )}
    >
      <h3 className="text-klerosUIComponentsPrimaryText text-base font-semibold">
        Predict all the estimates above
      </h3>
      <EnsureChain>
        {/* Wrapped only while disabled: otherwise the button is a dead control
            with no explanation, but on an enabled button the hint is noise. */}
        <MaybeTooltip
          enabled={!enabled}
          text="Move a slider away from the market estimate to make a prediction."
        >
          <Button
            icon={
              <CheckOutline
                className={clsx(
                  "mr-2 size-4",
                  markets.length === 0
                    ? ["[&_path]:fill-klerosUIComponentsStroke"]
                    : ["[&_path]:fill-klerosUIComponentsWhiteBackground"],
                )}
              />
            }
            text="Predict selected"
            onPress={toggleIsOpen}
            isDisabled={!enabled}
          />
        </MaybeTooltip>
        {isOpen ? <PredictAllPopup {...{ isOpen, toggleIsOpen }} /> : null}
      </EnsureChain>
    </Card>
  );
};

export default PredictAll;
