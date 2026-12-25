export type UserRole = "tenant" | "owner" | "admin" | "caretaker";
export type UserGender = "male" | "female" | "other";
export type KycStatus = "not_submitted" | "pending" | "verified" | "rejected";
export type UserStatus = "active" | "inactive" | "banned";

export interface StaffAssignmentSummary {
  property_id: string;
  staff_role: string;
  permissions: string[];
  is_active: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  phone_number: string;
  phone_verified: boolean;
  gender: UserGender | string;
  role: UserRole | string;
  kyc_status: KycStatus | string;
  kyc_verified_at: string | null;
  is_shell: boolean;
  whatsapp_opt_in: boolean;
  whatsapp_opt_in_at: string | null;
  status: UserStatus | string;
  created_at: string;
  staff_assignments?: StaffAssignmentSummary[];
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone_number: string;
  gender: UserGender;
  role: "tenant" | "owner";
  whatsapp_opt_in: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  success: boolean;
}

export interface UpdateProfilePayload {
  full_name?: string;
  whatsapp_opt_in?: boolean;
  is_shell?: boolean;
  kyc_status?: KycStatus;
  status?: UserStatus;
  role?: UserRole;
}

export type PropertyType = "pg" | "hostel" | "co_living";
export type PropertyGender = "male" | "female" | "both";
export type BillingMode = "calendar" | "anniversary";
export type PropertyStatus =
  | "draft"
  | "pending_verification"
  | "live"
  | "suspended"
  | "inactive";

export interface GeoCoordinates {
  lat: number;
  lng: number;
  [key: string]: unknown;
}

export interface PropertyBasePayload {
  name: string;
  property_type: PropertyType;
  gender_type: PropertyGender;
  description?: string | null;
  address: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  geographical_coordinates?: GeoCoordinates | null;
  amenities?: string[] | null;
  house_rules?: string[] | null;
  food_included: boolean;
  food_menu?: Record<string, unknown> | null;
  billing_mode: BillingMode;
  rent_due_grace_days: number;
  late_fee_per_day_paisa: number;
  late_fee_cap_paisa: number;
  electricity_included: boolean;
  notice_period_days: number;
  charge_notice_shortfall: boolean;
  lock_policy_id: string | null;
  payout_account_reference?: string | null;
  min_rent_paisa: number;
  available_beds_count: number;
}

export interface UpdatePropertyPayload {
  property_id: string;
  gender_type: PropertyGender;
  description?: string | null;
  amenities?: string[] | null;
  house_rules?: string[] | null;
  food_included: boolean;
  food_menu?: Record<string, unknown> | null;
  billing_mode: BillingMode;
  rent_due_grace_days: number;
  late_fee_per_day_paisa: number;
  late_fee_cap_paisa: number;
  electricity_included: boolean;
  notice_period_days: number;
  charge_notice_shortfall: boolean;
  lock_policy_id?: string | null;
  payout_account_reference?: string | null;
  min_rent_paisa: number;
  available_beds_count: number;
  status: PropertyStatus;
}

