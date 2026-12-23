import { formatCurrency } from "@/lib/format";

/** A price whose digits roll like a counter when it changes. */
export function RollPrice({ value, className = "" }: { value: number; className?: string }) {
  const text = formatCurrency(value);
  return (
    <span className={`inline-flex align-bottom leading-[1.15] tabular-nums ${className}`}>
      <span className="sr-only">{text}</span>
      {[...text].map((char, i) => {
        // Key from the right so the cents stay the cents when the price gains a digit.
        const key = text.length - i;
        if (!/\d/.test(char)) return <span key={key} aria-hidden>{char}</span>;
        return (
          <span key={key} aria-hidden className="inline-block h-[1.15em] overflow-hidden leading-[1.15]">
            <span
              className="block transition-transform duration-700 ease-[cubic-bezier(.3,1.3,.5,1)]"
              style={{ transform: `translateY(${-Number(char) * 1.15}em)`, transitionDelay: `${i * 25}ms` }}
            >
              {"0123456789".split("").map((d) => <span key={d} className="block">{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
