import { useListCategories, useListProducts, type ListProductsSort } from "@shopflow/api-client";
import { AnimatePresence, motion } from "framer-motion";
import { Heart, X } from "lucide-react";
import { useRef } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { Layout } from "@/components/layout";
import { LoadError } from "@/components/load-error";
import { FlowText } from "@/components/flow-text";
import { ProductCard, ProductCardSkeleton } from "@/components/product-card";
import { useSway } from "@/hooks/use-sway";
import { useSaved } from "@/hooks/use-saved";
import { worldOf } from "@/lib/worlds";

const sorts: { value: ListProductsSort; label: string }[] = [
  { value: "popular", label: "Most loved" },
  { value: "newest", label: "Newest" },
  { value: "price_asc", label: "Price, low to high" },
  { value: "price_desc", label: "Price, high to low" },
];

export default function Products() {
  const params = new URLSearchParams(useSearch());
  const [, navigate] = useLocation();
  const category = params.get("category") ?? undefined;
  const search = params.get("search") ?? undefined;
  const sort = sorts.find((s) => s.value === params.get("sort"))?.value ?? "popular";
  const onlySaved = params.get("saved") === "1";
  const saved = useSaved();
  const rail = useRef<HTMLDivElement>(null);
  useSway(rail);

  const { data, isLoading, isError, refetch } = useListProducts({ category, search, sort });
  const { data: categories } = useListCategories();
  const products = onlySaved ? data?.filter((p) => saved.has(p.id)) : data;

  const active = categories?.find((c) => c.slug === category);
  const world = active ? worldOf(active.name) : undefined;
  const title = active?.name ?? (category ? "Not found" : "Everything");

  /** Every filter lives in the address, so any view can be shared or reopened. */
  const href = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const query = next.toString();
    return query ? `/products?${query}` : "/products";
  };
  const chip = (on: boolean) =>
    `inline-flex min-h-11 items-center gap-2 whitespace-nowrap px-4 font-semibold transition-colors ${on ? "bg-ink text-ground" : "hover:bg-surface"}`;

  return (
    <Layout title={title}>
      <header className="relative overflow-hidden">
        <AnimatePresence initial={false}>
          <motion.div
            key={category ?? "all"}
            aria-hidden
            className="absolute inset-0"
            style={{ background: world?.bg ?? "var(--ground)" }}
            initial={{ x: "-100%" }}
            animate={{ x: 0 }}
            exit={{ opacity: 1, transition: { duration: 0.75 } }}
            transition={{ duration: 0.75, ease: [0.75, 0, 0.15, 1] }}
          />
        </AnimatePresence>
        <div className="wrap relative pb-8 pt-8 transition-colors duration-500 md:pt-12" style={{ color: world?.fg }}>
          <FlowText key={title} as="h1" text={title} max="min(22vw, 13rem)" />
          <p className="mt-6 text-xl font-semibold" aria-live="polite">
            {search ? `${products?.length ?? "…"} for “${search}”` : world?.line ?? "The whole shop, in one place"}
          </p>
        </div>
      </header>

      <div className="sticky top-16 z-30 border-y border-line bg-ground">
        <div className="wrap flex items-center gap-4 py-2">
          <nav aria-label="Filter by category" className="-ml-4 flex flex-1 overflow-x-auto [scrollbar-width:none]">
            <Link href={href({ category: undefined })} className={chip(!category)}>Everything</Link>
            {categories?.map((c) => (
              <Link key={c.id} href={href({ category: c.slug })} className={chip(category === c.slug)} aria-current={category === c.slug || undefined}>{c.name}</Link>
            ))}
            {(saved.ids.length > 0 || onlySaved) && (
              <Link href={href({ saved: onlySaved ? undefined : "1" })} className={chip(onlySaved)} aria-current={onlySaved || undefined}>
                <Heart size={17} fill="currentColor" /> Saved
              </Link>
            )}
          </nav>
          <label className="shrink-0">
            <span className="sr-only">Sort by</span>
            <select value={sort} onChange={(e) => navigate(href({ sort: e.target.value }), { replace: true })} className="min-h-11 max-w-[9.5rem] bg-surface px-3 font-semibold text-ink sm:max-w-none">
              {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </label>
        </div>
      </div>

      <div ref={rail} className="wrap py-10 md:py-14">
        {search && (
          <Link href={href({ search: undefined })} className="mb-8 inline-flex min-h-11 items-center gap-2 bg-surface px-4 font-semibold">
            <X size={17} /> Clear “{search}”
          </Link>
        )}
        {isError ? (
          <LoadError what="the products" retry={() => refetch()} />
        ) : products && products.length === 0 ? (
          <div className="flex flex-col items-start gap-6 py-12">
            <h2 className="text-4xl">{onlySaved ? "Nothing saved here yet" : "Nothing here"}</h2>
            <p className="max-w-md">{onlySaved ? "Tap the heart on any product and it will wait for you here." : "Try another word, or look through the whole shop."}</p>
            <Link href="/products" className="ribbon">Shop everything</Link>
          </div>
        ) : (
          <motion.ul layout className="grid grid-cols-2 gap-x-4 gap-y-12 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
            {isLoading
              ? Array.from({ length: 8 }, (_, i) => <li key={i}><ProductCardSkeleton /></li>)
              : products?.map((p, i) => (
                  <motion.li key={p.id} layout="position" transition={{ type: "spring", stiffness: 170, damping: 24 }}>
                    <ProductCard product={p} index={i} />
                  </motion.li>
                ))}
          </motion.ul>
        )}
      </div>
    </Layout>
  );
}
