type Point = [x: number, y: number];

/** Each drawing starts and ends on the floor (y = 100), so one line can run through all of them. */
export const chapters: { year: string; title: string; desc: string; bg: string; fg: string; shape: Point[] }[] = [
  {
    year: "2018", title: "The idea", bg: "#f6b71c", fg: "#3a0518",
    desc: "Founded in a small Islamabad apartment by two designers who believed everyday objects deserved to be extraordinary.",
    // A light bulb
    shape: [[0, 100], [40, 100], [41, 84], [40, 72], [29, 56], [24, 38], [32, 18], [50, 9], [68, 18], [76, 38], [71, 56], [60, 72], [40, 73], [41, 82], [59, 82], [59, 90], [60, 100], [100, 100]],
  },
  {
    year: "2019", title: "First collection", bg: "#ff4314", fg: "#3a0518",
    desc: "Our debut furniture line sold out in 48 hours. We knew we were onto something real.",
    // A chair, side on
    shape: [[0, 100], [24, 100], [28, 78], [29, 58], [24, 32], [19, 8], [27, 6], [33, 30], [38, 50], [58, 52], [80, 51], [82, 60], [82, 78], [86, 100], [100, 100]],
  },
  {
    year: "2020", title: "Going digital", bg: "#1f45d8", fg: "#f1f4ff",
    desc: "Launched ShopFlow to bring our curated world to homes everywhere, shipping to 40+ countries.",
    // A phone with a heart on it
    shape: [[0, 100], [30, 100], [28, 92], [28, 50], [28, 12], [34, 6], [50, 6], [66, 6], [72, 12], [72, 40], [71, 68], [50, 66], [36, 46], [39, 34], [50, 42], [61, 34], [64, 46], [50, 66], [60, 78], [71, 88], [70, 100], [100, 100]],
  },
  {
    year: "2022", title: "Lighting studio", bg: "#8a1540", fg: "#ffe3ea",
    desc: "Opened our dedicated lighting design studio in Malmö, bringing sculptural light to the forefront.",
    // An arm lamp
    shape: [[0, 100], [18, 100], [22, 91], [38, 91], [30, 80], [18, 58], [34, 36], [52, 15], [60, 8], [70, 12], [92, 40], [76, 50], [54, 38], [60, 22], [50, 24], [40, 42], [28, 59], [38, 76], [48, 91], [52, 100], [100, 100]],
  },
  {
    year: "2024", title: "Today", bg: "#0b6b4a", fg: "#e2f7d2",
    desc: "Over 12,000 happy homes, 7 collections, and a team of 48 obsessed designers and makers.",
    // A jacket on a hanger
    shape: [[0, 100], [28, 100], [29, 74], [29, 46], [22, 66], [16, 82], [5, 77], [12, 48], [22, 28], [42, 20], [50, 12], [55, 6], [50, 1], [45, 5], [50, 12], [58, 20], [78, 28], [88, 48], [95, 77], [84, 82], [78, 66], [71, 46], [71, 74], [72, 100], [100, 100]],
  },
];

export const SPACING = 300;

/** Rounds the corners the way a wide ribbon would. */
function flow(points: Point[]) {
  let d = `M${points[0].join(" ")}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]];
    const reach = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const handle = (from: Point, to: Point): Point => {
      const span = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      return [((to[0] - from[0]) / span) * reach * 0.3, ((to[1] - from[1]) / span) * reach * 0.3];
    };
    const a = handle(p0, p2);
    const b = handle(p1, p3);
    d += `C${(p1[0] + a[0]).toFixed(1)} ${(p1[1] + a[1]).toFixed(1)} ${(p2[0] - b[0]).toFixed(1)} ${(p2[1] - b[1]).toFixed(1)} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export const line = flow([
  [-160, 100],
  ...chapters.flatMap((c, i) => c.shape.map(([x, y]): Point => [x + i * SPACING, y])),
]);
