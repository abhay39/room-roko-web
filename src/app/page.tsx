"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BedDouble,
  Building2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { PropertyCard } from "@/components/property-card";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
} from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { cn, rupeesToPaise } from "@/lib/format";
import type {
  PageInfo,
  Property,
  PropertyFilters,
  PropertyGender,
  PropertyType,
} from "@/lib/types";

interface FilterDraft {
  city: string;
  locality: string;
  property_type: PropertyType | "";
  gender_type: PropertyGender | "";
  min_rent_rupees: string;
  max_rent_rupees: string;
  food_included: boolean;
  electricity_included: boolean;
}

const EMPTY_DRAFT: FilterDraft = {
  city: "",
  locality: "",
  property_type: "",
  gender_type: "",
  min_rent_rupees: "",
  max_rent_rupees: "",
  food_included: false,
  electricity_included: false,
};

export default function ExplorePage() {
  const { canManageProperties } = useAuth();
  const [draft, setDraft] = useState<FilterDraft>(EMPTY_DRAFT);
  const [applied, setApplied] = useState<FilterDraft>(EMPTY_DRAFT);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const [properties, setProperties] = useState<Property[]>([]);
  const [pageInfo, setPageInfo] = useState<PageInfo>({
    start_cursor: null,
    end_cursor: null,
    has_prev: false,
    has_next: false,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [limit, setLimit] = useState(9);

  const fetchProperties = useCallback(
    async (
      filtersDraft: FilterDraft,
      cursor: { after?: string; before?: string } = {},
      pageSize = limit
    ) => {
      setLoading(true);
      setError(null);
      try {
        const query: PropertyFilters = {
          limit: pageSize,
          city: filtersDraft.city || undefined,
          locality: filtersDraft.locality || undefined,
          property_type: filtersDraft.property_type || undefined,
          gender_type: filtersDraft.gender_type || undefined,
          min_rent: filtersDraft.min_rent_rupees
            ? rupeesToPaise(filtersDraft.min_rent_rupees)
            : undefined,
          max_rent: filtersDraft.max_rent_rupees
            ? rupeesToPaise(filtersDraft.max_rent_rupees)
            : undefined,
          food_included: filtersDraft.food_included ? true : undefined,
          electricity_included: filtersDraft.electricity_included
            ? true
            : undefined,
          ...cursor,
        };
        const res = await api.listProperties(query);
        setProperties(res.items);
        setPageInfo(res.page_info);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load properties from the server."
        );
      } finally {
        setLoading(false);
      }
    },
    [limit]
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void fetchProperties(applied);
    }, 0);
    return () => window.clearTimeout(id);
  }, [applied, fetchProperties]);

  const handleApply = (e?: FormEvent) => {
    e?.preventDefault();
    setApplied({ ...draft });
  };

  const applyQuick = (patch: Partial<FilterDraft>) => {
    const next = { ...applied, ...patch };
    setDraft(next);
    setApplied(next);
  };

  const handleReset = () => {
    setDraft(EMPTY_DRAFT);
    setApplied(EMPTY_DRAFT);
  };

  const hasActiveFilters =
    Boolean(applied.city) ||
    Boolean(applied.locality) ||
    Boolean(applied.property_type) ||
    Boolean(applied.gender_type) ||
    Boolean(applied.min_rent_rupees) ||
    Boolean(applied.max_rent_rupees) ||
    applied.food_included ||
    applied.electricity_included;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-10 sm:px-6 lg:px-8">
      {/* Editorial Photographic Hero + Overlapping Pill Search */}
      <section className="relative mb-10">
        <div className="relative overflow-hidden rounded-[2rem] bg-zinc-950 shadow-2xl shadow-zinc-950/15">
          {/* Background Photo */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/demo-exterior.jpg"
            alt="Modern residential co-living building"
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#231914]/90 via-[#3b2218]/65 to-[#1f1814]/35"
          />

          <div className="relative flex flex-col justify-between gap-8 px-6 pt-12 pb-20 sm:px-12 sm:pt-16 sm:pb-24 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-medium text-[#fde9df] backdrop-blur-md ring-1 ring-white/25">
                <Sparkles className="h-3.5 w-3.5 text-[#f6b89e]" />
                Warm stays · Honest rent · Live bed grid
              </span>
              <h1 className="font-display mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl lg:leading-[1.08]">
                Find a place that truly feels{" "}
                <span className="italic text-[#f6be9e]">like home.</span>
              </h1>
              <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-[#f5ece4]/90 sm:text-base">
                Settle into sunlit PGs, welcoming hostels, and calm co-living
                spaces — complete with real room availability, home-style weekly
                menus, and exact neighborhood maps.
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              {canManageProperties ? (
                <Link href="/dashboard">
                  <Button variant="light" size="lg" className="rounded-full px-6 font-semibold">
                    Owner Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <Link href="/auth?mode=register">
                  <Button variant="light" size="lg" className="rounded-full px-6 font-semibold">
                    List your property
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Floating Segmented Search Bar */}
        <form
          onSubmit={handleApply}
          className="relative z-10 mx-3 -mt-10 rounded-2xl border border-zinc-200/80 bg-white/95 p-2 shadow-xl shadow-zinc-950/10 backdrop-blur-xl sm:mx-8 lg:mx-10 lg:rounded-full"
        >
          <div className="grid grid-cols-1 items-center gap-1 lg:grid-cols-[1.2fr_1.2fr_0.9fr_0.9fr_auto]">
            <label className="flex items-center gap-2.5 rounded-full px-4 py-2.5 transition-colors hover:bg-zinc-50 lg:border-r lg:border-zinc-100">
              <Search className="h-4 w-4 shrink-0 text-teal-700" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  City
                </span>
                <input
                  type="text"
                  placeholder="Kolkata, Bengaluru..."
                  className="w-full bg-transparent text-sm font-medium text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none"
                  value={draft.city}
                  onChange={(e) => setDraft({ ...draft, city: e.target.value })}
                />
              </div>
            </label>

            <label className="flex items-center gap-2.5 rounded-full px-4 py-2.5 transition-colors hover:bg-zinc-50 lg:border-r lg:border-zinc-100">
              <MapPin className="h-4 w-4 shrink-0 text-teal-700" />
              <div className="min-w-0 flex-1">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  Locality
                </span>
                <input
                  type="text"
                  placeholder="Salt Lake, Koramangala..."
                  className="w-full bg-transparent text-sm font-medium text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none"
                  value={draft.locality}
                  onChange={(e) =>
                    setDraft({ ...draft, locality: e.target.value })
                  }
                />
              </div>
            </label>

            <label className="block rounded-full px-4 py-2.5 transition-colors hover:bg-zinc-50 lg:border-r lg:border-zinc-100">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Stay type
              </span>
              <select
                className="w-full cursor-pointer bg-transparent text-sm font-medium text-zinc-900 focus:outline-none"
                value={draft.property_type}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    property_type: e.target.value as PropertyType | "",
                  })
                }
              >
                <option value="">All stays</option>
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
                <option value="co_living">Co-living</option>
              </select>
            </label>

            <label className="block rounded-full px-4 py-2.5 transition-colors hover:bg-zinc-50">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                Resident
              </span>
              <select
                className="w-full cursor-pointer bg-transparent text-sm font-medium text-zinc-900 focus:outline-none"
                value={draft.gender_type}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    gender_type: e.target.value as PropertyGender | "",
                  })
                }
              >
                <option value="">Any gender</option>
                <option value="male">Men only</option>
                <option value="female">Women only</option>
                <option value="both">Unisex</option>
              </select>
            </label>

            <div className="flex items-center gap-1.5 p-1">
              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                aria-label="More filters"
                title="Budget & utility filters"
                className={cn(
                  "flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors",
                  showAdvanced
                    ? "border-teal-300 bg-teal-50 text-teal-800"
                    : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                )}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <Button
                type="submit"
                size="lg"
                className="flex-1 rounded-full px-7 font-semibold lg:flex-none"
              >
                Search
              </Button>
            </div>
          </div>

          {showAdvanced && (
            <div className="mt-2 grid grid-cols-1 items-center gap-3 rounded-2xl border border-zinc-100 bg-zinc-50/90 p-3.5 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-2">
                <Input
                  type="number"
                  min={0}
                  step={500}
                  placeholder="Min rent (₹)"
                  value={draft.min_rent_rupees}
                  onChange={(e) =>
                    setDraft({ ...draft, min_rent_rupees: e.target.value })
                  }
                />
              </div>
              <div className="lg:col-span-2">
                <Input
                  type="number"
                  min={0}
                  step={500}
                  placeholder="Max rent (₹)"
                  value={draft.max_rent_rupees}
                  onChange={(e) =>
                    setDraft({ ...draft, max_rent_rupees: e.target.value })
                  }
                />
              </div>
              <div className="flex flex-wrap gap-2 lg:col-span-5">
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, food_included: !draft.food_included })
                  }
                  className={cn(
                    "inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    draft.food_included
                      ? "border-amber-300 bg-amber-50 text-amber-900"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  )}
                >
                  <Utensils className="h-3.5 w-3.5" />
                  Food included
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft({
                      ...draft,
                      electricity_included: !draft.electricity_included,
                    })
                  }
                  className={cn(
                    "inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    draft.electricity_included
                      ? "border-sky-300 bg-sky-50 text-sky-800"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  )}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Electricity included
                </button>
              </div>
              <div className="flex items-center justify-end gap-2 lg:col-span-3">
                <Select
                  className="w-28"
                  value={String(limit)}
                  onChange={(e) => {
                    const nextLimit = Number(e.target.value);
                    setLimit(nextLimit);
                    fetchProperties(applied, {}, nextLimit);
                  }}
                >
                  <option value="6">6 / page</option>
                  <option value="9">9 / page</option>
                  <option value="12">12 / page</option>
                  <option value="24">24 / page</option>
                </Select>
                {hasActiveFilters && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleReset}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset
                  </Button>
                )}
              </div>
            </div>
          )}
        </form>
      </section>

      {/* Quick 1-Click Filter Chips */}
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            {
              label: "All stays",
              active: !applied.property_type && !applied.food_included && !applied.electricity_included,
              onClick: () =>
                applyQuick({
                  property_type: "",
                  food_included: false,
                  electricity_included: false,
                }),
            },
            {
              label: "PG",
              active: applied.property_type === "pg",
              onClick: () =>
                applyQuick({
                  property_type: applied.property_type === "pg" ? "" : "pg",
                }),
            },
            {
              label: "Co-living",
              active: applied.property_type === "co_living",
              onClick: () =>
                applyQuick({
                  property_type:
                    applied.property_type === "co_living" ? "" : "co_living",
                }),
            },
            {
              label: "Hostel",
              active: applied.property_type === "hostel",
              onClick: () =>
                applyQuick({
                  property_type:
                    applied.property_type === "hostel" ? "" : "hostel",
                }),
            },
            {
              label: "Food included",
              active: applied.food_included,
              onClick: () =>
                applyQuick({ food_included: !applied.food_included }),
              icon: <Utensils className="h-3 w-3" />,
            },
            {
              label: "Power included",
              active: applied.electricity_included,
              onClick: () =>
                applyQuick({
                  electricity_included: !applied.electricity_included,
                }),
              icon: <Zap className="h-3 w-3" />,
            },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={chip.onClick}
              className={cn(
                "inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                chip.active
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "border border-zinc-200/90 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
              )}
            >
              {chip.icon}
              {chip.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-zinc-500">
          <span className="tabular-nums font-medium">
            {loading
              ? "Loading..."
              : `${properties.length} live ${
                  properties.length === 1 ? "stay" : "stays"
                }`}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="cursor-pointer font-semibold text-teal-700 hover:underline"
            >
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* Results Grid */}
      {error ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5 text-rose-500" />}
          title="Could not load properties"
          description={error}
          action={
            <Button variant="secondary" onClick={() => fetchProperties(applied)}>
              Try again
            </Button>
          }
        />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="overflow-hidden rounded-2xl">
              <Skeleton className="h-44 w-full rounded-none" />
              <div className="space-y-3 p-5">
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-3.5 w-full" />
                <div className="flex justify-between pt-3">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-6 w-20 rounded-full" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="No matching properties"
          description={
            hasActiveFilters
              ? "Try relaxing your city, locality, or budget filters."
              : "No live properties are listed yet. Sign in as an owner to publish the first one."
          }
          action={
            hasActiveFilters ? (
              <Button variant="secondary" onClick={handleReset}>
                Clear filters
              </Button>
            ) : (
              <Link href={canManageProperties ? "/dashboard" : "/auth?mode=register"}>
                <Button>
                  {canManageProperties ? "Add property" : "Become an owner"}
                </Button>
              </Link>
            )
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {properties.map((property) => (
              <PropertyCard
                key={property.id}
                property={property}
                href={`/properties/${property.slug || property.id}`}
              />
            ))}
          </div>

          {/* Cursor Pagination */}
          {(pageInfo.has_prev || pageInfo.has_next) && (
            <div className="mt-10 flex items-center justify-between border-t border-zinc-200/80 pt-6">
              <Button
                variant="secondary"
                size="sm"
                disabled={!pageInfo.has_prev || !pageInfo.start_cursor}
                onClick={() =>
                  pageInfo.start_cursor &&
                  fetchProperties(applied, { before: pageInfo.start_cursor })
                }
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </Button>
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <BedDouble className="h-3.5 w-3.5 text-teal-600" />
                Live catalog
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={!pageInfo.has_next || !pageInfo.end_cursor}
                onClick={() =>
                  pageInfo.end_cursor &&
                  fetchProperties(applied, { after: pageInfo.end_cursor })
                }
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </>
      )}

      {/* Clean Value Strip */}
      <section className="mt-16 grid grid-cols-1 gap-4 border-t border-zinc-200/80 pt-10 sm:grid-cols-3">
        {[
          {
            icon: <BedDouble className="h-5 w-5 text-teal-700" />,
            title: "Bed-level transparency",
            desc: "Inspect every floor, room sharing type, AC option, and individual bed status straight from the database.",
          },
          {
            icon: <Utensils className="h-5 w-5 text-amber-600" />,
            title: "Weekly meal menus",
            desc: "Preview structured breakfast, lunch, and dinner plans day by day before scheduling a visit.",
          },
          {
            icon: <MapPin className="h-5 w-5 text-emerald-700" />,
            title: "Verified map pins",
            desc: "Check exact neighborhood coordinates inside Google Maps with one-tap directions.",
          },
        ].map((item) => (
          <div
            key={item.title}
            className="rounded-2xl border border-zinc-200/70 bg-white p-5 shadow-xs"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-50 ring-1 ring-zinc-200/70">
              {item.icon}
            </span>
            <h3 className="mt-3.5 text-sm font-semibold text-zinc-950">
              {item.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-zinc-500">
              {item.desc}
            </p>
          </div>
        ))}
      </section>
    </div>
  );
}
