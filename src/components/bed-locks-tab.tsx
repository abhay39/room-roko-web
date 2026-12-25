"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Ban,
  CalendarClock,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  UserCheck,
} from "lucide-react";
import { useToast } from "./toast-provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from "./ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDateTime,
  paiseToInr,
  rupeesToPaise,
  sharingLabel,
} from "@/lib/format";
import type { BedLockHistoryItem, BedLockStatus } from "@/lib/types";

const STATUS_FILTERS: Array<{ value: BedLockStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "INITIATED", label: "Awaiting approval" },
  { value: "ACTIVE_HOLD", label: "Active hold" },
  { value: "CONVERTED_TO_TENANCY", label: "Checked in" },
  { value: "WITHDRAWN_REFUND_PENDING", label: "Refund pending" },
  { value: "PAYMENT_FAILED", label: "Cancelled / failed" },
];

function lockStatusMeta(status: string): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (status) {
    case "INITIATED":
      return {
        label: "Awaiting offline payment",
        badgeClass: "bg-amber-50 text-amber-800 ring-amber-200",
        dotClass: "bg-amber-500",
      };
    case "ACTIVE_HOLD":
      return {
        label: "Active hold (approved)",
        badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        dotClass: "bg-emerald-500",
      };
    case "CONVERTED_TO_TENANCY":
      return {
        label: "Converted to tenancy",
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
        label: "Cancelled / failed",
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

export function BedLocksTab({
  propertyId,
  isOwnerOrAdmin,
  canApprove,
  canCheckIn,
  onChanged,
}: {
  propertyId: string;
  isOwnerOrAdmin: boolean;
  canApprove: boolean;
  canCheckIn: boolean;
  onChanged?: () => void;
}) {
  const toast = useToast();
  const [locks, setLocks] = useState<BedLockHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<BedLockStatus | "ALL">("ALL");

  const [busyId, setBusyId] = useState<string | null>(null);

  // Convert / check-in modal
  const [checkInTarget, setCheckInTarget] =
    useState<BedLockHistoryItem | null>(null);
  const [checkInDate, setCheckInDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [depositPaidRupees, setDepositPaidRupees] = useState("");
  const [tokenTarget, setTokenTarget] = useState<
    "FIRST_RENT" | "SECURITY_DEPOSIT"
  >("FIRST_RENT");
  const [offlineNote, setOfflineNote] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);

  // Cancel modal
  const [cancelTarget, setCancelTarget] = useState<BedLockHistoryItem | null>(
    null
  );
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const loadLocks = useCallback(
    async (filter: BedLockStatus | "ALL" = statusFilter) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getPropertyBedLocks(
          propertyId,
          filter === "ALL" ? undefined : filter
        );
        setLocks(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load bed locks for this property."
        );
      } finally {
        setLoading(false);
      }
    },
    [propertyId, statusFilter]
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadLocks(statusFilter);
    }, 0);
    return () => window.clearTimeout(id);
  }, [statusFilter, loadLocks]);

  const handleConfirmPayment = async (lock: BedLockHistoryItem) => {
    setBusyId(lock.id);
    try {
      await api.approveBedLock(lock.id, { convert_to_tenancy: false });
      toast.success(
        "Offline payment confirmed",
        `Bed ${lock.bed_code ?? ""} is now on ACTIVE_HOLD.`
      );
      await loadLocks(statusFilter);
      onChanged?.();
    } catch (err) {
      toast.error(
        "Could not approve lock",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleApproveAndCheckIn = async (e: FormEvent) => {
    e.preventDefault();
    if (!checkInTarget) return;
    setSubmittingCheckIn(true);
    setModalError(null);
    try {
      await api.approveBedLock(checkInTarget.id, {
        convert_to_tenancy: true,
        check_in_date: checkInDate,
        security_deposit_paid_paise: rupeesToPaise(depositPaidRupees || 0),
        token_adjusted_against: tokenTarget,
        offline_note: offlineNote.trim() || null,
      });
      toast.success(
        "Tenant checked in!",
        `Bed ${checkInTarget.bed_code ?? ""} is now OCCUPIED and tenancy is ACTIVE.`
      );
      setCheckInTarget(null);
      setOfflineNote("");
      setDepositPaidRupees("");
      await loadLocks(statusFilter);
      onChanged?.();
    } catch (err) {
      setModalError(
        err instanceof ApiError ? err.message : "Could not convert bed lock."
      );
    } finally {
      setSubmittingCheckIn(false);
    }
  };

  const handleOwnerCancel = async (e: FormEvent) => {
    e.preventDefault();
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.ownerCancelBedLock(cancelTarget.id, {
        reason: cancelReason.trim() || null,
      });
      toast.success(
        "Bed lock cancelled",
        "Bed released without penalizing tenant quota."
      );
      setCancelTarget(null);
      setCancelReason("");
      await loadLocks(statusFilter);
      onChanged?.();
    } catch (err) {
      toast.error(
        "Could not cancel lock",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Incoming Bed Locks & Offline Approvals
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Confirm offline token payments to move locks to{" "}
            <code className="font-mono text-[11px]">ACTIVE_HOLD</code>, or
            convert straight into an active tenancy in one click.
          </p>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => void loadLocks(statusFilter)}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.value;
          return (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-all",
                active
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
              )}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {error ? (
        <EmptyState
          icon={<Lock className="h-5 w-5 text-rose-500" />}
          title="Could not load bed locks"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => void loadLocks(statusFilter)}
            >
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-2xl" />
          ))}
        </div>
      ) : locks.length === 0 ? (
        <EmptyState
          icon={<Lock className="h-5 w-5" />}
          title="No bed locks found"
          description="When a tenant locks a bed on this property, it will appear here for offline payment approval and check-in."
        />
      ) : (
        <div className="space-y-3">
          {locks.map((lock) => {
            const meta = lockStatusMeta(lock.status);
            const isInitiated = lock.status === "INITIATED";
            const isActiveHold = lock.status === "ACTIVE_HOLD";
            const isLive = isInitiated || isActiveHold;

            return (
              <Card
                key={lock.id}
                className={cn(
                  "rounded-2xl p-5",
                  isInitiated && "border-amber-300 bg-amber-50/20",
                  isActiveHold && "border-emerald-200 bg-emerald-50/15"
                )}
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 space-y-2">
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
                      <span className="text-xs font-semibold text-zinc-900">
                        Floor {lock.floor_number ?? "—"} · Room{" "}
                        {lock.room_number ?? "—"} · Bed {lock.bed_code ?? "—"}
                        {lock.sharing_type
                          ? ` (${sharingLabel(lock.sharing_type)})`
                          : ""}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-700">
                      <span className="font-semibold text-zinc-950">
                        {lock.tenant_name || "Tenant"}
                      </span>
                      {lock.tenant_phone && (
                        <span className="inline-flex items-center gap-1 font-mono text-zinc-600">
                          <Phone className="h-3 w-3 text-zinc-400" />
                          {lock.tenant_phone}
                        </span>
                      )}
                      {lock.tenant_email && (
                        <span className="inline-flex items-center gap-1 text-zinc-600">
                          <Mail className="h-3 w-3 text-zinc-400" />
                          {lock.tenant_email}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500 tabular-nums">
                      <span>
                        Token{" "}
                        <strong className="text-teal-800">
                          {paiseToInr(lock.token_amount_paise)}
                        </strong>
                      </span>
                      <span>
                        Rent{" "}
                        <strong className="text-zinc-800">
                          {paiseToInr(lock.listed_rent_paise)}/mo
                        </strong>
                      </span>
                      <span>
                        Deposit{" "}
                        <strong className="text-zinc-800">
                          {paiseToInr(lock.listed_deposit_paise)}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3 text-zinc-400" />
                        {formatDateTime(lock.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {isInitiated && canApprove && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={busyId === lock.id}
                        onClick={() => void handleConfirmPayment(lock)}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        Confirm payment
                      </Button>
                    )}

                    {isLive && (canCheckIn || canApprove) && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setCheckInTarget(lock);
                          setModalError(null);
                          setDepositPaidRupees(
                            String(Math.round(lock.listed_deposit_paise / 100))
                          );
                          setCheckInDate(new Date().toISOString().slice(0, 10));
                        }}
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        {isInitiated ? "Approve & check in" : "Check in tenant"}
                      </Button>
                    )}

                    {isLive && isOwnerOrAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => {
                          setCancelTarget(lock);
                          setCancelReason("");
                        }}
                      >
                        <Ban className="h-3.5 w-3.5" />
                        Cancel
                      </Button>
                    )}

                    <Link
                      href={`/bookings/${lock.id}`}
                      className="inline-flex h-8.5 items-center rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Approve & Check-in Modal */}
      <Modal
        open={Boolean(checkInTarget)}
        onClose={() => setCheckInTarget(null)}
        title={
          checkInTarget?.status === "INITIATED"
            ? "Confirm offline payment & check in"
            : "Convert hold to active tenancy"
        }
        description={
          checkInTarget
            ? `${checkInTarget.tenant_name || "Tenant"} · Room ${
                checkInTarget.room_number ?? ""
              } · Bed ${checkInTarget.bed_code ?? ""}`
            : undefined
        }
      >
        {checkInTarget && (
          <form onSubmit={handleApproveAndCheckIn} className="space-y-4">
            {modalError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="rounded-xl border border-zinc-200 bg-zinc-50/80 p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Token received (offline)</span>
                <span className="tabular-nums font-bold text-teal-800">
                  {paiseToInr(checkInTarget.token_amount_paise)}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-zinc-500">Agreed rent snapshot</span>
                <span className="tabular-nums font-semibold text-zinc-900">
                  {paiseToInr(checkInTarget.listed_rent_paise)}/mo
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-zinc-500">Security deposit</span>
                <span className="tabular-nums font-semibold text-zinc-900">
                  {paiseToInr(checkInTarget.listed_deposit_paise)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Check-in date" required>
                <Input
                  type="date"
                  value={checkInDate}
                  onChange={(e) => setCheckInDate(e.target.value)}
                  required
                />
              </Field>
              <Field label="Deposit paid now (₹)">
                <Input
                  type="number"
                  min={0}
                  value={depositPaidRupees}
                  onChange={(e) => setDepositPaidRupees(e.target.value)}
                />
              </Field>
            </div>

            <Field label="Adjust token against">
              <Select
                value={tokenTarget}
                onChange={(e) =>
                  setTokenTarget(
                    e.target.value as "FIRST_RENT" | "SECURITY_DEPOSIT"
                  )
                }
              >
                <option value="FIRST_RENT">First month&apos;s rent</option>
                <option value="SECURITY_DEPOSIT">Security deposit</option>
              </Select>
            </Field>

            <Field label="Offline payment note (optional)">
              <Input
                placeholder="e.g. UPI ref #123456 or cash received"
                value={offlineNote}
                onChange={(e) => setOfflineNote(e.target.value)}
              />
            </Field>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setCheckInTarget(null)}
              >
                Cancel
              </Button>
              <Button type="submit" loading={submittingCheckIn}>
                <UserCheck className="h-3.5 w-3.5" />
                Confirm & create tenancy
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Owner Cancel Modal */}
      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel tenant's bed lock?"
        description="This releases the bed immediately and does NOT consume the tenant's monthly free withdrawal quota."
        size="sm"
      >
        <form onSubmit={handleOwnerCancel} className="space-y-4">
          <Field label="Reason (optional)">
            <Textarea
              placeholder="e.g. Tenant didn't confirm visit"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              className="min-h-[72px]"
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCancelTarget(null)}
            >
              Keep lock
            </Button>
            <Button type="submit" variant="danger" loading={cancelling}>
              Cancel lock
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
