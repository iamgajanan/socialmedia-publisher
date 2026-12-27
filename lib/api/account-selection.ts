type SelectableAccount = { id: string; platform: string };

/**
 * Narrow connected accounts to explicitly requested ones. Platforms without a
 * requested account keep their existing default selection.
 */
export function selectRequestedAccounts<T extends SelectableAccount>(
  accounts: T[],
  accountIds: string[],
): { ok: true; accounts: T[] } | { ok: false; message: string } {
  if (!accountIds.length) return { ok: true, accounts };
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const selected = new Map<string, T>();
  for (const id of accountIds) {
    const account = byId.get(id);
    if (!account) return { ok: false, message: `Account ${id} is not connected for the requested platforms.` };
    if (selected.has(account.platform)) return { ok: false, message: `Select only one ${account.platform} account per request.` };
    selected.set(account.platform, account);
  }
  return { ok: true, accounts: accounts.filter((account) => !selected.has(account.platform) || selected.get(account.platform) === account) };
}
