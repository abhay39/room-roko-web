"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, RotateCcw } from "lucide-react";
import { useToast } from "./toast-provider";
import { Button, Field, Modal, Textarea } from "./ui";
import { WithdrawalQuotaCard } from "./withdrawal-quota-card";
import { api, ApiError } from "@/lib/api";
import { paiseToInr } from "@/lib/format";
import type {
  BedLockHistoryItem,
  WithdrawalQuota,
  WithdrawBedLockResponse,
} from "@/lib/types";

export function WithdrawLockModal({
  open,
  onClose,
  lock,
  quota,
  onWithdrawn,
}: {
  open: boolean;
  onClose: () => void;
  lock: BedLockHistoryItem | null;
  quota: WithdrawalQuota | null;
  onWithdrawn?: (result: WithdrawBedLockResponse) => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<WithdrawBedLockResponse | null>(null);

  const handleClose = () => {
    setError(null);
    setReason("");
    setResult(null);
    onClose();
  };

  if (!lock) return null;

  const isActiveHold = lock.status === "ACTIVE_HOLD";
  const snapshotFee = Number(lock.policy_snapshot?.withdraw_fee_paise ?? 4900);
  const snapshotFree = Number(
    lock.policy_snapshot?.free_withdrawals_per_month ?? 2
  );
  const used = quota?.used ?? 0;
  const estFee = !isActiveHold
    ? 0
    : used < snapshotFree
    ? 0
    : Math.min(snapshotFee, lock.token_amount_paise);
  const estRefund = isActiveHold
    ? Math.max(0, lock.token_amount_paise - estFee)
    : 0;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.withdrawBedLock(lock.id, {
        reason: reason.trim() || null,
      });
      setResult(res);
      toast.success(
        isActiveHold ? "Hold withdrawn" : "Unpaid hold cancelled",
        isActiveHold
          ? `Refund due: ${paiseToInr(res.refund_amount_paise)}`
          : "No fee charged and quota untouched."
      );
      onWithdrawn?.(res);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not withdraw this bed lock.";
      setError(msg);
      toast.error("Withdrawal failed", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={
        result
          ? "Hold withdrawn"
          : isActiveHold
          ? "Withdraw this bed hold?"
          : "Cancel unpaid hold?"
      }
      description={`${lock.property_name || "Property"}${
        lock.room_number !== null ? ` · Room ${lock.room_number}` : ""
      }${lock.bed_code ? ` · Bed ${lock.bed_code}` : ""}`}
      size="sm"
    >
      {result ? (
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-5 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" />
            </span>
            <h3 className="mt-2.5 text-base font-bold text-emerald-950">
              {result.quota_consumed ? "Refund initiated" : "Hold cancelled"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800/85">
              {result.eta_text}
            </p>
          </div>

          <dl className="space-y-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 text-xs">
            <div className="flex justify-between">
              <dt className="text-zinc-500">New status</dt>
              <dd className="font-semibold text-zinc-900">
                {result.status.replace(/_/g, " ")}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Fee deducted</dt>
              <dd className="tabular-nums font-semibold text-zinc-900">
                {paiseToInr(result.fee_deducted_paise)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2.5">
              <dt className="font-medium text-zinc-700">Refund amount</dt>
              <dd className="tabular-nums text-sm font-bold text-emerald-700">
                {paiseToInr(result.refund_amount_paise)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Quota used</dt>
              <dd className="font-medium text-zinc-800">
                {result.quota_consumed
                  ? `Yes (#${result.withdrawal_seq_in_month} this month)`
                  : "No"}
              </dd>
            </div>
          </dl>

          <Button className="w-full" onClick={handleClose}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {quota && <WithdrawalQuotaCard quota={quota} compact />}

          <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-4">
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Lock status</dt>
                <dd className="font-semibold text-zinc-900">
                  {isActiveHold ? "Active hold (paid)" : "Awaiting payment"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Token amount</dt>
                <dd className="tabular-nums font-semibold text-zinc-900">
                  {paiseToInr(lock.token_amount_paise)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Estimated fee</dt>
                <dd className="tabular-nums font-semibold text-zinc-900">
                  {estFee === 0 ? "Free (₹0)" : paiseToInr(estFee)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Quota impact</dt>
                <dd className="tabular-nums font-medium text-zinc-800">
                  Uses 1 · {Math.max(0, snapshotFree - (used + 1))} of{" "}
                  {snapshotFree} free left after
                </dd>
              </div>
              <div className="flex justify-between border-t border-zinc-200 pt-2">
                <dt className="font-medium text-zinc-700">
                  {isActiveHold ? "Estimated refund" : "Amount charged"}
                </dt>
                <dd className="tabular-nums text-sm font-bold text-emerald-700">
                  {isActiveHold ? paiseToInr(estRefund) : "₹0"}
                </dd>
              </div>
            </dl>
          </div>

          <Field
            label="Reason (optional)"
            hint="Helps us improve availability & host transparency"
          >
            <Textarea
              placeholder="e.g. Found another location closer to office"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={500}
              className="min-h-[72px]"
            />
          </Field>

          <div className="flex gap-2 pt-1">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={handleClose}
              disabled={submitting}
            >
              Keep hold
            </Button>
            <Button
              variant="danger"
              className="flex-1"
              loading={submitting}
              onClick={handleConfirm}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {isActiveHold ? "Withdraw hold" : "Cancel hold"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
