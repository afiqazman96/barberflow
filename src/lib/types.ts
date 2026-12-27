export type UserRole =
  | "super-admin"
  | "owner"
  | "cashier"
  | "staff"
  | "customer";

export type StaffStatus = "off-duty" | "available" | "busy" | "break";

export type QueueStatus =
  | "waiting"
  | "called"
  | "in-service"
  | "awaiting-payment"
  | "completed"
  | "no-show"
  | "cancelled";

export type BookingStatus =
  | "confirmed"
  | "checked-in"
  | "in-service"
  | "completed"
  | "no-show"
  | "cancelled";

export type PaymentMethod = "cash" | "card" | "qr";

export type CommissionType =
  | "fixed"
  | "percentage"
  | "service-based"
  | "product-based";

/** The sign-in a shop owner is handed when their tenant is created. */
export interface OwnerAccount {
  loginEmail: string;
  /** Shown to Super Admin until the owner sets their own; never persisted. */
  tempPassword?: string;
  mustChangePassword: boolean;
  status: "awaiting-first-login" | "active";
  issuedAt: string;
  lastResetAt?: string;
  /** False while this is only a demo credential with no live login behind it. */
  provisioned: boolean;
}

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  /** Display name of package (denormalized) */
  plan: string;
  /** Links to Package.id */
  packageId: string;
  status: "active" | "trial" | "suspended";
  branches: number;
  staff: number;
  /** Monthly recurring revenue — 0 while on trial */
  mrr: number;
  ownerName: string;
  ownerEmail: string;
  /** Absent on tenants that predate the onboarding flow. */
  ownerAccount?: OwnerAccount;
  billing: "monthly" | "yearly";
  trialEndsAt?: string;
  createdAt: string;
  /** Offboarded tenant — hidden from the active list, MRR excluded. */
  archived?: boolean;
  archivedAt?: string;
  /** Timestamp of the last administrative change (suspend, plan change, archive, ...). */
  updatedAt?: string;
}

/** A login to the Super Admin console itself — distinct from any tenant's staff. */
export interface PlatformAdminEntry {
  id: string;
  name: string;
  email: string;
  active: boolean;
  /** False for a row with no Supabase login behind it yet — the schema allows
   * it, but every row created through the console has one. */
  linked: boolean;
  createdAt: string;
}

export type FeatureKey =
  | "queue"
  | "booking"
  | "pos"
  | "commission"
  | "inventory"
  | "membership"
  | "analytics"
  | "api"
  | "white-label";

export const FEATURE_KEYS: { key: FeatureKey; label: string }[] = [
  { key: "queue", label: "Queue & Walk-in" },
  { key: "booking", label: "Appointments" },
  { key: "pos", label: "POS & Payments" },
  { key: "commission", label: "Commission Engine" },
  { key: "inventory", label: "Inventory" },
  { key: "membership", label: "Membership" },
  { key: "analytics", label: "Advanced Analytics" },
  { key: "api", label: "API Access" },
  { key: "white-label", label: "White Label" },
];

export interface Package {
  id: string;
  name: string;
  price: number;
  yearlyPrice: number;
  billing: "monthly" | "yearly";
  features: string[];
  popular?: boolean;
  maxBranches: number;
  maxStaff: number;
  trialDays: number;
}

export interface SupportTicket {
  id: string;
  tenantId: string;
  tenantName: string;
  subject: string;
  priority: "low" | "medium" | "high";
  status: "open" | "in-progress" | "resolved";
  createdAt: string;
}

export interface Invoice {
  id: string;
  tenantId: string;
  tenantName: string;
  /** The month this covers, e.g. "2026-10-01". */
  period: string;
  amount: number;
  status: "pending" | "paid" | "overdue";
  dueAt: string;
  paidAt?: string;
}

export interface Branch {
  id: string;
  tenantId: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  status: "open" | "closed" | "busy";
  openHours: string;
  avgWaitMins: number;
  queueCount: number;
  chairs: number;
}

export interface Chair {
  id: string;
  branchId: string;
  number: number;
  label: string;
  staffId: string | null;
}

