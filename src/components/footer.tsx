import Link from "next/link";
import { Building2, Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-zinc-200/80 bg-[#f4eee4]">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-12 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="space-y-2.5">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#c86146] to-[#9e3f2a] text-white shadow-xs">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="font-display text-base font-semibold tracking-tight text-zinc-950">
              Room<span className="text-teal-700">Roko</span>
            </span>
          </Link>
          <p className="max-w-xs text-xs leading-relaxed text-zinc-600">
            Made to make finding a PG, hostel, or co-living stay feel calm,
            honest, and genuinely like coming home.
          </p>
        </div>

        <div className="flex flex-col items-start gap-4 sm:items-end">
          <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-zinc-700">
            <Link href="/" className="transition-colors hover:text-teal-700">
              Explore Stays
            </Link>
            <Link
              href="/bookings"
              className="transition-colors hover:text-teal-700"
            >
              My Bed Locks
            </Link>
            <Link
              href="/tenancies"
              className="transition-colors hover:text-teal-700"
            >
              My Stays
            </Link>
            <Link
              href="/dashboard"
              className="transition-colors hover:text-teal-700"
            >
              Owner Dashboard
            </Link>
            <Link
              href="/profile"
              className="transition-colors hover:text-teal-700"
            >
              Account
            </Link>
            <Link
              href="/auth?mode=register"
              className="transition-colors hover:text-teal-700"
            >
              List Your Home
            </Link>
          </div>
          <p className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
            Built with <Heart className="h-3 w-3 fill-teal-600 text-teal-600" /> for
            better living
          </p>
        </div>
      </div>
    </footer>
  );
}