export interface Property extends PropertyBasePayload {
  id: string;
  owner_user_id: string;
  slug: string;
  status: PropertyStatus;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ManagedProperty extends Property {
  my_staff_role?: string | null;
  my_permissions?: string[];
}

export interface PropertyOwnerInfo {
  full_name: string;
  email: string;
  gender: string;
  kyc_verified_at: string | null;
}

export interface PropertyBedSummary {
  id: string;
  property_id: string;
  room_id: string;
  bed_code: string;
  status: BedStatus;
  available_from: string | null;
  rent_override_paise: number | null;
  version: number;
  status_changed_at: string;
}

export interface PropertyRoomDetail {
  id: string;
  property_id: string;
  floor_id: string;
  room_number: number;
  sharing_type: SharingType | string;
  is_ac: boolean;
  has_attached_bathroom: boolean;
  base_rent_paisa: number;
  security_deposit_paisa: number | null;
  beds: PropertyBedSummary[];
}

export interface PropertyFloorDetail {
  id: string;
  property_id: string;
  floor_number: number;
  rooms: PropertyRoomDetail[];
}

export interface SingleProperty extends PropertyBasePayload {
  id: string;
  slug: string;
  owner: PropertyOwnerInfo;
  floors: PropertyFloorDetail[];
  status: PropertyStatus;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PageInfo {
  start_cursor: string | null;
  end_cursor: string | null;
  has_prev: boolean;
  has_next: boolean;
}

export interface CursorPage<T> {
  items: T[];
  page_info: PageInfo;
}

export interface PropertyFilters {
  city?: string;
  locality?: string;
  gender_type?: PropertyGender | "";
  property_type?: PropertyType | "";
  min_rent?: number; // paise
  max_rent?: number; // paise
  food_included?: boolean;
  electricity_included?: boolean;
  limit?: number;
  after?: string;
  before?: string;
}

export interface PropertyFloor {
  id: string;
  property_id: string;
  floor_number: number;
  created_at?: string;
  updated_at?: string;
}

export type SharingType =
  | "single_sharing"
  | "double_sharing"
  | "triple_sharing"
  | "four_sharing";

export interface PropertyRoom {
  id: string;
  property_id: string;
  floor_id: string;
  room_number: number;
  sharing_type: SharingType;
  is_ac: boolean;
  has_attached_bathroom: boolean;
  base_rent_paisa: number;
  security_deposit_paisa: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface CreateRoomPayload {
  room_number: number;
  sharing_type: SharingType;
  is_ac: boolean;
  has_attached_bathroom: boolean;
  base_rent_paisa: number;
  security_deposit_paisa: number;
}

export interface UpdateRoomPayload {
  sharing_type?: SharingType;
  is_ac?: boolean;
  has_attached_bathroom?: boolean;
  base_rent_paisa?: number;
  security_deposit_paisa?: number;
}

export type BedStatus =
  | "AVAILABLE"
  | "LOCKED"
  | "OCCUPIED"
  | "ON_NOTICE"
  | "ON_NOTICE_LOCKED"
  | "MAINTENANCE"
  | "BLOCKED";

export interface Bed {
  id: string;
  property_id: string;
  room_id: string;
  bed_code: string;
  status: BedStatus;
  available_from: string | null;
  rent_override_paise: number | null;
  current_tenancy_id: string | null;
  active_lock_id: string | null;
  version: number;
  status_changed_at: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface CreateBedPayload {
  bed_code: string;
  rent_override_paise?: number | null;
  available_from?: string | null;
}

export interface UpdateBedPayload {
  version: number;
  bed_code?: string;
  status?: BedStatus;
  available_from?: string | null;
  rent_override_paise?: number | null;
  current_tenancy_id?: string | null;
  active_lock_id?: string | null;
}

export type StaffRole = "owner" | "caretaker";

export interface StaffUserInfo {
  id: string;
  full_name: string;
  email: string;
  phone_number: string;
  role: string;
}

export interface PropertyStaff {
  id: string;
  property_id: string;
  user_id: string;
  staff_role: string;
  permissions: string[];
  is_active: boolean;
  invited_by_user_id: string | null;
  revoked_at: string | null;
  created_at?: string;
  updated_at?: string;
  user_info?: StaffUserInfo;
}

export interface AddStaffPayload {
  property_id: string;
  user_id: string;
  staff_role: "CARETAKER" | "OWNER" | "caretaker" | "owner";
  permissions?: string[];
}

export interface UpdateStaffPayload {
  user_id: string;
  staff_role?: StaffRole;
  permissions?: string[];
}

export interface HealthResponse {
  status: string;
  database: string;
}

export interface LockPolicy {
  id: string;
  name: string;
  token_amount_paise: number;
  payment_ttl_minutes: number;
  hold_hours_far: number;
  hold_hours_near: number;
  near_radius_km: string | number;
  checkin_grace_minutes: number;
  prebook_max_lead_days: number;
  prebook_grace_hours: number;
  free_withdrawals_per_month: number;
  withdraw_fee_paise: number;
  expiry_forfeit_paise: number;
  expiry_counts_as_withdrawal: boolean;
  collusion_window_days: number;
  platform_fee_on_conversion_paise: number;
  is_default: boolean;
  created_at?: string | null;
  updated_at?: string | null;
}

export type BedLockType = "IMMEDIATE" | "PRE_BOOKING";
export type BedLockStatus =
  | "INITIATED"
  | "PAYMENT_FAILED"
  | "ACTIVE_HOLD"
  | "CONVERTED_TO_TENANCY"
  | "WITHDRAWN_REFUND_PENDING"
  | "REFUNDED"
  | "EXPIRED";

export interface CreateBedLockPayload {
  bed_id: string;
  lat?: number | null;
  lng?: number | null;
  location_accuracy_m?: number | null;
  mock_location?: boolean;
  token_amount_paise?: number | null;
}

export interface BedLock {
  id: string;
  bed_id: string;
  property_id: string;
  user_id: string;
  lock_type: BedLockType;
  status: BedLockStatus;
  token_amount_paise: number;
  policy_snapshot: Record<string, unknown>;
  listed_rent_paise: number;
  listed_deposit_paise: number;
  user_lat: number | null;
  user_lng: number | null;
  location_accuracy_m: number | null;
  mock_location_reported: boolean;
  distance_km: number | null;
  is_near: boolean | null;
  hold_hours: number | null;
  payment_expires_at: string | null;
  hold_started_at: string | null;
  expires_at: string | null;
  version: number;
  created_at?: string;
  updated_at?: string;
}

export interface BedLockHistoryItem {
  id: string;
  bed_id: string;
  property_id: string;
  user_id: string;
  lock_type: BedLockType | string;
  status: BedLockStatus | string;
  token_amount_paise: number;
  policy_snapshot: Record<string, unknown>;
  listed_rent_paise: number;
  listed_deposit_paise: number;
  distance_km: number | null;
  is_near: boolean | null;
  hold_hours: number | null;
  payment_expires_at: string | null;
  hold_started_at: string | null;
  expires_at: string | null;
  release_reason: string | null;
  withdrawn_at: string | null;
  withdraw_reason: string | null;
  withdrawal_seq_in_month: number | null;
  fee_deducted_paise: number;
  forfeited_paise: number;
  expired_at: string | null;
  converted_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;

