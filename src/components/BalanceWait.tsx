import { Unread, Wait } from "./StateBox";

/** In place of "Available: …" until the balance is known. A balance that could not be read is never shown as 0. */
export const BalanceWait: React.FC<{
  isUnreadable?: boolean;
  isRetrying?: boolean;
  onRetry: () => unknown;
}> = ({ isUnreadable, isRetrying, onRetry }) =>
  isUnreadable ? (
    <Unread onRetry={onRetry} isRetrying={isRetrying}>
      Could not read your balance.
    </Unread>
  ) : (
    <Wait>Reading your balance…</Wait>
  );
