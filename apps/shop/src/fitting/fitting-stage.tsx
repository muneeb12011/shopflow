import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { prefersStill } from "@/lib/motion";
import { Stage, type Move } from "./stage";
import type { Wearable } from "./wardrobe";

export interface StageHandle {
  perform: (move: Move) => void;
}

interface FittingStageProps {
  look: Wearable;
  ref?: Ref<StageHandle>;
  onUnsupported: () => void;
}

/** The figure on its floor. Drag to turn it round. */
export default function FittingStage({ look, ref, onUnsupported }: FittingStageProps) {
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage>(null);
  const unsupported = useRef(onUnsupported);
  unsupported.current = onUnsupported;

  useImperativeHandle(ref, () => ({ perform: (move) => stage.current?.perform(move) }), []);

  useEffect(() => {
    const el = host.current!;
    try {
      stage.current = new Stage(el, prefersStill());
    } catch {
      unsupported.current();
      return;
    }
    let x = 0;
    let held = false;
    const down = (e: PointerEvent) => {
      held = true;
      x = e.clientX;
      stage.current?.hold(true);
    };
    const move = (e: PointerEvent) => {
      if (!held) return;
      stage.current?.rotate((e.clientX - x) * 0.011);
      x = e.clientX;
    };
    const up = () => {
      held = false;
      stage.current?.hold(false);
    };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      stage.current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => stage.current?.wear(look), [look]);

  return <div ref={host} aria-hidden className="absolute inset-0 cursor-grab touch-pan-y select-none active:cursor-grabbing" />;
}
