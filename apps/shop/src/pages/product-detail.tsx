import {
  getGetProductQueryKey, getGetRelatedProductsQueryKey, useGetProduct, useGetRelatedProducts, type Product,
} from "@shopflow/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Heart, Minus, Plus, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "wouter";
import { Layout } from "@/components/layout";
import { LoadError } from "@/components/load-error";
import { Photo } from "@/components/photo";
import { ProductCard } from "@/components/product-card";
import { RollPrice } from "@/components/roll-price";
import { useAddToBag } from "@/hooks/use-add-to-bag";
import { useSaved } from "@/hooks/use-saved";
import { discountPercent, formatCurrency } from "@/lib/format";
import { slugify, worldOf } from "@/lib/worlds";
import NotFound from "./not-found";

export default function ProductDetail() {
  const id = Number(useParams().id);
  const valid = Number.isInteger(id) && id > 0;
  const queryClient = useQueryClient();

  const { data: product, error, isError, refetch } = useGetProduct(id, {
    query: {
      queryKey: getGetProductQueryKey(id),
      enabled: valid,
      // Any list already on screen has this product, so the page opens complete.
      placeholderData: () =>
        queryClient
          .getQueriesData<Product[]>({ queryKey: ["/api/products"] })
          .flatMap(([, list]) => (Array.isArray(list) ? list : []))
          .find((p) => p.id === id),
    },
  });
  const { data: related } = useGetRelatedProducts(id, {
    query: { queryKey: getGetRelatedProductsQueryKey(id), enabled: valid },
  });

  if (!valid || (isError && (error as { status?: number }).status === 404)) return <NotFound />;
  if (isError && !product) {
    return <Layout title="Product"><div className="wrap"><LoadError what="this product" retry={() => refetch()} /></div></Layout>;
  }
  if (!product) {
    return (
      <Layout title="Product">
        <div className="grid md:grid-cols-2" aria-busy="true">
          <div className="skeleton aspect-square md:aspect-auto md:h-[calc(100svh-4rem)]" />
          <div className="space-y-6 p-[clamp(1.25rem,5vw,5rem)]">
            <div className="skeleton h-20 w-4/5" /><div className="skeleton h-10 w-1/3" /><div className="skeleton h-24" />
          </div>
        </div>
      </Layout>
    );
  }
  return <Detail key={product.id} product={product} related={related ?? []} />;
}

