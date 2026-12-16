"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { discoverLinks } from "@/lib/config";
import { Logo } from "./Logo";
import { useCart } from "./store/Cart";

const icon = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.5 } as const;

type NavLink = { href: string; label: string };

const accountLinks: NavLink[] = [
  { href: "/account", label: "My account" },
  { href: "/account/orders", label: "My orders" },
  { href: "/account/wishlist", label: "Wishlist" },
];

function Caret({ open, size = 12 }: { open: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

/** Desktop menu item with a drop-down list. Opens on hover or click; Escape or a click elsewhere closes it. */
function NavMenu({ label, links, icon, align = "left" }: { label: string; links: NavLink[]; icon?: React.ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      {icon ? (
        <button type="button" aria-expanded={open} aria-label={label} onClick={() => setOpen((o) => !o)} className="flex h-11 w-11 items-center justify-center hover:text-gold-text">
          {icon}
        </button>
      ) : (
        <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="label flex min-h-[44px] items-center gap-1.5 hover:text-gold-text">
          {label}
          <Caret open={open} />
        </button>
      )}
      {open && (
        <div className={`absolute top-full z-50 pt-2 ${align === "right" ? "right-0" : "left-0"}`}>
          <ul className="min-w-[13rem] border border-line bg-cream py-2 shadow-[0_12px_30px_rgba(30,26,18,0.08)]">
            {links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} onClick={() => setOpen(false)} className="block px-5 py-2.5 hover:bg-cream-deep hover:text-gold-text">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Mobile menu section that folds open to show its pages. */
function MenuSection({ label, links, onPick }: { label: string; links: NavLink[]; onPick: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-between font-statement text-4xl font-normal hover:text-gold-text">
        {label}
        <Caret open={open} size={22} />
      </button>
      {open && (
        <ul className="mt-3 space-y-1 border-l border-gold pl-5">
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href} onClick={onPick} className="flex min-h-[44px] items-center text-lg hover:text-gold-text">
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Header({ announcement = "", shopLinks = [] }: { announcement?: string; shopLinks?: NavLink[] }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const cart = useCart();
  const shopMenu = [{ href: "/shop", label: "Shop all" }, ...shopLinks];
  const pathname = usePathname();

  // Close the mobile menu after moving to another page.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {announcement && (
        <p className="bg-gold px-4 py-2 text-center text-base font-semibold text-ink">{announcement}</p>
      )}
      <header
        className={`sticky top-0 z-40 border-b border-line bg-cream transition-[height] duration-300 ${
          scrolled ? "h-16" : "h-20"
        }`}
      >
        <div className="container-page relative flex h-full items-center justify-between">
          <button
            type="button"
            className="-ml-3 flex h-11 w-11 items-center justify-center lg:hidden"
            aria-label="Open menu"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <svg {...icon} aria-hidden="true">
              <path d="M3 7h18M3 12h18M3 17h18" />
            </svg>
          </button>

          <nav aria-label="Primary" className="hidden items-center gap-6 lg:flex">
            <NavMenu label="Shop" links={shopMenu} />
            <Link href="/collections" className="label hover:text-gold-text">
              Collections
            </Link>
            <NavMenu label="Discover" links={discoverLinks} />
          </nav>

          <Link href="/" aria-label="Dorée home" className="absolute left-1/2 -translate-x-1/2">
            <Logo color="ink" height={scrolled ? 26 : 32} priority className="transition-all duration-300 max-lg:!h-[26px]" />
          </Link>

          <div className="flex items-center gap-1 lg:gap-4">
            <Link href="/search" aria-label="Search" className="flex h-11 w-11 items-center justify-center hover:text-gold-text">
              <svg {...icon} aria-hidden="true">
                <circle cx="11" cy="11" r="6.5" />
                <path d="M16 16l4.5 4.5" />
              </svg>
            </Link>
            <div className="hidden lg:block">
              <NavMenu
                label="Account"
                links={accountLinks}
                align="right"
                icon={
                  <svg {...icon} aria-hidden="true">
                    <circle cx="12" cy="8" r="4" />
                    <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                  </svg>
                }
              />
            </div>
            <button
              type="button"
              aria-label={`Bag, ${cart.count} ${cart.count === 1 ? "item" : "items"}`}
              onClick={cart.open}
              className="relative -mr-3 flex h-11 w-11 items-center justify-center hover:text-gold-text lg:mr-0"
            >
              <svg {...icon} aria-hidden="true">
                <path d="M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 016 0v2" />
              </svg>
              {cart.count > 0 && <span className="absolute right-0.5 top-1 text-xs">{cart.count}</span>}
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 flex flex-col bg-cream" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="container-page flex h-20 items-center justify-between">
            <button type="button" className="-ml-3 flex h-11 w-11 items-center justify-center" aria-label="Close menu" onClick={() => setOpen(false)}>
              <svg {...icon} aria-hidden="true">
                <path d="M5 5l14 14M19 5L5 19" />
              </svg>
            </button>
            <Logo color="ink" height={26} />
            <span className="w-11" />
          </div>
          <nav className="container-page flex flex-1 flex-col gap-6 overflow-y-auto py-8" aria-label="Mobile">
            <MenuSection label="Shop" links={shopMenu} onPick={() => setOpen(false)} />
            <Link href="/collections" onClick={() => setOpen(false)} className="font-statement text-4xl font-normal hover:text-gold-text">
              Collections
            </Link>
            <MenuSection label="Discover" links={discoverLinks} onPick={() => setOpen(false)} />
            <MenuSection label="Account" links={accountLinks} onPick={() => setOpen(false)} />
          </nav>
        </div>
      )}
    </>
  );
}
