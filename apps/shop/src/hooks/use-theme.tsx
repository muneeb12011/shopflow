import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { withTransition } from "@/lib/motion";

type Theme = "light" | "dark";

const ThemeContext = createContext<{ theme: Theme; toggleTheme: (from?: Element) => void }>({
  theme: "light",
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  // index.html has already put the right class on <html>.
  const [theme, setTheme] = useState<Theme>(() =>
    document.documentElement.classList.contains("dark") ? "dark" : "light",
  );

  useEffect(() => {
    // Follow the system only until the visitor picks for themselves.
    const system = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => {
      if (localStorage.getItem("shopflow-theme")) return;
      document.documentElement.classList.toggle("dark", system.matches);
      setTheme(system.matches ? "dark" : "light");
    };
    system.addEventListener("change", follow);
    return () => system.removeEventListener("change", follow);
  }, []);

  const toggleTheme = (from?: Element) => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    const root = document.documentElement;
    if (from) {
      const box = from.getBoundingClientRect();
      root.style.setProperty("--tx", `${box.left + box.width / 2}px`);
      root.style.setProperty("--ty", `${box.top + box.height / 2}px`);
    }
    root.classList.add("theme-shift");
    const transition = withTransition(() => {
      root.classList.toggle("dark", next === "dark");
      setTheme(next);
    });
    const done = () => root.classList.remove("theme-shift");
    if (transition) transition.finished.finally(done);
    else done();
    localStorage.setItem("shopflow-theme", next);
  };

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
