"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  FileText,
  Mail,
  Printer,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
} from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { cn, formatDate, paiseToInr } from "@/lib/format";
import type { Invoice } from "@/lib/types";

function statusClass(status: string): string {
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

export default function MyInvoicesPage() {
  const { user, loading: authLoading } = useAuth();
  const toast = useToast();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewHtml, setPreviewHtml] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [sendingId, setSendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listMyInvoices();
      setInvoices(data);
    } catch (err) {
      toast.error(
        "Could not load invoices",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!user) return;
    const id = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(id);
  }, [user, load]);

  const openPreview = async (inv: Invoice) => {
    setPreviewInvoice(inv);
    setPreviewHtml("");
    setPreviewLoading(true);
    try {
      const html = await api.getInvoiceEmailPreviewHtml(inv.id);
      setPreviewHtml(html);
    } catch (err) {
      toast.error(
        "Could not open invoice",
        err instanceof ApiError ? err.message : undefined
      );
      setPreviewInvoice(null);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleEmailCopy = async (inv: Invoice) => {
    setSendingId(inv.id);
    try {
      const res = await api.sendInvoiceEmail(inv.id);
      if (res.delivery_status === "sent") {
        toast.success(`Sent to ${res.recipient}`);
      } else if (res.delivery_status === "saved_local") {
        toast.success(
          "Saved email preview locally",
          "Configure SMTP_HOST in backend .env for live email delivery."
        );
      } else {
        toast.error("Email failed", res.error || undefined);
      }
      await load();
    } catch (err) {
      toast.error(
        "Could not send email",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSendingId(null);
    }
  };

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=760,height=900");
    if (!win) return;
    win.document.write(previewHtml);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
  };

  if (authLoading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <h1 className="text-base font-semibold text-zinc-950">
            Sign in to view your invoices
          </h1>
          <div className="mt-5">
            <Link href="/auth?mode=login&next=/invoices">
              <Button className="w-full">Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-zinc-950">
            My Invoices
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Rent bills, receipts, and final settlement statements for your stays.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void load()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : invoices.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No invoices yet"
          description="When your property owner generates rent or settlement invoices, they will appear here."
        />
      ) : (
        <div className="space-y-3">
          {invoices.map((inv) => {
            const isRefund = inv.total_paise < 0;
            return (
              <Card key={inv.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-zinc-950">
                        {inv.invoice_number}
                      </span>
                      <Badge className={statusClass(inv.status)}>
                        {inv.status.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-[11px] font-medium text-zinc-500">
                        {inv.invoice_type.replace(/_/g, " ")}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-zinc-900">
                      {inv.property_name || "Property Stay"}
                      {inv.room_number !== null &&
                        ` · Room ${inv.room_number}${inv.bed_code ? ` · Bed ${inv.bed_code}` : ""}`}
                    </p>
                    <p className="text-xs text-zinc-500">
                      Period: {formatDate(inv.period_start)} –{" "}
                      {formatDate(inv.period_end)} · Due{" "}
                      {formatDate(inv.due_date)}
                    </p>
                    {inv.emailed_at && (
                      <p className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        Emailed to {inv.emailed_to}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 sm:justify-end">
                    <div className="sm:text-right">
                      <p
                        className={cn(
                          "tabular-nums text-lg font-bold",
                          isRefund ? "text-sky-700" : "text-zinc-950"
                        )}
                      >
                        {isRefund
                          ? `Refund ${paiseToInr(Math.abs(inv.total_paise))}`
                          : paiseToInr(inv.total_paise)}
                      </p>
                      {!isRefund && inv.balance_due_paise > 0 && (
                        <p className="tabular-nums text-xs font-medium text-teal-800">
                          Due {paiseToInr(inv.balance_due_paise)}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => void openPreview(inv)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        View
                      </Button>
                      <Button
                        size="sm"
                        loading={sendingId === inv.id}
                        onClick={() => void handleEmailCopy(inv)}
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Email me
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(previewInvoice)}
        onClose={() => setPreviewInvoice(null)}
        title={previewInvoice?.invoice_number || "Invoice"}
        size="xl"
      >
        {previewLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : (
          <div className="space-y-3">
            <div className="flex justify-end">
              <Button size="sm" variant="secondary" onClick={handlePrint}>
                <Printer className="h-3.5 w-3.5" />
                Print / Save PDF
              </Button>
            </div>
            <iframe
              title="Invoice Preview"
              srcDoc={previewHtml}
              className="h-[540px] w-full rounded-xl border border-zinc-200 bg-white"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
