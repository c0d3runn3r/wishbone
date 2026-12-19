"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { setMode } from "@/lib/theme-client";

export function AvatarMenu({ name }: { name: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const initials = name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
  const item = "block w-full px-3 py-2 text-left text-sm hover:bg-bg";
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}
        className="grid size-9 place-items-center rounded-full bg-accent text-sm font-medium text-accent-fg">
        {initials}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-52 overflow-hidden rounded-lg border border-border bg-surface shadow-lg">
          <div className="border-b border-border px-3 py-2 text-sm font-medium">{name}</div>
          <Link href="/requests?mine=1" className={item} onClick={() => setOpen(false)}>My requests</Link>
          <Link href="/settings" className={item} onClick={() => setOpen(false)}>Settings</Link>
          <div className="flex gap-1 border-t border-border p-2">
            {(["light", "dark", "system"] as const).map((m) => (
              <button key={m} onClick={() => setMode(m)} className="flex-1 rounded px-2 py-1 text-xs capitalize hover:bg-bg">{m}</button>
            ))}
          </div>
          <button className={`${item} border-t border-border text-muted`}>Sign out</button>
        </div>
      )}
    </div>
  );
}
