import { useListCategories, useListProducts, type Category, type Product } from "@shopflow/api-client";
import { motion } from "framer-motion";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { DressUp } from "@/components/dress-up";
import { LiveShelf } from "@/components/live-shelf";
import { FlingDeck } from "@/components/fling-deck";
import { FlowText } from "@/components/flow-text";
import { Layout } from "@/components/layout";
import { LoadError } from "@/components/load-error";
import { Photo } from "@/components/photo";
import { ProductCard, ProductCardSkeleton } from "@/components/product-card";
import { useSway } from "@/hooks/use-sway";
import { prefersStill } from "@/lib/motion";
import { worldOf } from "@/lib/worlds";

const ProductRibbon = lazy(() => import("@/components/product-ribbon"));

/** Takes products from each category in turn so neighbours on the ribbon never match. */
function interleave(products: Product[]) {
  const groups = new Map<number, Product[]>();
  for (const p of products) groups.set(p.categoryId, [...(groups.get(p.categoryId) ?? []), p]);
  const lists = [...groups.values()];
  const longest = Math.max(0, ...lists.map((l) => l.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();
}

function Band({ category, products, open, onOpen }: { category: Category; products: Product[]; open: boolean; onOpen: () => void }) {
  const world = worldOf(category.name);
  return (
    <Link
      href={`/products?category=${category.slug}`}
      data-band={category.id}
      onPointerEnter={(e) => e.pointerType === "mouse" && onOpen()}
      onFocus={onOpen}
      aria-label={`${category.name}, ${category.productCount} products`}
      className="relative block overflow-hidden transition-[height] duration-700 ease-[cubic-bezier(.3,1.2,.4,1)] focus-visible:-outline-offset-8"
      style={{ background: world.bg, color: world.fg, outlineColor: world.fg, height: open ? "clamp(15rem, 44vh, 28rem)" : "clamp(5.5rem, 15vh, 9.5rem)" }}
    >
      <div className="wrap relative flex h-full flex-col gap-3 pt-[clamp(.6rem,1.6vh,1.1rem)]">
        <div className="w-full"><FlowText text={category.name} max="min(12vw, 11.5vh, 7.5rem)" /></div>
        <p className={`text-xl font-semibold transition-opacity duration-300 ${open ? "opacity-100 delay-200" : "opacity-0"}`}>
          {world.line}
        </p>
      </div>
      <div aria-hidden className="pointer-events-none absolute bottom-0 right-[4vw] flex items-end gap-[1.2vw]">
        {products.slice(0, 3).map((p, i) => (
          <motion.div
            key={p.id}
            initial={false}
            animate={open ? { y: "12%", rotate: [-5, 3, -2][i] } : { y: "125%", rotate: 14 }}
            transition={{ type: "spring", stiffness: 190, damping: 17, delay: open ? i * 0.06 : 0 }}
            className={i === 0 ? "hidden md:block" : ""}
          >
            <Photo src={p.imageUrl} alt="" category={p.category} ratio={3 / 4} unroll={false} sizes="(min-width:768px) 15vw, 26vw" className="aspect-[3/4] w-[31vw] md:w-[clamp(9rem,15vw,15rem)]" />
          </motion.div>
        ))}
      </div>
    </Link>
  );
}

function Bands({ categories, products }: { categories: Category[]; products: Product[] }) {
  const [open, setOpen] = useState(categories[0]?.id);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    // Without a mouse, the band nearest the middle of the screen opens itself.
    if (matchMedia("(hover: hover)").matches) return;
    const onScroll = () => {
      const middle = innerHeight / 2;
      let best = { id: 0, distance: Infinity };
      ref.current?.querySelectorAll<HTMLElement>("[data-band]").forEach((el) => {
        const box = el.getBoundingClientRect();
        const distance = Math.abs(box.top + 60 - middle);
        if (distance < best.distance) best = { id: Number(el.dataset.band), distance };
      });
      if (best.id) setOpen(best.id);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <section ref={ref} aria-label="Categories">
      {categories.map((c) => (
        <Band key={c.id} category={c} products={products.filter((p) => p.categoryId === c.id)} open={open === c.id} onOpen={() => setOpen(c.id)} />
      ))}
    </section>
  );
}

export default function Home() {
  const { data: products, isError, isLoading, refetch } = useListProducts({ sort: "popular" });
  const { data: categories } = useListCategories();
  const ribbon = useMemo(() => interleave(products ?? []).slice(0, 18), [products]);
  const favourites = useMemo(() => interleave((products ?? []).filter((p) => p.isFeatured)).slice(0, 6), [products]);
  const fresh = useMemo(() => {
    const shown = new Set(favourites.map((p) => p.id));
    return interleave((products ?? []).filter((p) => p.isNew && !shown.has(p.id))).slice(0, 4);
  }, [products, favourites]);

  const shelves = useMemo(() => (categories ?? []).filter((c) => c.productCount > 0), [categories]);
  // Scrolling flies through the ribbon. Without WebGL, or with reduced motion, the plain category bands stand in.
  const [rides, setRides] = useState(() => !prefersStill());
  const track = useRef<HTMLDivElement>(null);
  const rail = useRef<HTMLDivElement>(null);
  useSway(rail);

  return (
    <Layout>
      <div ref={track} className="relative -mt-16" style={{ height: rides ? `${200 + 6 * 95}svh` : undefined }}>
      <section className="sticky top-0 isolate flex h-svh min-h-[36rem] flex-col justify-between overflow-hidden pt-16">
        <h1 className="sr-only">Things that move you</h1>
        <div className="hero-up wrap pt-4" aria-hidden><FlowText text="Things that" max="min(25vw, 27svh)" /></div>
        <Suspense fallback={null}>{ribbon.length > 0 && shelves.length > 0 && (
          <ProductRibbon
            products={ribbon}
            track={rides ? track : undefined}
            categories={shelves}
            catalogue={products}
            onUnsupported={() => setRides(false)}
          />
        )}</Suspense>
        <div className="hero-down wrap pointer-events-none relative pb-5">
          <div aria-hidden><FlowText text="move you" max="min(25vw, 36svh)" /></div>
          <div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-3">
            <Link href="/products" className="ribbon pointer-events-auto text-lg">Shop everything</Link>
            <p className="max-w-sm font-semibold">{rides ? "Pull the ribbon, or scroll and fall in." : "Pull the ribbon. Tap anything you like."}</p>
          </div>
        </div>
      </section>
      </div>

      {isError && <div className="wrap"><LoadError what="the products" retry={() => refetch()} /></div>}

      {!rides && products && shelves.length > 0 && <Bands categories={shelves} products={products} />}

      {favourites.length > 0 && <FlingDeck products={favourites} />}

      {products && <LiveShelf products={products} title="Go on, touch it" />}

      {products && <DressUp products={products} title="Get dressed" />}

      {(isLoading || fresh.length > 0) && (
        <section className="relative bg-ground py-20 md:py-28">
          <div className="wrap">
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <h2 className="text-[clamp(2.6rem,7vw,6rem)] font-black">Just landed</h2>
              <Link href="/products?sort=newest" className="link">See all the new things</Link>
            </div>
            <div ref={rail} className="grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4">
              {isLoading
                ? [0, 1, 2, 3].map((i) => <ProductCardSkeleton key={i} />)
                : fresh.map((p, i) => <div key={p.id} className={i % 2 ? "lg:mt-20" : ""}><ProductCard product={p} index={i} /></div>)}
            </div>
          </div>
        </section>
      )}
    </Layout>
  );
}
