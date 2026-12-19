import Link from "next/link";
import { Building2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-zinc-200/80 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="space-y-2">
          <Link href="/" className="inline-flex items-center gap-2.5">
            <span className="flex h-7.5 w-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-teal-600 to-emerald-700 text-white shadow-xs">
              <Building2 className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold tracking-tight text-zinc-950">
              Room<span className="text-teal-700">Roko</span>
            </span>
          </Link>
          <p className="max-w-xs text-xs leading-relaxed text-zinc-500">
            Modern PG, hostel, and co-living discovery with live floor, room,
            and bed-level visibility.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-zinc-600">
          <Link href="/" className="transition-colors hover:text-teal-700">
            Explore Stays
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
            List Property
          </Link>
        </div>
      </div>
    </footer>
  );
}
