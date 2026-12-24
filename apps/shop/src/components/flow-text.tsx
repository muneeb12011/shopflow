import { useEffect, useRef, type ElementType } from "react";
import { prefersStill } from "@/lib/motion";

interface FlowTextProps {
  text: string;
  as?: ElementType;
  className?: string;
  /** Largest font size, as a CSS length. The text otherwise fills its container. */
  max?: string;
  /** Stretches and settles on arrival instead of just appearing. */
  entrance?: boolean;
}

const MIN = 50;
const MAX = 150;

/**
 * A line of type that behaves like an incompressible fluid. Letters under the
 * pointer swell and the rest of the line gives up exactly that much width, so
 * the line itself never changes length. With no pointer, a slow swell passes through.
 */
export function FlowText({ text, as: Tag = "span", className = "", max, entrance = true }: FlowTextProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const letters = [...el.querySelectorAll<HTMLElement>("[data-letter]")];
    const still = prefersStill();
    let width = 0;
    /** What each letter was last set to. */
    const shown = letters.map(() => 0);
    let centers: number[] = [];
    // Each letter's advance at the narrowest, normal and widest cut.
    let cuts: [number, number, number][] = [];

    const space = () => {
      const parent = el.parentElement!;
      const style = getComputedStyle(parent);
      return parent.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    };
    const fit = () => {
      const available = space();
      if (!available) return;
      shown.fill(0);
      letters.forEach((l) => (l.style.fontStretch = "100%"));
      el.style.fontSize = "100px";
      const natural = letters.reduce((sum, l) => sum + l.offsetWidth, 0);
      const size = `${(available / natural) * 100 * 0.985}px`;
      el.style.fontSize = max ? `min(${size}, ${max})` : size;
      const measure = (stretch: number) => {
        letters.forEach((l) => (l.style.fontStretch = `${stretch}%`));
        return letters.map((l) => l.getBoundingClientRect().width);
      };
      const narrow = measure(MIN);
      const wide = measure(MAX);
      const normal = measure(100);
      cuts = normal.map((w, i) => [narrow[i], w, wide[i]]);
      width = normal.reduce((a, b) => a + b, 0);
      let x = 0;
      centers = normal.map((w) => {
        const c = x + w / 2;
        x += w;
        return c / width;
      });
    };
    const advance = (i: number, stretch: number) => {
      const [narrow, normal, wide] = cuts[i];
      return stretch < 100
        ? narrow + ((normal - narrow) * (stretch - MIN)) / (100 - MIN)
        : normal + ((wide - normal) * (stretch - 100)) / (MAX - 100);
    };
    const clamp = (v: number) => Math.max(MIN, Math.min(MAX, v));
    fit();

    let lastWidth = space();
    const resize = new ResizeObserver(() => {
      const w = space();
      if (Math.abs(w - lastWidth) < 1) return;
      lastWidth = w;
      fit();
    });
    resize.observe(el.parentElement!);
    document.fonts.ready.then(fit);
    if (still) return () => resize.disconnect();

    let frame = 0;
    let visible = false;
    let born = 0;
    let pointer: number | null = null;
    let pull = 0;
    let at = 0.5;
    const current = letters.map(() => (entrance ? MIN : 100));
    let scrolled = 0;
    const onScroll = () => (scrolled = performance.now());
    window.addEventListener("scroll", onScroll, { passive: true });

    const tick = (now: number) => {
      if (!visible) return;
      frame = requestAnimationFrame(tick);
      if (!born) born = now;
      const age = (now - born) / 1000;
      // Reshaping letters costs a layout, so they hold still while the page is moving.
      if (age > 1.6 && now - scrolled < 120) return;
      pull += ((pointer === null ? 0 : 1) - pull) * 0.08;
      if (pointer !== null) at += (pointer - at) * 0.14;

      const swell = ((now / 7000) % 1.6) - 0.3;
      const raw = centers.map((c) => {
        const idle = 0.55 * Math.exp(-(((c - swell) / 0.16) ** 2));
        const near = 1.9 * Math.exp(-(((c - at) / 0.13) ** 2));
        return 1 + idle * (1 - pull) + near * pull;
      });
      // Find the pressure at which the line is exactly as long as it was at rest.
      let low = 20;
      let high = 200;
      for (let step = 0; step < 12; step++) {
        const mid = (low + high) / 2;
        const total = raw.reduce((sum, r, i) => sum + advance(i, clamp(mid * r)), 0);
        if (total > width) high = mid;
        else low = mid;
      }
      letters.forEach((letter, i) => {
        const goal = clamp(low * raw[i]);
        const started = !entrance || age > i * 0.045;
        if (started) current[i] += (goal - current[i]) * 0.12;
        if (Math.abs(current[i] - shown[i]) < 0.15) return;
        shown[i] = current[i];
        letter.style.fontStretch = `${current[i].toFixed(1)}%`;
      });
    };

    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      visible = entry.isIntersecting;
      if (visible) frame = requestAnimationFrame(tick);
    });
    observer.observe(el);

    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const inside = e.clientY > box.top - 40 && e.clientY < box.bottom + 40;
      pointer = inside && e.pointerType === "mouse" ? (e.clientX - box.left) / width : null;
    };
    window.addEventListener("pointermove", move, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      resize.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("scroll", onScroll);
    };
  }, [text, max, entrance]);

  return (
    <Tag ref={ref} className={`flow-text ${className}`} aria-label={Tag === "span" ? undefined : text}>
      {[...text].map((letter, i) => (
        <span key={i} data-letter aria-hidden={Tag !== "span" || undefined}>
          {letter === " " ? "\u00a0" : letter}
        </span>
      ))}
    </Tag>
  );
}
