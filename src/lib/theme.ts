export const THEMES = [
  { id: "default", label: "Default" },
  { id: "forest", label: "Forest" },
  { id: "plum", label: "Plum" },
] as const;
export type ThemeMode = "system" | "light" | "dark";
export const THEME_COOKIE = "wb-theme";
export const MODE_COOKIE = "wb-mode";

/** Runs before paint so there's no flash of the wrong mode. */
export const themeBootScript = `(function(){try{
var c=document.cookie,m=(c.match(/${MODE_COOKIE}=(\\w+)/)||[])[1]||"system";
var d=m==="dark"||(m==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);
var t=(c.match(/${THEME_COOKIE}=([\\w-]+)/)||[])[1];var e=document.documentElement;e.classList.toggle("dark",d);if(t)e.dataset.theme=t;}catch(e){}})()`;
