/**
 * Paginated Supabase PostgREST fetch helper so analytics aggregations never hit
 * Supabase's 1,000-row API default limit on longer timelines (30d, 90d, 1y, All).
 * On short timelines (< pageSize rows), it completes in a single request.
 */
export async function fetchAllSupabaseRows<T = any>(
  buildQuery: (from: number, to: number) => any,
  pageSize = 1000,
  maxRows = 100000
): Promise<{ data: T[]; error: any }> {
  const rows: T[] = [];
  let offset = 0;

  while (offset < maxRows) {
    const end = Math.min(offset + pageSize - 1, maxRows - 1);
    const res = await buildQuery(offset, end);
    if (res?.error) {
      return { data: rows, error: res.error };
    }
    const batch = Array.isArray(res?.data) ? (res.data as T[]) : [];
    rows.push(...batch);
    if (batch.length < pageSize) {
      break;
    }
    offset += pageSize;
  }

  return { data: rows, error: null };
}
