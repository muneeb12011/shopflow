import { useListProducts } from "@shopflow/api-client";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { DressUp } from "@/components/dress-up";
import { FlowText } from "@/components/flow-text";
import { Layout } from "@/components/layout";
import { chapters, line, SPACING } from "@/data/about";
import { prefersStill } from "@/lib/motion";

const belief = "Your home should be filled only with things you truly love. Everything else is noise.";

const values = [
  { title: "Intentional design", desc: "Every piece we carry earns its place. We reject fast furniture and fast fashion in equal measure.", bg: "#ff4314", fg: "#3a0518" },
  { title: "Lasting materials", desc: "Solid wood, natural stone, hand-blown glass. We believe beauty deepens with age.", bg: "#1f45d8", fg: "#f1f4ff" },
  { title: "Fair making", desc: "We work with ateliers and studios who pay fair wages, use sustainable sourcing, and care about craft.", bg: "#f6b71c", fg: "#3a0518" },
  { title: "Fewer, better things", desc: "We edit ruthlessly so you don't have to.", bg: "#0b6b4a", fg: "#e2f7d2" },
];

/** One unbroken length of ribbon that draws each chapter as you scroll, without ever lifting off. */
function Story() {
  const track = useRef<HTMLElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const world = useRef<SVGGElement>(null);
  const front = useRef<SVGPathElement>(null);
  const under = useRef<SVGPathElement>(null);
  const tip = useRef<SVGPathElement>(null);
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState("50% 50%");

  useEffect(() => {
    const path = front.current!;
    const total = path.getTotalLength();
    const paths = [path, under.current!];
    paths.forEach((p) => (p.style.strokeDasharray = `${total} ${total}`));
    // Where along the line each chapter's drawing is finished.
    const ends = chapters.map((_, i) => {
      let low = 0;
      let high = total;
      for (let k = 0; k < 24; k++) {
        const mid = (low + high) / 2;
        if (path.getPointAtLength(mid).x < i * SPACING + 101) low = mid;
        else high = mid;
      }
      return low;
    });
    const steps = [0, ...ends];

    let frame = 0;
    let drawn = 0;
    let camera = 0;
    let chapter = 0;
    let visible = false;
    let first = true;
    const paint = () => {
      const box = track.current!.getBoundingClientRect();
      const share = Math.max(0, Math.min(1, -box.top / Math.max(1, box.height - innerHeight)));
      // Every chapter gets the same scroll: most of it drawing, then a moment to read.
      const place = Math.min(chapters.length - 0.001, share * chapters.length);
      const now = Math.floor(place);
      const inside = Math.min(1, (place - now) / 0.78);
      const goal = steps[now] + (steps[now + 1] - steps[now]) * inside;
      drawn += (goal - drawn) * (first || prefersStill() ? 1 : 0.13);
      path.style.strokeDashoffset = String(total - drawn);
      under.current!.style.strokeDashoffset = String(total - Math.max(0, drawn - 4));

      const { clientWidth: w, clientHeight: h } = svg.current!;
      const narrow = w < 768;
      const tall = narrow ? Math.max(230, (128 * h) / w) : 150;
      const wide = (tall * w) / h;
      svg.current!.setAttribute("viewBox", `0 0 ${wide} ${tall}`);
      const floor = narrow ? tall * 0.9 : 136;
      const goalX = now * SPACING + 50 + (inside < 0.12 ? (inside / 0.12 - 1) * SPACING * (now ? 1 : 0) : 0);
      camera += (goalX - camera) * (first || prefersStill() ? 1 : 0.09);
      const left = wide * (narrow ? 0.5 : 0.68) - camera;
      world.current!.setAttribute("transform", `translate(${left.toFixed(2)} ${(floor - 100).toFixed(2)})`);

      const end = path.getPointAtLength(drawn);
      const back = path.getPointAtLength(Math.max(0, drawn - 1));
      const angle = (Math.atan2(end.y - back.y, end.x - back.x) * 180) / Math.PI;
      tip.current!.setAttribute("transform", `translate(${end.x} ${end.y}) rotate(${angle})`);
      if (now !== chapter) {
        chapter = now;
        setSpot(`${(((end.x + left) / wide) * 100).toFixed(1)}% ${(((end.y + floor - 100) / tall) * 100).toFixed(1)}%`);
        setAt(now);
      }
      first = false;
    };
    const loop = () => {
      if (!visible) return;
      frame = requestAnimationFrame(loop);
      paint();
    };
    paint();
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      visible = entry.isIntersecting;
      if (visible) loop();
    });
    watch.observe(track.current!);
    return () => {
      visible = false;
      cancelAnimationFrame(frame);
      watch.disconnect();
    };
  }, []);

  const now = chapters[at];
  return (
    <section ref={track} aria-label="How we got here" style={{ height: `${chapters.length * 130 + 100}svh` }}>
      <ol className="sr-only">
        {chapters.map((c) => <li key={c.year}><h3>{c.year}: {c.title}</h3><p>{c.desc}</p></li>)}
      </ol>
      <div aria-hidden className="sticky top-16 isolate h-[calc(100svh-4rem)] overflow-hidden" style={{ color: now.fg }}>
        <AnimatePresence initial={false}>
          <motion.div
            key={now.year}
            className="absolute inset-0 -z-10"
            style={{ background: now.bg }}
            initial={prefersStill() ? false : { clipPath: `circle(0% at ${spot})` }}
            animate={{ clipPath: `circle(150% at ${spot})` }}
            exit={{ opacity: 1, transition: { duration: 0.9 } }}
            transition={{ duration: 0.9, ease: [0.6, 0, 0.2, 1] }}
          />
        </AnimatePresence>
        <svg ref={svg} className="absolute inset-0 h-full w-full" fill="none" strokeLinecap="butt" strokeLinejoin="round">
          <g ref={world}>
            <path ref={under} d={line} transform="translate(1.7 2)" stroke="currentColor" strokeOpacity=".28" strokeWidth="7" />
            <path ref={front} d={line} stroke="currentColor" strokeWidth="7" className="transition-[stroke] duration-500" />
            <path ref={tip} d="M1 -4 L-3.6 0 L1 4 Z" style={{ fill: now.bg }} />
          </g>
        </svg>
        <div className="wrap relative flex flex-col pt-[4svh] md:h-full md:justify-center md:pt-0">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={now.year}
              className="md:w-[40%]"
              initial={prefersStill() ? false : { clipPath: "inset(-10% 100% -10% 0)" }}
              animate={{ clipPath: "inset(-10% 0% -10% 0)" }}
              exit={{ clipPath: "inset(-10% 0 -10% 100%)", transition: { duration: 0.22 } }}
              transition={{ duration: 0.6, ease: [0.2, 0.9, 0.2, 1] }}
            >
              <FlowText text={now.year} max="min(30vw, 40svh)" />
              <p className="mt-3 font-display text-[clamp(1.7rem,3.4vw,3.4rem)] font-black leading-none">{now.title}</p>
              <p className="mt-4 max-w-md text-lg leading-snug md:text-xl">{now.desc}</p>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}

