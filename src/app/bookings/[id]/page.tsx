"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  Check,
  Clock,
  Copy,
  KeyRound,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { Badge, Button, Card, EmptyState, Skeleton } from "@/components/ui";
import { WithdrawLockModal } from "@/components/withdraw-lock-modal";
import { WithdrawalQuotaCard } from "@/components/withdrawal-quota-card";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDateTime,
  paiseToInr,
  propertyTypeLabel,
  sharingLabel,
} from "@/lib/format";
import type { BedLockDetail, WithdrawalQuota } from "@/lib/types";

function lockStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "INITIATED":
      return {
        label: "Awaiting payment",
        badgeClass: "bg-amber-50 text-amber-800 ring-amber-200",
        dotClass: "bg-amber-500",
      };
    case "ACTIVE_HOLD":
      return {
        label: "Active hold",
        badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "CONVERTED_TO_TENANCY":
      return {
        label: "Converted to stay",
        badgeClass: "bg-sky-50 text-sky-700 ring-sky-200",
        dotClass: "bg-sky-500",
      };
    case "WITHDRAWN_REFUND_PENDING":
      return {
        label: "Refund pending",
        badgeClass: "bg-orange-50 text-orange-800 ring-orange-200",
        dotClass: "bg-orange-500",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        badgeClass: "bg-zinc-100 text-zinc-700 ring-zinc-200",
        dotClass: "bg-zinc-500",
      };
    case "EXPIRED":
      return {
        label: "Expired",
        badgeClass: "bg-zinc-100 text-zinc-600 ring-zinc-200",
        dotClass: "bg-zinc-400",
      };
    case "PAYMENT_FAILED":
      return {
        label: "Cancelled / Payment failed",
        badgeClass: "bg-rose-50 text-rose-700 ring-rose-200",
        dotClass: "bg-rose-500",
      };
    default:
      return {
        label: status.replace(/_/g, " "),
        badgeClass: "bg-zinc-100 text-zinc-700 ring-zinc-200",
        dotClass: "bg-zinc-500",
      };
  }
}

