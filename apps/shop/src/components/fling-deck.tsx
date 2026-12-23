import type { Product } from "@shopflow/api-client";
import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "framer-motion";
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useAddToBag } from "@/hooks/use-add-to-bag";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";
import { worldOf } from "@/lib/worlds";
import { FlowText } from "./flow-text";
import { Photo } from "./photo";

type Way = 1 | -1;

function Card({ product, depth, way, onFling }: { product: Product; depth: number; way: Way; onFling: (way: Way) => void }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-400, 400], [-24, 24]);
  const yes = useTransform(x, [30, 130], [0, 1]);
  const no = useTransform(x, [-130, -30], [1, 0]);
  const world = worldOf(product.category);
  const top = depth === 0;

  const end = (_: unknown, info: PanInfo) => {
    const thrown = info.offset.x + info.velocity.x * 0.25;
    if (Math.abs(thrown) > 150) onFling(thrown > 0 ? 1 : -1);
  };

  return (
    <motion.div
      className={`absolute inset-0 touch-pan-y select-none ${top ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
      style={{ x, rotate, zIndex: 10 - depth }}
      drag={top ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={end}
      custom={way}
      variants={{
        waiting: { scale: 0.7, y: 90, opacity: 0 },
        out: (w: Way) => ({ x: w * innerWidth, rotate: w * 50, y: w > 0 ? -160 : 120, transition: { duration: 0.55, ease: [0.3, 0, 0.6, 1] } }),
      }}
      initial="waiting"
      animate={{ scale: 1 - depth * 0.07, y: depth * 26, opacity: 1 }}
      exit="out"
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
    >
      <div className="relative h-full" style={{ rotate: `${depth ? (depth % 2 ? 4 : -5) : 0}deg`, transition: "rotate .5s cubic-bezier(.3,1.6,.5,1)" }}>
        <Photo src={product.imageUrl} alt={product.name} category={product.category} ratio={4 / 5} unroll={false} sizes="(min-width:768px) 32vw, 74vw" className="h-full w-full [&_img]:pointer-events-none" />
        <span className="ribbon ribbon-tag absolute bottom-5 left-0 text-xl" style={{ background: world.fg, color: world.bg }}>
          {formatCurrency(product.price)}
        </span>
        <motion.span aria-hidden style={{ opacity: yes }} className="ribbon ribbon-tag absolute left-0 top-8 -rotate-6 bg-[#3a0518] font-display text-5xl font-black text-[#d5dff2]">Yeah</motion.span>
        <motion.span aria-hidden style={{ opacity: no }} className="absolute right-0 top-8 rotate-6 bg-[#d5dff2] px-5 py-2 font-display text-5xl font-black text-[#3a0518]">Nah</motion.span>
      </div>
    </motion.div>
  );
}

/** A stack of favourites to throw: right into the bag, left out of sight. */
export function FlingDeck({ products }: { products: Product[] }) {
  const [at, setAt] = useState(0);
  const [way, setWay] = useState<Way>(1);
  const [kept, setKept] = useState(0);
  const { add } = useAddToBag();
  const product = products[at];
  const world = product ? worldOf(product.category) : { bg: "var(--ground)", fg: "var(--ink)" };

  useEffect(() => {
    // Fetch the photos below the stack before they are needed.
    products.slice(at + 3, at + 5).forEach((p) => { new Image().src = p.imageUrl; });
  }, [at, products]);

  const fling = (next: Way) => {
    if (!product) return;
    setWay(next);
    if (next === 1) {
      add(product, 1, null); // the card itself is what flies off
      setKept(kept + 1);
    }
    setAt(at + 1);
  };

  return (
    <section
      aria-label="Yeah or nah"
      className="relative overflow-hidden transition-colors duration-700"
      style={{ background: world.bg, color: world.fg }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") fling(1);
        if (e.key === "ArrowLeft") fling(-1);
      }}
    >
      <div className="wrap flex min-h-svh flex-col justify-center gap-8 py-20">
        <h2 className="sr-only">Yeah or nah</h2>
        <div aria-hidden><FlowText text={product ? "Yeah or nah" : kept ? "Good taste" : "Tough crowd"} key={product ? "deck" : "done"} max="min(17vw, 24svh)" /></div>
        {product ? (
          <div className="grid items-center gap-x-[7vw] gap-y-14 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="relative mx-auto aspect-[4/5] w-[min(74vw,46svh)]">
              <AnimatePresence custom={way}>
                {products.slice(at, at + 3).map((p, depth) => (
                  <div key={p.id} data-top={depth === 0 || undefined} className="contents">
                    <Card product={p} depth={depth} way={way} onFling={fling} />
                  </div>
                ))}
              </AnimatePresence>
            </div>
            <div>
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={product.id}
                  aria-live="polite"
                  initial={prefersStill() ? false : { clipPath: "inset(0 100% 0 0)", x: -40 }}
                  animate={{ clipPath: "inset(0 0% 0 0)", x: 0 }}
                  exit={{ clipPath: "inset(0 0 0 100%)", x: 40, transition: { duration: 0.16 } }}
                  transition={{ duration: 0.45, ease: [0.2, 0.9, 0.2, 1] }}
                >
                  <h3 className="text-[clamp(2.2rem,4.6vw,4.75rem)] font-black leading-[0.94]"><Link href={`/products/${product.id}`}>{product.name}</Link></h3>
                  <p className="mt-4 max-w-md text-xl leading-snug">{product.description.replace(/\.?$/, ".")}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => fling(-1)} className="min-h-14 px-8 text-lg font-bold shadow-[inset_0_0_0_3px_currentColor] transition-transform duration-300 hover:-translate-x-2 hover:-rotate-3" style={{ outlineColor: world.fg }}>Nah</button>
                <button type="button" onClick={() => fling(1)} className="ribbon min-h-14 text-lg" style={{ background: world.fg, color: world.bg }}>Yeah, bag it</button>
              </div>
              <p className="mt-5 font-semibold">Fling right to put it in your bag. Fling left to lose it.</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4">
            <Link href={kept ? "/cart" : "/products"} className="ribbon text-lg">{kept ? `See your bag, ${kept} new` : "Shop everything"}</Link>
            <button type="button" className="link text-lg" onClick={() => { setAt(0); setKept(0); }}>Go again</button>
          </div>
        )}
      </div>
    </section>
  );
}
