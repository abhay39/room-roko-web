import type {
  BedStatus,
  PropertyGender,
  PropertyStatus,
  PropertyType,
  SharingType,
} from "./types";

const inrFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function paiseToInr(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || Number.isNaN(paise)) return "₹0";
  return inrFormatter.format(Math.round(paise / 100));
}

export function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || paise === 0) return "";
  return String(Math.round(paise / 100));
}

export function rupeesToPaise(rupees: string | number): number {
  const num = typeof rupees === "string" ? Number(rupees.trim()) : rupees;
  if (!Number.isFinite(num) || num < 0) return 0;
  return Math.round(num * 100);
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function propertyTypeLabel(type: PropertyType | string): string {
  switch (type) {
    case "pg":
      return "PG";
    case "hostel":
      return "Hostel";
    case "co_living":
      return "Co-living";
    default:
      return type;
  }
}

export function genderLabel(gender: PropertyGender | string): string {
  switch (gender) {
    case "male":
      return "Men only";
    case "female":
      return "Women only";
    case "both":
      return "Unisex";
    default:
      return gender;
  }
}

export function sharingLabel(sharing: SharingType | string): string {
  switch (sharing) {
    case "single_sharing":
      return "Single";
    case "double_sharing":
      return "Double";
    case "triple_sharing":
      return "Triple";
    case "four_sharing":
      return "4-Sharing";
    default:
      return sharing.replace(/_/g, " ");
  }
}

export function permissionLabel(perm: string): string {
  return perm
    .replace(/_/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function propertyStatusMeta(status: PropertyStatus | string): {
  label: string;
  className: string;
} {
  switch (status) {
    case "live":
      return {
        label: "Live",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      };
    case "draft":
      return {
        label: "Draft",
        className: "bg-zinc-100 text-zinc-700 ring-zinc-200",
      };
    case "pending_verification":
      return {
        label: "Pending review",
        className: "bg-amber-50 text-amber-700 ring-amber-200",
      };
    case "suspended":
      return {
        label: "Suspended",
        className: "bg-rose-50 text-rose-700 ring-rose-200",
      };
    case "inactive":
      return {
        label: "Inactive",
        className: "bg-zinc-100 text-zinc-500 ring-zinc-200",
      };
    default:
      return {
        label: status,
        className: "bg-zinc-100 text-zinc-700 ring-zinc-200",
      };
  }
}

export function bedStatusMeta(status: BedStatus): {
  label: string;
  badgeClass: string;
  cardClass: string;
  dotClass: string;
} {
  switch (status) {
    case "AVAILABLE":
      return {
        label: "Available",
        badgeClass: "bg-emerald-50 text-emerald-700 ring-emerald-200",
        cardClass: "border-emerald-200/80 bg-emerald-50/30 hover:border-emerald-300",
        dotClass: "bg-emerald-500",
      };
    case "LOCKED":
      return {
        label: "Locked",
        badgeClass: "bg-amber-50 text-amber-700 ring-amber-200",
        cardClass: "border-amber-200/80 bg-amber-50/35 hover:border-amber-300",
        dotClass: "bg-amber-500",
      };
    case "OCCUPIED":
      return {
        label: "Occupied",
        badgeClass: "bg-sky-50 text-sky-700 ring-sky-200",
        cardClass: "border-sky-200/80 bg-sky-50/30 hover:border-sky-300",
        dotClass: "bg-sky-500",
      };
    case "ON_NOTICE":
      return {
        label: "On notice",
        badgeClass: "bg-orange-50 text-orange-700 ring-orange-200",
        cardClass: "border-orange-200/80 bg-orange-50/35 hover:border-orange-300",
        dotClass: "bg-orange-500",
      };
    case "ON_NOTICE_LOCKED":
      return {
        label: "Notice · Locked",
        badgeClass: "bg-violet-50 text-violet-700 ring-violet-200",
        cardClass: "border-violet-200/80 bg-violet-50/35 hover:border-violet-300",
        dotClass: "bg-violet-500",
      };
    case "MAINTENANCE":
      return {
        label: "Maintenance",
        badgeClass: "bg-slate-100 text-slate-700 ring-slate-300",
        cardClass: "border-slate-200 bg-slate-50/70 hover:border-slate-300",
        dotClass: "bg-slate-500",
      };
    case "BLOCKED":
      return {
        label: "Blocked",
        badgeClass: "bg-rose-50 text-rose-700 ring-rose-200",
        cardClass: "border-rose-200/80 bg-rose-50/30 hover:border-rose-300",
        dotClass: "bg-rose-500",
      };
  }
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
