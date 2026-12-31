import { useEffect, useState, useCallback } from "react";
import { read, write } from "@/lib/storage";
import { toCartItems } from "@/lib/cart";
import type { OrderItem } from "@/types";

export type CartItem = OrderItem;

const KEY = "mc_cart_v2";
const CART_EVENT = "mc_cart_updated";

export function useCart() {
  const [items, setItems] = useState<CartItem[]>([]);

  const load = useCallback(() => {
    const raw = read<{ id: number; qty: number }[]>(KEY, []);
    setItems(toCartItems(raw));
  }, []);

  useEffect(() => {
    load();
    const handler = () => load();
    window.addEventListener(CART_EVENT, handler);
    return () => {
      window.removeEventListener(CART_EVENT, handler);
    };
  }, [load]);

  const save = (next: { id: number; qty: number }[]) => {
    const verified = toCartItems(next);
    setItems(verified);
    write(
      KEY,
      verified.map((i) => ({ id: i.id, qty: i.qty }))
    );
    window.dispatchEvent(new Event(CART_EVENT));
  };

  // Always compute from persisted storage so rapid consecutive updates
  // never operate on a stale in-memory snapshot.
  const readStored = () => read<{ id: number; qty: number }[]>(KEY, []);

  return {
    items,
    count: items.reduce((s, i) => s + i.qty, 0),
    subtotal: items.reduce((s, i) => s + i.price * i.qty, 0),
    add: (m: { id: number }) => {
      const current = readStored();
      return save(
        current.some((i) => i.id === m.id)
          ? current.map((i) => (i.id === m.id ? { id: i.id, qty: i.qty + 1 } : i))
          : [...current, { id: m.id, qty: 1 }]
      );
    },
    change: (id: number, d: number) =>
      save(
        readStored()
          .map((i) => (i.id === id ? { id: i.id, qty: i.qty + d } : i))
          .filter((i) => i.qty > 0)
      ),
    addMany: (list: { id: number; qty: number }[]) =>
      save(
        list.reduce(
          (acc, n) =>
            acc.some((i) => i.id === n.id)
              ? acc.map((i) =>
                  i.id === n.id ? { id: i.id, qty: i.qty + n.qty } : i
                )
              : [...acc, { id: n.id, qty: n.qty }],
          readStored()
        )
      ),
    replace: (list: { id: number; qty: number }[]) => save(list),
    clear: () => save([]),
  };
}
