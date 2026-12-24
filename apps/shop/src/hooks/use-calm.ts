import { useEffect, useState, type RefObject } from "react";

let scrolled = 0;
let started = 0;
if (typeof window !== "undefined") window.addEventListener("scroll", () => (scrolled = performance.now()), { passive: true });

/**
 * True once the element is close and the page has stopped moving, so heavy 3D
 * is never set up in the middle of a scroll. Two never start together, and the
 * one on screen goes first. `preload` fetches the code ahead of time.
 */
export function useCalm(ref: RefObject<HTMLElement | null>, preload: () => Promise<unknown>) {
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || calm) return;
    let timer = 0;
    const later = setTimeout(() => preload().catch(() => {}), 3500);
    const check = () => {
      const now = performance.now();
      const box = el.getBoundingClientRect();
      const seen = Math.min(innerHeight, box.bottom) - Math.max(0, box.top) > innerHeight * 0.35;
      if (now - scrolled < 140 || now - started < (seen ? 300 : 1500)) return;
      started = now;
      setCalm(true);
    };
    const near = new IntersectionObserver(
      ([entry]) => {
        clearInterval(timer);
        if (entry.isIntersecting) timer = window.setInterval(check, 90);
      },
      { rootMargin: "60% 0px" },
    );
    near.observe(el);
    return () => {
      clearTimeout(later);
      clearInterval(timer);
      near.disconnect();
    };
  }, [ref, preload, calm]);

  return calm;
}