function Detail({ product, related }: { product: Product; related: Product[] }) {
  const photo = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState(1);
  const [active, setActive] = useState(0);
  const { add, isPending } = useAddToBag();
  const saved = useSaved();
  const world = worldOf(product.category);
  const images = [...new Set([product.imageUrl, ...product.images])];
  const discount = discountPercent(product.price, product.originalPrice);
  const isSaved = saved.has(product.id);

  useEffect(() => {
    // Moving over the photo leans in to that spot.
    const el = photo.current;
    if (!el || !matchMedia("(hover: hover)").matches) return;
    const move = (e: PointerEvent) => {
      const box = el.getBoundingClientRect();
      el.style.setProperty("--x", `${((e.clientX - box.left) / box.width) * 100}%`);
      el.style.setProperty("--y", `${((e.clientY - box.top) / box.height) * 100}%`);
    };
    el.addEventListener("pointermove", move);
    return () => el.removeEventListener("pointermove", move);
  }, []);

  return (
    <Layout title={product.name}>
      <div className="grid md:grid-cols-2">
        <div className="relative md:sticky md:top-16 md:h-[calc(100svh-4rem)]" style={{ background: world.bg }}>
          <div ref={photo} style={{ viewTransitionName: "product-photo" }} className="h-full overflow-hidden">
            <Photo
              key={active}
              src={images[active]}
              alt={product.name}
              category={product.category}
              unroll={active > 0}
              priority
              sizes="(min-width:768px) 50vw, 100vw"
              className="aspect-square h-full w-full md:aspect-auto"
              imgClassName="origin-[var(--x,50%)_var(--y,50%)] transition-transform duration-500 md:hover:scale-[1.7]"
            />
          </div>
          {images.length > 1 && (
            <div className="absolute bottom-0 left-0 flex">
              {images.map((src, i) => (
                <button key={src} type="button" onClick={() => setActive(i)} aria-label={`Photo ${i + 1}`} aria-pressed={i === active} className={i === active ? "" : "opacity-70 hover:opacity-100"}>
                  <Photo src={src} alt="" category={product.category} ratio={1} unroll={false} sizes="80px" className="h-20 w-20" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-col justify-center px-[clamp(1.125rem,5vw,5.5rem)] py-12">
          <Link href={`/products?category=${slugify(product.category)}`} className="link self-start">{product.category}</Link>
          <h1 className="mt-6 text-[clamp(2.7rem,5.6vw,5.75rem)] font-black leading-[0.9]">{product.name}</h1>
          <p className="mt-6 max-w-lg text-xl leading-snug">{product.description.replace(/\.?$/, ".")}</p>

          <p className="mt-5 flex items-center gap-2">
            <Star size={19} fill="currentColor" className="text-accent" aria-hidden />
            <span><strong className="tabular-nums">{product.rating}</strong> from {product.reviewCount.toLocaleString("en-US")} reviews</span>
          </p>

          <div className="mt-9 flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="ribbon ribbon-tag font-display text-[clamp(1.9rem,3.4vw,3rem)]" style={{ background: world.bg, color: world.fg }}>
              <RollPrice value={product.price * quantity} />
            </span>
            {discount > 0 && (
              <span className="text-soft">
                <s className="tabular-nums"><span className="sr-only">Was </span>{formatCurrency(product.originalPrice! * quantity)}</s>, {discount}% off
              </span>
            )}
          </div>

          <div className="mt-7 flex flex-wrap items-stretch gap-3">
            <div className="flex items-center bg-surface" role="group" aria-label="Quantity">
              <button type="button" className="icon-btn h-full w-12 disabled:opacity-40" aria-label="One fewer" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}><Minus size={19} /></button>
              <output className="w-8 text-center font-bold tabular-nums">{quantity}</output>
              <button type="button" className="icon-btn h-full w-12 disabled:opacity-40" aria-label="One more" disabled={quantity >= product.stockCount} onClick={() => setQuantity(quantity + 1)}><Plus size={19} /></button>
            </div>
            <button type="button" className="ribbon min-h-14 flex-1 text-lg sm:flex-none sm:px-12" disabled={!product.inStock || isPending} onClick={() => add(product, quantity, photo.current)}>
              {!product.inStock ? "Sold out" : isPending ? "Adding" : "Add to bag"}
            </button>
            <button type="button" className="icon-btn h-14 w-14" aria-pressed={isSaved} aria-label={isSaved ? "Remove from saved" : "Save for later"} onClick={() => saved.toggle(product.id)}>
              <Heart className={`transition-transform duration-500 ease-[cubic-bezier(.3,2,.5,1)] ${isSaved ? "scale-125 text-accent" : ""}`} fill={isSaved ? "currentColor" : "none"} />
            </button>
          </div>

          {product.inStock && product.stockCount < 15 && <p className="mt-4 font-semibold">Only {product.stockCount} left.</p>}
          <p className="mt-9 max-w-md border-t border-line pt-5 text-soft">Free delivery over $500. Thirty days to send it back. Five-year warranty.</p>
        </div>
      </div>

      {related.length > 0 && (
        <section className="wrap py-20 md:py-28">
          <h2 className="mb-10 text-[clamp(2.2rem,5vw,4.5rem)] font-black">Goes well with</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-12 md:gap-x-6 lg:grid-cols-4">
            {related.map((p, i) => <ProductCard key={p.id} product={p} index={i} />)}
          </div>
        </section>
      )}
    </Layout>
  );
}
