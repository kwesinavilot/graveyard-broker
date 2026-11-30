"use client";

import { useEffect, useSyncExternalStore } from "react";

// FR-20 in-app reduced-motion setting, stored per device.
export const MOTION_KEY = "gb-motion";
const EVENT = "gb-motion-change";

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
const read = () => localStorage.getItem(MOTION_KEY) === "reduce";

export function MotionToggle() {
  const reduced = useSyncExternalStore(subscribe, read, () => false);

  function toggle() {
    if (reduced) {
      localStorage.removeItem(MOTION_KEY);
      delete document.documentElement.dataset.motion;
    } else {
      localStorage.setItem(MOTION_KEY, "reduce");
      document.documentElement.dataset.motion = "reduce";
    }
    window.dispatchEvent(new Event(EVENT));
  }

  return (
    <button type="button" role="switch" aria-checked={reduced} onClick={toggle} className="mt-3 rounded border border-bone-muted/30 px-3 py-2 text-sm">
      Reduce motion: {reduced ? "On" : "Off"}
    </button>
  );
}

/** Applies the saved setting on every page load. */
export function MotionPreference() {
  useEffect(() => {
    if (read()) document.documentElement.dataset.motion = "reduce";
  }, []);
  return null;
}
