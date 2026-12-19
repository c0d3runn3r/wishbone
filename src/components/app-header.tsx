import Link from "next/link";
import { AvatarMenu } from "./avatar-menu";

const NAV = [
  { href: "/", label: "Inbox" },
  { href: "/requests", label: "Requests" },
  { href: "/releases", label: "Releases" },
];

export function AppHeader() {
  // TODO: real session; placeholder person until auth lands.
  const me = { name: "Morgan Avery", email: "" };
  return (
    <header className="h-14 border-b border-border bg-surface">
      <div className="mx-auto flex h-full max-w-6xl items-center gap-6 px-6">
        <Link href="/" className="font-semibold tracking-tight">Wishbone</Link>
        <nav className="flex gap-4 text-sm text-muted">
          {NAV.map((n) => <Link key={n.href} href={n.href} className="hover:text-text">{n.label}</Link>)}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/settings" aria-label="Settings" title="Settings"
            className="grid size-9 place-items-center rounded-full text-muted hover:bg-bg hover:text-text">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
          </Link>
          <AvatarMenu name={me.name} />
        </div>
      </div>
    </header>
  );
}
