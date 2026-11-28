"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { Assistant } from "@/components/Assistant";
import { Icon, type IconName } from "@/components/Icon";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Logo } from "@/components/Logo";

interface NavItem {
  href: string;
  key: MessageKey;
  icon: IconName;
}

const NAV_SECTIONS: { title: MessageKey; items: NavItem[] }[] = [
  { title: "overview", items: [{ href: "/dashboard", key: "dashboard", icon: "home" }] },
  {
    title: "departments",
    items: [
      { href: "/dashboard/sales", key: "sales", icon: "sales" },
      { href: "/dashboard/rd", key: "rd", icon: "flask" },
      { href: "/dashboard/hr", key: "hr", icon: "heart" },
    ],
  },
  {
    title: "people",
    items: [
      { href: "/employees", key: "directoryNav", icon: "users" },
      { href: "/employees/new", key: "addEmployee", icon: "userPlus" },
    ],
  },
];

/** Title shown in the header for the current route */
function pageTitleKey(pathname: string): MessageKey {
  if (pathname === "/dashboard") return "dashboard";
  if (pathname === "/dashboard/sales") return "sales";
  if (pathname === "/dashboard/rd") return "rd";
  if (pathname === "/dashboard/hr") return "hr";
  if (pathname === "/employees") return "directory";
  if (pathname === "/employees/new") return "addEmployee";
  if (pathname.startsWith("/employees/")) return "searchResult";
  if (pathname === "/help") return "help";
  return "appName";
}

function sectionKey(pathname: string): MessageKey | null {
  if (pathname.startsWith("/dashboard/")) return "departments";
  if (pathname.startsWith("/employees")) return "people";
  if (pathname === "/dashboard") return "overview";
  return null;
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const { user, ready, signOut } = useAuth();
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (ready && !user) router.replace("/login");
  }, [ready, user, router]);

  if (!ready || !user) return null;

  const logout = () => {
    signOut();
    router.replace("/login");
  };

  // Close the mobile drawer when a link inside it is clicked
  const closeOnLink = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a")) setMenuOpen(false);
  };

  const section = sectionKey(pathname);

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/dashboard" className="flex items-center gap-3 px-5 py-5">
        <Logo size={34} />
        <div className="leading-tight">
          <div className="font-bold">{t("appName")}</div>
          <div className="text-xs text-muted">{t("appTagline")}</div>
        </div>
      </Link>

      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
        {NAV_SECTIONS.map((s) => (
          <div key={s.title}>
            <h2 className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-muted">{t(s.title)}</h2>
            <ul className="space-y-0.5">
              {s.items.map((item) => {
                const active = pathname === item.href;
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                        active ? "bg-accent-soft text-accent" : "text-ink/80 hover:bg-surface-2 hover:text-ink"
                      }`}
                    >
                      <Icon name={item.icon} className={active ? "text-accent" : "text-muted"} />
                      {t(item.key)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="border-t border-line px-3 py-3">
        <Link
          href="/help"
          aria-current={pathname === "/help" ? "page" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
            pathname === "/help" ? "bg-accent-soft text-accent" : "text-ink/80 hover:bg-surface-2"
          }`}
        >
          <Icon name="help" className="text-muted" />
          {t("help")}
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line bg-surface lg:block">{sidebar}</aside>

      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-64 bg-surface shadow-xl" onClick={closeOnLink}>
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-surface/85 backdrop-blur">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button className="btn btn-ghost px-2.5 lg:hidden" onClick={() => setMenuOpen(true)} aria-label={t("menu")}>
              <Icon name="menu" size={20} />
            </button>

            <div className="min-w-0 flex-1">
              {section && <p className="text-xs text-muted">{t(section)}</p>}
              <p className="truncate font-semibold leading-tight">{t(pageTitleKey(pathname))}</p>
            </div>

            <QuickSearch />
            <div className="hidden sm:block">
              <LanguageToggle />
            </div>
            <UserMenu email={user} onLogout={logout} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

        <footer className="border-t border-line px-8 py-4 text-center text-xs text-muted">{t("footer")}</footer>
      </div>

      <Assistant />
    </div>
  );
}

/** Header search: jump straight to an employee profile by ID */
function QuickSearch() {
  const { t } = useI18n();
  const router = useRouter();
  const [value, setValue] = useState("");

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const id = parseInt(value, 10);
    if (Number.isFinite(id) && id > 0) {
      router.push(`/employees/${id}`);
      setValue("");
    }
  };

  return (
    <form onSubmit={onSubmit} role="search" className="relative hidden md:block">
      <label htmlFor="quick-search" className="sr-only">
        {t("employeeId")}
      </label>
      <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
      <input
        id="quick-search"
        type="number"
        min={1}
        inputMode="numeric"
        placeholder={t("quickSearch")}
        className="input w-56 bg-surface-2 py-1.5 pl-9 text-sm"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
    </form>
  );
}

function initials(email: string) {
  const name = email.split("@")[0].replace(/[^a-zA-Z]/g, " ").trim();
  const parts = name.split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function UserMenu({ email, onLogout }: { email: string; onLogout: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: globalThis.MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-lg p-1 pr-2 hover:bg-surface-2"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-ink">
          {initials(email)}
        </span>
        <Icon name="chevronDown" size={16} className="text-muted" />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-64 rounded-xl border border-line bg-surface p-2 shadow-lg">
          <div className="px-3 py-2">
            <p className="text-xs text-muted">{t("signedInAs")}</p>
            <p className="truncate text-sm font-semibold" title={email}>
              {email}
            </p>
          </div>
          <div className="flex items-center justify-between px-3 py-2 sm:hidden">
            <span className="text-sm text-muted">{t("language")}</span>
            <LanguageToggle />
          </div>
          <div className="my-1 border-t border-line" />
          <button
            role="menuitem"
            onClick={onLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-critical-ink hover:bg-surface-2"
          >
            <Icon name="logout" size={16} />
            {t("logOut")}
          </button>
        </div>
      )}
    </div>
  );
}
