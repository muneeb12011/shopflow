import { useGetCart, useListCategories } from "@shopflow/api-client";
import { AnimatePresence, motion } from "framer-motion";
import { Menu, Moon, Search, Shirt, ShoppingBag, Sun, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useTheme } from "@/hooks/use-theme";
import { worldOf } from "@/lib/worlds";
import { SearchDialog } from "./search-dialog";

export function Navbar() {
  const { data: cart } = useGetCart();
  const { data: categories } = useListCategories();
  const { theme, toggleTheme } = useTheme();
  const [path] = useLocation();
  const query = useSearch();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const count = cart?.totalItems ?? 0;
  const activeCategory = path === "/products" ? new URLSearchParams(query).get("category") : null;

  useEffect(() => setMenuOpen(false), [path, query]);
  useEffect(() => {
    if (!menuOpen) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", close);
    };
  }, [menuOpen]);

  return (
    <header className="site-nav sticky top-0 z-50">
      <div className="wrap flex h-16 items-center justify-between gap-4">
        <Link href="/" className="font-display text-2xl font-black tracking-tight transition-[font-stretch] duration-500 [font-stretch:100%] hover:[font-stretch:140%]">
          ShopFlow
        </Link>

        <nav aria-label="Shop" className="hidden items-center gap-5 lg:flex xl:gap-7">
          <Link href="/products" className="nav-link" aria-current={path === "/products" && !activeCategory ? "page" : undefined}>
            Everything
          </Link>
          {categories?.map((c) => (
            <Link
              key={c.id}
              href={`/products?category=${c.slug}`}
              className="nav-link whitespace-nowrap"
              aria-current={activeCategory === c.slug ? "page" : undefined}
            >
              {c.name}
            </Link>
          ))}
          <Link href="/about" className="nav-link" aria-current={path === "/about" ? "page" : undefined}>About</Link>
        </nav>

        <div className="-mr-2 flex items-center">
          <Link href="/fitting-room" className="icon-btn" aria-label="Fitting room" title="Fitting room"><Shirt size={21} /></Link>
          <button type="button" className="icon-btn" aria-label="Search" onClick={() => setSearchOpen(true)}>
            <Search size={21} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={theme === "dark" ? "Switch to day" : "Switch to night"}
            onClick={(e) => toggleTheme(e.currentTarget)}
          >
            {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
          </button>
          <Link href="/cart" className="icon-btn relative" aria-label={`Bag, ${count} ${count === 1 ? "item" : "items"}`}>
            <span data-bag className="relative block">
              <ShoppingBag size={21} />
              {count > 0 && (
                <span className="absolute -right-3 -top-3 grid h-5 min-w-5 place-items-center bg-[var(--nav-fg,var(--accent))] px-1 text-xs font-bold tabular-nums text-on-accent">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </span>
          </Link>
          <button
            type="button"
            className="icon-btn lg:hidden"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen && (
          <motion.nav
            aria-label="Menu"
            className="absolute inset-x-0 top-16 flex h-[calc(100dvh-4rem)] flex-col overflow-y-auto lg:hidden"
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {[{ id: 0, name: "Everything", slug: "" }, ...(categories ?? [])].map((c, i) => {
              const world = c.slug ? worldOf(c.name) : { bg: "var(--ink)", fg: "var(--ground)" };
              return (
                <motion.div
                  key={c.id}
                  className="flex min-h-14 flex-1"
                  initial={{ x: i % 2 ? "100%" : "-100%" }}
                  animate={{ x: 0 }}
                  transition={{ type: "spring", stiffness: 210, damping: 27, delay: i * 0.035 }}
                  style={{ background: world.bg, color: world.fg }}
                >
                  <Link
                    href={c.slug ? `/products?category=${c.slug}` : "/products"}
                    className="flex w-full items-center px-5 font-display text-[2rem] font-black leading-none"
                    onClick={() => setMenuOpen(false)}
                  >
                    {c.name}
                  </Link>
                </motion.div>
              );
            })}
            <div className="flex flex-wrap gap-x-6 gap-y-2 bg-ground px-5 py-4 font-semibold">
              <Link href="/fitting-room">Fitting room</Link>
              <Link href="/about">About</Link>
              <Link href="/journal">Journal</Link>
              <Link href="/stores">Stores</Link>
              <Link href="/contact">Contact</Link>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
