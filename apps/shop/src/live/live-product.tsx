import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/motion";
import type { LiveName } from "./catalogue";
import { LiveStage } from "./live-stage";

interface LiveProductProps {
  name: LiveName;
  room: string;
  ink: string;
  label: string;
  /** Called each time the product has finished its routine. */
  onEnded?: () => void;
  onUnsupported: () => void;
}

/** A product doing what it does. Drag to turn it, tap to start again. */
export default function LiveProduct({ name, room, ink, label, onEnded, onUnsupported }: LiveProductProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<LiveStage>(null);
  const calls = useRef({ onEnded, onUnsupported });
  calls.current = { onEnded, onUnsupported };
  const first = useRef(room);

  useEffect(() => {
    const el = host.current!;
    try {
      stage.current = new LiveStage(el, prefersStill(), first.current, () => calls.current.onEnded?.());
    } catch {
      calls.current.onUnsupported();
      return;
    }
    let x = 0;
    let moved = 0;
    let held = false;
    const down = (e: PointerEvent) => {
      held = true;
      moved = 0;
      x = e.clientX;
      stage.current?.hold(true);
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      moved += Math.abs(e.clientX - x);
      stage.current?.rotate((e.clientX - x) * 0.011);
      x = e.clientX;
    };
    const up = () => {
      held = false;
      stage.current?.hold(false);
    };
    const tap = () => {
      if (moved < 6) stage.current?.replay();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", tap);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", tap);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => stage.current?.show(name, room), [name, room]);

  return (
    <button type="button" aria-label={`${label}. Play again`} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && stage.current?.replay()} className="absolute inset-0 block w-full cursor-grab touch-pan-y select-none active:cursor-grabbing focus-visible:-outline-offset-8" style={{ outlineColor: ink }}>
      <div ref={host} className="absolute inset-0" />
    </button>
  );
}
