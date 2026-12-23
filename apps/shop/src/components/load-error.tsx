export function LoadError({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-5 py-16">
      <p className="max-w-md text-xl font-semibold">
        We couldn't load {what}. The shop's server isn't answering right now.
      </p>
      <button type="button" className="ribbon" onClick={retry}>Try again</button>
    </div>
  );
}
