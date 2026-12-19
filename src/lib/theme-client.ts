import { MODE_COOKIE, THEME_COOKIE, type ThemeMode } from "./theme";

const year = 60 * 60 * 24 * 365;

export function setMode(mode: ThemeMode) {
  document.cookie = `${MODE_COOKIE}=${mode};path=/;max-age=${year}`;
  const dark = mode === "dark" || (mode === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function setTheme(theme: string) {
  document.cookie = `${THEME_COOKIE}=${theme};path=/;max-age=${year}`;
  document.documentElement.dataset.theme = theme;
}
