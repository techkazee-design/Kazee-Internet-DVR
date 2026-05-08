/**
 * usePremium — simple client-side premium state.
 * In production this would verify a JWT/subscription from the backend.
 * For now it uses localStorage so the state persists across sessions.
 */
import { useState, useEffect } from "react";

const KEY = "kazee_premium";

export function usePremium() {
  const [isPremium, setIsPremium] = useState(() => {
    try { return localStorage.getItem(KEY) === "true"; }
    catch { return false; }
  });

  function activate(code) {
    // Accept any non-empty "code" for demo — replace with real API call later
    if (code && code.trim().length > 0) {
      localStorage.setItem(KEY, "true");
      setIsPremium(true);
      return true;
    }
    return false;
  }

  function deactivate() {
    localStorage.removeItem(KEY);
    setIsPremium(false);
  }

  return { isPremium, activate, deactivate };
}

// Which quality options require premium
export const PREMIUM_QUALITIES = ["2160", "1440", "1080"];
export const PREMIUM_BITRATES  = ["320", "192"];

export function qualityRequiresPremium(quality) {
  return PREMIUM_QUALITIES.includes(quality);
}
export function bitrateRequiresPremium(bitrate) {
  return PREMIUM_BITRATES.includes(bitrate);
}
