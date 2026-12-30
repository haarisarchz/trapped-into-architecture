"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

export default function ScrollRestoreOnRefresh() {
  const pathname = usePathname();

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = `ti2a_scroll_${window.location.pathname}${window.location.search}`;

    // Restore scroll position only when the user actually reloaded/refreshed the page
    try {
      const navEntries = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      const isReload = navEntries?.[0]?.type === "reload";
      if (isReload) {
        const savedY = Number(sessionStorage.getItem(key) || "0");
        if (savedY > 0) {
          const restore = () => window.scrollTo({ top: savedY, behavior: "instant" as ScrollBehavior });
          setTimeout(restore, 120);
          setTimeout(restore, 450);
          setTimeout(restore, 900);
        }
      }
    } catch {}

    const saveScroll = () => {
      try {
        const curKey = `ti2a_scroll_${window.location.pathname}${window.location.search}`;
        sessionStorage.setItem(curKey, String(window.scrollY || 0));
      } catch {}
    };

    window.addEventListener("scroll", saveScroll, { passive: true });
    window.addEventListener("beforeunload", saveScroll);
    return () => {
      window.removeEventListener("scroll", saveScroll);
      window.removeEventListener("beforeunload", saveScroll);
    };
  }, [pathname]);

  return null;
}
