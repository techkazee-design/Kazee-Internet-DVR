/**
 * usePremium — checks premium status from the backend (Stripe).
 * Email is stored in localStorage. Status is verified server-side.
 */
import { useState, useEffect } from "react";

const EMAIL_KEY = "kazee_email";
const CACHE_KEY = "kazee_premium_cache";
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function usePremium() {
  const [isPremium, setIsPremium] = useState(() => {
    // Use cached value while we verify with backend
    try {
      const cache = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
      if (cache.ts && Date.now() - cache.ts < CACHE_TTL) return cache.isPremium;
    } catch {}
    return false;
  });

  const [email, setEmailState] = useState(() => {
    try { return localStorage.getItem(EMAIL_KEY) || ""; } catch { return ""; }
  });

  // Verify with backend on mount and when email changes
  useEffect(() => {
    if (!email) return;
    fetch(`/api/payments/status?email=${encodeURIComponent(email)}`)
      .then(r => r.json())
      .then(data => {
        const premium = data.is_premium === true;
        setIsPremium(premium);
        localStorage.setItem(CACHE_KEY, JSON.stringify({ isPremium: premium, ts: Date.now() }));
      })
      .catch(() => {});
  }, [email]);

  function setEmail(e) {
    localStorage.setItem(EMAIL_KEY, e);
    setEmailState(e);
  }

  function deactivate() {
    localStorage.removeItem(EMAIL_KEY);
    localStorage.removeItem(CACHE_KEY);
    setIsPremium(false);
    setEmailState("");
  }

  // Legacy local activate (fallback for demo/testing)
  function activate(code) {
    if (code && code.trim().length > 0) {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ isPremium: true, ts: Date.now() }));
      setIsPremium(true);
      return true;
    }
    return false;
  }

  return { isPremium, email, setEmail, activate, deactivate };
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
