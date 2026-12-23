import { useListProducts, type Product } from "@shopflow/api-client";
import { AnimatePresence, motion } from "framer-motion";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { FlowText } from "@/components/flow-text";
import { Layout } from "@/components/layout";
import { LoadError } from "@/components/load-error";
import { Photo } from "@/components/photo";
import type { StageHandle } from "@/fitting/fitting-stage";
import type { Move } from "@/fitting/stage";
import { wearableOf } from "@/fitting/wardrobe";
import { useAddToBag } from "@/hooks/use-add-to-bag";
import { formatCurrency } from "@/lib/format";
import { prefersStill } from "@/lib/motion";

const FittingStage = lazy(() => import("@/fitting/fitting-stage"));

const moves: { kind: Move; label: string }[] = [
  { kind: "strut", label: "Strut" },
  { kind: "spin", label: "Spin" },
  { kind: "jump", label: "Jump" },
];

/** Clothes on a rail. Each hangs from its hook and swings when touched. */
function Rail({ clothes, active, onPick }: { clothes: Product[]; active: number; onPick: (p: Product) => void }) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.parentElement;
    if (el) list.current!.scrollTo({ left: el.offsetLeft - list.current!.clientWidth / 2 + el.clientWidth / 2, behavior: prefersStill() ? "instant" : "smooth" });
  }, [active]);
  return (
    <div className="relative">
      <div aria-hidden className="absolute inset-x-0 top-2 h-1.5 bg-current" />
      <ul ref={list} className="flex gap-3 overflow-x-auto px-[clamp(1.125rem,4vw,3.5rem)] pb-5 pt-2 [scrollbar-width:none]">
        {clothes.map((p, i) => {
          const on = p.id === active;
          return (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPick(p)}
                className={`hung group relative block w-20 pt-7 text-left md:w-24 ${on ? "is-on" : ""}`}
                style={{ animationDelay: `${i * 0.05}s` }}
              >
                <svg aria-hidden viewBox="0 0 40 28" className="absolute left-1/2 top-0 h-7 w-10 -translate-x-1/2" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M20 27V12c0-3 5-3 5-7a5 5 0 0 0-10 0" /></svg>
                <Photo src={p.imageUrl} alt={p.name} category={p.category} ratio={4 / 5} unroll={false} sizes="96px" className="aspect-[4/5] w-full" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function FittingRoom() {
  const { data: products, isError, refetch } = useListProducts({ category: "fashion", sort: "newest" });
  const clothes = useMemo(() => (products ?? []).filter((p) => wearableOf(p)), [products]);
  const [, navigate] = useLocation();
  const wanted = Number(new URLSearchParams(useSearch()).get("wear"));
  const product = clothes.find((p) => p.id === wanted) ?? clothes.find((p) => wearableOf(p)?.cut === "hoodie") ?? clothes[0];
  const look = product && wearableOf(product);
  const stage = useRef<StageHandle>(null);
  const [flat, setFlat] = useState(false);
  const { add, isPending } = useAddToBag();
  const still = prefersStill();

  return (
    <Layout title="Fitting room">
      {isError && <div className="wrap"><LoadError what="the clothes" retry={() => refetch()} /></div>}
      {!isError && (
        <section aria-label="Fitting room" className="relative isolate flex h-[calc(100svh-4rem)] min-h-[40rem] flex-col overflow-hidden transition-colors duration-500" style={{ color: look?.ink }}>
          <h1 className="sr-only">Fitting room</h1>
          <AnimatePresence initial={false}>
            {look && (
              <motion.div
                key={look.room + product.id}
                aria-hidden
                className="absolute inset-0 -z-10"
                style={{ background: look.room }}
                initial={still ? false : { clipPath: "circle(0% at 50% 100%)" }}
                animate={{ clipPath: "circle(150% at 50% 100%)" }}
                exit={{ opacity: 1, transition: { duration: 0.9 } }}
                transition={{ duration: 0.9, ease: [0.6, 0, 0.2, 1] }}
              />
            )}
          </AnimatePresence>

          {product && look && (
            <>
              <div aria-hidden className="wrap pt-3"><FlowText key={look.line} text={look.line} max="min(14vw, 23svh)" /></div>
              <div className="absolute inset-x-0 bottom-[17.5rem] top-10 md:bottom-36 md:top-0">
                {flat ? (
                  <Photo src={product.imageUrl} alt={product.name} category={product.category} unroll={false} className="mx-auto mt-[24svh] h-[50svh] w-[min(80vw,40svh)]" />
                ) : (
                  <Suspense fallback={null}><FittingStage ref={stage} look={look} onUnsupported={() => setFlat(true)} /></Suspense>
                )}
              </div>

              <div className="pointer-events-none relative mt-auto">
                <div className="wrap flex flex-col-reverse justify-between gap-3 pb-3 md:flex-row md:items-end md:gap-4 md:pb-4">
                  <div className="pointer-events-auto md:max-w-sm" aria-live="polite">
                    <h2 className="text-[clamp(1.5rem,3vw,2.9rem)] font-black leading-[0.95]"><Link href={`/products/${product.id}`}>{product.name}</Link></h2>
                    <button type="button" className="ribbon mt-3 md:mt-4" style={{ background: look.ink, color: look.room }} disabled={!product.inStock || isPending} onClick={() => add(product, 1, null)}>
                      {product.inStock ? `Add to bag, ${formatCurrency(product.price)}` : "Sold out"}
                    </button>
                  </div>
                  {!flat && !still && (
                    <div className="pointer-events-auto flex justify-end gap-2" role="group" aria-label="Moves">
                      {moves.map((m) => (
                        <button key={m.kind} type="button" onClick={() => stage.current?.perform(m.kind)} className="min-h-11 px-4 font-bold shadow-[inset_0_0_0_3px_currentColor] transition-transform duration-300 hover:-translate-y-1.5 hover:-rotate-3" style={{ outlineColor: look.ink }}>{m.label}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="pointer-events-auto"><Rail clothes={clothes} active={product.id} onPick={(p) => navigate(`/fitting-room?wear=${p.id}`, { replace: true })} /></div>
              </div>
            </>
          )}
        </section>
      )}
    </Layout>
  );
}
