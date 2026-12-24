import type {
  AddStaffPayload,
  Bed,
  BedLock,
  BedLockHistoryItem,
  BedLockStatus,
  BedStatus,
  CreateBedLockPayload,
  CreateBedPayload,
  CreateRoomPayload,
  CursorPage,
  HealthResponse,
  LockPolicy,
  LoginPayload,
  LoginResponse,
  ManagedProperty,
  Property,
  PropertyBasePayload,
  PropertyFilters,
  PropertyFloor,
  PropertyRoom,
  PropertyStaff,
  RegisterPayload,
  SingleProperty,
  UpdateBedPayload,
  UpdateProfilePayload,
  UpdatePropertyPayload,
  UpdateRoomPayload,
  UpdateStaffPayload,
  User,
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
};
