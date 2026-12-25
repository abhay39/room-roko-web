"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  UserPlus,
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
} from "./ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  paiseToInr,
  paiseToRupeesInput,
  rupeesToPaise,
  sharingLabel,
} from "@/lib/format";
import type {
  PropertyFloorDetail,
  Tenancy,
  TenancySource,
  TenancyStatus,
  TokenAdjustedAgainst,
} from "@/lib/types";

const STATUS_FILTERS: Array<{ value: TenancyStatus | "ALL"; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "ACTIVE", label: "Active" },
  { value: "NOTICE_PERIOD", label: "On notice" },
  { value: "SETTLEMENT_PENDING", label: "Settlement" },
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
        label: "Active",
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

export function TenanciesTab({
  propertyId,
  floors,
  isOwnerOrAdmin,
  canAddTenant,
  canMarkVacate,
}: {
  propertyId: string;
  floors: PropertyFloorDetail[];
  isOwnerOrAdmin: boolean;
  canAddTenant: boolean;
  canMarkVacate: boolean;
}) {
  const toast = useToast();
  const [tenancies, setTenancies] = useState<Tenancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<TenancyStatus | "ALL">("ALL");

  // Check-in modal
  const [createOpen, setCreateOpen] = useState(false);
  const [source, setSource] = useState<TenancySource>("OWNER_DIRECT");
  const [selectedBedId, setSelectedBedId] = useState("");
  const [tenantUserId, setTenantUserId] = useState("");
  const [bedLockId, setBedLockId] = useState("");
  const [checkInDate, setCheckInDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [agreedRentRupees, setAgreedRentRupees] = useState("");
  const [depositRupees, setDepositRupees] = useState("");
  const [depositPaidRupees, setDepositPaidRupees] = useState("");
  const [tokenTarget, setTokenTarget] =
    useState<TokenAdjustedAgainst>("FIRST_RENT");
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Action modals
  const [noticeTarget, setNoticeTarget] = useState<Tenancy | null>(null);
  const [expectedVacateDate, setExpectedVacateDate] = useState("");
  const [vacateTarget, setVacateTarget] = useState<Tenancy | null>(null);
  const [actualVacateDate, setActualVacateDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [closeTarget, setCloseTarget] = useState<Tenancy | null>(null);
  const [settlementInvoiceId, setSettlementInvoiceId] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const bedOptions = useMemo(() => {
    const list: Array<{
      id: string;
      label: string;
      status: string;
      rentPaise: number;
      depositPaise: number;
    }> = [];
    for (const floor of floors) {
      for (const room of floor.rooms) {
        for (const bed of room.beds) {
          if (source !== "PLATFORM_LOCK" && bed.status !== "AVAILABLE") continue;
          list.push({
            id: bed.id,
            label: `Floor ${floor.floor_number} · Room ${room.room_number} (${sharingLabel(
              room.sharing_type
            )}) · Bed ${bed.bed_code} [${bed.status}]`,
            status: bed.status,
            rentPaise: bed.rent_override_paise ?? room.base_rent_paisa,
            depositPaise: room.security_deposit_paisa ?? 0,
          });
        }
      }
    }
    return list;
  }, [floors, source]);

  const loadTenancies = useCallback(
    async (filter: TenancyStatus | "ALL" = statusFilter) => {
      setLoading(true);
      setError(null);
      try {
        const data = await api.getPropertyTenancies(
          propertyId,
          filter === "ALL" ? undefined : filter
        );
        setTenancies(data);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not load tenancies."
        );
      } finally {
        setLoading(false);
      }
    },
    [propertyId, statusFilter]
  );

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadTenancies(statusFilter);
    }, 0);
    return () => window.clearTimeout(id);
  }, [statusFilter, loadTenancies]);

  const handleSelectBed = (bedId: string) => {
    setSelectedBedId(bedId);
    const match = bedOptions.find((b) => b.id === bedId);
    if (match) {
      setAgreedRentRupees(paiseToRupeesInput(match.rentPaise));
      setDepositRupees(paiseToRupeesInput(match.depositPaise));
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!selectedBedId) {
      setCreateError("Please select a bed.");
      return;
    }
    if (source === "PLATFORM_LOCK" && !bedLockId.trim()) {
      setCreateError("Bed Lock UUID is required to convert a lock.");
      return;
    }
    if (source !== "PLATFORM_LOCK" && !tenantUserId.trim()) {
      setCreateError("Tenant User UUID is required for direct check-in.");
      return;
    }

    setCreating(true);
    try {
      await api.createTenancy({
        bed_id: selectedBedId,
        source,
        tenant_user_id: tenantUserId.trim() || null,
        bed_lock_id: source === "PLATFORM_LOCK" ? bedLockId.trim() : null,
        check_in_date: checkInDate,
        agreed_rent_paise: agreedRentRupees
          ? rupeesToPaise(agreedRentRupees)
          : null,
        security_deposit_paise: depositRupees
          ? rupeesToPaise(depositRupees)
          : null,
        security_deposit_paid_paise: rupeesToPaise(depositPaidRupees || 0),
        token_adjusted_against:
          source === "PLATFORM_LOCK" ? tokenTarget : null,
      });
      toast.success("Tenant checked in", "Bed is now marked OCCUPIED.");
      setCreateOpen(false);
      setTenantUserId("");
      setBedLockId("");
      setSelectedBedId("");
      await loadTenancies(statusFilter);
    } catch (err) {
      setCreateError(
        err instanceof ApiError ? err.message : "Check-in failed."
      );
    } finally {
      setCreating(false);
    }
  };

  const handleRaiseNotice = async (e: FormEvent) => {
    e.preventDefault();
    if (!noticeTarget || !expectedVacateDate) return;
    setActionLoading(true);
    try {
      await api.raiseNotice(noticeTarget.id, {
        expected_vacate_date: expectedVacateDate,
      });
      toast.success("Notice raised", "Bed is now ON_NOTICE.");
      setNoticeTarget(null);
      await loadTenancies(statusFilter);
    } catch (err) {
      toast.error(
        "Could not raise notice",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleWithdrawNotice = async (t: Tenancy) => {
    setActionLoading(true);
    try {
      await api.withdrawNotice(t.id);
      toast.success("Notice withdrawn", "Tenancy is ACTIVE again.");
      await loadTenancies(statusFilter);
    } catch (err) {
      toast.error(
        "Could not withdraw notice",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleVacate = async (e: FormEvent) => {
    e.preventDefault();
    if (!vacateTarget) return;
    setActionLoading(true);
    try {
      await api.vacateTenancy(vacateTarget.id, {
        actual_vacate_date: actualVacateDate || null,
      });
      toast.success("Tenancy vacated", "Bed freed & awaiting settlement.");
      setVacateTarget(null);
      await loadTenancies(statusFilter);
    } catch (err) {
      toast.error(
        "Could not mark vacated",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setActionLoading(false);
    }
  };

  const handleClose = async (e: FormEvent) => {
    e.preventDefault();
    if (!closeTarget) return;
    setActionLoading(true);
    try {
      await api.closeTenancy(closeTarget.id, {
        settlement_invoice_id: settlementInvoiceId.trim() || null,
      });
      toast.success("Tenancy closed", "Final settlement recorded.");
      setCloseTarget(null);
      setSettlementInvoiceId("");
      await loadTenancies(statusFilter);
    } catch (err) {
      toast.error(
        "Could not close tenancy",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Tenancies & Check-ins
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Manage active tenants, convert bed locks, handle notices, vacates,
            and final settlements.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void loadTenancies(statusFilter)}
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
          {canAddTenant && (
            <Button
              size="sm"
              onClick={() => {
                setCreateError(null);
                setSelectedBedId("");
                setCreateOpen(true);
              }}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Check in tenant
            </Button>
          )}
        </div>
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
          icon={<Home className="h-5 w-5 text-rose-500" />}
          title="Could not load tenancies"
          description={error}
          action={
            <Button
              variant="secondary"
              onClick={() => void loadTenancies(statusFilter)}
            >
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : tenancies.length === 0 ? (
        <EmptyState
          icon={<Home className="h-5 w-5" />}
          title="No tenancies yet"
          description="Check in a walk-in tenant or convert an ACTIVE_HOLD bed lock to start tracking their stay."
          action={
            canAddTenant && (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Check in first tenant
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {tenancies.map((t) => {
            const meta = tenancyStatusMeta(t.status);
            return (
              <Card key={t.id} className="rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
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
                        {t.source.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-xs font-semibold text-zinc-900">
                        Floor {t.floor_number ?? "—"} · Room{" "}
                        {t.room_number ?? "—"} · Bed {t.bed_code ?? "—"}
                      </span>
                    </div>

                    <p className="text-sm font-semibold text-zinc-950">
                      {t.tenant_name || "Tenant"}
                      {t.tenant_phone && (
                        <span className="ml-2 font-mono text-xs font-normal text-zinc-500">
                          {t.tenant_phone}
                        </span>
                      )}
                    </p>

                    <p className="text-xs text-zinc-500 tabular-nums">
                      Rent{" "}
                      <strong className="text-zinc-800">
                        {paiseToInr(t.agreed_rent_paise)}/mo
                      </strong>{" "}
                      · Deposit{" "}
                      <strong className="text-zinc-800">
                        {paiseToInr(t.security_deposit_paid_paise)} /{" "}
                        {paiseToInr(t.security_deposit_paise)}
                      </strong>{" "}
                      · Check-in {formatDate(t.check_in_date)}
                      {t.expected_vacate_date && (
                        <> · Move-out {formatDate(t.expected_vacate_date)}</>
                      )}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {t.status === "ACTIVE" && isOwnerOrAdmin && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setNoticeTarget(t);
                          setExpectedVacateDate("");
                        }}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                        Raise notice
                      </Button>
                    )}

                    {t.status === "NOTICE_PERIOD" && isOwnerOrAdmin && (
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={actionLoading}
                        onClick={() => void handleWithdrawNotice(t)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Withdraw notice
                      </Button>
                    )}

                    {(t.status === "ACTIVE" || t.status === "NOTICE_PERIOD") &&
                      canMarkVacate && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setVacateTarget(t);
                            setActualVacateDate(
                              new Date().toISOString().slice(0, 10)
                            );
                          }}
                        >
                          <LogOut className="h-3.5 w-3.5" />
                          Vacate
                        </Button>
                      )}

                    {t.status === "SETTLEMENT_PENDING" && isOwnerOrAdmin && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setCloseTarget(t);
                          setSettlementInvoiceId("");
                        }}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Finalize & close
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Check-in Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Check in tenant"
        description="Assign an available bed or convert an ACTIVE_HOLD bed lock."
        size="lg"
      >
        <form onSubmit={handleCreate} className="space-y-4">
          {createError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{createError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Source" required>
              <Select
                value={source}
                onChange={(e) => {
                  setSource(e.target.value as TenancySource);
                  setSelectedBedId("");
                }}
              >
                <option value="OWNER_DIRECT">Owner direct (walk-in)</option>
                <option value="PLATFORM_ASSISTED">Platform assisted</option>
                <option value="PLATFORM_LOCK">Convert bed lock</option>
              </Select>
            </Field>
            <Field label="Check-in date" required>
              <Input
                type="date"
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                required
              />
            </Field>
          </div>

          <Field label="Select bed" required>
            <Select
              value={selectedBedId}
              onChange={(e) => handleSelectBed(e.target.value)}
              required
            >
              <option value="">Choose a bed...</option>
              {bedOptions.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </Select>
          </Field>

          {source === "PLATFORM_LOCK" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Bed Lock UUID" required>
                <Input
                  className="font-mono text-xs"
                  placeholder="00000000-0000-0000-0000-000000000000"
                  value={bedLockId}
                  onChange={(e) => setBedLockId(e.target.value)}
                  required
                />
              </Field>
              <Field label="Adjust token against">
                <Select
                  value={tokenTarget}
                  onChange={(e) =>
                    setTokenTarget(e.target.value as TokenAdjustedAgainst)
                  }
                >
                  <option value="FIRST_RENT">First rent</option>
                  <option value="SECURITY_DEPOSIT">Security deposit</option>
                </Select>
              </Field>
            </div>
          ) : (
            <Field
              label="Tenant User UUID"
              hint="Copy from the tenant's Profile page"
              required
            >
              <Input
                className="font-mono text-xs"
                placeholder="00000000-0000-0000-0000-000000000000"
                value={tenantUserId}
                onChange={(e) => setTenantUserId(e.target.value)}
                required
              />
            </Field>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Agreed rent (₹/mo)">
              <Input
                type="number"
                min={0}
                value={agreedRentRupees}
                onChange={(e) => setAgreedRentRupees(e.target.value)}
              />
            </Field>
            <Field label="Security deposit (₹)">
              <Input
                type="number"
                min={0}
                value={depositRupees}
                onChange={(e) => setDepositRupees(e.target.value)}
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

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={creating}>
              Confirm check-in
            </Button>
          </div>
        </form>
      </Modal>

      {/* Notice Modal */}
      <Modal
        open={Boolean(noticeTarget)}
        onClose={() => setNoticeTarget(null)}
        title="Raise notice"
        size="sm"
      >
        <form onSubmit={handleRaiseNotice} className="space-y-4">
          <Field label="Expected vacate date" required>
            <Input
              type="date"
              value={expectedVacateDate}
              onChange={(e) => setExpectedVacateDate(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setNoticeTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={actionLoading}>
              Raise notice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Vacate Modal */}
      <Modal
        open={Boolean(vacateTarget)}
        onClose={() => setVacateTarget(null)}
        title="Mark tenant vacated"
        description="Frees the bed immediately and moves tenancy to SETTLEMENT_PENDING."
        size="sm"
      >
        <form onSubmit={handleVacate} className="space-y-4">
          <Field label="Actual vacate date" required>
            <Input
              type="date"
              value={actualVacateDate}
              onChange={(e) => setActualVacateDate(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setVacateTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={actionLoading}>
              Confirm vacate
            </Button>
          </div>
        </form>
      </Modal>

      {/* Close Modal */}
      <Modal
        open={Boolean(closeTarget)}
        onClose={() => setCloseTarget(null)}
        title="Finalize & close tenancy"
        description="Marks settlement complete and closes this tenancy record."
        size="sm"
      >
        <form onSubmit={handleClose} className="space-y-4">
          <Field label="Settlement invoice UUID (optional)">
            <Input
              className="font-mono text-xs"
              placeholder="Optional once invoices module is live"
              value={settlementInvoiceId}
              onChange={(e) => setSettlementInvoiceId(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setCloseTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={actionLoading}>
              Close tenancy
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
