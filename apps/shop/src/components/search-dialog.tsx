import { useListProducts } from "@shopflow/api-client";
import { X } from "lucide-react";
import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { formatCurrency } from "@/lib/format";
import { Photo } from "./photo";

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const term = useDeferredValue(text.trim());
  const [, navigate] = useLocation();
  // The catalogue is small, so search it in the browser: results keep up with typing.
  const { data: products, isError } = useListProducts({ sort: "popular" });

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  const needle = term.toLowerCase();
  const matches = (products ?? [])
    .filter((p) => !needle || `${p.name} ${p.category} ${p.tags.join(" ")}`.toLowerCase().includes(needle))
    .slice(0, 6);

  return (
    <dialog
      ref={dialog}
      aria-label="Search the shop"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && onClose()}
      className="m-0 max-h-dvh w-full max-w-none bg-ground text-ink backdrop:bg-[#26030f]/70 starting:open:-translate-y-full open:transition-transform open:duration-500 open:ease-[cubic-bezier(.2,.9,.2,1)]"
    >
      <div className="wrap py-5">
        <form
          className="flex items-center gap-3 border-b-4 border-ink"
          onSubmit={(e) => {
            e.preventDefault();
            onClose();
            navigate(term ? `/products?search=${encodeURIComponent(term)}` : "/products");
          }}
        >
          <input
            autoFocus
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Search"
            aria-label="Search products"
            className="min-w-0 flex-1 bg-transparent py-3 font-display text-[clamp(1.8rem,6vw,4.5rem)] font-black leading-none outline-none placeholder:text-soft [&::-webkit-search-cancel-button]:hidden"
          />
          <button type="button" className="icon-btn" aria-label="Close search" onClick={onClose}><X /></button>
        </form>

        <div aria-live="polite" className="py-7">
          {isError ? (
            <p>Search isn't answering right now.</p>
          ) : products && matches.length === 0 ? (
            <p className="text-lg">Nothing here is called “{term}”. Try a category, like furniture.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
              {matches.map((p) => (
                <li key={p.id}>
                  <Link href={`/products/${p.id}`} onClick={onClose} className="group block">
                    <Photo src={p.imageUrl} alt="" category={p.category} sizes="(min-width:1024px) 16vw, 45vw" ratio={1} unroll={false} className="aspect-square" imgClassName="transition-transform duration-700 group-hover:scale-110" />
                    <span className="mt-2 block font-semibold leading-snug">{p.name}</span>
                    <span className="text-soft tabular-nums">{formatCurrency(p.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}
