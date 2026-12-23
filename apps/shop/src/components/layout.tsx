import { useListCategories } from "@shopflow/api-client";
import { useEffect, type ReactNode } from "react";
import { Link } from "wouter";
import { FlowText } from "./flow-text";
import { Navbar } from "./navbar";

const about = [
  { label: "Fitting room", href: "/fitting-room" },
  { label: "About", href: "/about" },
  { label: "Journal", href: "/journal" },
  { label: "Stores", href: "/stores" },
  { label: "Contact", href: "/contact" },
];

export function Layout({ title, children }: { title?: string; children: ReactNode }) {
  const { data: categories } = useListCategories();

  useEffect(() => {
    document.title = title ? `${title} | ShopFlow` : "ShopFlow";
  }, [title]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="ribbon ribbon-ink fixed left-0 top-2 z-[60] -translate-x-[110%] focus:translate-x-0">Skip to content</a>
      <Navbar />
      <main id="main" className="flex-1">{children}</main>

      <footer className="mt-auto overflow-hidden bg-[#3a0518] text-[#dbe5f7]">
        <div className="wrap grid gap-10 py-14 sm:grid-cols-[1.4fr_1fr_1fr]">
          <p className="max-w-sm text-xl font-semibold leading-snug">
            Free delivery over $500. Thirty days to change your mind.
          </p>
          <nav aria-label="Shop categories">
            <ul className="space-y-1">
              {categories?.map((c) => (
                <li key={c.id}><Link href={`/products?category=${c.slug}`} className="nav-link inline-block py-1">{c.name}</Link></li>
              ))}
            </ul>
          </nav>
          <nav aria-label="About ShopFlow">
            <ul className="space-y-1">
              {about.map((l) => (
                <li key={l.href}><Link href={l.href} className="nav-link inline-block py-1">{l.label}</Link></li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="wrap" aria-hidden><FlowText text="ShopFlow" /></div>
        <p className="wrap py-6 text-sm">© {new Date().getFullYear()} ShopFlow</p>
      </footer>
    </div>
  );
}
