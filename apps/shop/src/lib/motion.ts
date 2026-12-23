import { flushSync } from "react-dom";

export const prefersStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs a DOM update inside a view transition where the browser has them. */
export function withTransition(update: () => void) {
  if (!document.startViewTransition || prefersStill()) {
    update();
    return null;
  }
  return document.startViewTransition(() => flushSync(update));
}

/** Throws a copy of the product photo in an arc into the bag, then makes the bag catch it. */
export function throwIntoBag(photo: Element | null) {
  const bag = document.querySelector<HTMLElement>("[data-bag]");
  if (!bag) return;
  const caught = () => {
    bag.classList.remove("bag-catch");
    void bag.offsetWidth;
    bag.classList.add("bag-catch");
  };
  const img = photo?.querySelector("img") ?? (photo instanceof HTMLImageElement ? photo : null);
  if (!img || prefersStill()) {
    caught();
    return;
  }

  const from = img.getBoundingClientRect();
  const to = bag.getBoundingClientRect();
  const size = Math.min(from.width, from.height, 260);
  const startX = from.left + from.width / 2 - size / 2;
  const startY = from.top + from.height / 2 - size / 2;
  const dx = to.left + to.width / 2 - (startX + size / 2);
  const dy = to.top + to.height / 2 - (startY + size / 2);

  const copy = document.createElement("img");
  copy.src = img.currentSrc || img.src;
  copy.alt = "";
  Object.assign(copy.style, {
    position: "fixed",
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectFit: "cover",
    zIndex: "100",
    pointerEvents: "none",
  });
  document.body.append(copy);

  // A thrown object: steady sideways, up and over vertically, tumbling as it goes.
  const lift = Math.min(180, startY + 60);
  const frames = Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    const y = dy * t * t - 4 * lift * t * (1 - t) * 0.6;
    const scale = 1 - 0.9 * t ** 1.6;
    return {
      transform: `translate(${dx * t}px, ${y}px) rotate(${360 * t}deg) scale(${scale}, ${scale * (1 - 0.35 * Math.sin(t * Math.PI))})`,
    };
  });
  copy.animate(frames, { duration: 800, easing: "cubic-bezier(.45,.05,.6,1)" }).finished.finally(() => {
    copy.remove();
    caught();
  });
}
