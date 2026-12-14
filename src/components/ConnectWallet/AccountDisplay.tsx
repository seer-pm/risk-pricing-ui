import React from "react";

import clsx from "clsx";
import Image from "next/image";
import Identicon from "react-jdenticon";
import { useToggle } from "react-use";
import { isAddress } from "viem";
import { normalize } from "viem/ens";
import { useAccount, useEnsAvatar, useEnsName } from "wagmi";

import { shortenAddress } from "@/utils";

import { DEFAULT_CHAIN } from "@/consts";
import { FOCUS_RING } from "@/consts/styles";

import AccountDetails from "./AccountDetails";

interface IIdenticonOrAvatar {
  size?: number;
  address?: `0x${string}`;
}

export const IdenticonOrAvatar: React.FC<IIdenticonOrAvatar> = ({
  size = 16,
  address: propAddress,
}) => {
  const { address: defaultAddress } = useAccount();
  const address = propAddress || defaultAddress;

  const { data: name } = useEnsName({
    address,
    chainId: 1,
  });
  const { data: avatar } = useEnsAvatar({
    name: normalize(name ?? ""),
    chainId: 1,
  });

  return avatar ? (
    <Image
      className="items-center rounded-[50%] object-cover"
      src={avatar}
      alt="avatar"
      width={size}
      height={size}
    />
  ) : (
    <div
      className="items-center"
      style={{ width: size.toString() + "px", height: size.toString() + "px" }}
    >
      <Identicon size={size} value={address} />
    </div>
  );
};

interface IAddressOrName {
  address?: `0x${string}`;
  className?: string;
}

export const AddressOrName: React.FC<IAddressOrName> = ({
  address: propAddress,
  className,
}) => {
  const { address: defaultAddress } = useAccount();
  const address = propAddress || defaultAddress;

  const { data } = useEnsName({
    address,
    chainId: 1,
  });

  return (
    <span {...{ className }}>
      {data ?? (isAddress(address!) ? shortenAddress(address) : address)}
    </span>
  );
};

export const ChainDisplay: React.FC = () => {
  const { chain, chainId } = useAccount();
  const isElsewhere = chainId !== DEFAULT_CHAIN.id;

  return (
    <small
      className={clsx(
        "relative ml-4 text-base",
        "before:absolute before:top-1/2 before:-left-4 before:-translate-y-1/2",
        "before:size-2 before:rounded-full",
        isElsewhere
          ? "text-(--warn) before:bg-(--warn)"
          : "text-klerosUIComponentsSuccess before:bg-klerosUIComponentsSuccess",
      )}
    >
      {chain?.name ?? "Another network"}
    </small>
  );
};

const AccountDisplay: React.FC = () => {
  const [isOpen, toggleIsOpen] = useToggle(false);
  return (
    <>
      {/* A button, not a div: this opens the account panel, and as a div it was
          unreachable by keyboard entirely. */}
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Account details"
        className={clsx(
          "bg-klerosUIComponentsLightBackground ease-ease cursor-pointer rounded-full transition",
          "flex content-center items-center justify-between px-3",
          FOCUS_RING,
        )}
        onClick={toggleIsOpen}
      >
        <div className="flex min-h-8 w-fit items-center gap-3">
          <IdenticonOrAvatar size={24} />
          <AddressOrName
            className={clsx(
              "text-klerosUIComponentsPrimaryText/80 hover:text-klerosUIComponentsPrimaryText text-sm",
              "transition-colors duration-200",
            )}
          />
        </div>
      </button>
      <AccountDetails {...{ isOpen, toggleIsOpen }} />
    </>
  );
};

export default AccountDisplay;
