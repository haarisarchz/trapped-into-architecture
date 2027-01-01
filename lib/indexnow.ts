const INDEXNOW_KEY = "ti2a9f4c8e1b7a3d6f0258a9c4e7b1d3";
const HOST = "trappedintoarchitecture.com";
const BASE_URL = `https://${HOST}`;

export async function notifyIndexNow(pathsOrUrls: string[]): Promise<void> {
  if (!Array.isArray(pathsOrUrls) || pathsOrUrls.length === 0) return;

  const urlList = Array.from(
    new Set(
      pathsOrUrls
        .map((u) => {
          const s = String(u || "").trim();
          if (!s) return "";
          if (s.startsWith("http://") || s.startsWith("https://")) return s;
          return `${BASE_URL}${s.startsWith("/") ? s : `/${s}`}`;
        })
        .filter(Boolean)
    )
  ).slice(0, 100);

  if (urlList.length === 0) return;

  try {
    await fetch("https://api.indexnow.org/indexnow", {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: HOST,
        key: INDEXNOW_KEY,
        keyLocation: `${BASE_URL}/${INDEXNOW_KEY}.txt`,
        urlList,
      }),
    });
  } catch (err) {
    // Non-blocking SEO ping
    console.warn("IndexNow ping failed:", err);
  }
}
