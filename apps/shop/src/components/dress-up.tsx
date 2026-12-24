import type { Product } from "@shopflow/api-client";
import { AnimatePresence, motion, useInView } from "framer-motion";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { wearableOf } from "@/fitting/wardrobe";
import { useCalm } from "@/hooks/use-calm";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";
import { FlowText } from "./flow-text";
import { Photo } from "./photo";

const loadFittingStage = () => import("@/fitting/fitting-stage");
const FittingStage = lazy(loadFittingStage);

/** The figure works through the clothes by itself, and the room changes colour to match. */
export function DressUp({ products, title }: { products: Product[]; title: string }) {
  const clothes = useMemo(() => {
    const all = products.filter((p) => wearableOf(p));
    // One of each kind first, so neighbours never look alike.
    const seen = new Map<string, number>();
    return all
      .map((p) => {
        const cut = wearableOf(p)!.cut;
        const nth = seen.get(cut) ?? 0;
        seen.set(cut, nth + 1);
        return { p, nth: nth + (cut === "tee" ? 9 : 0) };
      })
      .sort((a, b) => a.nth - b.nth)
      .map(({ p }) => p);
  }, [products]);
  const section = useRef<HTMLElement>(null);
  const near = useCalm(section, loadFittingStage);
  const visible = useInView(section, { amount: 0.4 });
  const [at, setAt] = useState(0);
  const [flat, setFlat] = useState(false);
  const still = prefersStill();

  useEffect(() => {
    if (!visible || still || clothes.length < 2) return;
    const timer = setInterval(() => setAt((n) => (n + 1) % clothes.length), 12500);
    return () => clearInterval(timer);
  }, [visible, still, clothes.length]);

  const product = clothes[at];
  const look = product && wearableOf(product);
  if (!product || !look) return null;

  return (
    <section ref={section} aria-label={title} className="relative isolate flex h-svh min-h-[40rem] flex-col overflow-hidden transition-colors duration-700" style={{ color: look.ink }}>
      <AnimatePresence initial={false}>
        <motion.div
          key={product.id}
          aria-hidden
          className="absolute inset-0 -z-10"
          style={{ background: look.room }}
          initial={still ? false : { clipPath: "circle(0% at 50% 100%)" }}
          animate={{ clipPath: "circle(150% at 50% 100%)" }}
          exit={{ opacity: 1, transition: { duration: 0.9 } }}
          transition={{ duration: 0.9, ease: [0.6, 0, 0.2, 1] }}
        />
      </AnimatePresence>
      <h2 className="sr-only">{title}</h2>
      <div aria-hidden className="wrap pt-20"><FlowText text={title} max="min(17vw, 28svh)" /></div>
      <div className="absolute inset-x-0 bottom-24 top-[16svh] md:bottom-6">
        {flat ? (
          <Photo src={product.imageUrl} alt={product.name} category={product.category} className="mx-auto mt-[16svh] h-[44svh] w-[min(80vw,36svh)]" />
        ) : (
          near && <Suspense fallback={null}><FittingStage look={look} onUnsupported={() => setFlat(true)} /></Suspense>
        )}
      </div>
      <div className="wrap pointer-events-none relative mt-auto flex flex-wrap items-end justify-between gap-4 pb-8">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={product.id}
            className="pointer-events-auto max-w-[15rem] text-xl font-semibold leading-snug"
            initial={still ? false : { clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
            exit={{ clipPath: "inset(0 0 0 100%)", transition: { duration: 0.2 } }}
            transition={{ duration: 0.5, ease: [0.2, 0.9, 0.2, 1] }}
          >
            <Link href={`/products/${product.id}`}>{product.name}, {formatCurrency(product.price)}</Link>
          </motion.p>
        </AnimatePresence>
        <Link href={`/fitting-room?wear=${product.id}`} className="ribbon pointer-events-auto text-lg" style={{ background: look.ink, color: look.room }}>Open the fitting room</Link>
      </div>
    </section>
  );
}