  property_name: string | null;
  property_slug: string | null;
  property_locality: string | null;
  property_city: string | null;
  property_type: string | null;
  room_number: number | null;
  sharing_type: string | null;
  is_ac: boolean | null;
  has_attached_bathroom: boolean | null;
  bed_code: string | null;
  floor_number: number | null;
  tenant_name?: string | null;
  tenant_email?: string | null;
  tenant_phone?: string | null;
}

export interface ApproveBedLockPayload {
  convert_to_tenancy?: boolean;
  check_in_date?: string | null;
  security_deposit_paid_paise?: number;
  token_adjusted_against?: "FIRST_RENT" | "SECURITY_DEPOSIT";
  offline_note?: string | null;
}

export interface ApproveBedLockResponse {
  id: string;
  bed_id: string;
  property_id: string;
  status: string;
  hold_started_at: string | null;
  expires_at: string | null;
  converted_tenancy_id: string | null;
  bed_status: string;
}

export interface OwnerCancelLockPayload {
  reason?: string | null;
}

export interface WithdrawalQuota {
  month: string; // e.g. "2026-12"
  used: number;
  free_limit: number;
  next_withdraw_fee_paise: number;
}

export interface BedLockDetail extends BedLockHistoryItem {
  seconds_remaining: number;
  checkin_code: string | null;
  tenant_name: string | null;
  tenant_phone: string | null;
  bed_status: string | null;
}

export interface WithdrawBedLockPayload {
  reason?: string | null;
}

export interface WithdrawBedLockResponse {
  id: string;
  bed_id: string;
  property_id: string;
  status: string;
  release_reason: string | null;
  withdrawn_at: string | null;
  withdraw_reason: string | null;
  withdrawal_seq_in_month: number | null;
  token_amount_paise: number;
  fee_deducted_paise: number;
  refund_amount_paise: number;
  quota_consumed: boolean;
  bed_released: boolean;
  eta_text: string;
}

export type TenancySource =
  | "PLATFORM_LOCK"
  | "OWNER_DIRECT"
  | "PLATFORM_ASSISTED";

export type TenancyStatus =
  | "ACTIVE"
  | "NOTICE_PERIOD"
  | "SETTLEMENT_PENDING"
  | "CLOSED";

export type TokenAdjustedAgainst = "FIRST_RENT" | "SECURITY_DEPOSIT";

export interface Tenancy {
  id: string;
  property_id: string;
  room_id: string;
  bed_id: string;
  tenant_user_id: string;
  source: TenancySource | string;
  bed_lock_id: string | null;
  status: TenancyStatus | string;
  check_in_date: string;
  notice_date: string | null;
  notice_raised_by: string | null;
  expected_vacate_date: string | null;
  actual_vacate_date: string | null;
  agreed_rent_paise: number;
  security_deposit_paise: number;
  security_deposit_paid_paise: number;
  token_adjusted_paise: number;
  token_adjusted_against: TokenAdjustedAgainst | string | null;
  billing_anchor_day: number;
  last_billed_until: string | null;
  kyc_status: string;
  settlement_invoice_id: string | null;
  created_by: string | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;

