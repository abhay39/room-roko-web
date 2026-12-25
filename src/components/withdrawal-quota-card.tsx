"use client";

import { RotateCcw, ShieldCheck } from "lucide-react";
import { Skeleton } from "./ui";
import { cn, paiseToInr } from "@/lib/format";
import type { WithdrawalQuota } from "@/lib/types";

function formatMonthLabel(ym: string): string {
  const parts = ym.split("-");
  if (parts.length !== 2) return ym;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  if (!Number.isFinite(year) || !Number.isFinite(monthIdx)) return ym;
  const d = new Date(year, monthIdx, 1);
  return d.toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}

export function WithdrawalQuotaCard({
  quota,
  loading = false,
  compact = false,
  className,
}: {
  quota: WithdrawalQuota | null;
  loading?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (loading) {
    return (
      <Skeleton
        className={cn(compact ? "h-12 rounded-xl" : "h-28 rounded-2xl", className)}
      />
    );
  }

  if (!quota) return null;

  const remaining = Math.max(0, quota.free_limit - quota.used);
  const isFreeNext = quota.next_withdraw_fee_paise === 0;
  const pct =
    quota.free_limit > 0
      ? Math.min(100, Math.round((quota.used / quota.free_limit) * 100))
      : 100;

  if (compact) {
    return (
      <div
        className={cn(
          "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-[11px]",
          isFreeNext
            ? "border-emerald-200/80 bg-emerald-50/60 text-emerald-900"
            : "border-amber-200/80 bg-amber-50/70 text-amber-900",
          className
        )}
      >
        <div className="flex min-w-0 items-center gap-2">
          <RotateCcw className="h-3.5 w-3.5 shrink-0 opacity-80" />
          <span className="truncate">
            <strong>
              {remaining} of {quota.free_limit}
            </strong>{" "}
            free withdrawals left ({formatMonthLabel(quota.month)})
          </span>
        </div>
        <span className="shrink-0 font-bold tabular-nums">
          {isFreeNext
            ? "Next: Free"
            : `Next fee: ${paiseToInr(quota.next_withdraw_fee_paise)}`}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-sm shadow-zinc-900/[0.03]",
        className
      )}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
              isFreeNext
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            )}
          >
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-950">
                Monthly Withdrawal Quota
              </h2>
              <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-600">
                {formatMonthLabel(quota.month)} · IST
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              {isFreeNext
                ? `You still have ${remaining} free withdrawal${
                    remaining === 1 ? "" : "s"
                  } remaining this month.`
                : `Free quota reached — next withdrawal carries a ${paiseToInr(
                    quota.next_withdraw_fee_paise
                  )} convenience fee.`}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-4 sm:text-right">
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Used
            </span>
            <span className="tabular-nums text-lg font-bold text-zinc-950">
              {quota.used}
              <span className="text-sm font-normal text-zinc-400">
                /{quota.free_limit}
              </span>
            </span>
          </div>
          <div className="h-8 w-px bg-zinc-100" />
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Remaining
            </span>
            <span
              className={cn(
                "tabular-nums text-lg font-bold",
                remaining > 0 ? "text-emerald-700" : "text-amber-700"
              )}
            >
              {remaining}
            </span>
          </div>
          <div className="h-8 w-px bg-zinc-100" />
          <div>
            <span className="block text-[10px] font-medium uppercase tracking-wider text-zinc-400">
              Next fee
            </span>
            <span
              className={cn(
                "tabular-nums text-lg font-bold",
                isFreeNext ? "text-emerald-700" : "text-amber-700"
              )}
            >
              {isFreeNext ? "Free" : paiseToInr(quota.next_withdraw_fee_paise)}
            </span>
          </div>
        </div>
      </div>

      {/* Progress Meter */}
      <div className="mt-4">
        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className={cn(
              "h-full rounded-full transition-all duration-300",
              isFreeNext ? "bg-emerald-500" : "bg-amber-500"
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-zinc-500">
          <span className="tabular-nums">
            {remaining} free {remaining === 1 ? "withdrawal" : "withdrawals"}{" "}
            left
          </span>
          <span>Resets 1st of next month (IST)</span>
        </div>
      </div>
    </div>
  );
}
