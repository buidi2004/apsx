"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { CUSTOMER_AUTH_CHANGED_EVENT, getCustomerToken, getCustomerUser, RogApi } from "@/lib/api-client";

export type CartLine = {
  slug: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  href: string;
  selectedSpecs?: string;
};

type CartContextValue = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  ready: boolean;
  addLine: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  removeLine: (slug: string, selectedSpecs?: string) => void;
  setQuantity: (slug: string, quantity: number, selectedSpecs?: string) => void;
  updateLineOption: (slug: string, oldSpecs: string | undefined, newSpecs: string | undefined, newPrice: number) => void;
  clear: () => void;
};

const STORAGE_KEY = "rog_cart_v1";

const CartContext = createContext<CartContextValue | null>(null);

function sameLine(line: CartLine, slug: string, selectedSpecs?: string) {
  return line.slug === slug && (line.selectedSpecs ?? "") === (selectedSpecs ?? "");
}

function readStorage(): CartLine[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (line): line is CartLine =>
          Boolean(line) &&
          typeof line.slug === "string" &&
          typeof line.name === "string" &&
          typeof line.price === "number" &&
          typeof line.quantity === "number"
      )
      .map((line) => ({
        ...line,
        quantity: Math.max(1, Math.min(10, Math.round(line.quantity))),
      }));
  } catch {
    return [];
  }
}

function mergeCartLines(localLines: CartLine[], serverItems: Awaited<ReturnType<typeof RogApi.getCustomerCart>>): CartLine[] {
  const merged: CartLine[] = localLines.map((l) => ({ ...l }));
  for (const srv of serverItems) {
    const specs = srv.selectedSpecs || "";
    const existing = merged.find((item) => sameLine(item, srv.slug, specs));
    if (existing) {
      existing.quantity = Math.max(existing.quantity, Math.min(10, srv.quantity));
      if (srv.price > 0) existing.price = srv.price;
    } else {
      merged.push({
        slug: srv.slug,
        name: srv.name,
        image: srv.image,
        price: srv.price > 0 ? srv.price : 19990000,
        quantity: Math.max(1, Math.min(10, srv.quantity)),
        href: `/vn/${srv.slug.replace(/^\/+/, "")}`,
        selectedSpecs: specs || undefined,
      });
    }
  }
  return merged;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const hydratedAuthEmailRef = useRef<string | null>(null);
  const suppressNextSyncRef = useRef(false);

  const hydrateAndMergeServerCart = useCallback(async (localSnapshot: CartLine[]) => {
    const token = getCustomerToken();
    const user = getCustomerUser();
    if (!token || !user) {
      hydratedAuthEmailRef.current = null;
      return;
    }
    const authEmail = user.email.toLowerCase();
    if (hydratedAuthEmailRef.current === authEmail) return;
    hydratedAuthEmailRef.current = authEmail;

    const serverItems = await RogApi.getCustomerCart(token);
    if (serverItems.length === 0) {
      if (localSnapshot.length > 0) {
        await RogApi.syncCustomerCart(
          localSnapshot.map((l) => ({ slug: l.slug, quantity: l.quantity, selectedSpecs: l.selectedSpecs })),
          token
        );
      }
      return;
    }

    const merged = mergeCartLines(localSnapshot, serverItems);
    suppressNextSyncRef.current = true;
    setLines(merged);
    await RogApi.syncCustomerCart(
      merged.map((l) => ({ slug: l.slug, quantity: l.quantity, selectedSpecs: l.selectedSpecs })),
      token
    );
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      const initial = readStorage();
      setLines(initial);
      setReady(true);
      void hydrateAndMergeServerCart(initial);
    });
  }, [hydrateAndMergeServerCart]);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // localStorage đầy hoặc bị chặn — bỏ qua, giỏ hàng vẫn dùng được trong phiên.
    }

    if (suppressNextSyncRef.current) {
      suppressNextSyncRef.current = false;
      return;
    }

    const token = getCustomerToken();
    const user = getCustomerUser();
    if (token && user && hydratedAuthEmailRef.current === user.email.toLowerCase()) {
      void RogApi.syncCustomerCart(
        lines.map((l) => ({ slug: l.slug, quantity: l.quantity, selectedSpecs: l.selectedSpecs })),
        token
      );
    }
  }, [lines, ready]);

  useEffect(() => {
    if (!ready) return;
    const onAuthChange = () => {
      if (!getCustomerToken()) {
        hydratedAuthEmailRef.current = null;
        return;
      }
      void hydrateAndMergeServerCart(readStorage());
    };
    window.addEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuthChange);
    return () => window.removeEventListener(CUSTOMER_AUTH_CHANGED_EVENT, onAuthChange);
  }, [ready, hydrateAndMergeServerCart]);

  const addLine = useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    setLines((prev) => {
      const existing = prev.find((item) =>
        sameLine(item, line.slug, line.selectedSpecs)
      );
      if (existing) {
        return prev.map((item) =>
          sameLine(item, line.slug, line.selectedSpecs)
            ? { ...item, quantity: Math.min(10, item.quantity + quantity) }
            : item
        );
      }
      return [...prev, { ...line, quantity: Math.max(1, Math.min(10, quantity)) }];
    });
  }, []);

  const removeLine = useCallback((slug: string, selectedSpecs?: string) => {
    setLines((prev) => prev.filter((item) => !sameLine(item, slug, selectedSpecs)));
  }, []);

  const setQuantity = useCallback(
    (slug: string, quantity: number, selectedSpecs?: string) => {
      if (quantity <= 0) {
        removeLine(slug, selectedSpecs);
        return;
      }
      setLines((prev) =>
        prev.map((item) =>
          sameLine(item, slug, selectedSpecs)
            ? { ...item, quantity: Math.min(10, Math.round(quantity)) }
            : item
        )
      );
    },
    [removeLine]
  );

  const updateLineOption = useCallback(
    (slug: string, oldSpecs: string | undefined, newSpecs: string | undefined, newPrice: number) => {
      setLines((prev) => {
        const target = prev.find((item) => sameLine(item, slug, oldSpecs));
        if (!target) return prev;
        const normalizedNew = newSpecs?.trim() || undefined;
        const collision = prev.find(
          (item) => item !== target && sameLine(item, slug, normalizedNew)
        );
        if (collision) {
          return prev
            .filter((item) => item !== target)
            .map((item) =>
              item === collision
                ? {
                    ...item,
                    quantity: Math.min(10, item.quantity + target.quantity),
                    price: newPrice,
                  }
                : item
            );
        }
        return prev.map((item) =>
          item === target
            ? { ...item, selectedSpecs: normalizedNew, price: newPrice }
            : item
        );
      });
    },
    []
  );

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartContextValue>(() => {
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    return { lines, count, subtotal, ready, addLine, removeLine, setQuantity, updateLineOption, clear };
  }, [lines, ready, addLine, removeLine, setQuantity, updateLineOption, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart phải được dùng bên trong <CartProvider>.");
  }
  return ctx;
}

/** "134.990.000 ₫" -> 134990000 */
export function parseVnd(value: string): number {
  const digits = value.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

export function formatVnd(value: number): string {
  return `${Math.round(value).toLocaleString("vi-VN")} ₫`;
}
