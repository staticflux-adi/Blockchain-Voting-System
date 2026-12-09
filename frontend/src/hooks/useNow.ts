"use client";

import { useEffect, useState } from "react";

/** Current time, refreshed every `intervalMs`. Used for live countdowns. Pauses while the tab is hidden. */
export function useNow(intervalMs = 1000): Date {
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") setNow(new Date());
    };
    const timer = setInterval(tick, intervalMs);
    document.addEventListener("visibilitychange", tick); // catch up immediately when the tab comes back
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [intervalMs]);

  return now;
}
