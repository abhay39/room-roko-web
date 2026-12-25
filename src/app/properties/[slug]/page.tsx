"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BedDouble,
  Building2,
  CalendarClock,
  Camera,
  Car,
  CheckCircle2,
  DoorOpen,
  Droplets,
  Dumbbell,
  IndianRupee,
  Layers,
  Lock,
  Mail,
  MapPin,
  Settings2,
  Shield,
  ShieldCheck,
  Shirt,
  Snowflake,
  Sparkles,
  Tv,
  Utensils,
  Wifi,
  Zap,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { FoodMenu } from "@/components/food-menu";
import { PropertyGallery } from "@/components/property-gallery";
import {
  BookingPreviewModal,
  PropertyInventoryExplorer,
  type SelectedBedContext,
} from "@/components/property-inventory-explorer";
import { PropertyMap } from "@/components/property-map";
import { SharePropertyButton } from "@/components/share-property-button";
import { Badge, Button, EmptyState, Skeleton } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  genderLabel,
  paiseToInr,
  propertyStatusMeta,
  propertyTypeLabel,
} from "@/lib/format";
import type { BedLock, LockPolicy, SingleProperty } from "@/lib/types";

function amenityIcon(name: string) {
  const k = name.toLowerCase();
  if (k.includes("wifi") || k.includes("internet") || k.includes("broadband")) {
    return <Wifi className="h-4 w-4 text-teal-700" />;
  }
  if (k.includes("ac") || k.includes("air")) {
    return <Snowflake className="h-4 w-4 text-sky-600" />;
  }
  if (k.includes("cctv") || k.includes("camera") || k.includes("security")) {
    return <Camera className="h-4 w-4 text-indigo-600" />;
  }
  if (k.includes("park") || k.includes("car") || k.includes("bike")) {
    return <Car className="h-4 w-4 text-zinc-700" />;
  }
  if (k.includes("laundry") || k.includes("wash")) {
    return <Shirt className="h-4 w-4 text-violet-600" />;
  }
  if (k.includes("gym") || k.includes("fitness")) {
    return <Dumbbell className="h-4 w-4 text-rose-600" />;
  }
  if (k.includes("water") || k.includes("ro") || k.includes("geyser")) {
    return <Droplets className="h-4 w-4 text-cyan-600" />;
  }
  if (k.includes("power") || k.includes("backup") || k.includes("electric")) {
    return <Zap className="h-4 w-4 text-amber-600" />;
  }
  if (k.includes("food") || k.includes("meal") || k.includes("kitchen")) {
    return <Utensils className="h-4 w-4 text-emerald-600" />;
  }
  if (k.includes("tv")) {
    return <Tv className="h-4 w-4 text-zinc-700" />;
  }
  if (k.includes("clean") || k.includes("housekeep")) {
    return <Sparkles className="h-4 w-4 text-teal-600" />;
  }
  return <CheckCircle2 className="h-4 w-4 text-teal-600" />;
}

