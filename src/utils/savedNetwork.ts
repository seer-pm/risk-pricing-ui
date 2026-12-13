/* No imports, so the node tests can load it as is. */

/** Where Reown keeps the network the last wallet was on */
const KEY = "@appkit/active_caip_network_id";

/**
 * Whether the last wallet was on a network other than `wanted`, which happens with a phone wallet that has no
 * Gnosis. Forgets it as well: Reown would cover every page with a "Switch network" dialog that neither its
 * close button nor its Disconnect closes, even with no wallet connected.
 */
export const forgetOtherNetwork = (
  wanted: string,
  storage: () => Pick<Storage, "getItem" | "setItem">,
): boolean => {
  try {
    const saved = storage().getItem(KEY);
    if (!saved || saved === wanted) return false;
    storage().setItem(KEY, wanted);
    return true;
  } catch {
    // on the server, or storage is blocked
    return false;
  }
};
