"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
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
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Engaging Hero */}
      <section className="relative mb-6 overflow-hidden rounded-3xl border border-teal-900/10 bg-gradient-to-br from-[#0b4f4a] via-[#0f6b63] to-[#134e4a] px-6 py-10 text-white shadow-xl shadow-teal-950/10 sm:px-10 sm:py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-emerald-300/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-teal-300/15 blur-3xl"
        />

        <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-emerald-100 backdrop-blur-sm ring-1 ring-white/25">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              Verified Live Listings
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Find a PG, hostel, or co-living space that feels like home.
            </h1>
            <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-teal-50/90">
              Explore weekly food menus, exact Google Map locations, transparent
              rent policies, and real bed availability.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {canManageProperties ? (
              <Link href="/dashboard">
                <Button className="bg-white text-teal-900 shadow-sm hover:bg-teal-50">
                  Open Owner Dashboard
                </Button>
              </Link>
            ) : (
              <Link href="/auth?mode=register">
                <Button className="bg-white text-teal-900 shadow-sm hover:bg-teal-50">
                  List your property
                </Button>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <Card className="mb-8 rounded-2xl border-zinc-200/90 p-4 shadow-sm shadow-zinc-900/[0.03] sm:p-5">
        <form onSubmit={handleApply} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
            <div className="relative lg:col-span-3">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <Input
                placeholder="City (e.g. Bengaluru)"
                className="pl-9"
                value={draft.city}
                onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              />
            </div>

            <div className="lg:col-span-3">
              <Input
                placeholder="Locality (e.g. Koramangala)"
                value={draft.locality}
                onChange={(e) =>
                  setDraft({ ...draft, locality: e.target.value })
                }
              />
            </div>

            <div className="lg:col-span-2">
              <Select
                value={draft.property_type}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    property_type: e.target.value as PropertyType | "",
                  })
                }
              >
                <option value="">All types</option>
                <option value="pg">PG</option>
                <option value="hostel">Hostel</option>
                <option value="co_living">Co-living</option>
              </Select>
            </div>

            <div className="lg:col-span-2">
              <Select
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
              </Select>
            </div>

            <div className="flex gap-2 lg:col-span-2">
              <Button type="submit" className="flex-1">
                Search
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowAdvanced((v) => !v)}
                aria-label="More filters"
                className={cn(
                  showAdvanced && "border-teal-300 bg-teal-50 text-teal-800"
                )}
              >
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {showAdvanced && (
            <div className="grid grid-cols-1 items-center gap-3 border-t border-zinc-100 pt-4 sm:grid-cols-2 lg:grid-cols-12">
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
                    "inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
                    draft.food_included
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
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
                    "inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors",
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
      </Card>

      {/* Results Header */}
      <div className="mb-4 flex items-center justify-between text-xs text-zinc-500">
        <span>
          {loading
            ? "Loading listings..."
            : `Showing ${properties.length} live ${
                properties.length === 1 ? "property" : "properties"
              }`}
        </span>
        {hasActiveFilters && !showAdvanced && (
          <button
            type="button"
            onClick={handleReset}
            className="cursor-pointer font-medium text-teal-700 hover:underline"
          >
            Clear filters
          </button>
        )}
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
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="space-y-4 p-5">
              <div className="flex gap-2">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-10 w-full" />
              <div className="flex justify-between pt-2">
                <Skeleton className="h-6 w-24" />
                <Skeleton className="h-6 w-20 rounded-full" />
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
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
            <div className="mt-8 flex items-center justify-between border-t border-zinc-200 pt-5">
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
              <span className="text-xs text-zinc-500">Cursor pagination</span>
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
    </div>
  );
}
