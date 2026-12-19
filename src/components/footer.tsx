import Link from "next/link";
import { Building2 } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-200/80 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 py-6 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 text-sm text-zinc-600">
          <Building2 className="h-4 w-4 text-teal-700" />
          <span className="font-medium text-zinc-900">RoomRoko</span>
          <span className="text-zinc-300">·</span>
          <span className="text-xs text-zinc-500">
            Real-time PG, Hostel & Co-living Bed Management
          </span>
        </div>
        <div className="flex items-center gap-5 text-xs text-zinc-500">
          <Link href="/" className="transition-colors hover:text-zinc-900">
            Explore
          </Link>
          <Link
            href="/dashboard"
            className="transition-colors hover:text-zinc-900"
          >
            Owner Dashboard
          </Link>
          <Link href="/profile" className="transition-colors hover:text-zinc-900">
            Account
          </Link>
        </div>
      </div>
    </footer>
  );
}