export interface StaffMember {
  id: string;
  /** Wherever this person is working today (open shift's branch, or home). */
  branchId: string;
  /** The static, admin-assigned branch — unaffected by a day's cover shift. */
  homeBranchId: string;
  name: string;
  role: "owner" | "cashier" | "barber";
  phone: string;
  email: string;
  /** Demo credential — replace with hashed auth on backend */
  password: string;
  /** Soft-disable login without deleting the profile */
  active: boolean;
  mustChangePassword?: boolean;
  avatar?: string;
  status: StaffStatus;
  chairId: string | null;
  specialty: string;
  todaySales: number;
  todayCommission: number;
  todayCustomers: number;
  monthlySales: number;
  monthlyCommission: number;
  monthlyTarget: number;
  rating: number;
}

export interface Service {
  id: string;
  name: string;
  category: string;
  durationMins: number;
  price: number;
  membershipPrice: number;
  popular?: boolean;
  /** Data URL or CDN URL — client upload until backend storage exists */
  imageUrl?: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  /** Units on the shelf at each branch; a branch not listed has none. */
  stockByBranch: Record<string, number>;
  sku: string;
  /** Data URL or CDN URL — client upload until backend storage exists */
  imageUrl?: string;
}

export interface BusinessProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
  taxId: string;
  /** Company logo as data URL or remote URL */
  logoUrl?: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  email?: string;
  /** What they hold today: a membership past its last day reads as "none". */
  membership: "none" | "silver" | "gold" | "platinum";
  /** The last day of that membership, or of the one that lapsed. */
  membershipUntil?: string;
  /** The tier that ran out, when nothing has replaced it. */
  lapsedMembership?: "silver" | "gold" | "platinum";
  visits: number;
  totalSpent: number;
  lastVisit: string;
  preferredStaffId?: string;
  notes?: string;
}

export interface QueueTicket {
  id: string;
  number: string;
  branchId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  serviceIds: string[];
  serviceNames: string[];
  preferredStaffId: string | null;
  assignedStaffId: string | null;
  chairId: string | null;
  status: QueueStatus;
  /** The booking this ticket was created from at check-in. */
  bookingId?: string;
  estimatedWaitMins: number;
  createdAt: string;
  startedAt?: string;
  source: "qr" | "cashier" | "booking";
  /** On the customer's own ticket only: the membership they hold today. */
  membership?: Customer["membership"];
  /** On the customer's own ticket only: this phone may follow it, not leave. */
  viewOnly?: boolean;
}

export interface Booking {
  id: string;
  branchId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  /** Where the receipt goes once this booking is checked in and paid. */
  customerEmail?: string;
  serviceIds: string[];
  serviceNames: string[];
  staffId: string | null;
  staffName: string;
  date: string;
  time: string;
  durationMins: number;
  gracePeriodMins: number;
  status: BookingStatus;
  notes?: string;
}

