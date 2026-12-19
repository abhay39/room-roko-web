"use client";

import { useMemo, useState } from "react";
import {
  Coffee,
  Moon,
  Sun,
  Sunrise,
  Utensils,
  UtensilsCrossed,
} from "lucide-react";
import { cn } from "@/lib/format";

const DAY_ORDER = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
] as const;

const DAY_SHORT: Record<string, string> = {
  monday: "Mon",
  tuesday: "Tue",
  wednesday: "Wed",
  thursday: "Thu",
  friday: "Fri",
  saturday: "Sat",
  sunday: "Sun",
};

const MEAL_ORDER = [
  "breakfast",
  "morning",
  "brunch",
  "lunch",
  "snacks",
  "snack",
  "evening",
  "tea",
  "dinner",
  "night",
];

function mealMeta(mealKey: string): {
  label: string;
  timeHint?: string;
  icon: React.ReactNode;
  cardClass: string;
  iconClass: string;
  labelClass: string;
} {
  const k = mealKey.toLowerCase();
  if (k.includes("breakfast") || k.includes("morning")) {
    return {
      label: formatLabel(mealKey),
      timeHint: "Morning",
      icon: <Sunrise className="h-4 w-4" />,
      cardClass: "border-amber-200/70 bg-gradient-to-br from-amber-50/90 to-orange-50/40",
      iconClass: "bg-amber-100 text-amber-700",
      labelClass: "text-amber-900",
    };
  }
  if (k.includes("lunch") || k.includes("brunch")) {
    return {
      label: formatLabel(mealKey),
      timeHint: "Afternoon",
      icon: <Sun className="h-4 w-4" />,
      cardClass: "border-emerald-200/70 bg-gradient-to-br from-emerald-50/85 to-teal-50/40",
      iconClass: "bg-emerald-100 text-emerald-700",
      labelClass: "text-emerald-900",
    };
  }
  if (k.includes("snack") || k.includes("tea") || k.includes("evening")) {
    return {
      label: formatLabel(mealKey),
      timeHint: "Evening",
      icon: <Coffee className="h-4 w-4" />,
      cardClass: "border-orange-200/70 bg-gradient-to-br from-orange-50/80 to-rose-50/35",
      iconClass: "bg-orange-100 text-orange-700",
      labelClass: "text-orange-900",
    };
  }
  if (k.includes("dinner") || k.includes("night")) {
    return {
      label: formatLabel(mealKey),
      timeHint: "Night",
      icon: <Moon className="h-4 w-4" />,
      cardClass: "border-indigo-200/70 bg-gradient-to-br from-indigo-50/80 to-violet-50/35",
      iconClass: "bg-indigo-100 text-indigo-700",
      labelClass: "text-indigo-900",
    };
  }
  return {
    label: formatLabel(mealKey),
    icon: <Utensils className="h-4 w-4" />,
    cardClass: "border-zinc-200/80 bg-zinc-50/80",
    iconClass: "bg-zinc-200/80 text-zinc-700",
    labelClass: "text-zinc-900",
  };
}

