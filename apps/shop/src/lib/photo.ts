/** Catalogue photos are stored at 400px wide. Unsplash resizes on request, so ask for what fits. */
export function photoUrl(url: string, width: number, height?: number) {
  if (!url.includes("images.unsplash.com")) return url;
  const base = url.split("?")[0];
  const crop = height ? `&h=${height}&fit=crop` : "";
  return `${base}?w=${width}${crop}&q=75&auto=format`;
}

export function photoSrcSet(url: string, ratio?: number) {
  if (!url.includes("images.unsplash.com")) return undefined;
  return [400, 700, 1000, 1500]
    .map((w) => `${photoUrl(url, w, ratio ? Math.round(w / ratio) : undefined)} ${w}w`)
    .join(", ");
}
