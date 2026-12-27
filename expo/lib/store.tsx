import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AppState } from "react-native";

import { getStorefront, type GetStorefrontOutput } from "./api.gen";
import { apiBaseUrl, BackendUnavailableError } from "./lovable-api";

export type Storefront = GetStorefrontOutput;
export type Product = Storefront["products"][number];
export type Category = Storefront["categories"][number];

type StoreError = "failed" | "unavailable" | null;

interface StoreValue {
  data: Storefront | null;
  loading: boolean;
  error: StoreError;
  reload: () => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);

/** A photo's full address: photos arrive as paths on the backend. */
export function mediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  if (/^https?:\/\//.test(path)) return path;
  try {
    return apiBaseUrl() + path;
  } catch {
    return null;
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Storefront | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<StoreError>(null);
  const loadedAt = useRef(0);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setData(await getStorefront());
      setError(null);
      loadedAt.current = Date.now();
    } catch (cause) {
      setError(cause instanceof BackendUnavailableError ? "unavailable" : "failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
    // New products show without a restart: refresh when the app comes back to the front.
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && Date.now() - loadedAt.current > 60_000) void reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const value = useMemo(() => ({ data, loading, error, reload }), [data, loading, error, reload]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const value = useContext(StoreContext);
  if (!value) throw new Error("useStore needs StoreProvider");
  return value;
}