  property_name: string | null;
  property_slug: string | null;
  property_locality: string | null;
  property_city: string | null;
  floor_number: number | null;
  room_number: number | null;
  sharing_type: string | null;
  is_ac: boolean | null;
  has_attached_bathroom: boolean | null;
  bed_code: string | null;
  tenant_name: string | null;
  tenant_email: string | null;
  tenant_phone: string | null;
  notice_shortfall_days: number | null;
}

export interface CreateTenancyPayload {
  bed_id: string;
  tenant_user_id?: string | null;
  source: TenancySource;
  bed_lock_id?: string | null;
  check_in_date: string;
  agreed_rent_paise?: number | null;
  security_deposit_paise?: number | null;
  security_deposit_paid_paise?: number;
  token_adjusted_paise?: number;
  token_adjusted_against?: TokenAdjustedAgainst | null;
  billing_anchor_day?: number | null;
  kyc_status?: KycStatus | null;
}

export interface RaiseNoticePayload {
  expected_vacate_date: string;
  notice_date?: string | null;
}

export interface VacateTenancyPayload {
  actual_vacate_date?: string | null;
}

export interface CloseTenancyPayload {
  settlement_invoice_id?: string | null;
}

export const ALL_PERMISSIONS = [
  "property_edit",
  "room_bed_setup",
  "bed_status_update",
  "checkin_confirm",
  "tenant_add",
  "tenant_kyc_view",
  "vacate_mark",
  "meter_reading",
  "offline_payment_record",
  "settlement_finalize",
  "invoice_adjust_void",
  "rent_change",
  "financial_reports",
] as const;

export const CARETAKER_ALLOWED_PERMISSIONS = [
  "bed_status_update",
  "checkin_confirm",
  "tenant_add",
  "tenant_kyc_view",
  "vacate_mark",
  "meter_reading",
  "room_bed_setup",
  "offline_payment_record",
] as const;

export const BED_STATUSES: BedStatus[] = [
  "AVAILABLE",
  "LOCKED",
  "OCCUPIED",
  "ON_NOTICE",
  "ON_NOTICE_LOCKED",
  "MAINTENANCE",
  "BLOCKED",
];

// ---------------- Billing, Invoices & Meter Readings ----------------

export type MeterReadingType =
  | "PERIODIC"
  | "CHECKIN"
  | "VACATE"
  | "METER_REPLACED";

export type InvoiceType =
  | "FIRST_MONTH"
  | "MONTHLY"
  | "FINAL_SETTLEMENT"
  | "ADHOC";

export type InvoiceStatus =
  | "DRAFT"
  | "ISSUED"
  | "PARTIALLY_PAID"
  | "PAID"
  | "OVERDUE"
  | "VOID"
  | "SETTLED_REFUND_DUE"
  | "SETTLED_REFUNDED";

export type OfflinePaymentMode = "CASH" | "UPI" | "BANK";

export interface MeterReading {
  id: string;
  property_id: string;
  room_id: string;
  room_number: number | null;
  floor_number: number | null;
  reading_date: string;
  reading_value: string | number;
  reading_type: MeterReadingType | string;
  photo_ref: string | null;
  notes: string | null;
  recorded_by: string | null;
  created_at: string;
}

export interface CreateMeterReadingPayload {
  room_id: string;
  reading_date: string;
  reading_value: number;
  reading_type: MeterReadingType;
  photo_ref?: string | null;
  notes?: string | null;
}

export interface InvoiceLineItem {
  id: string;
  invoice_id: string;
  item_type: string;
  description: string;
  quantity: string | number;
  unit_amount_paise: number;
  amount_paise: number;
  meta: Record<string, unknown> | null;
  created_at: string;
}

export interface OfflinePayment {
  id: string;
  invoice_id: string;
  property_id: string;
  tenant_user_id: string;
  amount_paise: number;
  mode: OfflinePaymentMode | string;
  reference: string | null;
  paid_on: string;
  note: string | null;
  recorded_by: string;
  recorded_by_name: string | null;
  created_at: string;
}

export interface Invoice {
  id: string;
  invoice_number: string;
  property_id: string;
  tenancy_id: string;
  tenant_user_id: string;
  parent_invoice_id: string | null;
  invoice_type: InvoiceType | string;
  period_start: string;
  period_end: string;
  subtotal_paise: number;
  credits_paise: number;
  total_paise: number;
  amount_paid_paise: number;
  balance_due_paise: number;
  status: InvoiceStatus | string;
  due_date: string;
  issued_at: string | null;
  voided_at: string | null;
  void_reason: string | null;
  notes: string | null;
  emailed_at: string | null;
  emailed_to: string | null;
  email_count: number;
  refund_mode: string | null;
  refund_reference: string | null;
  refunded_at: string | null;
  version: number;
  created_at: string;
  updated_at: string;

