import { Link } from "wouter";
import { Layout } from "@/components/layout";
import { PageTitle } from "@/components/page-title";

export default function NotFound() {
  return (
    <Layout title="Page not found">
      <PageTitle title="Lost thread">
        <p>There's nothing at this address. It may have sold through or moved.</p>
      </PageTitle>
      <div className="wrap pb-28"><Link href="/products" className="ribbon text-lg">Shop everything</Link></div>
    </Layout>
  );
}