/** A line on the bill being rung up, priced from the catalogue. */
export interface PosItem {
  /** The service or product id. */
  id: string;
  type: "service" | "product";
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface Sale {
  id: string;
  branchId: string;
  customerId: string;
  customerName: string;
  /** Where the receipt gets emailed — from the queue ticket or CRM record, when known. */
  customerEmail?: string;
  /** The walk-in/booking ticket this sale settled, when it came from the queue. */
  queueTicketId?: string;
  staffId: string;
  staffName: string;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  /** Why a discount was given — kept for the owner's discount audit. */
  discountReason?: string;
  voucher: number;
  /** Barber tip, added on top of the total and paid through to the barber. */
  tip: number;
  /** Service charge levied on the bill (0 when the owner has it switched off). */
  serviceCharge?: number;
  /** Service charge rate applied, snapshotted at sale time. */
  serviceChargeRate?: number;
  /** SST / service tax on the bill (0 when switched off). */
  tax?: number;
  /** SST rate applied, snapshotted at sale time. */
  taxRate?: number;
  total: number;
  paymentMethod: PaymentMethod;
  /** Card capture details, recorded when paid by card. All fields optional. */
  card?: { scheme?: string; last4?: string; approvalCode?: string };
  commission: number;
  createdAt: string;
  receiptNo: string;
  /** Who rang the sale up. */
  rungBy?: string;
  /** Set when an owner reverses the sale. */
  voided?: {
    reason: string;
    at: string;
    by: string;
    /** A cash refund was owed with no drawer open, or any card/QR void. */
    refundPending?: boolean;
    /** Set once the owner confirms the refund was actually paid out. */
    refundResolved?: { at: string; by: string };
  };
}

/** Owner-configured service charge and SST. All off by default. */
export interface TaxConfig {
  serviceChargeEnabled: boolean;
  /** Percent, e.g. 10 for 10%. */
  serviceChargeRate: number;
  sstEnabled: boolean;
  /** Percent, e.g. 8 for 8%. */
  sstRate: number;
  /** Shown on the receipt when SST is charged. */
  sstRegNo: string;
  /** Whether charges hit service lines only, or the whole bill. */
  applyTo: "services" | "all";
}

/** One line in the cash drawer log for a shift. */
/** Owner-tunable rules the customer and counter screens actually read. */
export interface OpsRules {
  /** Minutes a booked customer may be late before the slot is released. */
  gracePeriodMins: number;
  /** Waiting longer than this is flagged on the counter's queue screen. */
  maxWaitMins: number;
  /** How many days ahead customers can book. */
  advanceDays: number;
  /** Customers can't cancel their own booking inside this many hours. */
  cancelHours: number;
  /** Gap between bookable time slots. */
  slotInterval: number;
}

export interface CashMovement {
  id: string;
  type: "sale" | "refund" | "pay-in" | "pay-out";
  /** Signed: positive adds cash to the drawer, negative removes it. */
  amount: number;
  note: string;
  at: string;
  saleId?: string;
  /** Who recorded it. */
  by?: string;
  /** Reason category for a manual pay-in or pay-out. */
  category?: string;
}

/** A cashier's shift at the till, from opening float to close-out. */
export interface DrawerSession {
  id: string;
  branchId: string;
  cashierId: string;
  cashierName: string;
  openedAt: string;
  openingFloat: number;
  movements: CashMovement[];
  closedAt?: string;
  closedBy?: string;
  /** Cash counted in the drawer at close (the final count). */
  countedAmount?: number;
  closingNote?: string;
  /** Frozen when the drawer closes so later changes can't move it. Owner-only. */
  expectedAtClose?: number;
  variance?: number;
  /** Every blind count attempt at close, in order. */
  counts?: { amount: number; at: string; denominations?: Record<string, number> }[];
  denominations?: Record<string, number>;
  status?: "closed" | "needs-review" | "reviewed";
  /** Written reason when the count was still off after a recount. */
  varianceReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
  /** Opening float minus the previous close's count, when they differed. */
  floatMismatch?: number;
  /** Closed by the owner, who can see the expected figure. */
  closedByOwner?: boolean;
}

export interface SaleItem {
  id: string;
  type: "service" | "product";
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface CommissionRule {
  id: string;
  name: string;
  type: CommissionType;
  value: number;
  appliesTo: "all" | "service" | "product";
  serviceId?: string;
  productId?: string;
  staffId?: string;
  active: boolean;
}

export interface MembershipPlan {
  id: string;
  name: string;
  tier: "silver" | "gold" | "platinum";
  price: number;
  discountPercent: number;
  benefits: string[];
  members: number;
}

export interface DashboardStat {
  label: string;
  value: string;
  change: string;
  trend: "up" | "down" | "neutral";
}

/** One weekday in a staff member's recurring weekly roster. */
export interface RosterDay {
  off: boolean;
  /** 24h "HH:MM". Ignored when `off`. */
  start: string;
  end: string;
}

/** A day a rostered staff member is away (annual leave, MC, ...). */
export interface LeaveEntry {
  id: string;
  staffId: string;
  /** Local date, YYYY-MM-DD. */
  date: string;
  reason: string;
}

/** A barber's or cashier's clock-in → clock-out. Owners aren't tracked. */
export interface ShiftRecord {
  id: string;
  staffId: string;
  branchId: string;
  /** Local date the shift started on, YYYY-MM-DD. */
  date: string;
  startedAt: string;
  endedAt?: string;
  chairId?: string | null;
  startedBy: "self" | "owner";
  endedBy?: "self" | "owner" | "auto";
  /** Why an owner clocked someone in/out for them, or why it auto-closed. */
  note?: string;
}
