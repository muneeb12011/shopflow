import { useSyncExternalStore } from "react";

const KEY = "shopflow-saved";
const listeners = new Set<() => void>();

function load(): number[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((id) => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

let saved = load();

function toggle(id: number) {
  saved = saved.includes(id) ? saved.filter((other) => other !== id) : [...saved, id];
  localStorage.setItem(KEY, JSON.stringify(saved));
  listeners.forEach((notify) => notify());
}

/** Products the visitor has hearted, kept in this browser. */
export function useSaved() {
  const ids = useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => saved,
  );
  return { ids, toggle, has: (id: number) => ids.includes(id) };
}
