/**
 * Checks whether a Maps SDK rejection or error payload represents a quota
 * exhaustion event and dispatches the top-level 'gmp-quota-exceeded' event.
 * Avoids false positives on empty results, 404s, or generic network issues.
 */
export function isQuotaError(err: unknown): boolean {
  if (!err) return false;
  const record = err as {
    status?: unknown;
    code?: unknown;
    message?: unknown;
  };
  const status = String(record.status ?? record.code ?? '').toUpperCase();
  if (
    status === '429' ||
    status === 'RESOURCE_EXHAUSTED' ||
    status === 'OVER_QUERY_LIMIT'
  ) {
    return true;
  }
  const msg =
    err instanceof Error ? err.message : String(record.message ?? err);
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('OverQuotaMapError') ||
    msg.includes('QuotaExceededError') ||
    /\b429\b/.test(msg)
  );
}

export function notifyIfQuotaExceeded(err: unknown): boolean {
  if (isQuotaError(err)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }
  return false;
}