/** Each value is a length of ribbon pulled across the page by the scroll. */
function Value({ title, desc, bg, fg, index }: (typeof values)[number] & { index: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "center 58%"] });
  const flip = index % 2 === 1;
  const pull = useTransform(scrollYProgress, [0, 1], [0, 112]);
  const clipPath = useTransform(pull, (v) => {
    const cut = 5;
    return flip
      ? `polygon(100% 0, ${100 - v}% 0, ${100 - v + cut}% 50%, ${100 - v}% 100%, 100% 100%)`
      : `polygon(0 0, ${v}% 0, ${v - cut}% 50%, ${v}% 100%, 0 100%)`;
  });
  const x = useTransform(scrollYProgress, [0, 1], [flip ? "30%" : "-30%", "0%"]);
  const still = prefersStill();
  return (
    <div ref={ref}>
      <motion.div style={{ background: bg, color: fg, clipPath: still ? undefined : clipPath }} className="overflow-hidden">
        <motion.div style={{ x: still ? 0 : x }} className="wrap py-[clamp(2rem,6svh,4rem)]">
          <h3><span aria-hidden className="block"><FlowText text={title} max="min(11vw, 22svh)" entrance={false} /></span><span className="sr-only">{title}</span></h3>
          <p className="mt-4 max-w-xl text-xl leading-snug">{desc}</p>
        </motion.div>
      </motion.div>
    </div>
  );
}

export default function About() {
  const { data: clothes } = useListProducts({ category: "fashion", sort: "newest" });
  return (
    <Layout title="About">
      <header className="wrap flex min-h-[calc(100svh-4rem)] flex-col justify-between overflow-hidden pb-10 pt-6">
        <FlowText as="h1" text="About" max="min(34vw, 52svh)" />
        <p className="max-w-[24ch] font-display text-[clamp(2rem,5.6vw,5.4rem)] font-black leading-[0.98] tracking-tight" aria-label={belief}>
          {belief.split(" ").map((word, i) => (
            <span key={i} aria-hidden className="pegged-word mr-[0.24em] inline-block" style={{ "--n": i } as CSSProperties}>{word}</span>
          ))}
        </p>
      </header>
      <Story />
      <section aria-label="What we stand for" className="overflow-hidden bg-ground py-[12svh]">
        <h2 className="sr-only">What we stand for</h2>
        {values.map((v, i) => <Value key={v.title} {...v} index={i} />)}
      </section>
      {clothes && <DressUp products={clothes} title="Get dressed" />}
    </Layout>
  );
}
