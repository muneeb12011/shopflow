import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { Redirect, Route, Router, Switch, type AroundNavHandler } from "wouter";
import { NoticeProvider } from "@/components/notice";
import { RippleFilter } from "@/components/ripple";
import { ThemeProvider } from "@/hooks/use-theme";
import { withTransition } from "@/lib/motion";
import About from "@/pages/about";
import ArticlePage from "@/pages/article";
import Bag from "@/pages/bag";
import Contact from "@/pages/contact";
import FittingRoom from "@/pages/fitting-room";
import Home from "@/pages/home";
import Journal from "@/pages/journal";
import NotFound from "@/pages/not-found";
import ProductDetail from "@/pages/product-detail";
import Products from "@/pages/products";
import Stores from "@/pages/stores";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 60_000, retry: 1, refetchOnWindowFocus: false } },
});

/** New pages open at the top inside a view transition; filter changes on the same page just update. */
const aroundNav: AroundNavHandler = (navigate, to, options) => {
  const target = new URL(to, window.location.href);
  if (target.pathname === window.location.pathname) {
    navigate(to, options);
    return;
  }
  withTransition(() => {
    navigate(to, options);
    window.scrollTo({ top: 0, behavior: "instant" });
  });
};

export default function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <MotionConfig reducedMotion="user">
          <NoticeProvider>
            <RippleFilter />
            <Router aroundNav={aroundNav}>
              <Switch>
                <Route path="/" component={Home} />
                <Route path="/products" component={Products} />
                <Route path="/products/:id" component={ProductDetail} />
                <Route path="/fitting-room" component={FittingRoom} />
                <Route path="/cart" component={Bag} />
                <Route path="/about" component={About} />
                <Route path="/our-story"><Redirect to="/about" replace /></Route>
                <Route path="/journal" component={Journal} />
                <Route path="/journal/:slug" component={ArticlePage} />
                <Route path="/stores" component={Stores} />
                <Route path="/contact" component={Contact} />
                <Route component={NotFound} />
              </Switch>
            </Router>
          </NoticeProvider>
        </MotionConfig>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
