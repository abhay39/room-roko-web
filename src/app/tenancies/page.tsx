"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUpRight,
  Bath,
  BedDouble,
  Calendar,
  CalendarClock,
  CheckCircle2,
  Home,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Snowflake,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Skeleton,
} from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  paiseToInr,
  sharingLabel,
} from "@/lib/format";
import type { Tenancy, TenancyStatus } from "@/lib/types";

const STATUS_FILTERS: Array<{ value: TenancyStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "NOTICE_PERIOD", label: "On notice" },
  { value: "SETTLEMENT_PENDING", label: "Settlement pending" },
  { value: "CLOSED", label: "Closed" },
];

function tenancyStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "ACTIVE":
      return {
        label: "Active stay",
        badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "NOTICE_PERIOD":
      return {
        label: "Notice period",
        badgeClass: "bg-orange-50 text-orange-800 ring-orange-200",
        dotClass: "bg-orange-500",
      };
    case "SETTLEMENT_PENDING":
      return {
        label: "Settlement pending",
        badgeClass: "bg-amber-50 text-amber-800 ring-amber-200",
        dotClass: "bg-amber-500",
      };
    case "CLOSED":
      return {
        label: "Closed",
        badgeClass: "bg-zinc-100 text-zinc-600 ring-zinc-200",
        dotClass: "bg-zinc-400",
      };
    default:
      return {
        label: status.replace(/_/g, " "),
        badgeClass: "bg-zinc-100 text-zinc-700 ring-zinc-200",
        dotClass: "bg-zinc-500",
      };
  }
}

