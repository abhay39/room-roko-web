import type {
  AddStaffPayload,
  ApproveBedLockPayload,
  ApproveBedLockResponse,
  Bed,
  BedLock,
  BedLockDetail,
  BedLockHistoryItem,
  BedLockStatus,
  BedStatus,
  BillingRunPayload,
  BillingRunResponse,
  CloseTenancyPayload,
  CreateBedLockPayload,
  CreateBedPayload,
  CreateCustomInvoicePayload,
  CreateMeterReadingPayload,
  CreateRoomPayload,
  CreateTenancyPayload,
  CursorPage,
  EmailInvoiceResponse,
  HealthResponse,
  Invoice,
  LockPolicy,
  LoginPayload,
  LoginResponse,
  ManagedProperty,
  MarkRefundedPayload,
  MeterReading,
  OwnerCancelLockPayload,
  Property,
  PropertyBasePayload,
  PropertyFilters,
  PropertyFloor,
  PropertyRoom,
  PropertyStaff,
  RaiseNoticePayload,
  RecordOfflinePaymentPayload,
  RegisterPayload,
  SettlementPreviewResponse,
  SingleProperty,
  Tenancy,
  TenancyStatus,
  UpdateBedPayload,
  UpdateProfilePayload,
  UpdatePropertyPayload,
  UpdateRoomPayload,
  UpdateStaffPayload,
  User,
  VacateTenancyPayload,
  WithdrawBedLockPayload,
  WithdrawBedLockResponse,
  WithdrawalQuota,
} from "./types";

const API_VERSION = process.env.NEXT_PUBLIC_API_VERSION || "v1";
const BASE_PROXY = "/api/backend";
const API_PREFIX = `${BASE_PROXY}/${API_VERSION}`;

const ACCESS_TOKEN_KEY = "roomroko_access_token";
const REFRESH_TOKEN_KEY = "roomroko_refresh_token";

export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;
  code?: string;

  constructor(
    message: string,
    status: number,
    options?: { fields?: Record<string, string>; code?: string }
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fields = options?.fields;
    this.code = options?.code;
  }
}

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(REFRESH_TOKEN_KEY);
}

export function setTokens(accessToken: string, refreshToken: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
}

export function clearTokens(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(REFRESH_TOKEN_KEY);
}

function parseErrorBody(status: number, body: unknown): ApiError {
  if (body && typeof body === "object") {
    const obj = body as Record<string, unknown>;
    if (obj.error && typeof obj.error === "object") {
      const err = obj.error as Record<string, unknown>;
      return new ApiError(
        typeof err.message === "string" ? err.message : `Request failed (${status})`,
        status,
        {
          code: typeof err.code === "string" ? err.code : undefined,
          fields:
            err.fields && typeof err.fields === "object"
              ? (err.fields as Record<string, string>)
              : undefined,
        }
      );
    }
    if (typeof obj.detail === "string") {
      return new ApiError(obj.detail, status);
    }
    if (Array.isArray(obj.detail) && obj.detail.length > 0) {
      const first = obj.detail[0] as { msg?: string };
      return new ApiError(first?.msg || `Validation error (${status})`, status);
    }
    if (typeof obj.message === "string") {
      return new ApiError(obj.message, status);
    }
  }
  return new ApiError(
    status === 502 || status === 503 || status === 504
      ? "Cannot reach the backend server. Make sure FastAPI is running on port 8000."
      : `Request failed (${status})`,
    status
  );
}

let refreshPromise: Promise<string | null> | null = null;

