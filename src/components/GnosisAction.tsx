import { useEffect, useState } from "react";

import { useAccount } from "wagmi";

import { NotOnGnosisError, switchToGnosis } from "@/utils/onGnosis";

import { DEFAULT_CHAIN } from "@/consts";

import { KitButton } from "./KitDialog";

/** A connected wallet on another network, and the one press that asks it to switch */
export const useOtherNetwork = () => {
  const { isConnected, chainId, chain } = useAccount();
  const [isAsking, setIsAsking] = useState(false);
  const [problem, setProblem] = useState<string>();
  // what went wrong belongs to the network it went wrong on
  useEffect(() => setProblem(undefined), [chainId]);

  const askToSwitch = async () => {
    setIsAsking(true);
    setProblem(undefined);
    try {
      await switchToGnosis();
    } catch (e) {
      setProblem(e instanceof Error ? e.message : String(e));
    } finally {
      setIsAsking(false);
    }
  };

  return {
    isElsewhere: isConnected && chainId !== DEFAULT_CHAIN.id,
    /** wagmi only knows the names of the app's own networks */
    network: chain?.name ?? "another network",
    problem,
    askToSwitch,
    // Stays ready to press while the wallet decides: a wallet window is easily lost, and the next press brings it back
    label: isAsking ? "Check your wallet…" : `Switch to ${DEFAULT_CHAIN.name}`,
  };
};

export const NetworkNote: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => (
  <p className="rl-net-note" role="status">
    {children}
  </p>
);

/**
 * Around the button that has the wallet sign or send something. On another network it is "Switch to Gnosis"
 * first, with the reason above it, and the button itself again after the switch.
 */
const GnosisAction: React.FC<{
  /** What was sent is under way: its own button shows that */
  busy?: boolean;
  /** Of the last try: shown if the network stopped it */
  error?: Error | null;
  children: React.ReactNode;
}> = ({ busy, error, children }) => {
  const { isElsewhere, network, problem, askToSwitch, label } =
    useOtherNetwork();
  const stopped =
    error instanceof NotOnGnosisError && !busy ? error.message : undefined;
  if (isElsewhere && !busy)
    return (
      <>
        <NetworkNote>
          {problem ??
            stopped ??
            `Your wallet is on ${network}. This needs Gnosis.`}
        </NetworkNote>
        <KitButton onClick={askToSwitch}>{label}</KitButton>
      </>
    );
  return (
    <>
      {stopped ? <NetworkNote>{stopped}</NetworkNote> : null}
      {children}
    </>
  );
};

export default GnosisAction;