function formatRemaining(seconds: number): string {
  if (seconds <= 0) return "0:00";
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) return `${hours}h ${mins}m ${String(secs).padStart(2, "0")}s`;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export default function BedLockDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();
  const [lock, setLock] = useState<BedLockDetail | null>(null);
  const [quota, setQuota] = useState<WithdrawalQuota | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [copiedId, setCopiedId] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const lockId = params?.id;

  const loadDetail = useCallback(async () => {
    if (!lockId) return;
    setLoading(true);
    setError(null);
    try {
      const [detail, quotaData] = await Promise.all([
        api.getBedLockDetail(lockId),
        api.getWithdrawalQuota().catch(() => null),
      ]);
      setLock(detail);
      setSecondsLeft(detail.seconds_remaining || 0);
      if (quotaData) setQuota(quotaData);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load bed lock details."
      );
    } finally {
      setLoading(false);
    }
  }, [lockId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const id = window.setTimeout(() => setLoading(false), 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      void loadDetail();
    }, 0);
    return () => window.clearTimeout(id);
  }, [authLoading, user, loadDetail]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const handleCopyId = async () => {
    if (!lock) return;
    try {
      await navigator.clipboard.writeText(lock.id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // ignore
    }
  };

  if (authLoading || loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-36 rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-64 rounded-2xl lg:col-span-2" />
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="rounded-2xl p-8">
          <h1 className="font-display text-xl font-semibold text-zinc-950">
            Sign in to view this bed lock
          </h1>
          <p className="mt-1.5 text-xs text-zinc-500">
            You need to be signed in as the tenant or property owner to access
            this reservation.
          </p>
          <div className="mt-5">
            <Link href={`/auth?mode=login&next=/bookings/${lockId}`}>
              <Button className="w-full">Go to Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (error || !lock) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <EmptyState
          icon={<Lock className="h-5 w-5" />}
          title="Bed lock not found"
          description={error || "This bed lock does not exist or is restricted."}
          action={
            <Link href="/bookings">
              <Button variant="secondary">Back to My Locks</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const meta = lockStatusMeta(lock.status);
  const isLive = lock.status === "INITIATED" || lock.status === "ACTIVE_HOLD";
  const canWithdraw = isLive && user.id === lock.user_id;
  const propertyHref = `/properties/${lock.property_slug || lock.property_id}`;
  const snap = lock.policy_snapshot || {};

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Top bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bookings"
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition-colors hover:bg-zinc-50 hover:text-zinc-950"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Locks
        </Link>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => void loadDetail()}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          {canWithdraw && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setWithdrawOpen(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {lock.status === "ACTIVE_HOLD" ? "Withdraw hold" : "Cancel hold"}
            </Button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <div className="rounded-3xl border border-zinc-200/90 bg-white p-6 shadow-sm shadow-zinc-900/[0.03] sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={meta.badgeClass}>
                <span
                  className={cn("h-1.5 w-1.5 rounded-full", meta.dotClass)}
                />
                {meta.label}
              </Badge>
              <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
                {lock.lock_type === "PRE_BOOKING"
                  ? "Pre-booking"
                  : "Immediate hold"}
              </Badge>
              <button
                type="button"
                onClick={() => void handleCopyId()}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 font-mono text-[11px] text-zinc-600 transition-colors hover:bg-zinc-200"
                title="Copy Lock ID"
              >
                {copiedId ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    {lock.id.slice(0, 12)}…
                  </>
                )}
              </button>
            </div>

            <Link
              href={propertyHref}
              className="group mt-3 inline-flex items-center gap-2 font-display text-2xl font-semibold tracking-tight text-zinc-950 hover:text-teal-700 sm:text-3xl"
            >
              <span>{lock.property_name || "Property"}</span>
              <ArrowUpRight className="h-5 w-5 text-zinc-400 transition-colors group-hover:text-teal-700" />
            </Link>

            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
              {(lock.property_locality || lock.property_city) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-teal-700" />
                  {[lock.property_locality, lock.property_city]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              )}
              {lock.property_type && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="h-3.5 w-3.5 text-zinc-400" />
                  {propertyTypeLabel(lock.property_type)}
                </span>
              )}
            </div>
          </div>

          {/* Live Timer */}
          {isLive && (
            <div className="shrink-0 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-4 text-center">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                <Clock className="h-3.5 w-3.5" />
                {lock.status === "INITIATED"
                  ? "Payment window"
                  : "Hold time left"}
              </span>
              <p className="mt-1 tabular-nums text-2xl font-bold text-amber-950">
                {secondsLeft > 0 ? formatRemaining(secondsLeft) : "Expired"}
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Main Details */}
        <div className="space-y-6 lg:col-span-2">
          {/* Check-in code if active */}
          {lock.checkin_code && (
            <div className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <KeyRound className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                    Check-in code
                  </p>
                  <p className="text-[11px] text-emerald-700/80">
                    Share this code with the owner/caretaker at check-in.
                  </p>
                </div>
              </div>
              <span className="rounded-xl bg-white px-4 py-2 font-mono text-xl font-bold tracking-widest text-emerald-900 ring-1 ring-emerald-200">
                {lock.checkin_code}
              </span>
            </div>
          )}

          {/* Room & Bed Card */}
          <Card className="rounded-2xl p-6">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-zinc-950 text-lg font-bold text-white">
                  {lock.bed_code || "—"}
                </span>
                <div>
                  <h2 className="text-base font-semibold text-zinc-950">
                    {lock.room_number !== null
                      ? `Room ${lock.room_number}`
                      : "Room"}{" "}
                    · Bed {lock.bed_code || "—"}
                    {lock.floor_number !== null
                      ? ` · Floor ${lock.floor_number}`
                      : ""}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                    {lock.sharing_type && (
                      <span>{sharingLabel(lock.sharing_type)} sharing</span>
                    )}
                    {lock.is_ac && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-700">
                        <Snowflake className="h-3 w-3" />
                        AC
                      </span>
                    )}
                    {lock.has_attached_bathroom && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                        <Bath className="h-3 w-3" />
                        Attached bath
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {lock.bed_status && (
                <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
                  <BedDouble className="h-3 w-3" />
                  {lock.bed_status}
                </Badge>
              )}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-100 pt-5 sm:grid-cols-4">
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Token
                </span>
                <span className="mt-0.5 block tabular-nums text-base font-bold text-teal-800">
                  {paiseToInr(lock.token_amount_paise)}
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Locked rent
                </span>
                <span className="mt-0.5 block tabular-nums text-base font-bold text-zinc-950">
                  {paiseToInr(lock.listed_rent_paise)}
                  <span className="text-xs font-normal text-zinc-500">/mo</span>
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Locked deposit
                </span>
                <span className="mt-0.5 block tabular-nums text-base font-bold text-zinc-950">
                  {paiseToInr(lock.listed_deposit_paise)}
                </span>
              </div>
              <div className="rounded-xl bg-zinc-50 p-3">
                <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                  Hold window
                </span>
                <span className="mt-0.5 block text-base font-bold text-zinc-950">
                  {lock.hold_hours !== null ? `${lock.hold_hours}h` : "—"}
                  <span className="ml-1 text-xs font-normal text-zinc-500">
                    {lock.is_near === false
                      ? "far"
                      : lock.is_near === true
                      ? "near"
                      : ""}
                  </span>
                </span>
              </div>
            </div>
          </Card>

          {/* Timeline */}
          <Card className="rounded-2xl p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
              <CalendarClock className="h-4 w-4 text-teal-700" />
              Lock timeline
            </h2>
            <dl className="mt-4 divide-y divide-zinc-100 text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-zinc-500">Created</dt>
                <dd className="font-medium text-zinc-900">
                  {formatDateTime(lock.created_at)}
                </dd>
              </div>
              {lock.payment_expires_at && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Payment deadline</dt>
                  <dd className="font-medium text-zinc-900">
                    {formatDateTime(lock.payment_expires_at)}
                  </dd>
                </div>
              )}
              {lock.hold_started_at && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Hold started</dt>
                  <dd className="font-medium text-zinc-900">
                    {formatDateTime(lock.hold_started_at)}
                  </dd>
                </div>
              )}
              {lock.expires_at && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Hold expires</dt>
                  <dd className="font-medium text-zinc-900">
                    {formatDateTime(lock.expires_at)}
                  </dd>
                </div>
              )}
              {lock.withdrawn_at && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Withdrawn at</dt>
                  <dd className="font-medium text-zinc-900">
                    {formatDateTime(lock.withdrawn_at)}
                  </dd>
                </div>
              )}
              {lock.release_reason && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Release reason</dt>
                  <dd className="font-semibold text-zinc-900">
                    {lock.release_reason.replace(/_/g, " ")}
                  </dd>
                </div>
              )}
              {lock.withdraw_reason && (
                <div className="flex justify-between gap-4 py-2.5">
                  <dt className="text-zinc-500">Your note</dt>
                  <dd className="text-right text-zinc-800">
                    {lock.withdraw_reason}
                  </dd>
                </div>
              )}
              {lock.distance_km !== null && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-zinc-500">Distance at lock</dt>
                  <dd className="tabular-nums font-medium text-zinc-900">
                    {lock.distance_km} km
                  </dd>
                </div>
              )}
              {(lock.fee_deducted_paise > 0 || lock.forfeited_paise > 0) && (
                <>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-zinc-500">Fee deducted</dt>
                    <dd className="tabular-nums font-semibold text-amber-800">
                      {paiseToInr(lock.fee_deducted_paise)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="text-zinc-500">Forfeited</dt>
                    <dd className="tabular-nums font-semibold text-rose-700">
                      {paiseToInr(lock.forfeited_paise)}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </Card>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-5">
          {quota && <WithdrawalQuotaCard quota={quota} />}

          {/* Policy Snapshot Card */}
          <Card className="rounded-2xl p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-950">
              <ShieldCheck className="h-4 w-4 text-teal-700" />
              Policy snapshot
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Locked at booking time — future policy edits won&apos;t affect
              this hold.
            </p>
            <dl className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Policy</dt>
                <dd className="font-semibold text-zinc-900">
                  {String(snap.name || "Standard Default")}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Payment TTL</dt>
                <dd className="tabular-nums font-medium text-zinc-800">
                  {String(snap.payment_ttl_minutes ?? 10)} min
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Hold near / far</dt>
                <dd className="tabular-nums font-medium text-zinc-800">
                  {String(snap.hold_hours_near ?? 6)}h /{" "}
                  {String(snap.hold_hours_far ?? 24)}h
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Free withdrawals</dt>
                <dd className="tabular-nums font-medium text-zinc-800">
                  {String(snap.free_withdrawals_per_month ?? 2)} / month
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Withdraw fee</dt>
                <dd className="tabular-nums font-medium text-zinc-800">
                  {paiseToInr(Number(snap.withdraw_fee_paise ?? 0))}
                </dd>
              </div>
            </dl>
          </Card>

          {lock.tenant_name && (
            <Card className="rounded-2xl p-5">
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Reserved by
              </h2>
              <p className="mt-2 text-sm font-semibold text-zinc-950">
                {lock.tenant_name}
              </p>
              {lock.tenant_phone && (
                <p className="mt-0.5 font-mono text-xs text-zinc-500">
                  {lock.tenant_phone}
                </p>
              )}
            </Card>
          )}
        </div>
      </div>

      <WithdrawLockModal
        open={withdrawOpen}
        onClose={() => setWithdrawOpen(false)}
        lock={lock}
        quota={quota}
        onWithdrawn={() => {
          void loadDetail();
        }}
      />
    </div>
  );
}