export default function MyTenanciesPage() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();

  const [tenancies, setTenancies] = useState<Tenancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TenancyStatus | "ALL">("ALL");

  // Raise notice modal
  const [noticeTarget, setNoticeTarget] = useState<Tenancy | null>(null);
  const [expectedVacateDate, setExpectedVacateDate] = useState("");
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [raisingNotice, setRaisingNotice] = useState(false);

  const loadTenancies = useCallback(
    async (filter: TenancyStatus | "ALL" = statusFilter) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getMyTenancies(
          filter === "ALL" ? undefined : filter
        );
        setTenancies(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load your stays."
        );
      } finally {
        setLoading(false);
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
      void loadTenancies(statusFilter);
    }, 0);
    return () => window.clearTimeout(id);
  }, [authLoading, user, statusFilter, loadTenancies]);

  const stats = useMemo(
    () => ({
      total: tenancies.length,
      active: tenancies.filter((t) => t.status === "ACTIVE").length,
      notice: tenancies.filter((t) => t.status === "NOTICE_PERIOD").length,
      settlement: tenancies.filter((t) => t.status === "SETTLEMENT_PENDING")
        .length,
    }),
    [tenancies]
  );

  const handleRaiseNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!noticeTarget || !expectedVacateDate) return;
    setRaisingNotice(true);
    setNoticeError(null);
    try {
      const updated = await api.raiseNotice(noticeTarget.id, {
        expected_vacate_date: expectedVacateDate,
      });
      toast.success(
        "Notice raised",
        updated.notice_shortfall_days && updated.notice_shortfall_days > 0
          ? `Note: ${updated.notice_shortfall_days} day(s) short of notice period.`
          : `Expected move-out: ${formatDate(updated.expected_vacate_date)}.`
      );
      setNoticeTarget(null);
      setExpectedVacateDate("");
      await loadTenancies(statusFilter);
    } catch (err) {
      setNoticeError(
        err instanceof ApiError ? err.message : "Could not raise notice."
      );
    } finally {
      setRaisingNotice(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-52" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="rounded-2xl p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <Home className="h-5 w-5" />
          </div>
          <h1 className="font-display text-xl font-semibold text-zinc-950">
            Sign in to view your stays
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
            Check your current room, rent agreement, security deposit, and raise
            move-out notice easily.
          </p>
          <div className="mt-6">
            <Link href="/auth?mode=login&next=/tenancies">
              <Button className="w-full">Go to Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Your Tenancies
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            My stays
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Keep track of your active room, agreed rent, deposit balance, and
            move-out notices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadTenancies(statusFilter)}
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
          <span className="text-xs text-zinc-500">Total stays</span>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-zinc-950">
            {loading ? "—" : stats.total}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <span className="text-xs text-zinc-500">Active</span>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-emerald-700">
            {loading ? "—" : stats.active}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <span className="text-xs text-zinc-500">On notice</span>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-orange-700">
            {loading ? "—" : stats.notice}
          </p>
        </Card>
        <Card className="rounded-2xl p-4">
          <span className="text-xs text-zinc-500">Settlement pending</span>
          <p className="mt-1.5 tabular-nums text-2xl font-bold text-amber-700">
            {loading ? "—" : stats.settlement}
          </p>
        </Card>
      </div>

      {/* Filter Pills */}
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

      {/* List */}
      {error ? (
        <EmptyState
          icon={<Home className="h-5 w-5 text-rose-500" />}
          title="Could not load your stays"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => void loadTenancies(statusFilter)}
            >
              Try again
            </Button>
          }
        />
      ) : loading ? (
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-2xl" />
          ))}
        </div>
      ) : tenancies.length === 0 ? (
        <EmptyState
          icon={<Home className="h-5 w-5" />}
          title={
            statusFilter === "ALL"
              ? "No stays yet"
              : "No stays match this filter"
          }
          description={
            statusFilter === "ALL"
              ? "Once a property owner checks you in, your active stay and rent details will show up right here."
              : "Switch back to All to see your complete stay history."
          }
          action={
            statusFilter === "ALL" ? (
              <Link href="/bookings">
                <Button variant="secondary">View my bed locks</Button>
              </Link>
            ) : (
              <Button
                variant="secondary"
                onClick={() => setStatusFilter("ALL")}
              >
                Show all stays
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          {tenancies.map((t) => {
            const meta = tenancyStatusMeta(t.status);
            const propertyHref = `/properties/${t.property_slug || t.property_id}`;
            return (
              <div
                key={t.id}
                className={cn(
                  "rounded-2xl border bg-white p-5 shadow-sm shadow-zinc-900/[0.03] sm:p-6",
                  t.status === "ACTIVE"
                    ? "border-emerald-200"
                    : t.status === "NOTICE_PERIOD"
                    ? "border-orange-200"
                    : "border-zinc-200/90"
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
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
                        <ShieldCheck className="h-3 w-3" />
                        KYC: {t.kyc_status.replace(/_/g, " ")}
                      </Badge>
                    </div>

                    <Link
                      href={propertyHref}
                      className="group mt-2.5 inline-flex items-center gap-1.5 text-lg font-bold tracking-tight text-zinc-950 hover:text-teal-700"
                    >
                      <span>{t.property_name || "Property"}</span>
                      <ArrowUpRight className="h-4 w-4 text-zinc-400 group-hover:text-teal-700" />
                    </Link>

                    {(t.property_locality || t.property_city) && (
                      <p className="mt-1 inline-flex items-center gap-1 text-xs text-zinc-500">
                        <MapPin className="h-3.5 w-3.5 text-teal-700" />
                        {[t.property_locality, t.property_city]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    )}
                  </div>

                  {/* Bed badge */}
                  <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-zinc-950 text-sm font-bold text-white">
                      {t.bed_code || "—"}
                    </span>
                    <div className="text-xs">
                      <p className="font-semibold text-zinc-900">
                        {t.room_number !== null ? `Room ${t.room_number}` : "Room"}
                        {t.floor_number !== null
                          ? ` · Floor ${t.floor_number}`
                          : ""}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                        {t.sharing_type && (
                          <span>{sharingLabel(t.sharing_type)}</span>
                        )}
                        {t.is_ac && (
                          <span className="inline-flex items-center gap-0.5 text-sky-700">
                            <Snowflake className="h-3 w-3" />
                            AC
                          </span>
                        )}
                        {t.has_attached_bathroom && (
                          <span className="inline-flex items-center gap-0.5">
                            <Bath className="h-3 w-3" />
                            Bath
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Key Metrics */}
                <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-zinc-100 pt-4 sm:grid-cols-4 lg:grid-cols-5">
                  <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Monthly rent
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-bold text-zinc-950">
                      {paiseToInr(t.agreed_rent_paise)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Deposit paid
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-zinc-900">
                      {paiseToInr(t.security_deposit_paid_paise)}
                      <span className="text-[11px] font-normal text-zinc-500">
                        {" "}
                        / {paiseToInr(t.security_deposit_paise)}
                      </span>
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Check-in
                    </span>
                    <span className="mt-0.5 block text-sm font-semibold text-zinc-900">
                      {formatDate(t.check_in_date)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-zinc-50 px-3 py-2.5">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Billing day
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-zinc-900">
                      Day {t.billing_anchor_day}
                    </span>
                  </div>
                  <div className="col-span-2 rounded-xl bg-zinc-50 px-3 py-2.5 sm:col-span-1">
                    <span className="block text-[10px] font-medium uppercase tracking-wide text-zinc-500">
                      Token adjusted
                    </span>
                    <span className="mt-0.5 block tabular-nums text-sm font-semibold text-teal-800">
                      {t.token_adjusted_paise > 0
                        ? paiseToInr(t.token_adjusted_paise)
                        : "—"}
                    </span>
                  </div>
                </div>

                {/* Notice / Footer */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 text-xs">
                  <div className="flex flex-wrap items-center gap-3 text-zinc-500">
                    {t.status === "NOTICE_PERIOD" && t.expected_vacate_date && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 font-medium text-orange-800">
                        <CalendarClock className="h-3.5 w-3.5" />
                        Moving out {formatDate(t.expected_vacate_date)}
                      </span>
                    )}
                    {t.actual_vacate_date && (
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Vacated {formatDate(t.actual_vacate_date)}
                      </span>
                    )}
                    {t.last_billed_until && (
                      <span>Billed until {formatDate(t.last_billed_until)}</span>
                    )}
                  </div>

                  {t.status === "ACTIVE" && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setNoticeTarget(t);
                        setExpectedVacateDate("");
                        setNoticeError(null);
                      }}
                    >
                      <Calendar className="h-3.5 w-3.5" />
                      Raise notice
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Raise Notice Modal */}
      <Modal
        open={Boolean(noticeTarget)}
        onClose={() => setNoticeTarget(null)}
        title="Raise move-out notice"
        description={
          noticeTarget
            ? `${noticeTarget.property_name || "Property"} · Room ${
                noticeTarget.room_number ?? ""
              } · Bed ${noticeTarget.bed_code ?? ""}`
            : undefined
        }
        size="sm"
      >
        <form onSubmit={handleRaiseNotice} className="space-y-4">
          {noticeError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{noticeError}</span>
            </div>
          )}
          <Field
            label="Expected move-out date"
            hint="Your bed will be marked ON_NOTICE so future tenants can pre-book it."
            required
          >
            <Input
              type="date"
              value={expectedVacateDate}
              onChange={(e) => setExpectedVacateDate(e.target.value)}
              required
            />
          </Field>
          <div className="flex gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => setNoticeTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1"
              loading={raisingNotice}
            >
              Confirm notice
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
