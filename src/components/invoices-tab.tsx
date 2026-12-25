"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Ban,
  Calculator,
  CheckCircle2,
  Eye,
  FileText,
  Gauge,
  IndianRupee,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Wallet,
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
  ToggleSwitch,
} from "./ui";
import { api, ApiError } from "@/lib/api";
import {
  cn,
  formatDate,
  paiseToInr,
  rupeesToPaise,
} from "@/lib/format";
import type {
  BillingRunResponse,
  Invoice,
  MeterReading,
  MeterReadingType,
  OfflinePaymentMode,
  PropertyFloorDetail,
  SettlementPreviewResponse,
  Tenancy,
} from "@/lib/types";

function invoiceStatusClass(status: string): string {
  switch (status) {
    case "PAID":
    case "SETTLED_REFUNDED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";
    case "PARTIALLY_PAID":
      return "bg-amber-50 text-amber-800 ring-amber-200";
    case "OVERDUE":
    case "VOID":
      return "bg-rose-50 text-rose-700 ring-rose-200";
    case "SETTLED_REFUND_DUE":
      return "bg-sky-50 text-sky-700 ring-sky-200";
    default:
      return "bg-teal-50 text-teal-800 ring-teal-200";
  }
}

const STATUS_FILTERS = [
  "ALL",
  "ISSUED",
  "PARTIALLY_PAID",
  "PAID",
  "OVERDUE",
  "SETTLED_REFUND_DUE",
  "VOID",
] as const;

