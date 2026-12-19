import Link from "next/link";
import {
  ArrowUpRight,
  BedDouble,
  Building2,
  MapPin,
  Utensils,
  Zap,
} from "lucide-react";
import { getDemoCoverForProperty } from "@/components/property-gallery";
import { Badge } from "@/components/ui";
import {
  cn,
  genderLabel,
  paiseToInr,
  propertyStatusMeta,
  propertyTypeLabel,
} from "@/lib/format";
import type { Property } from "@/lib/types";

export function PropertyCard({
  property,
  href,
  showStatus = false,
  roleLabel,
  permissions,
}: {
  property: Property;
  href: string;
  showStatus?: boolean;
  roleLabel?: string | null;
  permissions?: string[];
}) {
  const statusMeta = propertyStatusMeta(property.status);
  const coverSrc = getDemoCoverForProperty(property.property_type);

  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-900/[0.03] transition-all duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-lg hover:shadow-teal-950/10"
    >
      {/* Photo Cover */}
      <div className="relative h-44 w-full overflow-hidden bg-zinc-200">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={coverSrc}
          alt={`${property.name} preview`}
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/15 to-black/20" />

        <div className="absolute top-3 right-3 left-3 flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-900 shadow-xs backdrop-blur-sm">
              <Building2 className="h-3 w-3 text-teal-700" />
              {propertyTypeLabel(property.property_type)}
            </span>
            <span className="rounded-full bg-black/45 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
              {genderLabel(property.gender_type)}
            </span>
          </div>

          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/90 text-zinc-800 shadow-xs transition-all group-hover:bg-teal-700 group-hover:text-white">
            <ArrowUpRight className="h-3.5 w-3.5" />
          </span>
        </div>

        <div className="absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 truncate text-xs font-medium text-white drop-shadow-sm">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
            <span className="truncate">
              {property.locality}, {property.city}
            </span>
          </span>
          {showStatus && (
            <Badge className={cn("bg-white/95 ring-0", statusMeta.className)}>
              {statusMeta.label}
            </Badge>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <h3 className="text-base font-semibold tracking-tight text-zinc-950 transition-colors group-hover:text-teal-800">
            {property.name}
          </h3>

          {property.description && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
              {property.description}
            </p>
          )}

          <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
            {roleLabel && (
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1",
                  roleLabel === "owner" || roleLabel === "admin"
                    ? "bg-teal-50 text-teal-800 ring-teal-200"
                    : "bg-indigo-50 text-indigo-700 ring-indigo-200"
                )}
              >
                {roleLabel}
              </span>
            )}
            {property.food_included && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/70">
                <Utensils className="h-3 w-3" />
                Food
              </span>
            )}
            {property.electricity_included && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-medium text-sky-700 ring-1 ring-sky-200/70">
                <Zap className="h-3 w-3" />
                Power
              </span>
            )}
            {roleLabel === "caretaker" && permissions && permissions.length > 0 ? (
              <>
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
                  {permissions.length}{" "}
                  {permissions.length === 1 ? "permission" : "permissions"}
                </span>
              </>
            ) : (
              <>
                {property.amenities?.slice(0, 2).map((item) => (
                  <span
                    key={item}
                    className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] text-zinc-600"
                  >
                    {item}
                  </span>
                ))}
                {property.amenities && property.amenities.length > 2 && (
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500">
                    +{property.amenities.length - 2}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-end justify-between border-t border-zinc-100 pt-3.5">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Starting from
            </span>
            <span className="tabular-nums text-lg font-bold tracking-tight text-zinc-950">
              {paiseToInr(property.min_rent_paisa)}
              <span className="text-xs font-normal text-zinc-500">/mo</span>
            </span>
          </div>

          <div
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums",
              property.available_beds_count > 0
                ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80"
                : "bg-zinc-100 text-zinc-500"
            )}
          >
            <BedDouble className="h-3.5 w-3.5" />
            {property.available_beds_count} free
          </div>
        </div>
      </div>
    </Link>
  );
}
