import { getGetCartQueryKey, useGetCart, useRemoveFromCart, useUpdateCartItem, type Cart } from "@shopflow/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, X } from "lucide-react";
import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { LoadError } from "@/components/load-error";
import { useNotice } from "@/components/notice";
import { PageTitle } from "@/components/page-title";
import { Photo } from "@/components/photo";
import { RollPrice } from "@/components/roll-price";
import { worldOf } from "@/lib/worlds";

const FREE_DELIVERY = 500;

export default function Bag() {
  const { data: cart, isError, refetch } = useGetCart();
  const queryClient = useQueryClient();
  const notify = useNotice();
  const settle = {
    onSuccess: (next: Cart) => queryClient.setQueryData(getGetCartQueryKey(), next),
    onError: () => notify("That change didn't save. Try again."),
  };
  const update = useUpdateCartItem({ mutation: settle });
  const remove = useRemoveFromCart({ mutation: settle });
  const busy = update.isPending || remove.isPending;

  const subtotal = cart?.subtotal ?? 0;
  const left = Math.max(0, FREE_DELIVERY - subtotal);

  return (
    <Layout title="Your bag">
      <PageTitle title="Your bag" />
      <div className="wrap pb-24">
        {isError && !cart ? (
          <LoadError what="your bag" retry={() => refetch()} />
        ) : !cart ? (
          <div className="space-y-4" aria-busy="true"><div className="skeleton h-36" /><div className="skeleton h-36" /></div>
        ) : cart.items.length === 0 ? (
          <div className="flex flex-col items-start gap-7">
            <p className="max-w-md text-xl">It's empty. There's a whole ribbon of things to fill it with.</p>
            <Link href="/products" className="ribbon text-lg">Shop everything</Link>
          </div>
        ) : (
          <div className="grid items-start gap-12 lg:grid-cols-[1fr_24rem]">
            <ul className="border-t border-line">
              <AnimatePresence initial={false}>
                {cart.items.map(({ product, productId, quantity }) => (
                  <motion.li
                    key={productId}
                    layout
                    exit={{ x: "-110%", rotate: -4, transition: { duration: 0.45, ease: [0.7, 0, 0.8, 0.4] } }}
                    className="flex gap-5 border-b border-line py-5"
                  >
                    <Link href={`/products/${productId}`} className="shrink-0" tabIndex={-1} aria-hidden>
                      <Photo src={product.imageUrl} alt="" category={product.category} ratio={1} unroll={false} sizes="150px" className="h-28 w-28 sm:h-36 sm:w-36" />
                    </Link>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <h2 className="font-sans text-xl font-semibold leading-snug tracking-normal"><Link href={`/products/${productId}`}>{product.name}</Link></h2>
                        <button type="button" className="icon-btn -mr-2 -mt-2 shrink-0" aria-label={`Remove ${product.name}`} disabled={busy} onClick={() => remove.mutate({ productId })}><X size={19} /></button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center bg-surface" role="group" aria-label={`Quantity of ${product.name}`}>
                          <button type="button" className="icon-btn disabled:opacity-40" aria-label="One fewer" disabled={busy || quantity <= 1} onClick={() => update.mutate({ productId, data: { quantity: quantity - 1 } })}><Minus size={17} /></button>
                          <output className="w-7 text-center font-bold tabular-nums">{quantity}</output>
                          <button type="button" className="icon-btn disabled:opacity-40" aria-label="One more" disabled={busy || quantity >= product.stockCount} onClick={() => update.mutate({ productId, data: { quantity: quantity + 1 } })}><Plus size={17} /></button>
                        </div>
                        <span className="ribbon ribbon-tag text-lg" style={{ background: worldOf(product.category).bg, color: worldOf(product.category).fg }}>
                          <RollPrice value={product.price * quantity} />
                        </span>
                      </div>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>

            <aside className="bg-surface p-7 lg:sticky lg:top-24">
              <p className="font-semibold">
                {left > 0 ? <>Add <RollPrice value={left} /> more and delivery is free.</> : "Delivery is free on this one."}
              </p>
              <div className="mt-3 h-4 bg-ground" aria-hidden>
                <motion.div
                  className="h-full origin-left bg-accent [clip-path:polygon(0_0,100%_0,calc(100%-.6rem)_50%,100%_100%,0_100%)]"
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(6, Math.min(100, (subtotal / FREE_DELIVERY) * 100))}%` }}
                  transition={{ type: "spring", stiffness: 70, damping: 14 }}
                />
              </div>
              <dl className="mt-8 flex items-baseline justify-between gap-4">
                <dt className="text-lg font-semibold">Total</dt>
                <dd className="font-display text-4xl font-black"><RollPrice value={subtotal} /></dd>
              </dl>
              <p className="mt-1 text-sm text-soft">Before tax{left > 0 ? " and delivery" : ""}.</p>
              <button type="button" className="ribbon mt-7 w-full text-lg" onClick={() => notify("Checkout isn't open yet. Your bag is saved.")}>Check out</button>
            </aside>
          </div>
        )}
      </div>
    </Layout>
  );
}
