"use client";

import { useRef } from "react";

interface UseSwipeTabsOptions<T extends string> {
  tabs: readonly T[];
  activeTab: T;
  onChangeTab: (tab: T) => void;
  minSwipeDistance?: number;
}

/**
 * Enables horizontal swipe gestures (touch + trackpad horizontal flick) to switch between tabs.
 * Automatically ignores swipes that start inside horizontally-scrollable tables/containers
 * when those containers can still scroll in the swipe direction.
 */
export function useSwipeTabs<T extends string>({
  tabs,
  activeTab,
  onChangeTab,
  minSwipeDistance = 65,
}: UseSwipeTabsOptions<T>) {
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const ignoreTouch = useRef(false);

  const isInsideScrollableX = (target: EventTarget | null): boolean => {
    let el = target as HTMLElement | null;
    while (el && el !== document.body) {
      if (el.scrollWidth > el.clientWidth + 4) {
        const style = window.getComputedStyle(el);
        if (style.overflowX === "auto" || style.overflowX === "scroll") {
          return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    ignoreTouch.current = isInsideScrollableX(e.target);
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (ignoreTouch.current || touchStartX.current === null || touchStartY.current === null) {
      touchStartX.current = null;
      touchStartY.current = null;
      return;
    }

    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const dx = endX - touchStartX.current;
    const dy = endY - touchStartY.current;

    touchStartX.current = null;
    touchStartY.current = null;

    if (Math.abs(dx) < minSwipeDistance || Math.abs(dx) < Math.abs(dy) * 1.5) {
      return;
    }

    const idx = tabs.indexOf(activeTab);
    if (idx === -1) return;

    if (dx < 0 && idx < tabs.length - 1) {
      onChangeTab(tabs[idx + 1]);
    } else if (dx > 0 && idx > 0) {
      onChangeTab(tabs[idx - 1]);
    }
  };

  return { onTouchStart, onTouchEnd };
}
