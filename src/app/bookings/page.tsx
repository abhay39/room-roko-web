"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  History,
  IndianRupee,
  Lock,
  MapPin,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from "@/components/ui";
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
import type {
  BedLockHistoryItem,
  BedLockStatus,
  WithdrawalQuota,
} from "@/lib/types";

const STATUS_FILTERS: Array<{ value: BedLockStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "INITIATED", label: "Awaiting payment" },
  { value: "ACTIVE_HOLD", label: "Active hold" },
  { value: "CONVERTED_TO_TENANCY", label: "Checked in" },
  { value: "WITHDRAWN_REFUND_PENDING", label: "Refund pending" },
  { value: "REFUNDED", label: "Refunded" },
  { value: "EXPIRED", label: "Expired" },
  { value: "PAYMENT_FAILED", label: "Payment failed" },
];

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
        label: "Payment failed",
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

function CountdownPill({
  targetIso,
  prefix,
}: {
  targetIso: string;
  prefix: string;
}) {
  const [label, setLabel] = useState<string>("");

  useEffect(() => {
    const target = new Date(targetIso).getTime();
    if (Number.isNaN(target)) return;

    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        setLabel("Expired");
        return;
      }
      const hours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      const secs = Math.floor((diff % 60000) / 1000);
      if (hours > 0) {
        setLabel(`${hours}h ${mins}m left`);
      } else {
        setLabel(`${mins}:${String(secs).padStart(2, "0")} left`);
      }
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [targetIso]);

  if (!label) return null;
  const expired = label === "Expired";

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1",
        expired
          ? "bg-zinc-100 text-zinc-500 ring-zinc-200"
          : "bg-amber-50 text-amber-800 ring-amber-200"
      )}
    >
      <Clock className="h-3 w-3" />
      {expired ? "Window ended" : `${prefix}: ${label}`}
    </span>
  );
}