export default function PropertyDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [property, setProperty] = useState<SingleProperty | null>(null);
  const [lockPolicy, setLockPolicy] = useState<LockPolicy | null>(null);
  const [lockedBedIds, setLockedBedIds] = useState<Set<string>>(() => new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [bookingSelection, setBookingSelection] =
    useState<SelectedBedContext | null>(null);

  const routeRef = params?.slug;

  useEffect(() => {
    if (!routeRef) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getPropertyDetails(routeRef);
        if (!active) return;
        setProperty(data);
        // Canonicalize UUID URLs to the clean slug URL
        if (data.slug && routeRef !== data.slug) {
          router.replace(`/properties/${data.slug}`, { scroll: false });
        }
        // Load effective lock policy from DB
        try {
          const policy = data.lock_policy_id
            ? await api.getLockPolicy(data.lock_policy_id)
            : await api.getDefaultLockPolicy();
          if (active) setLockPolicy(policy);
        } catch {
          try {
            const def = await api.getDefaultLockPolicy();
            if (active) setLockPolicy(def);
          } catch {
            // Optional policy preview
          }
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof ApiError
              ? err.message
              : "Could not load property details."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [routeRef, router]);

  const dbStats = useMemo(() => {
    const floors = property?.floors ?? [];
    let rooms = 0;
    let totalBeds = 0;
    let availableBeds = 0;
    let lowestBedRent = Infinity;
    for (const floor of floors) {
      rooms += floor.rooms.length;
      for (const room of floor.rooms) {
        if (room.base_rent_paisa > 0) {
          lowestBedRent = Math.min(lowestBedRent, room.base_rent_paisa);
        }
        totalBeds += room.beds.length;
        for (const bed of room.beds) {
          if (bed.status === "AVAILABLE" && !lockedBedIds.has(bed.id)) {
            availableBeds++;
          }
          const effective = bed.rent_override_paise ?? room.base_rent_paisa;
          if (effective > 0) lowestBedRent = Math.min(lowestBedRent, effective);
        }
      }
    }
    return {
      floorsCount: floors.length,
      roomsCount: rooms,
      totalBeds,
      availableBeds:
        totalBeds > 0 ? availableBeds : property?.available_beds_count ?? 0,
      startingRent:
        property && property.min_rent_paisa > 0
          ? property.min_rent_paisa
          : Number.isFinite(lowestBedRent)
          ? lowestBedRent
          : 0,
    };
  }, [property, lockedBedIds]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-[360px] w-full rounded-3xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-80 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={<Building2 className="h-5 w-5" />}
          title="Property not found"
          description={error || "This listing may have been removed."}
          action={
            <Link href="/">
              <Button variant="secondary">Back to Explore</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const statusMeta = propertyStatusMeta(property.status);
  const canManage =
    user &&
    (user.role === "admin" ||
      (user.email && property.owner?.email === user.email) ||
      user.role === "caretaker");

  const fullAddress = `${property.address}, ${property.locality}, ${property.city}, ${property.state} – ${property.pincode}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-colors hover:border-zinc-300 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to listings
        </Link>

        <div className="flex items-center gap-2">
          <SharePropertyButton
            propertyName={property.name}
            slug={property.slug || property.id}
            locality={property.locality}
            city={property.city}
            startingRentPaise={dbStats.startingRent}
            availableBeds={dbStats.availableBeds}
          />
          {canManage && (
            <Link href={`/dashboard/properties/${property.id}`}>
              <Button variant="secondary" size="sm">
                <Settings2 className="h-3.5 w-3.5" />
                Manage property
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Photo Gallery */}
      <PropertyGallery propertyName={property.name} />

      {/* Title & Primary Booking Summary */}
      <section className="flex flex-col justify-between gap-6 border-b border-zinc-200 pb-6 lg:flex-row lg:items-end">
        <div className="max-w-2xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge className="bg-teal-50 text-teal-800 ring-teal-200">
              {propertyTypeLabel(property.property_type)}
            </Badge>
            <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
              {genderLabel(property.gender_type)}
            </Badge>
            <Badge className={statusMeta.className}>
              <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
              {statusMeta.label}
            </Badge>
          </div>

          <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl">
            {property.name}
          </h1>

          <p className="mt-2 inline-flex items-start gap-2 text-sm text-zinc-600">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
            <span>{fullAddress}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="#rooms-and-beds"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-teal-700 px-6 text-sm font-semibold text-white shadow-sm shadow-teal-900/15 transition-colors hover:bg-teal-800"
          >
            <Lock className="h-4 w-4" />
            Book a Bed · {paiseToInr(lockPolicy?.token_amount_paise ?? 50000)}
          </a>
          {property.owner?.email && (
            <a
              href={`mailto:${property.owner.email}?subject=${encodeURIComponent(
                `Inquiry about ${property.name}`
              )}`}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-5 text-sm font-medium text-zinc-800 shadow-xs transition-colors hover:bg-zinc-50"
            >
              <Mail className="h-4 w-4 text-zinc-500" />
              Contact owner
            </a>
          )}
        </div>
      </section>

      {/* Quick Highlight Strip (DB-backed counts) */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <IndianRupee className="h-3.5 w-3.5 text-emerald-600" />
            Starts at
          </div>
          <p className="mt-1 tabular-nums text-base font-bold text-zinc-950">
            {paiseToInr(dbStats.startingRent)}
            <span className="text-xs font-normal text-zinc-500">/mo</span>
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Layers className="h-3.5 w-3.5 text-teal-600" />
            Floors
          </div>
          <p className="mt-1 tabular-nums text-base font-bold text-zinc-950">
            {dbStats.floorsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <DoorOpen className="h-3.5 w-3.5 text-indigo-600" />
            Rooms
          </div>
          <p className="mt-1 tabular-nums text-base font-bold text-zinc-950">
            {dbStats.roomsCount}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <BedDouble className="h-3.5 w-3.5 text-emerald-600" />
            Beds free
          </div>
          <p className="mt-1 tabular-nums text-base font-bold text-emerald-700">
            {dbStats.availableBeds}
            {dbStats.totalBeds > 0 && (
              <span className="text-xs font-normal text-zinc-500">
                /{dbStats.totalBeds}
              </span>
            )}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Utensils className="h-3.5 w-3.5 text-amber-600" />
            Food
          </div>
          <p className="mt-1 text-sm font-bold text-zinc-950">
            {property.food_included ? "Included" : "Not incl."}
          </p>
        </div>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm shadow-zinc-900/[0.02]">
          <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
            <Zap className="h-3.5 w-3.5 text-sky-600" />
            Electricity
          </div>
          <p className="mt-1 text-sm font-bold text-zinc-950">
            {property.electricity_included ? "Included" : "Separate"}
          </p>
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-2">
          {property.description && (
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
              <h2 className="text-base font-semibold tracking-tight text-zinc-950">
                About this stay
              </h2>
              <p className="mt-2.5 text-sm leading-7 text-zinc-600">
                {property.description}
              </p>
            </div>
          )}

          {/* Full DB-backed Floors, Rooms & Beds Explorer with Booking Buttons */}
          <PropertyInventoryExplorer
            propertyName={property.name}
            floors={property.floors ?? []}
            lockPolicy={lockPolicy}
            lockedBedIds={lockedBedIds}
            onBookBed={(selection) => setBookingSelection(selection)}
          />

          {/* Weekly / Daily Food Menu */}
          {property.food_menu && Object.keys(property.food_menu).length > 0 && (
            <FoodMenu menu={property.food_menu} />
          )}

          {/* Amenities Grid */}
          {property.amenities && property.amenities.length > 0 && (
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
              <h2 className="text-base font-semibold tracking-tight text-zinc-950">
                What&apos;s included & amenities
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {property.amenities.map((amenity) => (
                  <div
                    key={amenity}
                    className="flex items-center gap-2.5 rounded-xl border border-zinc-100 bg-zinc-50/70 px-3.5 py-2.5 text-xs font-medium text-zinc-800 transition-colors hover:border-teal-200 hover:bg-teal-50/40"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white shadow-xs ring-1 ring-zinc-200/70">
                      {amenityIcon(amenity)}
                    </span>
                    <span className="truncate">{amenity}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* House Rules */}
          {property.house_rules && property.house_rules.length > 0 && (
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                  <Shield className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-zinc-950">
                    House Rules
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Please keep these guidelines in mind during your stay
                  </p>
                </div>
              </div>

              <div
                className={cn(
                  "mt-5 grid grid-cols-1 gap-2.5",
                  property.house_rules.length === 3
                    ? "sm:grid-cols-3"
                    : property.house_rules.length === 1
                    ? "sm:grid-cols-1"
                    : "sm:grid-cols-2"
                )}
              >
                {property.house_rules.map((rule, idx) => (
                  <div
                    key={rule}
                    className="flex items-start gap-3 rounded-xl border border-zinc-100 bg-zinc-50/60 p-3.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-700/10 text-[11px] font-bold tabular-nums text-teal-800">
                      {idx + 1}
                    </span>
                    <p className="text-xs font-medium leading-relaxed text-zinc-700">
                      {rule}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar (sticky on desktop) */}
        <div className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          {/* Interactive Booking Summary Card */}
          <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/90 via-white to-zinc-50/70 p-5 shadow-sm shadow-zinc-900/[0.03]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-teal-800">
                  Instant Bed Hold
                </span>
                <p className="mt-0.5 tabular-nums text-2xl font-bold text-zinc-950">
                  {paiseToInr(dbStats.startingRent)}
                  <span className="text-xs font-normal text-zinc-500">/mo</span>
                </p>
              </div>
              <Badge
                className={
                  dbStats.availableBeds > 0
                    ? "bg-emerald-100 text-emerald-800 ring-emerald-200"
                    : "bg-zinc-100 text-zinc-600 ring-zinc-200"
                }
              >
                {dbStats.availableBeds} beds free
              </Badge>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-zinc-600">
              Select any available bed from the floor grid to hold it with a
              refundable {paiseToInr(lockPolicy?.token_amount_paise ?? 50000)}{" "}
              token
              {lockPolicy
                ? ` (${lockPolicy.hold_hours_near}h near / ${lockPolicy.hold_hours_far}h far).`
                : "."}
            </p>
            <a
              href="#rooms-and-beds"
              className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-teal-800"
            >
              <BedDouble className="h-4 w-4" />
              Choose Floor, Room & Bed
            </a>
          </div>

          {/* Interactive Google Map */}
          {property.geographical_coordinates && (
            <PropertyMap
              lat={property.geographical_coordinates.lat}
              lng={property.geographical_coordinates.lng}
              name={property.name}
              address={fullAddress}
            />
          )}

          {/* Billing & Policy Card */}
          <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm shadow-zinc-900/[0.03]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <IndianRupee className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-semibold text-zinc-950">
                  Billing & Notice Policy
                </h2>
                <p className="text-[11px] text-zinc-500">
                  Clear rent rules & deadlines
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Grace period
                </span>
                <span className="mt-0.5 block tabular-nums text-sm font-bold text-zinc-900">
                  {property.rent_due_grace_days} days
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Notice period
                </span>
                <span className="mt-0.5 block tabular-nums text-sm font-bold text-zinc-900">
                  {property.notice_period_days} days
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Late fee / day
                </span>
                <span className="mt-0.5 block tabular-nums text-sm font-bold text-zinc-900">
                  {paiseToInr(property.late_fee_per_day_paisa)}
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Late fee cap
                </span>
                <span className="mt-0.5 block tabular-nums text-sm font-bold text-zinc-900">
                  {paiseToInr(property.late_fee_cap_paisa)}
                </span>
              </div>
            </div>

            <dl className="mt-4 space-y-2.5 border-t border-zinc-100 pt-3.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-zinc-500">Billing mode</dt>
                <dd className="font-semibold capitalize text-zinc-800">
                  {property.billing_mode}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-zinc-500">Notice shortfall fee</dt>
                <dd
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    property.charge_notice_shortfall
                      ? "bg-amber-50 text-amber-700"
                      : "bg-emerald-50 text-emerald-700"
                  )}
                >
                  {property.charge_notice_shortfall ? "Applicable" : "Waived"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1 text-zinc-500">
                  <Lock className="h-3 w-3" />
                  Lock policy
                </dt>
                <dd className="font-semibold text-zinc-800">
                  {lockPolicy ? lockPolicy.name : "Standard Default"}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1 text-zinc-500">
                  <CalendarClock className="h-3 w-3" />
                  Listed on
                </dt>
                <dd className="font-medium text-zinc-700">
                  {formatDate(property.created_at)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Owner Card */}
          {property.owner && (
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-sm shadow-zinc-900/[0.03]">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Hosted by
              </h2>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-teal-700 to-teal-500 text-sm font-bold text-white shadow-sm">
                  {property.owner.full_name?.charAt(0)?.toUpperCase() || "O"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-zinc-950">
                    {property.owner.full_name}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    {property.owner.email}
                  </p>
                </div>
              </div>
              {property.owner.kyc_verified_at && (
                <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Identity & KYC verified
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <BookingPreviewModal
        open={Boolean(bookingSelection)}
        onClose={() => setBookingSelection(null)}
        propertyName={property.name}
        propertySlug={property.slug || property.id}
        selection={bookingSelection}
        lockPolicy={lockPolicy}
        ownerEmail={property.owner?.email}
        onLocked={(lock: BedLock) => {
          setLockedBedIds((prev) => {
            const next = new Set(prev);
            next.add(lock.bed_id);
            return next;
          });
        }}
      />
    </div>
  );
}
