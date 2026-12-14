import { Copiable } from "@kleros/ui-components-library";
import clsx from "clsx";
import Link from "next/link";
import { useAccount, useDisconnect } from "wagmi";

import { DialogActions, KitButton, KitDialog } from "@/components/KitDialog";

import { DEFAULT_CHAIN } from "@/consts";

import {
  AddressOrName,
  ChainDisplay,
  IdenticonOrAvatar,
} from "./AccountDisplay";

interface IAccountDetails {
  isOpen?: boolean;
  toggleIsOpen: () => void;
}
const AccountDetails: React.FC<IAccountDetails> = ({
  isOpen,
  toggleIsOpen,
}) => {
  const { disconnect } = useDisconnect();

  return (
    <KitDialog isOpen={!!isOpen} onClose={toggleIsOpen} title="Account">
      <div className="rl-account-dialog">
        <IdenticonOrAvatar size={56} />
        <CopiableAddressDisplay />
        <ChainDisplay />
      </div>
      <DialogActions>
        <KitButton variant="secondary" onClick={() => disconnect()}>
          Disconnect
        </KitButton>
      </DialogActions>
    </KitDialog>
  );
};

export const CopiableAddressDisplay: React.FC = () => {
  const { address } = useAccount();

  const explorerUrl = `${DEFAULT_CHAIN.blockExplorers.default.url}/address/${address}`;
  return (
    <Copiable copiableContent={address ?? ""} tooltipProps={{ small: true }}>
      <Link href={explorerUrl} target="_blank" rel="noopener noreferrer">
        <AddressOrName
          className={clsx(
            "text-klerosUIComponentsPrimaryText hover:text-klerosUIComponentsPrimaryBlue hover:underline",
            "cursor-pointer",
          )}
        />
      </Link>
    </Copiable>
  );
};
export default AccountDetails;