  property_name: string | null;
  property_address: string | null;
  owner_name: string | null;
  owner_email: string | null;
  floor_number: number | null;
  room_number: number | null;
  bed_code: string | null;
  tenant_name: string | null;
  tenant_email: string | null;
  tenant_phone: string | null;

  line_items: InvoiceLineItem[];
  payments: OfflinePayment[];
}

export interface BillingRunPayload {
  period_start?: string | null;
  dry_run?: boolean;
  send_email?: boolean;
  include_late_fees?: boolean;
}

export interface BillingRunItem {
  tenancy_id: string;
  tenant_name: string | null;
  tenant_email: string | null;
  room_number: number | null;
  bed_code: string | null;
  period_start: string;
  period_end: string;
  total_paise: number;
  action: "created" | "would_create" | "skipped_existing";
  invoice_id: string | null;
  invoice_number: string | null;
  email_status: string | null;
}

export interface BillingRunResponse {
  property_id: string;
  dry_run: boolean;
  generated: number;
  skipped: number;
  emailed: number;
  items: BillingRunItem[];
}

export interface EmailInvoiceResponse {
  invoice_id: string;
  invoice_number: string;
  recipient: string;
  subject: string;
  delivery_status: "sent" | "saved_local" | "failed";
  saved_path: string | null;
  error: string | null;
}

export interface RecordOfflinePaymentPayload {
  amount_paise: number;
  mode: OfflinePaymentMode;
  reference?: string | null;
  paid_on?: string | null;
  note?: string | null;
  send_receipt_email?: boolean;
}

export interface CreateCustomInvoicePayload {
  invoice_type: "ADHOC" | "MONTHLY" | "FIRST_MONTH";
  period_start?: string | null;
  period_end?: string | null;
  due_date?: string | null;
  notes?: string | null;
  line_items: Array<{
    item_type: string;
    description: string;
    amount_paise: number;
  }>;
  send_email?: boolean;
}

export interface SettlementLinePreview {
  item_type: string;
  description: string;
  quantity: string | number;
  unit_amount_paise: number;
  amount_paise: number;
  meta: Record<string, unknown>;
}

export interface SettlementPreviewResponse {
  tenancy_id: string;
  actual_vacate_date: string;
  lines: SettlementLinePreview[];
  charges_paise: number;
  credits_paise: number;
  net_paise: number;
  direction: "TENANT_PAYS" | "OWNER_REFUNDS" | "SETTLED";
}

export interface MarkRefundedPayload {
  mode: OfflinePaymentMode;
  reference: string;
  paid_on?: string | null;
  notes?: string | null;
  send_email?: boolean;
}
