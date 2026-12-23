import type { Product } from "@shopflow/api-client";
import { Plus } from "lucide-react";
import { useRef, type CSSProperties } from "react";
import { Link } from "wouter";
import { useAddToBag } from "@/hooks/use-add-to-bag";
import { discountPercent, formatCurrency } from "@/lib/format";
import { worldOf } from "@/lib/worlds";
import { Photo } from "./photo";
import { ripple } from "./ripple";

interface ProductCardProps {
  product: Product;
  index?: number;
  sizes?: string;
  tall?: boolean;
}

export function ProductCard({ product, index = 0, sizes = "(min-width: 1024px) 25vw, 50vw", tall }: ProductCardProps) {
  const photo = useRef<HTMLDivElement>(null);
  const { add, isPending } = useAddToBag();
  const discount = discountPercent(product.price, product.originalPrice);
  const world = worldOf(product.category);

  return (
    <article className="group relative flex flex-col">
      <Link
        href={`/products/${product.id}`}
        onClick={() => {
          // Hand this photo to the product page, which picks it up by the same name.
          photo.current?.style.setProperty("view-transition-name", "product-photo");
        }}
        onPointerEnter={(e) => e.pointerType === "mouse" && ripple(photo.current)}
        className="block"
      >
        <div ref={photo} className="pegged relative" style={{ "--loose": 0.7 + (product.id % 4) * 0.2 } as CSSProperties}>
          <Photo
            src={product.imageUrl}
            alt={product.name}
            category={product.category}
            sizes={sizes}
            ratio={tall ? 3 / 4 : 4 / 5}
            delay={(index % 4) * 0.09}
            className={tall ? "aspect-[3/4]" : "aspect-[4/5]"}
          />
        </div>
        <h3 className="mt-4 pr-2 font-sans text-lg font-semibold leading-snug tracking-normal">{product.name}</h3>
      </Link>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="ribbon ribbon-tag tabular-nums" style={{ background: world.bg, color: world.fg }}>
            {formatCurrency(product.price)}
          </span>
          {discount > 0 && (
            <s className="text-sm text-soft tabular-nums">
              <span className="sr-only">Was </span>
              {formatCurrency(product.originalPrice!)}
            </s>
          )}
        </p>
        <button
          type="button"
          className="icon-btn shrink-0"
          disabled={!product.inStock || isPending}
          aria-label={product.inStock ? `Add ${product.name} to bag` : `${product.name} is sold out`}
          onClick={() => add(product, 1, photo.current)}
        >
          <Plus className="transition-transform duration-500 ease-[cubic-bezier(.3,1.5,.5,1)] group-hover:rotate-180" />
        </button>
      </div>
      {!product.inStock && <p className="mt-1 text-sm font-semibold text-soft">Sold out</p>}
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden>
      <div className="skeleton aspect-[4/5]" />
      <div className="skeleton mt-4 h-5 w-2/3" />
      <div className="skeleton mt-3 h-8 w-24" />
    </div>
  );
}