async function attemptTokenRefresh(): Promise<string | null> {
  const refresh = getRefreshToken();
  if (!refresh) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_PREFIX}/auth/refresh-token`, {
          method: "PATCH",
          headers: {
            Authorization: `Bearer ${refresh}`,
          },
        });
        if (!res.ok) {
          clearTokens();
          return null;
        }
        const data = (await res.json()) as LoginResponse;
        if (data.access_token && data.refresh_token) {
          setTokens(data.access_token, data.refresh_token);
          return data.access_token;
        }
        return null;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  auth?: boolean;
  retryOn401?: boolean;
  rawPath?: boolean;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    body,
    auth = false,
    retryOn401 = true,
    rawPath = false,
    headers: customHeaders,
    ...rest
  } = options;

  const url = rawPath ? `${BASE_PROXY}${path}` : `${API_PREFIX}${path}`;
  const headers = new Headers(customHeaders);

  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (auth) {
    const token = getAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  const res = await fetch(url, {
    ...rest,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });

  if (res.status === 401 && auth && retryOn401 && !path.includes("/auth/refresh-token")) {
    const newToken = await attemptTokenRefresh();
    if (newToken) {
      return request<T>(path, { ...options, retryOn401: false });
    }
  }

  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await res.json().catch(() => null) : await res.text().catch(() => null);

  if (!res.ok) {
    throw parseErrorBody(res.status, payload);
  }

  return payload as T;
}

export const api = {
  // Health
  health: () => request<HealthResponse>("/health", { rawPath: true }),

  // Auth
  register: (payload: RegisterPayload) =>
    request<User>("/auth/register", { method: "POST", body: payload }),

  login: async (payload: LoginPayload) => {
    const res = await request<LoginResponse>("/auth/login", {
      method: "POST",
      body: payload,
    });
    setTokens(res.access_token, res.refresh_token);
    return res;
  },

  refreshSession: async () => {
    const token = await attemptTokenRefresh();
    if (!token) throw new ApiError("Session expired. Please sign in again.", 401);
    return token;
  },

  me: () => request<User>("/auth/me", { auth: true }),

  updateProfile: (payload: UpdateProfilePayload) =>
    request<User>("/auth/update-profile", {
      method: "PUT",
      body: payload,
      auth: true,
    }),

  deleteAccount: () =>
    request<{ detail: string }>("/auth/delete-account", {
      method: "DELETE",
      auth: true,
    }),

  // Properties (Public)
  listProperties: (filters: PropertyFilters = {}) => {
    const params = new URLSearchParams();
    if (filters.limit) params.set("limit", String(filters.limit));
    if (filters.after) params.set("after", filters.after);
    if (filters.before) params.set("before", filters.before);
    if (filters.city?.trim()) params.set("city", filters.city.trim());
    if (filters.locality?.trim()) params.set("locality", filters.locality.trim());
    if (filters.gender_type) params.set("gender_type", filters.gender_type);
    if (filters.property_type) params.set("property_type", filters.property_type);
    if (filters.min_rent !== undefined && filters.min_rent > 0) {
      params.set("min_rent", String(filters.min_rent));
    }
    if (filters.max_rent !== undefined && filters.max_rent > 0) {
      params.set("max_rent", String(filters.max_rent));
    }
    if (filters.food_included !== undefined) {
      params.set("food_included", String(filters.food_included));
    }
    if (filters.electricity_included !== undefined) {
      params.set("electricity_included", String(filters.electricity_included));
    }
    const qs = params.toString();
    return request<CursorPage<Property>>(`/properties${qs ? `?${qs}` : ""}`);
  },

  getPropertyDetails: (propertyRef: string) =>
    request<SingleProperty>(
      `/properties/get-property-details/${encodeURIComponent(propertyRef)}`
    ),

  // Properties (Owner / Staff)
  listMyProperties: () =>
    request<ManagedProperty[]>("/properties/list-my-properties", { auth: true }),

  createProperty: (payload: PropertyBasePayload) =>
    request<Property>("/properties/add-new-property", {
      method: "POST",
      body: payload,
      auth: true,
    }),

  updateProperty: (payload: UpdatePropertyPayload) =>
    request<Property>("/properties/update-my-property", {
      method: "PUT",
      body: payload,
      auth: true,
    }),

  deleteProperty: (propertyId: string) =>
    request<{ message: string }>(`/properties/get-property-details/${propertyId}`, {
      method: "DELETE",
      auth: true,
    }),

  // Floors
  getFloors: (propertyId: string) =>
    request<PropertyFloor[]>(`/property_floor/get-floors/${propertyId}`, {
      auth: true,
    }),

  addFloorsBulk: (propertyId: string, floors: number) =>
    request<PropertyFloor[]>(`/property_floor/add-floors/${propertyId}`, {
      method: "POST",
      body: { floors },
      auth: true,
    }),

  addSingleFloor: (propertyId: string, floorNumber: number) =>
    request<PropertyFloor>(`/property_floor/add-floor/${propertyId}`, {
      method: "PATCH",
      body: { floors: floorNumber },
      auth: true,
    }),

  deleteFloor: (propertyId: string, floorNumber: number) =>
    request<{ message: string }>(
      `/property_floor/delete-floor/${propertyId}/${floorNumber}`,
      { method: "DELETE", auth: true }
    ),

  // Rooms
  getRooms: (propertyId: string, floorId: string) =>
    request<PropertyRoom[]>(
      `/property_floor_rooms/get-rooms/${propertyId}/${floorId}`,
      { auth: true }
    ),

  createRoom: (propertyId: string, floorId: string, payload: CreateRoomPayload) =>
    request<PropertyRoom>(
      `/property_floor_rooms/create-rooms/${propertyId}/${floorId}`,
      { method: "POST", body: payload, auth: true }
    ),

  updateRoom: (
    propertyId: string,
    floorId: string,
    roomId: string,
    payload: UpdateRoomPayload
  ) =>
    request<PropertyRoom>(
      `/property_floor_rooms/update-room-info/${propertyId}/${floorId}/${roomId}`,
      { method: "PATCH", body: payload, auth: true }
    ),

  deleteRoom: (propertyId: string, floorId: string, roomId: string) =>
    request<{ message: string }>(
      `/property_floor_rooms/delete-room-info/${propertyId}/${floorId}/${roomId}`,
      { method: "DELETE", auth: true }
    ),

  // Beds
  getBeds: (propertyId: string, roomId: string, status?: BedStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<Bed[]>(`/beds/get-beds/${propertyId}/${roomId}${qs}`, {
      auth: true,
    });
  },

  getBedInfo: (propertyId: string, roomId: string, bedId: string) =>
    request<Bed>(`/beds/get-bed-info/${propertyId}/${roomId}/${bedId}`, {
      auth: true,
    }),

  createBed: (propertyId: string, roomId: string, payload: CreateBedPayload) =>
    request<Bed>(`/beds/create-bed/${propertyId}/${roomId}`, {
      method: "POST",
      body: payload,
      auth: true,
    }),

  updateBed: (
    propertyId: string,
    roomId: string,
    bedId: string,
    payload: UpdateBedPayload
  ) =>
    request<Bed>(`/beds/update-bed-info/${propertyId}/${roomId}/${bedId}`, {
      method: "PATCH",
      body: payload,
      auth: true,
    }),

  deleteBed: (
    propertyId: string,
    roomId: string,
    bedId: string,
    version?: number
  ) => {
    const qs = version ? `?version=${version}` : "";
    return request<{ message: string }>(
      `/beds/delete-bed-info/${propertyId}/${roomId}/${bedId}${qs}`,
      { method: "DELETE", auth: true }
    );
  },

  // Staff
  getStaff: (propertyId: string) =>
    request<PropertyStaff[]>(`/property_staff/${propertyId}/staff`, {
      auth: true,
    }),

  getStaffMember: (propertyId: string, staffUserId: string) =>
    request<PropertyStaff>(
      `/property_staff/${propertyId}/staff/${staffUserId}`,
      { auth: true }
    ),

  addStaff: (payload: AddStaffPayload) =>
    request<PropertyStaff>(`/property_staff/add-staff`, {
      method: "POST",
      body: payload,
      auth: true,
    }),

  updateStaff: (
    propertyId: string,
    staffUserId: string,
    payload: UpdateStaffPayload
  ) =>
    request<{ message: string; staff: PropertyStaff }>(
      `/property_staff/${propertyId}/staff/${staffUserId}`,
      { method: "PATCH", body: payload, auth: true }
    ),

  deleteStaff: (propertyId: string, staffUserId: string) =>
    request<{ message: string }>(
      `/property_staff/${propertyId}/staff/${staffUserId}`,
      { method: "DELETE", auth: true }
    ),

  // Lock Policies
  listLockPolicies: () => request<LockPolicy[]>("/lock-policies"),

  getDefaultLockPolicy: () => request<LockPolicy>("/lock-policies/default"),

  getLockPolicy: (policyId: string) =>
    request<LockPolicy>(`/lock-policies/${encodeURIComponent(policyId)}`),

  // Bed Lock
  createBedLock: (payload: CreateBedLockPayload) =>
    request<BedLock>("/bed_lock/bed-lock", {
      method: "POST",
      body: payload,
      auth: true,
    }),

  getBedLockHistory: (status?: BedLockStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<BedLockHistoryItem[]>(`/bed_lock/bed-lock-history${qs}`, {
      auth: true,
    });
  },

  getWithdrawalQuota: () =>
    request<WithdrawalQuota>("/bed_lock/me/withdrawal-quota", {
      auth: true,
    }),

  getBedLockDetail: (bedLockId: string) =>
    request<BedLockDetail>(`/bed_lock/bed-lock/${encodeURIComponent(bedLockId)}`, {
      auth: true,
    }),

  withdrawBedLock: (bedLockId: string, payload: WithdrawBedLockPayload = {}) =>
    request<WithdrawBedLockResponse>(
      `/bed_lock/bed-lock/${encodeURIComponent(bedLockId)}/withdraw`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  getPropertyBedLocks: (propertyId: string, status?: BedLockStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<BedLockHistoryItem[]>(
      `/bed_lock/property/${encodeURIComponent(propertyId)}${qs}`,
      { auth: true }
    );
  },

  approveBedLock: (
    bedLockId: string,
    payload: ApproveBedLockPayload = {}
  ) =>
    request<ApproveBedLockResponse>(
      `/bed_lock/bed-lock/${encodeURIComponent(bedLockId)}/approve`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  ownerCancelBedLock: (
    bedLockId: string,
    payload: OwnerCancelLockPayload = {}
  ) =>
    request<{ id: string; status: string; release_reason: string; message: string }>(
      `/bed_lock/bed-lock/${encodeURIComponent(bedLockId)}/owner-cancel`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  // Tenancies
  createTenancy: (payload: CreateTenancyPayload) =>
    request<Tenancy>("/tenancies", {
      method: "POST",
      body: payload,
      auth: true,
    }),

  getMyTenancies: (status?: TenancyStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<Tenancy[]>(`/tenancies/my-tenancies${qs}`, {
      auth: true,
    });
  },

  getPropertyTenancies: (propertyId: string, status?: TenancyStatus) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<Tenancy[]>(
      `/tenancies/property/${encodeURIComponent(propertyId)}${qs}`,
      { auth: true }
    );
  },

  getTenancyDetail: (tenancyId: string) =>
    request<Tenancy>(`/tenancies/${encodeURIComponent(tenancyId)}`, {
      auth: true,
    }),

  raiseNotice: (tenancyId: string, payload: RaiseNoticePayload) =>
    request<Tenancy>(
      `/tenancies/${encodeURIComponent(tenancyId)}/raise-notice`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  withdrawNotice: (tenancyId: string) =>
    request<Tenancy>(
      `/tenancies/${encodeURIComponent(tenancyId)}/withdraw-notice`,
      {
        method: "POST",
        auth: true,
      }
    ),

  vacateTenancy: (tenancyId: string, payload: VacateTenancyPayload = {}) =>
    request<Tenancy>(
      `/tenancies/${encodeURIComponent(tenancyId)}/vacate`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  closeTenancy: (tenancyId: string, payload: CloseTenancyPayload = {}) =>
    request<Tenancy>(
      `/tenancies/${encodeURIComponent(tenancyId)}/close`,
      {
        method: "POST",
        body: payload,
        auth: true,
      }
    ),

  // Billing, Meter Readings & Invoices
  createMeterReading: (
    propertyId: string,
    payload: CreateMeterReadingPayload
  ) =>
    request<MeterReading>(
      `/billing/properties/${encodeURIComponent(propertyId)}/meter-readings`,
      { method: "POST", body: payload, auth: true }
    ),

  listMeterReadings: (propertyId: string, roomId?: string) => {
    const qs = roomId ? `?room_id=${encodeURIComponent(roomId)}` : "";
    return request<MeterReading[]>(
      `/billing/properties/${encodeURIComponent(propertyId)}/meter-readings${qs}`,
      { auth: true }
    );
  },

  runBilling: (propertyId: string, payload: BillingRunPayload = {}) =>
    request<BillingRunResponse>(
      `/billing/properties/${encodeURIComponent(propertyId)}/run`,
      { method: "POST", body: payload, auth: true }
    ),

  listPropertyInvoices: (
    propertyId: string,
    opts?: { status?: string; month?: string }
  ) => {
    const params = new URLSearchParams();
    if (opts?.status) params.set("status", opts.status);
    if (opts?.month) params.set("month", opts.month);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return request<Invoice[]>(
      `/billing/properties/${encodeURIComponent(propertyId)}/invoices${qs}`,
      { auth: true }
    );
  },

  listMyInvoices: (status?: string) => {
    const qs = status ? `?status=${encodeURIComponent(status)}` : "";
    return request<Invoice[]>(`/billing/my-invoices${qs}`, { auth: true });
  },

  createCustomInvoice: (
    tenancyId: string,
    payload: CreateCustomInvoicePayload
  ) =>
    request<Invoice>(
      `/billing/tenancies/${encodeURIComponent(tenancyId)}/invoice`,
      { method: "POST", body: payload, auth: true }
    ),

  getInvoiceDetail: (invoiceId: string) =>
    request<Invoice>(`/billing/invoices/${encodeURIComponent(invoiceId)}`, {
      auth: true,
    }),

  getInvoiceEmailPreviewHtml: async (invoiceId: string): Promise<string> => {
    const token = getAccessToken();
    const res = await fetch(
      `${API_PREFIX}/billing/invoices/${encodeURIComponent(invoiceId)}/email-preview`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        cache: "no-store",
      }
    );
    if (!res.ok) {
      throw new ApiError("Could not load invoice preview", res.status);
    }
    return res.text();
  },

  sendInvoiceEmail: (invoiceId: string, toEmail?: string) =>
    request<EmailInvoiceResponse>(
      `/billing/invoices/${encodeURIComponent(invoiceId)}/send-email`,
      {
        method: "POST",
        body: toEmail ? { to_email: toEmail } : {},
        auth: true,
      }
    ),

  recordOfflinePayment: (
    invoiceId: string,
    payload: RecordOfflinePaymentPayload
  ) =>
    request<Invoice>(
      `/billing/invoices/${encodeURIComponent(invoiceId)}/offline-payment`,
      { method: "POST", body: payload, auth: true }
    ),

  addInvoiceAdjustment: (
    invoiceId: string,
    payload: {
      item_type: string;
      description: string;
      amount_paise: number;
      send_email?: boolean;
    }
  ) =>
    request<Invoice>(
      `/billing/invoices/${encodeURIComponent(invoiceId)}/adjustments`,
      { method: "POST", body: payload, auth: true }
    ),

  voidInvoice: (invoiceId: string, reason: string) =>
    request<Invoice>(
      `/billing/invoices/${encodeURIComponent(invoiceId)}/void`,
      { method: "POST", body: { reason }, auth: true }
    ),

  previewSettlement: (
    tenancyId: string,
    payload: {
      actual_vacate_date?: string | null;
      electricity_paise?: number;
      damages?: Array<{
        description: string;
        amount_paise: number;
        photo_ref?: string | null;
      }>;
    } = {}
  ) =>
    request<SettlementPreviewResponse>(
      `/billing/tenancies/${encodeURIComponent(tenancyId)}/settlement/preview`,
      { method: "POST", body: payload, auth: true }
    ),

  finalizeSettlement: (
    tenancyId: string,
    payload: {
      actual_vacate_date?: string | null;
      electricity_paise?: number;
      damages?: Array<{
        description: string;
        amount_paise: number;
        photo_ref?: string | null;
      }>;
      notes?: string | null;
      send_email?: boolean;
    } = {}
  ) =>
    request<Invoice>(
      `/billing/tenancies/${encodeURIComponent(tenancyId)}/settlement/finalize`,
      { method: "POST", body: payload, auth: true }
    ),

  markSettlementRefunded: (
    tenancyId: string,
    payload: MarkRefundedPayload
  ) =>
    request<Invoice>(
      `/billing/tenancies/${encodeURIComponent(tenancyId)}/settlement/mark-refunded`,
      { method: "POST", body: payload, auth: true }
    ),
};
