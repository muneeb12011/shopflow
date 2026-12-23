import type { ReactNode } from "react";
import { FlowText } from "./flow-text";

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="wrap pb-12 pt-8 md:pb-16 md:pt-12">
      <FlowText as="h1" text={title} max="min(24vw, 15rem)" />
      {children && <div className="mt-8 max-w-xl text-xl leading-snug">{children}</div>}
    </header>
  );
}
