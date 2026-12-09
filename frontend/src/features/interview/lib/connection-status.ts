/**
 * Offline gating for the composer: typing always stays open (the draft is
 * saved on the device), but nothing that needs the server can start.
 */
export type ConnectionGateInput = {
  isOnline: boolean;
  /** Whether sending is otherwise allowed (not finished, not streaming). */
  canSend: boolean;
  /** Whether Repeat / Skip / End are otherwise enabled. */
  actionsEnabled: boolean;
};

export type ConnectionGate = {
  canSend: boolean;
  actionsEnabled: boolean;
  /** Why sending is held, to show in the composer hint. */
  blockReason: "offline" | null;
};

export function gateForConnection({
  isOnline,
  canSend,
  actionsEnabled,
}: ConnectionGateInput): ConnectionGate {
  if (isOnline) return { canSend, actionsEnabled, blockReason: null };
  return { canSend: false, actionsEnabled: false, blockReason: "offline" };
}