export function InvoicesTab({
  propertyId,
  floors,
  isOwnerOrAdmin,
  canRecordOfflinePayment,
  canRecordMeterReading,
}: {
  propertyId: string;
  floors: PropertyFloorDetail[];
  isOwnerOrAdmin: boolean;
  canRecordOfflinePayment: boolean;
  canRecordMeterReading: boolean;
}) {
  const toast = useToast();
  const canViewInvoices = isOwnerOrAdmin || canRecordOfflinePayment;

  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [readings, setReadings] = useState<MeterReading[]>([]);
  const [tenancies, setTenancies] = useState<Tenancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Run Billing Modal
  const [runOpen, setRunOpen] = useState(false);
  const [runPeriodDate, setRunPeriodDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [runSendEmail, setRunSendEmail] = useState(true);
  const [runIncludeLate, setRunIncludeLate] = useState(true);
  const [runPreview, setRunPreview] = useState<BillingRunResponse | null>(null);
  const [runningBilling, setRunningBilling] = useState(false);

  // Meter Reading Modal
  const [meterOpen, setMeterOpen] = useState(false);
  const [meterRoomId, setMeterRoomId] = useState("");
  const [meterDate, setMeterDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [meterValue, setMeterValue] = useState("");
  const [meterType, setMeterType] = useState<MeterReadingType>("PERIODIC");
  const [meterNotes, setMeterNotes] = useState("");
  const [savingMeter, setSavingMeter] = useState(false);

  // Custom Invoice Modal
  const [customOpen, setCustomOpen] = useState(false);
  const [customTenancyId, setCustomTenancyId] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [customType, setCustomType] = useState("OTHER");
  const [customAmountRupees, setCustomAmountRupees] = useState("");
  const [customNotes, setCustomNotes] = useState("");
  const [customSendEmail, setCustomSendEmail] = useState(true);
  const [savingCustom, setSavingCustom] = useState(false);

  // Email Preview Modal
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewHtml, setPreviewHtml] = useState<string>("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState<string | null>(null);

  // Email Modal (custom recipient)
  const [emailModalInvoice, setEmailModalInvoice] = useState<Invoice | null>(
    null
  );
  const [emailRecipient, setEmailRecipient] = useState("");

  // Offline Payment Modal
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmountRupees, setPayAmountRupees] = useState("");
  const [payMode, setPayMode] = useState<OfflinePaymentMode>("UPI");
  const [payRef, setPayRef] = useState("");
  const [payDate, setPayDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [payNote, setPayNote] = useState("");
  const [paySendEmail, setPaySendEmail] = useState(true);
  const [savingPay, setSavingPay] = useState(false);

  // Void Modal
  const [voidInv, setVoidInv] = useState<Invoice | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);

  // Settlement Modal
  const [settleTenancy, setSettleTenancy] = useState<Tenancy | null>(null);
  const [settleDate, setSettleDate] = useState("");
  const [settleElecRupees, setSettleElecRupees] = useState("0");
  const [settleDamageDesc, setSettleDamageDesc] = useState("");
  const [settleDamageRupees, setSettleDamageRupees] = useState("");
  const [settlePreview, setSettlePreview] =
    useState<SettlementPreviewResponse | null>(null);
  const [settleLoading, setSettleLoading] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  // Mark Refunded Modal
  const [refundInv, setRefundInv] = useState<Invoice | null>(null);
  const [refundMode, setRefundMode] = useState<OfflinePaymentMode>("UPI");
  const [refundRef, setRefundRef] = useState("");
  const [refundNotes, setRefundNotes] = useState("");
  const [savingRefund, setSavingRefund] = useState(false);

  const allRooms = useMemo(
    () =>
      floors.flatMap((f) =>
        f.rooms.map((r) => ({ ...r, floorNumber: f.floor_number }))
      ),
    [floors]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [invData, meterData, tenData] = await Promise.all([
        canViewInvoices
          ? api
              .listPropertyInvoices(
                propertyId,
                statusFilter === "ALL" ? undefined : { status: statusFilter }
              )
              .catch(() => [] as Invoice[])
          : Promise.resolve([] as Invoice[]),
        api.listMeterReadings(propertyId).catch(() => [] as MeterReading[]),
        api.getPropertyTenancies(propertyId).catch(() => [] as Tenancy[]),
      ]);
      setInvoices(invData);
      setReadings(meterData);
      setTenancies(tenData);
    } finally {
      setLoading(false);
    }
  }, [propertyId, statusFilter, canViewInvoices]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadData]);

  const kpis = useMemo(() => {
    let billed = 0;
    let collected = 0;
    let pending = 0;
    let refundDue = 0;
    for (const inv of invoices) {
      if (inv.status === "VOID") continue;
      if (inv.total_paise >= 0) {
        billed += inv.total_paise;
        collected += inv.amount_paid_paise;
        pending += inv.balance_due_paise;
      } else if (inv.status === "SETTLED_REFUND_DUE") {
        refundDue += Math.abs(inv.total_paise);
      }
    }
    return { billed, collected, pending, refundDue };
  }, [invoices]);

  const pendingSettlements = useMemo(
    () =>
      tenancies.filter(
        (t) => t.status === "SETTLEMENT_PENDING" && !t.settlement_invoice_id
      ),
    [tenancies]
  );

  const openPreview = async (inv: Invoice) => {
    setPreviewInvoice(inv);
    setPreviewHtml("");
    setPreviewLoading(true);
    try {
      const html = await api.getInvoiceEmailPreviewHtml(inv.id);
      setPreviewHtml(html);
    } catch (err) {
      toast.error(
        "Could not load preview",
        err instanceof ApiError ? err.message : undefined
      );
      setPreviewInvoice(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handlePrintPreview = () => {
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) {
      toast.error("Popup blocked", "Allow popups to print or save as PDF.");
      return;
    }
    win.document.write(previewHtml);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  const handleSendEmail = async (inv: Invoice, customTo?: string) => {
    setSendingEmailId(inv.id);
    try {
      const res = await api.sendInvoiceEmail(inv.id, customTo);
      if (res.delivery_status === "sent") {
        toast.success(`Invoice emailed to ${res.recipient}`);
      } else if (res.delivery_status === "saved_local") {
        toast.success(
          `Invoice email saved locally`,
          `SMTP not configured yet. File saved for ${res.recipient}.`
        );
      } else {
        toast.error("Email failed", res.error || "Check SMTP settings.");
      }
      setEmailModalInvoice(null);
      await loadData();
    } catch (err) {
      toast.error(
        "Could not send email",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSendingEmailId(null);
    }
  };

  const handleRunBilling = async (dryRun: boolean) => {
    setRunningBilling(true);
    try {
      const res = await api.runBilling(propertyId, {
        period_start: runPeriodDate || undefined,
        dry_run: dryRun,
        send_email: dryRun ? false : runSendEmail,
        include_late_fees: runIncludeLate,
      });
      setRunPreview(res);
      if (!dryRun) {
        toast.success(
          `Generated ${res.generated} invoice(s)`,
          res.emailed > 0
            ? `${res.emailed} email(s) dispatched.`
            : `${res.skipped} skipped (already billed).`
        );
        await loadData();
      }
    } catch (err) {
      toast.error(
        "Billing run failed",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setRunningBilling(false);
    }
  };

  const handleSaveMeter = async (e: FormEvent) => {
    e.preventDefault();
    if (!meterRoomId) {
      toast.error("Select a room");
      return;
    }
    setSavingMeter(true);
    try {
      await api.createMeterReading(propertyId, {
        room_id: meterRoomId,
        reading_date: meterDate,
        reading_value: Number(meterValue),
        reading_type: meterType,
        notes: meterNotes.trim() || null,
      });
      toast.success("Meter reading recorded");
      setMeterOpen(false);
      setMeterValue("");
      setMeterNotes("");
      await loadData();
    } catch (err) {
      toast.error(
        "Could not save reading",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingMeter(false);
    }
  };

  const handleCreateCustom = async (e: FormEvent) => {
    e.preventDefault();
    if (!customTenancyId || !customDesc.trim() || !customAmountRupees.trim()) {
      return;
    }
    const amtNum = Number(customAmountRupees);
    if (!Number.isFinite(amtNum) || amtNum === 0) {
      toast.error("Enter a non-zero amount");
      return;
    }
    const amtPaise = Math.round(amtNum * 100);
    setSavingCustom(true);
    try {
      await api.createCustomInvoice(customTenancyId, {
        invoice_type: "ADHOC",
        notes: customNotes.trim() || null,
        send_email: customSendEmail,
        line_items: [
          {
            item_type: customType,
            description: customDesc.trim(),
            amount_paise: amtPaise,
          },
        ],
      });
      toast.success(
        customSendEmail ? "Invoice created & emailed" : "Invoice created"
      );
      setCustomOpen(false);
      setCustomDesc("");
      setCustomAmountRupees("");
      setCustomNotes("");
      await loadData();
    } catch (err) {
      toast.error(
        "Could not create invoice",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingCustom(false);
    }
  };

  const handleRecordPayment = async (e: FormEvent) => {
    e.preventDefault();
    if (!payInvoice) return;
    const paise = rupeesToPaise(payAmountRupees);
    if (paise <= 0) {
      toast.error("Enter a valid payment amount");
      return;
    }
    setSavingPay(true);
    try {
      await api.recordOfflinePayment(payInvoice.id, {
        amount_paise: paise,
        mode: payMode,
        reference: payRef.trim() || null,
        paid_on: payDate || null,
        note: payNote.trim() || null,
        send_receipt_email: paySendEmail,
      });
      toast.success("Offline payment recorded");
      setPayInvoice(null);
      setPayRef("");
      setPayNote("");
      await loadData();
    } catch (err) {
      toast.error(
        "Could not record payment",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingPay(false);
    }
  };

  const handleVoid = async (e: FormEvent) => {
    e.preventDefault();
    if (!voidInv) return;
    setVoiding(true);
    try {
      await api.voidInvoice(voidInv.id, voidReason.trim());
      toast.success(`Invoice ${voidInv.invoice_number} voided`);
      setVoidInv(null);
      setVoidReason("");
      await loadData();
    } catch (err) {
      toast.error(
        "Could not void invoice",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setVoiding(false);
    }
  };

  const runSettlementPreview = async (tenancy: Tenancy) => {
    setSettleLoading(true);
    try {
      const damages =
        settleDamageDesc.trim() && Number(settleDamageRupees) > 0
          ? [
              {
                description: settleDamageDesc.trim(),
                amount_paise: rupeesToPaise(settleDamageRupees),
              },
            ]
          : [];
      const res = await api.previewSettlement(tenancy.id, {
        actual_vacate_date: settleDate || tenancy.actual_vacate_date || null,
        electricity_paise: rupeesToPaise(settleElecRupees || "0"),
        damages,
      });
      setSettlePreview(res);
    } catch (err) {
      toast.error(
        "Could not preview settlement",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSettleLoading(false);
    }
  };

  const handleFinalizeSettlement = async () => {
    if (!settleTenancy) return;
    setFinalizing(true);
    try {
      const damages =
        settleDamageDesc.trim() && Number(settleDamageRupees) > 0
          ? [
              {
                description: settleDamageDesc.trim(),
                amount_paise: rupeesToPaise(settleDamageRupees),
              },
            ]
          : [];
      await api.finalizeSettlement(settleTenancy.id, {
        actual_vacate_date:
          settleDate || settleTenancy.actual_vacate_date || null,
        electricity_paise: rupeesToPaise(settleElecRupees || "0"),
        damages,
        send_email: true,
      });
      toast.success("Final settlement issued & emailed");
      setSettleTenancy(null);
      setSettlePreview(null);
      await loadData();
    } catch (err) {
      toast.error(
        "Could not finalize settlement",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setFinalizing(false);
    }
  };

  const handleMarkRefunded = async (e: FormEvent) => {
    e.preventDefault();
    if (!refundInv) return;
    setSavingRefund(true);
    try {
      await api.markSettlementRefunded(refundInv.tenancy_id, {
        mode: refundMode,
        reference: refundRef.trim(),
        notes: refundNotes.trim() || null,
        send_email: true,
      });
      toast.success("Deposit refund marked complete & tenancy closed");
      setRefundInv(null);
      setRefundRef("");
      setRefundNotes("");
      await loadData();
    } catch (err) {
      toast.error(
        "Could not mark refunded",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSavingRefund(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      {canViewInvoices && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Card className="p-4">
            <p className="text-xs font-medium text-zinc-500">Total billed</p>
            <p className="mt-1 tabular-nums text-xl font-bold text-zinc-950">
              {paiseToInr(kpis.billed)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-zinc-500">Collected offline</p>
            <p className="mt-1 tabular-nums text-xl font-bold text-emerald-700">
              {paiseToInr(kpis.collected)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-zinc-500">Pending balance</p>
            <p className="mt-1 tabular-nums text-xl font-bold text-teal-800">
              {paiseToInr(kpis.pending)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium text-zinc-500">Refunds due</p>
            <p className="mt-1 tabular-nums text-xl font-bold text-sky-700">
              {paiseToInr(kpis.refundDue)}
            </p>
          </Card>
        </div>
      )}

      {/* Action Bar */}
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          {isOwnerOrAdmin && (
            <>
              <Button
                size="sm"
                onClick={() => {
                  setRunPreview(null);
                  setRunOpen(true);
                }}
              >
                <Calculator className="h-3.5 w-3.5" />
                Generate Monthly Invoices
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setCustomTenancyId(tenancies[0]?.id || "");
                  setCustomOpen(true);
                }}
                disabled={tenancies.length === 0}
              >
                <Plus className="h-3.5 w-3.5" />
                Custom Invoice
              </Button>
            </>
          )}
          {canRecordMeterReading && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setMeterRoomId(allRooms[0]?.id || "");
                setMeterOpen(true);
              }}
              disabled={allRooms.length === 0}
            >
              <Gauge className="h-3.5 w-3.5" />
              Record Meter Reading
            </Button>
          )}
        </div>

        <Button
          size="sm"
          variant="ghost"
          onClick={() => void loadData()}
          title="Refresh billing data"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </Card>

      {/* Pending Final Settlements Banner */}
      {isOwnerOrAdmin && pendingSettlements.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-amber-950">
                {pendingSettlements.length} vacated{" "}
                {pendingSettlements.length === 1 ? "stay" : "stays"} awaiting
                final settlement
              </p>
              <p className="text-xs text-amber-800">
                Review prorated rent, electricity, damages & deposit credit and
                email the statement.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {pendingSettlements.map((t) => (
                <Button
                  key={t.id}
                  size="sm"
                  variant="secondary"
                  className="border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                  onClick={() => {
                    setSettleTenancy(t);
                    setSettleDate(t.actual_vacate_date || "");
                    setSettleElecRupees("0");
                    setSettleDamageDesc("");
                    setSettleDamageRupees("");
                    setSettlePreview(null);
                  }}
                >
                  Settle · {t.tenant_name || `Room ${t.room_number}`}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Invoices List */}
      {canViewInvoices && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-teal-700" />
              <h2 className="text-sm font-semibold text-zinc-950">Invoices</h2>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_FILTERS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors",
                    statusFilter === st
                      ? "bg-zinc-950 text-white"
                      : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70"
                  )}
                >
                  {st === "ALL" ? "All" : st.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="mt-4 space-y-2.5">
              <Skeleton className="h-16" />
              <Skeleton className="h-16" />
            </div>
          ) : invoices.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="No invoices yet"
              description="Click 'Generate Monthly Invoices' to bill active tenancies and send clean email statements."
            />
          ) : (
            <div className="mt-4 divide-y divide-zinc-100">
              {invoices.map((inv) => {
                const isRefund = inv.total_paise < 0;
                const canPay =
                  canRecordOfflinePayment &&
                  inv.total_paise > 0 &&
                  inv.balance_due_paise > 0 &&
                  inv.status !== "VOID";
                return (
                  <div
                    key={inv.id}
                    className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-zinc-950">
                          {inv.invoice_number}
                        </span>
                        <Badge className={invoiceStatusClass(inv.status)}>
                          {inv.status.replace(/_/g, " ")}
                        </Badge>
                        <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600">
                          {inv.invoice_type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-700">
                        <strong>{inv.tenant_name || "Resident"}</strong>
                        {inv.room_number !== null &&
                          ` · Room ${inv.room_number}${inv.bed_code ? ` · Bed ${inv.bed_code}` : ""}`}
                        <span className="text-zinc-400">
                          {" "}
                          · {formatDate(inv.period_start)} –{" "}
                          {formatDate(inv.period_end)}
                        </span>
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Due {formatDate(inv.due_date)}
                        {inv.emailed_at && (
                          <span className="ml-2 inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" />
                            Emailed {inv.email_count}× ({inv.emailed_to})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 sm:shrink-0 sm:justify-end">
                      <div className="sm:text-right">
                        <p
                          className={cn(
                            "tabular-nums text-sm font-bold",
                            isRefund ? "text-sky-700" : "text-zinc-950"
                          )}
                        >
                          {isRefund
                            ? `Refund ${paiseToInr(Math.abs(inv.total_paise))}`
                            : paiseToInr(inv.total_paise)}
                        </p>
                        {!isRefund && inv.amount_paid_paise > 0 && (
                          <p className="tabular-nums text-[11px] text-emerald-700">
                            Paid {paiseToInr(inv.amount_paid_paise)}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Preview HTML invoice"
                          onClick={() => void openPreview(inv)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Button>
                        {isOwnerOrAdmin && (
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={sendingEmailId === inv.id}
                            onClick={() => {
                              setEmailModalInvoice(inv);
                              setEmailRecipient(inv.tenant_email || "");
                            }}
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Email
                          </Button>
                        )}
                        {canPay && (
                          <Button
                            size="sm"
                            onClick={() => {
                              setPayInvoice(inv);
                              setPayAmountRupees(
                                String(Math.round(inv.balance_due_paise / 100))
                              );
                            }}
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Record Pay
                          </Button>
                        )}
                        {isOwnerOrAdmin &&
                          inv.status === "SETTLED_REFUND_DUE" && (
                            <Button
                              size="sm"
                              onClick={() => setRefundInv(inv)}
                            >
                              <IndianRupee className="h-3.5 w-3.5" />
                              Mark Refunded
                            </Button>
                          )}
                        {isOwnerOrAdmin &&
                          inv.amount_paid_paise === 0 &&
                          inv.status !== "VOID" && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-rose-600 hover:bg-rose-50"
                              title="Void invoice"
                              onClick={() => setVoidInv(inv)}
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </Button>
                          )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* Meter Readings History */}
      <Card className="p-5">
        <div className="flex items-center gap-2 border-b border-zinc-100 pb-3">
          <Gauge className="h-4 w-4 text-teal-700" />
          <h2 className="text-sm font-semibold text-zinc-950">
            Recent Meter Readings
          </h2>
        </div>
        {readings.length === 0 ? (
          <p className="mt-3 text-xs text-zinc-500">
            No meter readings recorded yet.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-100 text-[11px] uppercase tracking-wider text-zinc-400">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Room</th>
                  <th className="py-2 pr-4">Reading</th>
                  <th className="py-2 pr-4">Type</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {readings.slice(0, 12).map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4 tabular-nums text-zinc-700">
                      {formatDate(r.reading_date)}
                    </td>
                    <td className="py-2.5 pr-4 font-medium text-zinc-900">
                      {r.room_number !== null ? `Room ${r.room_number}` : "—"}
                    </td>
                    <td className="py-2.5 pr-4 tabular-nums font-semibold text-zinc-950">
                      {Number(r.reading_value).toLocaleString("en-IN")} units
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge className="bg-zinc-100 text-zinc-700 ring-zinc-200">
                        {r.reading_type}
                      </Badge>
                    </td>
                    <td className="py-2.5 text-zinc-500">{r.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Run Billing Modal */}
      <Modal
        open={runOpen}
        onClose={() => setRunOpen(false)}
        title="Generate Monthly Invoices"
        description="Idempotent billing run for all active & notice-period tenancies."
      >
        <div className="space-y-4">
          <Field label="Billing month date" required>
            <Input
              type="date"
              value={runPeriodDate}
              onChange={(e) => setRunPeriodDate(e.target.value)}
            />
          </Field>
          <ToggleSwitch
            label="Include late fees for overdue invoices"
            description="Applies property late fee rules automatically"
            checked={runIncludeLate}
            onChange={setRunIncludeLate}
          />
          <ToggleSwitch
            label="Email invoices to tenants automatically"
            description="Sends via SMTP (or saves HTML preview locally in dev)"
            checked={runSendEmail}
            onChange={setRunSendEmail}
          />

          {runPreview && (
            <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs">
              <p className="font-semibold text-zinc-900">
                {runPreview.dry_run ? "Preview" : "Completed"}:{" "}
                {runPreview.generated} to generate/created · {runPreview.skipped}{" "}
                skipped
                {!runPreview.dry_run && ` · ${runPreview.emailed} emailed`}
              </p>
              <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto">
                {runPreview.items.map((item) => (
                  <div
                    key={item.tenancy_id}
                    className="flex items-center justify-between rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-zinc-200/70"
                  >
                    <span className="truncate font-medium text-zinc-800">
                      {item.tenant_name || "Resident"} (R{item.room_number}·
                      {item.bed_code})
                    </span>
                    <span className="ml-2 shrink-0 tabular-nums text-zinc-600">
                      {paiseToInr(item.total_paise)} ·{" "}
                      {item.action === "skipped_existing"
                        ? "already billed"
                        : item.email_status || item.action}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
            <Button
              variant="secondary"
              loading={runningBilling}
              onClick={() => void handleRunBilling(true)}
            >
              Dry-run preview
            </Button>
            <Button
              loading={runningBilling}
              onClick={() => void handleRunBilling(false)}
            >
              <Send className="h-3.5 w-3.5" />
              Generate{runSendEmail ? " & Email" : ""}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Meter Reading Modal */}
      <Modal
        open={meterOpen}
        onClose={() => setMeterOpen(false)}
        title="Record Meter Reading"
      >
        <form onSubmit={handleSaveMeter} className="space-y-4">
          <Field label="Room" required>
            <Select
              value={meterRoomId}
              onChange={(e) => setMeterRoomId(e.target.value)}
            >
              {allRooms.map((r) => (
                <option key={r.id} value={r.id}>
                  Floor {r.floorNumber} · Room {r.room_number}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Reading date" required>
              <Input
                type="date"
                value={meterDate}
                onChange={(e) => setMeterDate(e.target.value)}
                required
              />
            </Field>
            <Field label="Reading value (units)" required>
              <Input
                type="number"
                step="0.01"
                min={0}
                value={meterValue}
                onChange={(e) => setMeterValue(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Reading type" required>
            <Select
              value={meterType}
              onChange={(e) => setMeterType(e.target.value as MeterReadingType)}
            >
              <option value="PERIODIC">Periodic</option>
              <option value="CHECKIN">Check-in</option>
              <option value="VACATE">Vacate</option>
              <option value="METER_REPLACED">Meter replaced</option>
            </Select>
          </Field>
          <Field label="Notes">
            <Input
              placeholder="Optional note or meter photo link"
              value={meterNotes}
              onChange={(e) => setMeterNotes(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setMeterOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingMeter}>
              Save reading
            </Button>
          </div>
        </form>
      </Modal>

      {/* Custom Invoice Modal */}
      <Modal
        open={customOpen}
        onClose={() => setCustomOpen(false)}
        title="Create Custom Invoice"
      >
        <form onSubmit={handleCreateCustom} className="space-y-4">
          <Field label="Tenancy" required>
            <Select
              value={customTenancyId}
              onChange={(e) => setCustomTenancyId(e.target.value)}
            >
              {tenancies.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.tenant_name || "Resident"} · Room {t.room_number} · Bed{" "}
                  {t.bed_code}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Item type" required>
              <Select
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
              >
                <option value="ELECTRICITY">Electricity</option>
                <option value="FOOD">Food</option>
                <option value="DAMAGE">Damage</option>
                <option value="DISCOUNT">Discount (negative)</option>
                <option value="OTHER">Other</option>
              </Select>
            </Field>
            <Field label="Amount (₹)" hint="Negative for credit" required>
              <Input
                type="number"
                step="0.01"
                value={customAmountRupees}
                onChange={(e) => setCustomAmountRupees(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Description" required>
            <Input
              placeholder="e.g. December electricity bill"
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              required
            />
          </Field>
          <Field label="Notes">
            <Textarea
              rows={2}
              value={customNotes}
              onChange={(e) => setCustomNotes(e.target.value)}
            />
          </Field>
          <ToggleSwitch
            label="Email invoice to tenant"
            description="Dispatch HTML statement right after creation"
            checked={customSendEmail}
            onChange={setCustomSendEmail}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCustomOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingCustom}>
              Create invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Send Email Modal */}
      <Modal
        open={Boolean(emailModalInvoice)}
        onClose={() => setEmailModalInvoice(null)}
        title={`Email ${emailModalInvoice?.invoice_number || "Invoice"}`}
      >
        {emailModalInvoice && (
          <div className="space-y-4">
            <Field label="Recipient email" required>
              <Input
                type="email"
                value={emailRecipient}
                onChange={(e) => setEmailRecipient(e.target.value)}
                placeholder="tenant@example.com"
                required
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={() => setEmailModalInvoice(null)}
              >
                Cancel
              </Button>
              <Button
                loading={sendingEmailId === emailModalInvoice.id}
                onClick={() =>
                  void handleSendEmail(
                    emailModalInvoice,
                    emailRecipient.trim() || undefined
                  )
                }
              >
                <Mail className="h-3.5 w-3.5" />
                Send invoice
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* HTML Preview / Print Modal */}
      <Modal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={
          previewInvoice
            ? `Invoice Preview — ${previewInvoice.invoice_number}`
            : "Preview"
        }
        size="xl"
      >
        {previewLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end gap-2">
              <Button
                size="sm"
                variant="secondary"
                onClick={handlePrintPreview}
              >
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </Button>
            </div>
            <iframe
              title="Invoice Email Preview"
              srcDoc={previewHtml}
              className="h-[540px] w-full rounded-xl border border-zinc-200 bg-white"
            />
          </div>
        )}
      </Modal>

      {/* Record Offline Payment Modal */}
      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title={`Record Payment — ${payInvoice?.invoice_number || ""}`}
        description={
          payInvoice
            ? `Remaining balance: ${paiseToInr(payInvoice.balance_due_paise)}`
            : undefined
        }
      >
        {payInvoice && (
          <form onSubmit={handleRecordPayment} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Amount (₹)" required>
                <Input
                  type="number"
                  min={1}
                  step="0.01"
                  value={payAmountRupees}
                  onChange={(e) => setPayAmountRupees(e.target.value)}
                  required
                />
              </Field>
              <Field label="Mode" required>
                <Select
                  value={payMode}
                  onChange={(e) =>
                    setPayMode(e.target.value as OfflinePaymentMode)
                  }
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="BANK">Bank Transfer</option>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Paid on">
                <Input
                  type="date"
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                />
              </Field>
              <Field label="UPI / Bank reference">
                <Input
                  placeholder="Optional UTR / receipt #"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Note">
              <Input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
              />
            </Field>
            <ToggleSwitch
              label="Email receipt to tenant"
              description="Sends updated invoice showing payment recorded"
              checked={paySendEmail}
              onChange={setPaySendEmail}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setPayInvoice(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={savingPay}>
                Save payment
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Void Invoice Modal */}
      <Modal
        open={Boolean(voidInv)}
        onClose={() => setVoidInv(null)}
        title={`Void ${voidInv?.invoice_number || "Invoice"}?`}
      >
        <form onSubmit={handleVoid} className="space-y-4">
          <Field label="Reason for voiding" required>
            <Input
              placeholder="e.g. Duplicate or incorrect amount"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
              required
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setVoidInv(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={voiding}>
              Void invoice
            </Button>
          </div>
        </form>
      </Modal>

      {/* Final Settlement Modal */}
      <Modal
        open={Boolean(settleTenancy)}
        onClose={() => setSettleTenancy(null)}
        title={`Final Settlement — ${settleTenancy?.tenant_name || "Resident"}`}
      >
        {settleTenancy && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Actual vacate date">
                <Input
                  type="date"
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                />
              </Field>
              <Field label="Electricity share (₹)">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settleElecRupees}
                  onChange={(e) => setSettleElecRupees(e.target.value)}
                />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Damage description (optional)">
                <Input
                  placeholder="e.g. Broken study lamp"
                  value={settleDamageDesc}
                  onChange={(e) => setSettleDamageDesc(e.target.value)}
                />
              </Field>
              <Field label="Damage charge (₹)">
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  value={settleDamageRupees}
                  onChange={(e) => setSettleDamageRupees(e.target.value)}
                />
              </Field>
            </div>

            {settlePreview && (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 text-xs">
                <div className="space-y-1.5">
                  {settlePreview.lines.map((l, idx) => (
                    <div key={idx} className="flex justify-between gap-2">
                      <span className="text-zinc-700">{l.description}</span>
                      <span
                        className={cn(
                          "shrink-0 tabular-nums font-semibold",
                          l.amount_paise < 0
                            ? "text-emerald-700"
                            : "text-zinc-950"
                        )}
                      >
                        {paiseToInr(l.amount_paise)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex justify-between border-t border-zinc-200 pt-2 text-sm font-bold">
                  <span>
                    {settlePreview.direction === "OWNER_REFUNDS"
                      ? "Owner refunds tenant"
                      : settlePreview.direction === "TENANT_PAYS"
                      ? "Tenant pays owner"
                      : "Settled (₹0)"}
                  </span>
                  <span className="tabular-nums">
                    {paiseToInr(Math.abs(settlePreview.net_paise))}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-zinc-100 pt-3">
              <Button
                variant="secondary"
                loading={settleLoading}
                onClick={() => void runSettlementPreview(settleTenancy)}
              >
                Preview calculation
              </Button>
              <Button
                loading={finalizing}
                onClick={() => void handleFinalizeSettlement()}
              >
                Finalize & Email
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Mark Refunded Modal */}
      <Modal
        open={Boolean(refundInv)}
        onClose={() => setRefundInv(null)}
        title={`Mark Deposit Refunded — ${refundInv?.invoice_number || ""}`}
        description={
          refundInv
            ? `Refund amount: ${paiseToInr(Math.abs(refundInv.total_paise))}`
            : undefined
        }
      >
        <form onSubmit={handleMarkRefunded} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Mode" required>
              <Select
                value={refundMode}
                onChange={(e) =>
                  setRefundMode(e.target.value as OfflinePaymentMode)
                }
              >
                <option value="UPI">UPI</option>
                <option value="BANK">Bank Transfer</option>
                <option value="CASH">Cash</option>
              </Select>
            </Field>
            <Field label="UTR / Reference" required>
              <Input
                value={refundRef}
                onChange={(e) => setRefundRef(e.target.value)}
                required
              />
            </Field>
          </div>
          <Field label="Notes">
            <Input
              value={refundNotes}
              onChange={(e) => setRefundNotes(e.target.value)}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRefundInv(null)}>
              Cancel
            </Button>
            <Button type="submit" loading={savingRefund}>
              Confirm Refund & Close Stay
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
