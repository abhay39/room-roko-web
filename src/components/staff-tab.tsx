"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Check,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  Modal,
  Select,
  Skeleton,
} from "./ui";
import { api, ApiError } from "@/lib/api";
import { cn, permissionLabel } from "@/lib/format";
import {
  CARETAKER_ALLOWED_PERMISSIONS,
  type PropertyStaff,
  type StaffRole,
} from "@/lib/types";

export function StaffTab({ propertyId }: { propertyId: string }) {
  const { user } = useAuth();
  const toast = useToast();
  const isOwnerOrAdmin = user?.role === "owner" || user?.role === "admin";

  const [staff, setStaff] = useState<PropertyStaff[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [newUserId, setNewUserId] = useState("");
  const [newRole, setNewRole] = useState<"CARETAKER" | "OWNER">("CARETAKER");
  const [adding, setAdding] = useState(false);

  // Edit modal
  const [editing, setEditing] = useState<PropertyStaff | null>(null);
  const [editRole, setEditRole] = useState<StaffRole>("caretaker");
  const [editPermissions, setEditPermissions] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Delete dialog
  const [toDelete, setToDelete] = useState<PropertyStaff | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getStaff(propertyId);
      setStaff(list);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not load property staff."
      );
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadStaff();
    }, 0);
    return () => window.clearTimeout(id);
  }, [loadStaff]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    setAdding(true);
    try {
      await api.addStaff({
        property_id: propertyId,
        user_id: newUserId.trim(),
        staff_role: newRole,
      });
      toast.success("Staff member added", `Assigned role ${newRole}.`);
      setAddOpen(false);
      setNewUserId("");
      setNewRole("CARETAKER");
      await loadStaff();
    } catch (err) {
      toast.error(
        "Could not add staff",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setAdding(false);
    }
  };

  const openEdit = async (member: PropertyStaff) => {
    let detailed = member;
    try {
      detailed = await api.getStaffMember(propertyId, member.user_id);
    } catch {
      // Fallback to list row
    }
    setEditing(detailed);
    setEditRole(
      detailed.staff_role.toLowerCase() === "owner" ? "owner" : "caretaker"
    );
    setEditPermissions(detailed.permissions || []);
  };

  const togglePermission = (perm: string) => {
    setEditPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const allowed = editPermissions.filter((p) =>
        (CARETAKER_ALLOWED_PERMISSIONS as readonly string[]).includes(p)
      );
      await api.updateStaff(propertyId, editing.user_id, {
        user_id: editing.user_id,
        staff_role: editRole,
        permissions: allowed,
      });
      toast.success("Staff permissions updated");
      setEditing(null);
      await loadStaff();
    } catch (err) {
      toast.error(
        "Could not update staff",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
      await api.deleteStaff(propertyId, toDelete.user_id);
      toast.success("Staff member removed");
      setToDelete(null);
      await loadStaff();
    } catch (err) {
      toast.error(
        "Could not remove staff",
        err instanceof ApiError ? err.message : undefined
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            Staff & Permissions
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Assign caretakers or co-owners and control grantable permissions per
            property.
          </p>
        </div>

        {isOwnerOrAdmin && (
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            Add staff
          </Button>
        )}
      </div>

      {error ? (
        <EmptyState
          icon={<Users className="h-5 w-5 text-rose-500" />}
          title="Could not load staff"
          description={error}
          action={
            <Button variant="secondary" onClick={loadStaff}>
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : staff.length === 0 ? (
        <EmptyState
          icon={<Users className="h-5 w-5" />}
          title="No staff assigned"
          description="Add a caretaker using their user ID (visible on their Profile page) to delegate check-ins, meter readings, and bed updates."
          action={
            isOwnerOrAdmin && (
              <Button size="sm" onClick={() => setAddOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add first staff member
              </Button>
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {staff.map((member) => {
            const isOwnerRole = member.staff_role.toLowerCase() === "owner";
            return (
              <Card key={member.id} className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          isOwnerRole
                            ? "bg-teal-50 text-teal-800 ring-teal-200 uppercase"
                            : "bg-zinc-100 text-zinc-700 ring-zinc-200 uppercase"
                        }
                      >
                        <ShieldCheck className="h-3 w-3" />
                        {member.staff_role}
                      </Badge>
                      <Badge
                        className={
                          member.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-rose-50 text-rose-700 ring-rose-200"
                        }
                      >
                        {member.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="mt-2.5 truncate font-mono text-xs text-zinc-700">
                      User: {member.user_id}
                    </p>
                  </div>

                  {isOwnerOrAdmin && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openEdit(member)}
                        title="Edit permissions"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                        onClick={() => setToDelete(member)}
                        title="Remove staff"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap gap-1.5 border-t border-zinc-100 pt-3">
                  {member.permissions && member.permissions.length > 0 ? (
                    member.permissions.map((perm) => (
                      <span
                        key={perm}
                        className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600"
                      >
                        {permissionLabel(perm)}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-zinc-400">
                      No permissions assigned
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Staff Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add staff member"
        description="Default permissions are applied automatically based on the selected role."
        size="sm"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <Field
            label="User UUID"
            hint="Copy it from the user's Profile page"
            required
          >
            <Input
              className="font-mono text-xs"
              placeholder="00000000-0000-0000-0000-000000000000"
              value={newUserId}
              onChange={(e) => setNewUserId(e.target.value)}
              required
            />
          </Field>
          <Field label="Role" required>
            <Select
              value={newRole}
              onChange={(e) =>
                setNewRole(e.target.value as "CARETAKER" | "OWNER")
              }
            >
              <option value="CARETAKER">Caretaker</option>
              <option value="OWNER">Owner</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={adding}>
              Add member
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit staff permissions"
        description={
          editing?.user_info
            ? `${editing.user_info.full_name} (${editing.user_info.email})`
            : editing
            ? `User ID: ${editing.user_id}`
            : undefined
        }
      >
        {editing && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <Field label="Role">
              <Select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value as StaffRole)}
              >
                <option value="caretaker">Caretaker</option>
                <option value="owner">Owner</option>
              </Select>
            </Field>

            <div>
              <span className="mb-2 block text-xs font-medium text-zinc-700">
                Caretaker-allowed permissions
              </span>
              <p className="mb-3 text-[11px] text-zinc-500">
                Financial, settlement, rent-change, and invoice void permissions
                are hard-locked to Owners.
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {CARETAKER_ALLOWED_PERMISSIONS.map((perm) => {
                  const selected = editPermissions.includes(perm);
                  return (
                    <button
                      key={perm}
                      type="button"
                      onClick={() => togglePermission(perm)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors",
                        selected
                          ? "border-teal-600 bg-teal-50/70 text-teal-900"
                          : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                      )}
                    >
                      <span>{permissionLabel(perm)}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-teal-700" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4">
              <Button variant="secondary" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                Save permissions
              </Button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={handleDelete}
        title="Remove staff member?"
        description="This revokes their access to manage this property."
        confirmLabel="Remove member"
        loading={deleting}
      />
    </div>
  );
}
