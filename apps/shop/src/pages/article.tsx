import { motion, useScroll } from "framer-motion";
import { Link, useParams } from "wouter";
import { Layout } from "@/components/layout";
import { Photo } from "@/components/photo";
import { articles } from "@/data/article";
import { ArticleCard } from "./journal";
import NotFound from "./not-found";

export default function ArticlePage() {
  const { slug } = useParams();
  const { scrollYProgress } = useScroll();
  const article = articles.find((a) => a.slug === slug);
  if (!article) return <NotFound />;
  const more = articles.filter((a) => a.slug !== slug).slice(0, 3);

  return (
    <Layout title={article.title}>
      <motion.div aria-hidden style={{ scaleX: scrollYProgress }} className="fixed inset-x-0 top-16 z-40 h-1.5 origin-left bg-accent" />
      <article>
        <header className="wrap pb-10 pt-10 md:pt-16">
          <Link href="/journal" className="link">Journal</Link>
          <h1 className="mt-8 max-w-6xl text-[clamp(2.4rem,6.4vw,6.25rem)] font-black leading-[0.94]">{article.title}</h1>
          <p className="mt-7 text-soft">{article.author}, {article.authorRole}. {article.date}. {article.readTime} read.</p>
        </header>
        <Photo src={article.image} alt="" ratio={2} priority className="aspect-[4/3] md:aspect-[2.2/1]" />
        <div className="wrap">
          <div className="mx-auto max-w-[38rem] py-16 text-[1.2rem] leading-relaxed">
            <p className="mb-10 text-[1.6rem] font-semibold leading-snug">{article.excerpt}</p>
            {article.content.map((s, i) => {
              if (s.type === "heading") return <h2 key={i} className="mb-5 mt-14 text-4xl">{s.text}</h2>;
              if (s.type === "quote") return <blockquote key={i} className="my-12 font-display text-3xl font-extrabold leading-tight md:-mx-24 md:text-5xl">“{s.text}”</blockquote>;
              if (s.type === "image") {
                return (
                  <figure key={i} className="my-12 md:-mx-24">
                    <Photo src={s.src ?? ""} alt={s.caption ?? ""} ratio={16 / 10} sizes="(min-width:768px) 50rem, 100vw" className="aspect-[16/10]" />
                    <figcaption className="mt-3 text-base text-soft">{s.caption}</figcaption>
                  </figure>
                );
              }
              return <p key={i} className="mb-6">{s.text}</p>;
            })}
          </div>
        </div>
      </article>
      <section className="wrap pb-24">
        <h2 className="mb-10 text-[clamp(2.2rem,5vw,4.5rem)] font-black">Keep reading</h2>
        <div className="grid gap-x-6 gap-y-12 md:grid-cols-3">
          {more.map((a, i) => <ArticleCard key={a.slug} article={a} delay={i * 0.09} />)}
        </div>
      </section>
    </Layout>
  );
}
