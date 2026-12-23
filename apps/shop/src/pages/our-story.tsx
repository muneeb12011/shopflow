import { motion, useScroll, useTransform } from "framer-motion";
import { useRef } from "react";
import { FlowText } from "@/components/flow-text";
import { Layout } from "@/components/layout";
import { PageTitle } from "@/components/page-title";
import { Photo } from "@/components/photo";

const timeline = [
  { year: "2018", title: "The idea", desc: "Founded in a small Islamabad apartment by two designers who believed everyday objects deserved to be extraordinary." },
  { year: "2019", title: "First collection", desc: "Our debut furniture line sold out in 48 hours. We knew we were onto something real." },
  { year: "2020", title: "Going digital", desc: "Launched ShopFlow to bring our curated world to homes everywhere, shipping to 40+ countries." },
  { year: "2022", title: "Lighting studio", desc: "Opened our dedicated lighting design studio in Malmö, bringing sculptural light to the forefront." },
  { year: "2024", title: "Today", desc: "Over 12,000 happy homes, 7 collections, and a team of 48 obsessed designers and makers." },
];

const values = [
  { title: "Intentional design", desc: "Every piece we carry earns its place. We reject fast furniture and fast fashion in equal measure." },
  { title: "Lasting materials", desc: "Solid wood, natural stone, hand-blown glass. We believe beauty deepens with age." },
  { title: "Fair making", desc: "We work with ateliers and studios who pay fair wages, use sustainable sourcing, and care about craft." },
  { title: "Fewer, better things", desc: "We edit ruthlessly so you don't have to." },
];

/** The years run sideways past the window while the page is held still. */
function Years() {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const x = useTransform(scrollYProgress, [0, 1], ["0%", "-80%"]);

  return (
    <section ref={ref} aria-label="How we got here" className="bg-[#1f45d8] text-[#f1f4ff] md:h-[340vh]">
      <div className="overflow-hidden md:sticky md:top-16 md:flex md:h-[calc(100svh-4rem)] md:items-center">
        <motion.ol style={{ "--x": x } as never} className="flex flex-col gap-14 px-5 py-16 md:w-[500%] md:translate-x-[var(--x)] md:flex-row md:gap-0 md:px-0 md:py-0">
          {timeline.map((t) => (
            <li key={t.year} className="md:w-1/5 md:px-[clamp(1rem,4vw,3.5rem)]">
              <FlowText text={t.year} max="min(40vw, 52svh)" />
              <span className="sr-only">{t.year}</span>
              <div className="mt-6 grid gap-3 md:grid-cols-2">
                <h3 className="text-3xl md:text-5xl">{t.title}</h3>
                <p className="max-w-md text-xl leading-snug">{t.desc}</p>
              </div>
            </li>
          ))}
        </motion.ol>
      </div>
    </section>
  );
}

export default function OurStory() {
  return (
    <Layout title="Our story">
      <PageTitle title="Our story">
        <p>We started with one belief: that your home should be filled only with things you truly love. Everything else is noise.</p>
      </PageTitle>
      <Photo src="https://images.unsplash.com/photo-1567016432779-094069958ea5" alt="A red sofa with a pink cushion and a yellow throw" ratio={2} className="aspect-[4/3] w-full md:aspect-[2/1]" />
      <section className="wrap grid gap-10 py-20 md:grid-cols-2 md:py-28">
        <h2 className="text-[clamp(2.4rem,5.4vw,5rem)] font-black">Designing for the long run</h2>
        <div className="max-w-prose space-y-5 text-xl leading-snug">
          <p>ShopFlow is a curated marketplace for objects that matter. We travel the world to find studios and ateliers where people make things with their hands, their hearts, and decades of accumulated knowledge.</p>
          <p>We believe in buying less, but buying better. In choosing the chair that becomes an heirloom over the one you replace in three years.</p>
        </div>
      </section>
      <Years />
      <section aria-label="What we stand for" className="wrap py-20 md:py-28">
        <dl className="border-t-4 border-ink">
          {values.map((v) => (
            <div key={v.title} className="group grid gap-3 border-b border-line py-7 md:grid-cols-[1.3fr_1fr] md:items-baseline">
              <dt className="font-display text-[clamp(1.8rem,4vw,3.4rem)] font-black leading-none transition-[font-stretch] duration-700 ease-[cubic-bezier(.2,1.2,.4,1)] [font-stretch:80%] group-hover:[font-stretch:125%]">{v.title}</dt>
              <dd className="max-w-md text-lg">{v.desc}</dd>
            </div>
          ))}
        </dl>
      </section>
    </Layout>
  );
}
