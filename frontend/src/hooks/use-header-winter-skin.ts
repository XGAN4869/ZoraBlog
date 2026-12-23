import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "zora-header-winter";

export function useHeaderWinterSkin() {
  const [enabled, setEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
    } catch {
      /* Ignore storage failures in restricted browsing contexts. */
    }
  }, [enabled]);

  const toggle = useCallback(() => {
    setEnabled((value) => !value);
  }, []);

  return { enabled, toggle };
}
