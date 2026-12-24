import type { Product } from "@shopflow/api-client";
import { AnimatePresence, motion } from "framer-motion";
import { lazy, Suspense, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { liveOf } from "@/live/catalogue";
import { useCalm } from "@/hooks/use-calm";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";
import { worldOf } from "@/lib/worlds";
import { FlowText } from "./flow-text";
import { Photo } from "./photo";

const loadLiveProduct = () => import("@/live/live-product");
const LiveProduct = lazy(loadLiveProduct);

/** Products take turns showing what they do, starting with beauty. Each brings its own colour. */
export function LiveShelf({ products, title }: { products: Product[]; title: string }) {
  const turns = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const p of products) if (liveOf(p)) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
    const lists = [...groups.entries()].sort(([a], [b]) => Number(b === "Beauty") - Number(a === "Beauty")).map(([, list]) => list);
    const longest = Math.max(0, ...lists.map((l) => l.length));
    return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
  }, [products]);
  const section = useRef<HTMLElement>(null);
  const near = useCalm(section, loadLiveProduct);
  const [at, setAt] = useState(0);
  const [flat, setFlat] = useState(false);
  const still = prefersStill();

  const product = turns[at % turns.length];
  const live = product && liveOf(product);
  if (!product || !live) return null;
  const world = live.room ? { bg: live.room, fg: live.ink! } : worldOf(product.category);
  const next = () => setAt((n) => (n + 1) % turns.length);

  return (
    <section ref={section} aria-label={title} className="relative isolate flex h-svh min-h-[40rem] flex-col overflow-hidden transition-colors duration-500" style={{ background: world.bg, color: world.fg }}>
      <h2 className="sr-only">{title}</h2>
      <div aria-hidden className="wrap pt-20"><FlowText text={title} max="min(13vw, 20svh)" /></div>
      <div className="relative min-h-0 flex-1">
        {flat ? (
          <Photo src={product.imageUrl} alt={product.name} category={product.category} className="mx-auto h-[44svh] w-[min(80vw,36svh)]" />
        ) : (
          near && (
            <Suspense fallback={null}>
              <LiveProduct name={live.name} room={world.bg} ink={world.fg} label={`${product.name}: ${live.does}`} onEnded={next} onUnsupported={() => setFlat(true)} />
            </Suspense>
          )
        )}
      </div>
      <div className="wrap relative flex flex-wrap items-end justify-between gap-4 pb-8 pt-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={product.id}
            className="max-w-[19rem] text-xl leading-snug"
            initial={still ? false : { clipPath: "inset(0 100% 0 0)" }}
            animate={{ clipPath: "inset(0 0% 0 0)" }}
            exit={{ clipPath: "inset(0 0 0 100%)", transition: { duration: 0.2 } }}
            transition={{ duration: 0.5, ease: [0.2, 0.9, 0.2, 1] }}
          >
            <Link href={`/products/${product.id}`} className="font-semibold">{product.name}, {formatCurrency(product.price)}</Link>
            <p>{live.does}</p>
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={next} className="ribbon text-lg" style={{ background: world.fg, color: world.bg }}>Next one</button>
      </div>
    </section>
  );
}
