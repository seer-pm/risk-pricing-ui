"use client";

import Web3Context from "@/context/Web3Context";

import EmailUpdatesModal from "./EmailUpdatesModal";

/** The email dialog with the wallet code it signs in with. The header loads it by import() when it is opened. */
const EmailIsland: React.FC<React.ComponentProps<typeof EmailUpdatesModal>> = (
  props,
) => (
  <Web3Context>
    <EmailUpdatesModal {...props} />
  </Web3Context>
);

export default EmailIsland;
