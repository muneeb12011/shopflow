import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { FlowText } from "@/components/flow-text";
import { Layout } from "@/components/layout";
import { PageTitle } from "@/components/page-title";
import { Photo } from "@/components/photo";
import { stores } from "@/data/stores";

const colours = [
  { bg: "#1f45d8", fg: "#f1f4ff" },
  { bg: "#f6b71c", fg: "#3a0518" },
  { bg: "#0b6b4a", fg: "#e2f7d2" },
  { bg: "#ff4314", fg: "#3a0518" },
];

function Store({ store, index }: { store: (typeof stores)[number]; index: number }) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["-9%", "9%"]);
  const colour = colours[index % colours.length];

  return (
    <section ref={ref} className="overflow-hidden py-14 md:py-20" style={{ background: colour.bg, color: colour.fg }}>
      <div className="wrap">
        <FlowText as="h2" text={store.city} max="min(17vw, 13rem)" />
        <div className="mt-10 grid gap-10 md:grid-cols-[1.4fr_1fr]">
          <div className="aspect-[16/10] overflow-hidden">
            <motion.div style={{ y, scale: 1.2 }} className="h-full">
              <Photo src={store.image} alt={`Inside the ${store.city} store`} unroll={false} sizes="(min-width:768px) 55vw, 100vw" className="h-full" />
            </motion.div>
          </div>
          <div className="flex flex-col justify-between gap-8">
            <p className="text-xl leading-snug">{store.description}</p>
            <div className="space-y-4">
              <address className="not-italic">
                {store.address}, {store.country}<br />
                <a className="link" href={`tel:${store.phone.replace(/\s/g, "")}`}>{store.phone}</a>
              </address>
              <p>{store.hours.split(" · ").map((h) => <span key={h} className="block">{h}</span>)}</p>
              <a
                className="ribbon"
                style={{ background: colour.fg, color: colour.bg }}
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`}
                target="_blank"
                rel="noreferrer"
              >
                Get directions
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Stores() {
  return (
    <Layout title="Stores">
      <PageTitle title="Come in">
        <p>Sit in the chairs. Pick things up. That's what the stores are for.</p>
      </PageTitle>
      {stores.map((s, i) => <Store key={s.city} store={s} index={i} />)}
      <section className="wrap flex flex-col items-start gap-6 py-24">
        <h2 className="max-w-3xl text-[clamp(2.2rem,5vw,4.5rem)] font-black">Want the place to yourself?</h2>
        <p className="max-w-lg text-xl leading-snug">Book a private viewing and one of our consultants will walk you through the showroom.</p>
        <a className="ribbon text-lg" href="mailto:muneeb.fullstack.dev46@gmail.com?subject=Private%20viewing%20request">Ask for an appointment</a>
      </section>
    </Layout>
  );
}
