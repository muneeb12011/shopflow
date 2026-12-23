import { useInView } from "framer-motion";
import { useRef, useState, type CSSProperties } from "react";
import { photoSrcSet, photoUrl } from "@/lib/photo";
import { worldOf } from "@/lib/worlds";

interface PhotoProps {
  src: string;
  alt: string;
  /** Colours the stand-in panel when a photo is missing. */
  category?: string;
  sizes?: string;
  ratio?: number;
  className?: string;
  imgClassName?: string;
  delay?: number;
  /** Unrolls when scrolled to. Off for photos that arrive by page transition. */
  unroll?: boolean;
  priority?: boolean;
}

export function Photo({
  src, alt, category = "", sizes = "100vw", ratio, className = "", imgClassName = "",
  delay = 0, unroll = true, priority = false,
}: PhotoProps) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const [broken, setBroken] = useState(false);
  const world = worldOf(category);

  return (
    <div ref={ref} className={`relative overflow-hidden ${className}`}>
      <div
        className={`h-full w-full ${unroll ? `unroll ${seen ? "is-in" : ""}` : ""}`}
        style={{ "--delay": `${delay}s` } as CSSProperties}
      >
        {broken || !src ? (
          <div
            role="img"
            aria-label={alt}
            className="flex h-full w-full items-end p-[8%] font-display text-[clamp(1.1rem,2.2vw,2.4rem)] font-extrabold leading-none"
            style={{ background: world.bg, color: world.fg }}
          >
            <span aria-hidden>{alt}</span>
          </div>
        ) : (
          <img
            src={photoUrl(src, 700, ratio ? Math.round(700 / ratio) : undefined)}
            srcSet={photoSrcSet(src, ratio)}
            sizes={sizes}
            alt={alt}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            onError={() => setBroken(true)}
            className={`h-full w-full object-cover ${imgClassName}`}
          />
        )}
      </div>
    </div>
  );
}
