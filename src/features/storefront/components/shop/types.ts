// The plain values the shop parts take from their host (the service editor). No type of another feature is used here.

/**
 * The latest automatic publish that did not put a service on the shop, for a service that still has no shop page: the server's reason
 * (a word of its closed list, shown in words), its detail, and when it was tried. The run it came from (`runId`) is not shown: there is
 * no run screen any more (decision 047).
 */
export type ShopPublishFailure = {
  runId?: number;
  reason: string;
  detail?: string | null;
  at: string;
};
