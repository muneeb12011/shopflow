import { prefersStill } from "@/lib/motion";

let frame = 0;
let current: HTMLElement | null = null;

/** Sends one wave of water through a photo. Only one photo ripples at a time. */
export function ripple(target: HTMLElement | null) {
  const map = document.getElementById("ripple-map");
  const noise = document.getElementById("ripple-noise");
  if (!target || !map || !noise || prefersStill()) return;

  cancelAnimationFrame(frame);
  if (current) current.style.filter = "";
  current = target;
  target.style.filter = "url(#ripple)";

  const start = performance.now();
  const step = (now: number) => {
    const t = (now - start) / 1100;
    if (t >= 1) {
      target.style.filter = "";
      current = null;
      return;
    }
    const strength = Math.sin(Math.PI * Math.min(1, t * 1.15)) * (1 - t) * 90;
    map.setAttribute("scale", Math.max(0, strength).toFixed(1));
    noise.setAttribute("baseFrequency", `${(0.006 + t * 0.004).toFixed(4)} ${(0.022 - t * 0.008).toFixed(4)}`);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

export function RippleFilter() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <filter id="ripple" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
        <feTurbulence id="ripple-noise" type="fractalNoise" baseFrequency="0.006 0.022" numOctaves="1" seed="4" result="n" />
        <feDisplacementMap id="ripple-map" in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