export default function BookingsHistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const [locks, setLocks] = useState<BedLockHistoryItem[]>([]);
  const [quota, setQuota] = useState<WithdrawalQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<BedLockStatus | "ALL">("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [withdrawTarget, setWithdrawTarget] =
    useState<BedLockHistoryItem | null>(null);

  const loadHistory = useCallback(
    async (filter: BedLockStatus | "ALL" = statusFilter) => {
      setLoading(true);
      setQuotaLoading(true);
      setError(null);
      try {
        const [data, quotaData] = await Promise.all([
          api.getBedLockHistory(filter === "ALL" ? undefined : filter),
          api.getWithdrawalQuota().catch(() => null),
        ]);
        setLocks(data);
        if (quotaData) setQuota(quotaData);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load your bed lock history."
        );
      } finally {
        setLoading(false);
        setQuotaLoading(false);
      }
    },
    [statusFilter]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const id = window.setTimeout(() => setLoading(false), 0);
      return () => window.clearTimeout(id);
    }
    const id = window.setTimeout(() => {
      void loadHistory(statusFilter);
    }, 0);
    return () => window.clearTimeout(id);
  }, [authLoading, user, statusFilter, loadHistory]);

  const stats = useMemo(() => {
    const live = locks.filter(
      (l) => l.status === "INITIATED" || l.status === "ACTIVE_HOLD"
    ).length;
    const converted = locks.filter(
      (l) => l.status === "CONVERTED_TO_TENANCY"
    ).length;
    const totalTokens = locks.reduce(
      (sum, l) => sum + (l.token_amount_paise || 0),
      0
    );
    return {
      total: locks.length,
      live,
      converted,
      totalTokens,
    };
  }, [locks]);

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
        <Skeleton className="h-44 rounded-2xl" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="rounded-2xl p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <History className="h-5 w-5" />
          </div>
          <h1 className="font-display text-xl font-semibold text-zinc-950">
            Sign in to view your bed locks
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
            Track your active holds, payment windows, refunds, and past room
            reservations in one place.
          </p>
          <div className="mt-6">
            <Link href="/auth?mode=login&next=/bookings">
              <Button className="w-full">Go to Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Booking History
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            My bed locks
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Review every bed you&apos;ve held, locked rent snapshots, hold
            windows, and refund status.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadHistory(statusFilter)}
            loading={loading}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
          <Link href="/">
            <Button size="sm">
              <BedDouble className="h-3.5 w-3.5" />
              Explore stays
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Total locks</span>
            <History className="h-4 w-4 text-zinc-400" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-zinc-950">
            {loading ? "—" : stats.total}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Live holds</span>
            <Lock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-zinc-950">
            {loading ? "—" : stats.live}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Checked in</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-zinc-950">
            {loading ? "—" : stats.converted}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>Total tokens</span>
            <IndianRupee className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-2 tabular-nums text-2xl font-bold text-zinc-950">
            {loading ? "—" : paiseToInr(stats.totalTokens)}
          </p>
        </Card>
      </div>

      {/* Monthly Withdrawal Quota */}
      <WithdrawalQuotaCard quota={quota} loading={quotaLoading && !quota} />

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                "cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                active
                  ? "bg-zinc-950 text-white shadow-xs"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950"
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {/* History List */}
      {error ? (
        <EmptyState
          icon={<History className="h-5 w-5 text-rose-500" />}
          title="Could not load history"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => void loadHistory(statusFilter)}
            >
              Try again
            </Button>
          }
        />
      ) : loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : locks.length === 0 ? (
        <EmptyState
          icon={<BedDouble className="h-5 w-5" />}
          title={
            statusFilter === "ALL"
              ? "No bed locks yet"
              : "No locks match this filter"
          }
          description={
            statusFilter === "ALL"
              ? "When you hold an available bed on any property page, it will appear here with live status and pricing snapshots."
              : "Switch back to All to see your complete bed lock history."
          }
          action={
            statusFilter === "ALL" ? (
              <Link href="/">
                <Button>Browse properties</Button>
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => setStatusFilter("ALL")}
              >
                Show all locks
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {locks.map((lock) => {
            const meta = lockStatusMeta(lock.status);
            const isLive =
              lock.status === "INITIATED" || lock.status === "ACTIVE_HOLD";
            const policyName =
              typeof lock.policy_snapshot?.name === "string"
                ? lock.policy_snapshot.name
                : null;
            const propertyHref = `/properties/${
              lock.property_slug || lock.property_id
            }`;

            return (
              <div
                key={lock.id}
                className={cn(
                  "rounded-2xl border bg-white p-5 shadow-sm shadow-zinc-900/[0.03] transition-all sm:p-6",
                  isLive
                    ? "border-teal-300 ring-1 ring-teal-200/60"
                    : "border-zinc-200/90 hover:border-zinc-300"
                )}
              >
                {/* Top Row */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className={meta.badgeClass}>
                        <span
                          className={cn(
                            "h-1.5 w-1.5 rounded-full",
                            meta.dotClass
                          )}
                        />
                        {meta.label}
                      </Badge>
                      <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
                        {lock.lock_type === "PRE_BOOKING"
                          ? "Pre-booking"
                          : "Immediate hold"}
                      </Badge>
                      {lock.status === "INITIATED" &&
                        lock.payment_expires_at && (
                          <CountdownPill
                            targetIso={lock.payment_expires_at}
                            prefix="Pay within"
                          />
                        )}
                      {lock.status === "ACTIVE_HOLD" && lock.expires_at && (
                        <CountdownPill
                          targetIso={lock.expires_at}
                          prefix="Hold ends"
                        />
                      )}
                    </div>

                    <Link
                      href={propertyHref}
                      className="group mt-2.5 inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-zinc-950 transition-colors hover:text-teal-700"
                    >
                      <span>{lock.property_name || "Property"}</span>
                      <ArrowUpRight className="h-4 w-4 text-zinc-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-teal-700" />
                    </Link>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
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

                  {/* Bed Badge */}
                  <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
                      {lock.bed_code || "—"}
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-zinc-900">
                        {lock.room_number !== null
                          ? `Room ${lock.room_number}`
                          : "Room"}
                        {lock.floor_number !== null
                          ? ` · Floor ${lock.floor_number}`
                          : ""}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                        {lock.sharing_type && (
                          <span>{sharingLabel(lock.sharing_type)}</span>
                        )}
                        {lock.is_ac && (
                          <span className="inline-flex items-center gap-0.5 text-sky-700">
                            <Snowflake className="h-3 w-3" />
                            AC
                          </span>
                        )}
                        {lock.has_attached_bathroom && (
                          <span className="inline-flex items-center gap-0.5 text-zinc-600">
                            <Bath className="h-3 w-3" />
                            Bath
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pricing & Window Strip */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-zinc-100 pt-4 sm:grid-cols-4 lg:grid-cols-5">
                  <div className="rounded-xl bg-zinc-50/90 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Token amount
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-bold text-teal-800">
                      {paiseToInr(lock.token_amount_paise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50/90 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Locked rent
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-zinc-900">
                      {paiseToInr(lock.listed_rent_paise)}/mo
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50/90 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Locked deposit
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-zinc-900">
                      {paiseToInr(lock.listed_deposit_paise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50/90 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Hold window
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-zinc-900">
                      {lock.hold_hours !== null ? `${lock.hold_hours}h` : "—"}
                      {lock.is_near === false
                        ? " (far)"
                        : lock.is_near === true
                        ? " (near)"
                        : ""}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-xl bg-zinc-50/90 px-3 py-2.5 sm:col-span-1">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Distance
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-zinc-900">
                      {lock.distance_km !== null
                        ? `${lock.distance_km} km`
                        : "Not shared"}
                    </span>
                  </div>
                </div>

                {/* Extra deduction / reason notes */}
                {(lock.fee_deducted_paise > 0 ||
                  lock.forfeited_paise > 0 ||
                  lock.release_reason ||
                  lock.withdraw_reason) && (
                  <div className="mt-3 flex flex-wrap gap-2 text-xs">
                    {lock.fee_deducted_paise > 0 && (
                      <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                        Fee deducted: {paiseToInr(lock.fee_deducted_paise)}
                      </span>
                    )}
                    {lock.forfeited_paise > 0 && (
                      <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-medium text-rose-700">
                        Forfeited: {paiseToInr(lock.forfeited_paise)}
                      </span>
                    )}
                    {lock.release_reason && (
                      <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-zinc-700">
                        Reason: {lock.release_reason.replace(/_/g, " ")}
                      </span>
                    )}
                    {lock.withdraw_reason && (
                      <span className="rounded-lg bg-zinc-100 px-2.5 py-1 text-zinc-700">
                        Note: {lock.withdraw_reason}
                      </span>
                    )}
                  </div>
                )}

                {/* Meta Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-[11px] text-zinc-500">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock className="h-3.5 w-3.5 text-zinc-400" />
                      Created {formatDateTime(lock.created_at)}
                    </span>
                    {policyName && (
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-teal-600" />
                        {policyName}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/bookings/${lock.id}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-50 hover:text-zinc-950"
                    >
                      View details
                    </Link>
                    {isLive && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => setWithdrawTarget(lock)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {lock.status === "ACTIVE_HOLD" ? "Withdraw" : "Cancel"}
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyId(lock.id)}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-900"
                      title="Copy Lock ID"
                    >
                      {copiedId === lock.id ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          Copied ID
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          {lock.id.slice(0, 8)}…
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <WithdrawLockModal
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        lock={withdrawTarget}
        quota={quota}
        onWithdrawn={() => {
          void loadHistory(statusFilter);
        }}
      />
    </div>
  );
}