function formatLabel(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function mealRank(key: string): number {
  const lower = key.toLowerCase();
  const idx = MEAL_ORDER.findIndex((m) => lower.includes(m));
  return idx === -1 ? 999 : idx;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function formatMealValue(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map((item) => String(item)).join(", ");
  if (isPlainObject(value)) {
    return Object.entries(value)
      .map(([k, v]) => `${formatLabel(k)}: ${formatMealValue(v)}`)
      .join(" · ");
  }
  return value === null || value === undefined ? "—" : String(value);
}

function splitDishes(text: string): string[] {
  return text
    .split(/\s*(?:,|&|\band\b|\+)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

function getTodayName(): string {
  return new Date()
    .toLocaleDateString("en-US", { weekday: "long" })
    .toLowerCase();
}

export function FoodMenu({ menu }: { menu: Record<string, unknown> }) {
  const today = getTodayName();

  const { isWeekly, sortedDays, flatMeals } = useMemo(() => {
    const entries = Object.entries(menu);
    const hasNestedDays = entries.some(
      ([k, v]) =>
        DAY_ORDER.includes(k.trim().toLowerCase() as (typeof DAY_ORDER)[number]) &&
        isPlainObject(v)
    );

    if (hasNestedDays) {
      const days = entries
        .map(([key, value]) => ({
          key,
          normalized: key.trim().toLowerCase(),
          meals: isPlainObject(value)
            ? Object.entries(value).sort(([a], [b]) => mealRank(a) - mealRank(b))
            : [["menu", value] as [string, unknown]],
        }))
        .sort((a, b) => {
          const ia = DAY_ORDER.indexOf(
            a.normalized as (typeof DAY_ORDER)[number]
          );
          const ib = DAY_ORDER.indexOf(
            b.normalized as (typeof DAY_ORDER)[number]
          );
          return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
        });
      return { isWeekly: true, sortedDays: days, flatMeals: [] };
    }

    const sortedFlat = entries.sort(([a], [b]) => mealRank(a) - mealRank(b));
    return { isWeekly: false, sortedDays: [], flatMeals: sortedFlat };
  }, [menu]);

  const defaultDayKey = useMemo(() => {
    if (!isWeekly || sortedDays.length === 0) return "";
    const matchToday = sortedDays.find((d) => d.normalized === today);
    return matchToday ? matchToday.key : sortedDays[0].key;
  }, [isWeekly, sortedDays, today]);

  const [selectedDay, setSelectedDay] = useState<string>(defaultDayKey);
  const [viewAll, setViewAll] = useState(false);

  const activeDay =
    sortedDays.find((d) => d.key === selectedDay) || sortedDays[0];

  if (!isWeekly) {
    return (
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-950">
              Daily Food Menu
            </h2>
            <p className="text-xs text-zinc-500">
              Fresh home-style meals served every day
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {flatMeals.map(([mealKey, rawValue]) => {
            const meta = mealMeta(mealKey);
            const text = formatMealValue(rawValue);
            const dishes = splitDishes(text);
            return (
              <div
                key={mealKey}
                className={cn(
                  "rounded-xl border p-4 transition-all hover:shadow-sm",
                  meta.cardClass
                )}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-lg",
                      meta.iconClass
                    )}
                  >
                    {meta.icon}
                  </span>
                  <div>
                    <p className={cn("text-sm font-semibold", meta.labelClass)}>
                      {meta.label}
                    </p>
                    {meta.timeHint && (
                      <p className="text-[11px] text-zinc-500">
                        {meta.timeHint}
                      </p>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {dishes.length > 1 ? (
                    dishes.map((dish) => (
                      <span
                        key={dish}
                        className="rounded-full bg-white/85 px-2.5 py-1 text-xs font-medium text-zinc-700 ring-1 ring-black/5"
                      >
                        {dish}
                      </span>
                    ))
                  ) : (
                    <p className="text-sm leading-relaxed text-zinc-700">
                      {text}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-zinc-200/80 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700">
            <UtensilsCrossed className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-zinc-950">
              Weekly Food Menu
            </h2>
            <p className="text-xs text-zinc-500">
              {sortedDays.length}{" "}
              {sortedDays.length === 1 ? "day" : "days"} planned · Breakfast,
              lunch & dinner
            </p>
          </div>
        </div>

        {sortedDays.length > 1 && (
          <button
            type="button"
            onClick={() => setViewAll((v) => !v)}
            className={cn(
              "cursor-pointer rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all",
              viewAll
                ? "border-teal-700 bg-teal-700 text-white shadow-xs"
                : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-300 hover:bg-white"
            )}
          >
            {viewAll ? "Day view" : "View full week"}
          </button>
        )}
      </div>

      {/* Day Tabs */}
      {!viewAll && (
        <>
          <div className="mt-5 flex flex-wrap gap-2">
            {sortedDays.map((day) => {
              const isSelected = activeDay?.key === day.key;
              const isToday = day.normalized === today;
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDay(day.key)}
                  className={cn(
                    "relative inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all",
                    isSelected
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "bg-zinc-100/80 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900"
                  )}
                >
                  <span>{formatLabel(day.key)}</span>
                  {isToday && (
                    <span
                      className={cn(
                        "rounded-full px-1.5 py-0.5 text-[10px] font-semibold",
                        isSelected
                          ? "bg-teal-400/25 text-teal-200"
                          : "bg-teal-100 text-teal-800"
                      )}
                    >
                      Today
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {activeDay && (
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {activeDay.meals.map(([mealKey, rawValue]) => {
                const meta = mealMeta(mealKey);
                const text = formatMealValue(rawValue);
                const dishes = splitDishes(text);
                return (
                  <div
                    key={mealKey}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-4 transition-all hover:-translate-y-0.5 hover:shadow-md hover:shadow-zinc-900/5",
                      meta.cardClass
                    )}
                  >
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={cn(
                            "flex h-9 w-9 items-center justify-center rounded-xl shadow-xs",
                            meta.iconClass
                          )}
                        >
                          {meta.icon}
                        </span>
                        <div>
                          <p
                            className={cn(
                              "text-sm font-semibold",
                              meta.labelClass
                            )}
                          >
                            {meta.label}
                          </p>
                          {meta.timeHint && (
                            <p className="text-[11px] font-medium text-zinc-500">
                              {meta.timeHint}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {dishes.map((dish) => (
                          <span
                            key={dish}
                            className="rounded-lg bg-white/90 px-2.5 py-1 text-xs font-medium text-zinc-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] ring-1 ring-black/5"
                          >
                            {dish}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Full Week View */}
      {viewAll && (
        <div className="mt-5 space-y-3">
          {sortedDays.map((day) => {
            const isToday = day.normalized === today;
            const short =
              DAY_SHORT[day.normalized] || day.key.slice(0, 3).toUpperCase();
            return (
              <div
                key={day.key}
                className={cn(
                  "rounded-2xl border p-4 transition-colors",
                  isToday
                    ? "border-teal-300 bg-teal-50/35"
                    : "border-zinc-200/80 bg-zinc-50/40 hover:bg-zinc-50"
                )}
              >
                <div className="mb-3 flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-lg px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide",
                      isToday
                        ? "bg-teal-700 text-white"
                        : "bg-zinc-200/80 text-zinc-700"
                    )}
                  >
                    {short}
                  </span>
                  <h3 className="text-sm font-semibold text-zinc-900">
                    {formatLabel(day.key)}
                  </h3>
                  {isToday && (
                    <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold text-teal-800">
                      Today
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  {day.meals.map(([mealKey, rawValue]) => {
                    const meta = mealMeta(mealKey);
                    return (
                      <div
                        key={mealKey}
                        className="rounded-xl border border-white bg-white p-3 shadow-xs"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-md",
                              meta.iconClass
                            )}
                          >
                            {meta.icon}
                          </span>
                          <span className="text-xs font-semibold text-zinc-800">
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                          {formatMealValue(rawValue)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
