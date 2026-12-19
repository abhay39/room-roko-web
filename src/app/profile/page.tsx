"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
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
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { KycStatus, User, UserRole, UserStatus } from "@/lib/types";

export default function ProfilePage() {
  const { user, loading, setUser, logout, refreshUser } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <Card className="p-8">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-zinc-100 text-zinc-500">
            <UserIcon className="h-5 w-5" />
          </div>
          <h1 className="text-base font-semibold text-zinc-900">
            Sign in to view your profile
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Manage your account details, KYC status, and preferences.
          </p>
          <div className="mt-5">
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
      key={user.id}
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

  const [fullName, setFullName] = useState(user.full_name || "");
  const [whatsappOptIn, setWhatsappOptIn] = useState(
    Boolean(user.whatsapp_opt_in)
  );
  const [kycStatus, setKycStatus] = useState<KycStatus>(
    (user.kyc_status as KycStatus) || "pending"
  );
  const [role, setRole] = useState<UserRole>(
    (user.role as UserRole) || "tenant"
  );
  const [accountStatus, setAccountStatus] = useState<UserStatus>(
    (user.status as UserStatus) || "active"
  );
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      toast.success("User ID copied");
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      toast.error("Could not copy ID");
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateProfile({
        full_name: fullName.trim(),
        whatsapp_opt_in: whatsappOptIn,
        kyc_status: kycStatus,
        role,
        status: accountStatus,
      });
      setUser(updated);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        "Update failed",
        err instanceof ApiError ? err.message : "Could not save profile changes."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshSession = async () => {
    setRefreshing(true);
    try {
      await api.refreshSession();
      await refreshUser();
      toast.success("Session refreshed", "Access token rotated cleanly.");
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

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Account & Profile
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Manage your RoomRoko profile, verification metadata, and session.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleRefreshSession}
          loading={refreshing}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh token
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="h-fit p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-700 text-lg font-semibold text-white">
              {user.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-900">
                {user.full_name}
              </p>
              <p className="truncate text-xs text-zinc-500">{user.email}</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            <Badge className="bg-teal-50 text-teal-800 ring-teal-200 uppercase">
              {user.role}
            </Badge>
            <Badge
              className={
                user.kyc_status === "verified"
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : user.kyc_status === "rejected"
                  ? "bg-rose-50 text-rose-700 ring-rose-200"
                  : "bg-amber-50 text-amber-700 ring-amber-200"
              }
            >
              <ShieldCheck className="h-3 w-3" />
              KYC: {user.kyc_status}
            </Badge>
          </div>

          <dl className="mt-5 space-y-3 border-t border-zinc-100 pt-4 text-xs">
            <div>
              <dt className="text-zinc-500">User ID (share to add as staff)</dt>
              <dd className="mt-1 flex items-center gap-1.5">
                <code className="flex-1 truncate rounded bg-zinc-100 px-2 py-1 font-mono text-[11px] text-zinc-700">
                  {user.id}
                </code>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="cursor-pointer rounded-md border border-zinc-200 p-1 text-zinc-600 hover:bg-zinc-50"
                  title="Copy user ID"
                >
                  {copiedId ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-500">Phone</dt>
              <dd className="font-medium text-zinc-800">{user.phone_number}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-500">Gender</dt>
              <dd className="font-medium capitalize text-zinc-800">
                {user.gender}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-500">Member since</dt>
              <dd className="font-medium text-zinc-800">
                {formatDateTime(user.created_at)}
              </dd>
            </div>
            {user.kyc_verified_at && (
              <div className="flex justify-between gap-2">
                <dt className="text-zinc-500">KYC verified</dt>
                <dd className="font-medium text-zinc-800">
                  {formatDateTime(user.kyc_verified_at)}
                </dd>
              </div>
            )}
          </dl>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card className="p-6">
            <h2 className="text-sm font-semibold text-zinc-900">
              Profile details
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Changes persist directly via PUT /auth/update-profile.
            </p>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <Field label="Full name" required>
                <Input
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

              <ToggleSwitch
                checked={whatsappOptIn}
                onChange={setWhatsappOptIn}
                label="WhatsApp notifications"
                description="Allow vacancy alerts and booking updates via WhatsApp"
              />

              <div className="flex justify-end pt-2">
                <Button type="submit" loading={saving}>
                  Save changes
                </Button>
              </div>
            </form>
          </Card>

          <Card className="border-rose-200/80 p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-sm font-semibold text-rose-900">
                  Delete account
                </h2>
                <p className="mt-0.5 text-xs text-zinc-600">
                  Permanently remove your user account from RoomRoko. This cannot
                  be undone.
                </p>
              </div>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete account
              </Button>
            </div>
          </Card>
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
