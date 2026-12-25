"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, LayoutDashboard, LogOut, Menu, User, X } from "lucide-react";
import { api } from "@/lib/api";
import { cn } from "@/lib/format";
import { useAuth } from "./auth-provider";
import { Button } from "./ui";

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, canManageProperties, logout } = useAuth();
  const [health, setHealth] = useState<"checking" | "online" | "offline">(
    "checking"
  );
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    let active = true;
    const check = async () => {
      try {
        await api.health();
        if (active) setHealth("online");
      } catch {
        if (active) setHealth("offline");
      }
    };
    check();
    // const timer = window.setInterval(check, 30000);
    // return () => {
    //   active = false;
    //   window.clearInterval(timer);
    // };
  }, []);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    router.push("/");
  };

  const navLinks = [
    { href: "/", label: "Explore", active: pathname === "/" || pathname.startsWith("/properties/") },
    ...(user
      ? [
          {
            href: "/bookings",
            label: "My Locks",
            active: pathname.startsWith("/bookings"),
          },
          {
            href: "/tenancies",
            label: "My Stays",
            active: pathname.startsWith("/tenancies"),
          },
          {
            href: "/invoices",
            label: "Invoices",
            active: pathname.startsWith("/invoices"),
          },
        ]
      : []),
    ...(canManageProperties
      ? [
          {
            href: "/dashboard",
            label: "Dashboard",
            active: pathname.startsWith("/dashboard"),
          },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-[#faf6f0]/88 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="group flex items-center gap-2.5 text-zinc-950"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#c86146] to-[#9e3f2a] text-white shadow-sm shadow-[#9e3f2a]/20 transition-transform group-hover:scale-105">
              <Building2 className="h-4.5 w-4.5" />
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-zinc-950">
              Room<span className="text-teal-700">Roko</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 rounded-full bg-zinc-100/80 p-1 md:flex">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                  link.active
                    ? "bg-white text-zinc-950 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-950"
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <div
            title={
              health === "online"
                ? "FastAPI backend connected"
                : health === "offline"
                ? "Cannot reach FastAPI backend at :8000"
                : "Checking backend health"
            }
            className="flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-[11px] font-medium text-zinc-600"
          >
            <span
              className={cn(
                "h-1.5 w-1.5 rounded-full",
                health === "online" && "bg-emerald-500",
                health === "offline" && "bg-rose-500",
                health === "checking" && "bg-amber-400 animate-pulse"
              )}
            />
            {health === "online"
              ? "API live"
              : health === "offline"
              ? "API offline"
              : "Connecting"}
          </div>

          {loading ? (
            <div className="h-8 w-24 animate-pulse rounded-lg bg-zinc-100" />
          ) : user ? (
            <div className="flex items-center gap-2">
              <Link
                href="/profile"
                className={cn(
                  "flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors",
                  pathname === "/profile"
                    ? "border-teal-200 bg-teal-50/60 text-teal-900"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
                )}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-700/10 text-xs font-semibold text-teal-800">
                  {user.full_name?.charAt(0)?.toUpperCase() || "U"}
                </span>
                <span className="max-w-[130px] truncate font-medium">
                  {user.full_name}
                </span>
                <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  {user.role}
                </span>
              </Link>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/auth?mode=login">
                <Button variant="ghost" size="sm">
                  Sign in
                </Button>
              </Link>
              <Link href="/auth?mode=register">
                <Button size="sm">Get started</Button>
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium",
                  link.active
                    ? "bg-zinc-100 text-zinc-900"
                    : "text-zinc-600 hover:bg-zinc-50"
                )}
              >
                {link.href === "/dashboard" && (
                  <LayoutDashboard className="h-4 w-4" />
                )}
                {link.label}
              </Link>
            ))}

            <div className="my-2 h-px bg-zinc-100" />

            {user ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <User className="h-4 w-4" />
                  {user.full_name} ({user.role})
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </>
            ) : (
              <div className="flex gap-2 pt-1">
                <Link
                  href="/auth?mode=login"
                  className="flex-1"
                  onClick={() => setMobileOpen(false)}
                >
                  <Button variant="secondary" className="w-full">
                    Sign in
                  </Button>
                </Link>
                <Link
                  href="/auth?mode=register"
                  className="flex-1"
                  onClick={() => setMobileOpen(false)}
                >
                  <Button className="w-full">Get started</Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
