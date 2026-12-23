import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { PageTitle } from "@/components/page-title";
import { Photo } from "@/components/photo";
import { articles, type Article } from "@/data/article";

export function ArticleCard({ article, delay = 0 }: { article: Article; delay?: number }) {
  return (
    <Link href={`/journal/${article.slug}`} className="group block">
      <Photo src={article.image} alt="" ratio={4 / 3} delay={delay} sizes="(min-width:768px) 33vw, 100vw" className="aspect-[4/3]" imgClassName="transition-transform duration-1000 group-hover:!scale-105" />
      <h3 className="mt-5 text-2xl leading-[1.05] md:text-[1.7rem]">{article.title}</h3>
      <p className="mt-3 text-soft">{article.tag}, {article.readTime} read</p>
    </Link>
  );
}

export default function Journal() {
  const [lead, ...rest] = articles;
  return (
    <Layout title="Journal">
      <PageTitle title="Journal">
        <p>Notes on rooms, materials and the things we live with.</p>
      </PageTitle>
      <Link href={`/journal/${lead.slug}`} className="group grid bg-[#f6b71c] text-[#3a0518] md:grid-cols-[1.35fr_1fr]">
        <Photo src={lead.image} alt="" ratio={4 / 3} sizes="(min-width:768px) 58vw, 100vw" className="aspect-[4/3] md:aspect-auto md:min-h-[34rem]" />
        <div className="flex flex-col justify-end gap-5 p-[clamp(1.25rem,4vw,3.5rem)]">
          <h2 className="text-[clamp(2rem,3.8vw,3.7rem)] font-black">{lead.title}</h2>
          <p className="max-w-md text-lg leading-snug">{lead.excerpt}</p>
          <span className="link self-start">Read it, {lead.readTime}</span>
        </div>
      </Link>
      <div className="wrap grid gap-x-6 gap-y-14 py-20 sm:grid-cols-2 lg:grid-cols-3">
        {rest.map((a, i) => <ArticleCard key={a.slug} article={a} delay={(i % 3) * 0.09} />)}
      </div>
    </Layout>
  );
}
