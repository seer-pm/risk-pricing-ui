/* No imports, so the node tests can load it as is. */

/** Where Reown keeps the network the last wallet was on */
const KEY = "@appkit/active_caip_network_id";

/**
 * Forgets a last wallet that was on a network other than `wanted`: Reown would start on that network, and ask
 * the next wallet for it. A wallet that is still connected says itself where it is.
 */
export const forgetOtherNetwork = (
  wanted: string,
  storage: () => Pick<Storage, "getItem" | "setItem">,
): void => {
  try {
    const saved = storage().getItem(KEY);
    if (saved && saved !== wanted) storage().setItem(KEY, wanted);
  } catch {
    // on the server, or storage is blocked
  }
};
