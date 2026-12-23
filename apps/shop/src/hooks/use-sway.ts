import { useEffect, type RefObject } from "react";
import { prefersStill } from "@/lib/motion";

/** Scrolling swings everything pegged inside, the way washing swings when the line is pulled. */
export function useSway(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersStill()) return;
    let angle = 0;
    let speed = 0;
    let push = 0;
    let y = window.scrollY;
    let frame = 0;
    let last = 0;
    let visible = false;
    const viewer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { rootMargin: "20%" });
    viewer.observe(el);
    const tick = (now: number) => {
      const delta = Math.min(0.03, (now - last) / 1000 || 0.016);
      last = now;
      speed += (push * 26 - angle * 95 - speed * 6.5) * delta;
      push *= 0.86;
      angle += speed * delta;
      el.style.setProperty("--sway", `${Math.max(-24, Math.min(24, angle)).toFixed(2)}deg`);
      if (Math.abs(angle) < 0.04 && Math.abs(speed) < 0.2 && Math.abs(push) < 0.5) {
        el.style.setProperty("--sway", "0deg");
        frame = 0;
        angle = speed = 0;
      } else frame = requestAnimationFrame(tick);
    };
    const onScroll = () => {
      const moved = window.scrollY - y;
      y = window.scrollY;
      if (!visible) return;
      push = Math.max(-90, Math.min(90, push + moved * 0.9));
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      viewer.disconnect();
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [ref]);
}
