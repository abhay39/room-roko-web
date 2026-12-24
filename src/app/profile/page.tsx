"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  Check,
  Copy,
  LayoutDashboard,
  Mail,
  MessageCircle,
  Phone,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User as UserIcon,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { useToast } from "@/components/toast-provider";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Field,
  Input,
  Select,
  Skeleton,
  ToggleSwitch,
} from "@/components/ui";
import { WithdrawalQuotaCard } from "@/components/withdrawal-quota-card";
import { api, ApiError } from "@/lib/api";
import { cn, formatDate, formatDateTime } from "@/lib/format";
import type {
  KycStatus,
  User,
  UserRole,
  UserStatus,
  WithdrawalQuota,
} from "@/lib/types";

function kycMeta(status: string): { label: string; className: string } {
  switch (status) {
    case "verified":
      return {
        label: "KYC Verified",
        className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
      };
    case "pending":
      return {
        label: "KYC Pending",
        className: "bg-amber-50 text-amber-800 ring-amber-200",
      };
    case "rejected":
      return {
        label: "KYC Rejected",
        className: "bg-rose-50 text-rose-700 ring-rose-200",
      };
    default:
      return {
        label: "KYC Not submitted",
        className: "bg-zinc-100 text-zinc-700 ring-zinc-200",
      };
  }
}

export default function ProfilePage() {
  const { user, loading, setUser, logout, refreshUser } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-56" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Skeleton className="h-80 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl lg:col-span-2" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="rounded-2xl p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
            <UserIcon className="h-5 w-5" />
          </div>
          <h1 className="font-display text-xl font-semibold text-zinc-950">
            Sign in to your profile
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">
            View your personal details, copy your User ID, and manage your
            notification preferences.
          </p>
          <div className="mt-6">
            <Link href="/auth?mode=login&next=/profile">
              <Button className="w-full">Go to Sign in</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <ProfileContent
      key={`${user.id}-${user.full_name}-${user.kyc_status}-${user.role}-${user.status}-${user.whatsapp_opt_in}`}
      user={user}
      setUser={setUser}
      logout={logout}
      refreshUser={refreshUser}
    />
  );
}

