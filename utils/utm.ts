/**
 * Appends UTM tracking parameters to an internal or external URL without
 * clobbering existing query parameters or hash fragments.
 */
export function appendUtm(
  rawUrl: string,
  source: string,
  medium: string = "outreach",
  campaign?: string
): string {
  if (!rawUrl) return rawUrl;
  try {
    const isRelative = rawUrl.startsWith("/");
    const base = isRelative ? "https://trappedintoarchitecture.com" : undefined;
    const url = new URL(rawUrl, base);
    if (!url.searchParams.has("utm_source")) url.searchParams.set("utm_source", source);
    if (!url.searchParams.has("utm_medium")) url.searchParams.set("utm_medium", medium);
    if (campaign && !url.searchParams.has("utm_campaign")) {
      url.searchParams.set("utm_campaign", campaign);
    }
    return isRelative ? `${url.pathname}${url.search}${url.hash}` : url.toString();
  } catch {
    const sep = rawUrl.includes("?") ? "&" : "?";
    const params = new URLSearchParams({ utm_source: source, utm_medium: medium });
    if (campaign) params.set("utm_campaign", campaign);
    return `${rawUrl}${sep}${params.toString()}`;
  }
}
