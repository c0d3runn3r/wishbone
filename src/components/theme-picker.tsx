"use client";
import { THEMES } from "@/lib/theme";
import { setMode, setTheme } from "@/lib/theme-client";

export function ThemePicker() {
  const btn = "rounded-md border border-border px-3 py-1.5 text-sm hover:bg-bg";
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="text-sm text-muted">Mode</div>
        <div className="flex gap-2">
          {(["light", "dark", "system"] as const).map((m) => (
            <button key={m} className={`${btn} capitalize`} onClick={() => setMode(m)}>{m}</button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <div className="text-sm text-muted">Theme</div>
        <div className="flex gap-2">
          {THEMES.map((t) => (
            <button key={t.id} className={btn} onClick={() => setTheme(t.id)} data-theme={t.id}>
              <span className="mr-2 inline-block size-3 rounded-full bg-accent align-middle" />{t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