function ProfileContent({
  user,
  setUser,
  logout,
  refreshUser,
}: {
  user: User;
  setUser: (user: User | null) => void;
  logout: () => void;
  refreshUser: () => Promise<User | null>;
}) {
  const router = useRouter();
  const toast = useToast();

  const initialKyc: KycStatus =
    user.kyc_status === "verified" ||
    user.kyc_status === "pending" ||
    user.kyc_status === "rejected" ||
    user.kyc_status === "not_submitted"
      ? user.kyc_status
      : "not_submitted";

  const [fullName, setFullName] = useState(user.full_name || "");
  const [whatsappOptIn, setWhatsappOptIn] = useState(
    Boolean(user.whatsapp_opt_in)
  );
  const [kycStatus, setKycStatus] = useState<KycStatus>(initialKyc);
  const [role, setRole] = useState<UserRole>(
    (user.role as UserRole) || "tenant"
  );
  const [accountStatus, setAccountStatus] = useState<UserStatus>(
    (user.status as UserStatus) || "active"
  );

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [quota, setQuota] = useState<WithdrawalQuota | null>(null);
  const [quotaLoading, setQuotaLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .getWithdrawalQuota()
      .then((q) => {
        if (active) setQuota(q);
      })
      .catch(() => {
        // Optional quota summary
      })
      .finally(() => {
        if (active) setQuotaLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isDirty =
    fullName.trim() !== (user.full_name || "").trim() ||
    whatsappOptIn !== Boolean(user.whatsapp_opt_in) ||
    kycStatus !== initialKyc ||
    role !== user.role ||
    accountStatus !== user.status;

  const kycBadge = kycMeta(user.kyc_status);
  const canDashboard = ["owner", "admin", "caretaker"].includes(
    (user.role || "").toLowerCase()
  );

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      toast.success("User ID copied", "Share it with a property owner.");
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Could not copy ID");
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSavedNotice(false);

    if (fullName.trim().length < 2) {
      setSaveError("Full name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    try {
      const updated = await api.updateProfile({
        full_name: fullName.trim(),
        whatsapp_opt_in: whatsappOptIn,
        kyc_status: kycStatus,
        role,
        status: accountStatus,
      });
      setUser({
        ...updated,
        staff_assignments: user.staff_assignments || [],
      });
      setSavedNotice(true);
      toast.success("Profile saved", "Your changes have been updated.");
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : "Could not save profile changes. Please try again.";
      setSaveError(msg);
      toast.error("Could not save changes", msg);
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshSession = async () => {
    setRefreshing(true);
    try {
      await api.refreshSession();
      await refreshUser();
      toast.success("Session refreshed");
    } catch (err) {
      toast.error(
        "Refresh failed",
        err instanceof ApiError ? err.message : "Please sign in again."
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.deleteAccount();
      logout();
      toast.success("Account deleted");
      router.push("/");
    } catch (err) {
      toast.error(
        "Delete failed",
        err instanceof ApiError ? err.message : "Could not delete account."
      );
    } finally {
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const initials = (user.full_name || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Account
          </p>
          <h1 className="font-display mt-1 text-3xl font-semibold tracking-tight text-zinc-950">
            Your profile
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Update your name, contact preferences, and account details.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canDashboard && (
            <Link href="/dashboard">
              <Button variant="secondary" size="sm">
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Button>
            </Link>
          )}
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefreshSession}
            loading={refreshing}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh session
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Identity Card */}
        <div className="space-y-5 lg:col-span-4">
          <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white shadow-sm shadow-zinc-900/[0.03]">
            {/* Warm banner */}
            <div className="h-20 bg-gradient-to-br from-[#c86146] via-[#b24b33] to-[#7d3121]" />

            <div className="px-5 pb-5">
              <div className="-mt-10 flex h-18 w-18 items-center justify-center rounded-2xl border-4 border-white bg-gradient-to-br from-[#2f2925] to-[#4a3e37] text-xl font-bold text-white shadow-md">
                {initials}
              </div>

              <h2 className="mt-3 text-lg font-bold tracking-tight text-zinc-950">
                {user.full_name}
              </h2>
              <p className="inline-flex items-center gap-1.5 text-xs text-zinc-500">
                <Mail className="h-3.5 w-3.5 text-zinc-400" />
                <span className="truncate">{user.email}</span>
              </p>

              <div className="mt-3.5 flex flex-wrap gap-1.5">
                <Badge className="bg-teal-50 text-teal-800 ring-teal-200 uppercase">
                  {user.role}
                </Badge>
                <Badge className={kycBadge.className}>
                  <ShieldCheck className="h-3 w-3" />
                  {kycBadge.label}
                </Badge>
              </div>

              <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4 text-xs">
                <div>
                  <span className="block text-[11px] font-medium text-zinc-500">
                    Your User ID
                  </span>
                  <span className="block text-[10px] text-zinc-400">
                    Share with owners to join as caretaker
                  </span>
                  <div className="mt-1.5 flex items-center gap-1.5">
                    <code className="flex-1 truncate rounded-lg bg-zinc-100 px-2.5 py-1.5 font-mono text-[11px] text-zinc-700">
                      {user.id}
                    </code>
                    <button
                      type="button"
                      onClick={handleCopyId}
                      className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 transition-colors hover:bg-zinc-50 hover:text-zinc-900"
                      title="Copy user ID"
                    >
                      {copiedId ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="inline-flex items-center gap-1.5 text-zinc-500">
                    <Phone className="h-3.5 w-3.5 text-zinc-400" />
                    Phone
                  </span>
                  <span className="font-semibold text-zinc-800">
                    {user.phone_number}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-zinc-500">
                    <UserIcon className="h-3.5 w-3.5 text-zinc-400" />
                    Gender
                  </span>
                  <span className="font-semibold capitalize text-zinc-800">
                    {user.gender}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-zinc-500">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    Joined
                  </span>
                  <span className="font-semibold text-zinc-800">
                    {formatDate(user.created_at)}
                  </span>
                </div>

                {user.kyc_verified_at && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-500">KYC verified</span>
                    <span className="font-medium text-emerald-700">
                      {formatDateTime(user.kyc_verified_at)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Monthly Withdrawal Quota */}
          <WithdrawalQuotaCard quota={quota} loading={quotaLoading} />

          {/* Assigned Properties Quick List */}
          {user.staff_assignments && user.staff_assignments.length > 0 && (
            <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 shadow-sm shadow-zinc-900/[0.03]">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-900">
                <Building2 className="h-4 w-4 text-teal-700" />
                Assigned stays ({user.staff_assignments.length})
              </div>
              <div className="mt-3 space-y-2">
                {user.staff_assignments.map((assignment) => (
                  <Link
                    key={assignment.property_id}
                    href={`/dashboard/properties/${assignment.property_id}`}
                    className="flex items-center justify-between rounded-xl border border-zinc-100 bg-zinc-50/70 px-3 py-2 text-xs transition-colors hover:border-teal-200 hover:bg-teal-50/40"
                  >
                    <span className="font-mono text-[11px] text-zinc-700">
                      {assignment.property_id.slice(0, 8)}…
                    </span>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-teal-800 ring-1 ring-teal-200/70">
                      {assignment.staff_role}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Edit Column */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-6 shadow-sm shadow-zinc-900/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-950">
                  Personal details
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                  Keep your display name and notification preferences up to date.
                </p>
              </div>
              {isDirty && (
                <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                  Unsaved changes
                </span>
              )}
              {!isDirty && savedNotice && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                  <Check className="h-3 w-3" />
                  Saved
                </span>
              )}
            </div>

            {saveError && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{saveError}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="mt-5 space-y-5">
              <Field
                label="Full name"
                hint="Shown to owners, tenants, and teammates"
                required
              >
                <Input
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Field label="Role">
                  <Select
                    value={role}
                    onChange={(e) => setRole(e.target.value as UserRole)}
                  >
                    <option value="tenant">Tenant</option>
                    <option value="owner">Owner</option>
                    <option value="caretaker">Caretaker</option>
                    <option value="admin">Admin</option>
                  </Select>
                </Field>
                <Field label="KYC status">
                  <Select
                    value={kycStatus}
                    onChange={(e) => setKycStatus(e.target.value as KycStatus)}
                  >
                    <option value="not_submitted">Not submitted</option>
                    <option value="pending">Pending</option>
                    <option value="verified">Verified</option>
                    <option value="rejected">Rejected</option>
                  </Select>
                </Field>
                <Field label="Account status">
                  <Select
                    value={accountStatus}
                    onChange={(e) =>
                      setAccountStatus(e.target.value as UserStatus)
                    }
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="banned">Banned</option>
                  </Select>
                </Field>
              </div>

              <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-1">
                <ToggleSwitch
                  checked={whatsappOptIn}
                  onChange={setWhatsappOptIn}
                  label="WhatsApp notifications"
                  description="Get vacancy alerts, check-in codes, and booking updates on WhatsApp"
                />
                {user.whatsapp_opt_in_at && whatsappOptIn && (
                  <p className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] text-emerald-700">
                    <MessageCircle className="h-3 w-3" />
                    Opted in on {formatDate(user.whatsapp_opt_in_at)}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-zinc-100 pt-4">
                {isDirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setFullName(user.full_name || "");
                      setWhatsappOptIn(Boolean(user.whatsapp_opt_in));
                      setKycStatus(initialKyc);
                      setRole((user.role as UserRole) || "tenant");
                      setAccountStatus((user.status as UserStatus) || "active");
                      setSaveError(null);
                    }}
                  >
                    Discard
                  </Button>
                )}
                <Button
                  type="submit"
                  loading={saving}
                  className={cn("min-w-[136px]")}
                >
                  Save changes
                </Button>
              </div>
            </form>
          </div>

          {/* Danger Zone */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-rose-200/80 bg-rose-50/35 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold text-rose-900">
                Delete account
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-zinc-600">
                Permanently remove your RoomRoko account and sign out. This
                cannot be undone.
              </p>
            </div>
            <Button
              variant="danger"
              size="sm"
              className="shrink-0 whitespace-nowrap px-4"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete account
            </Button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteAccount}
        title="Delete your account?"
        description="This permanently removes your account and signs you out. Any owned properties or data may be affected."
        confirmLabel="Yes, delete account"
        loading={deleting}
      />
    </div>
  );
}
