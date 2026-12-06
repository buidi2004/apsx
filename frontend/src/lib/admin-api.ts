/**
 * Admin API Client for RogAdmin Backend (/api/be/...)
 * Handles JWT authentication and typed CRUD operations for all admin modules.
 */

const API_BASE = "/api/be";

export const ADMIN_TOKEN_KEY = "rog_admin_token";
export const ADMIN_USER_KEY = "rog_admin_user";

export interface AdminAuthUser {
  username: string;
  fullName: string;
  role: "Admin" | "Editor" | string;
}

export interface LoginResponse {
  token: string;
  expiresAtUtc: string;
  user: AdminAuthUser;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface DashboardStatsDto {
  articlesTotal: number;
  articlesHighlights: number;
  articlesListing: number;
  articlesActive: number;
  heroSlidesTotal: number;
  heroSlidesActive: number;
  productCategoriesTotal: number;
  productCategoriesActive: number;
  footerLinksTotal: number;
  siteSettingsTotal: number;
  adminUsersTotal: number;
  productsTotal: number;
  productsInStock: number;
  dealersTotal: number;
  warrantyRecordsTotal: number;
  customersTotal: number;
  ordersTotal: number;
  ordersPending: number;
  pendingReviewsTotal: number;
  lowStockProductsTotal: number;
  couponsTotal: number;
}

export interface DailyRevenuePointDto {
  date: string;
  revenue: number;
  orderCount: number;
}

export interface OrderStatusBreakdownDto {
  status: string;
  statusText: string;
  count: number;
  revenue: number;
  percentage: number;
}

export interface SalesSummaryDto {
  totalRevenue: number;
  completedRevenue: number;
  pendingRevenue: number;
  totalOrders: number;
  completedOrders: number;
  confirmedOrders: number;
  shippingOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  cancellationRate: number;
  dailyRevenue: DailyRevenuePointDto[];
  statusBreakdown: OrderStatusBreakdownDto[];
}

export interface TopProductReportDto {
  productId?: number | null;
  slug: string;
  name: string;
  categorySlug: string;
  quantitySold: number;
  totalRevenue: number;
  currentPrice: number;
  stockStatus: string;
}

export interface CategoryStockDto {
  categorySlug: string;
  categoryName: string;
  totalProducts: number;
  inStockProducts: number;
}

export interface InventoryReportDto {
  totalProducts: number;
  inStockCount: number;
  outOfStockCount: number;
  preOrderCount: number;
  inactiveCount: number;
  categoryBreakdown: CategoryStockDto[];
}

export interface WarrantyReportDto {
  totalRecords: number;
  activeCount: number;
  expiredCount: number;
  inServiceCount: number;
  expiringSoonCount: number;
  byServiceCenter: { centerName: string; count: number }[];
  topModels: { modelName: string; count: number }[];
}

export interface CustomerAnalyticsDto {
  totalCustomers: number;
  activeCustomers: number;
  totalPointsIssued: number;
  tierBreakdown: { tier: string; count: number }[];
}

export interface AdminProductListItemDto {
  id: number;
  slug: string;
  name: string;
  categorySlug: string;
  modelCode: string;
  tagline: string;
  thumbnailUrl: string;
  basePath: string;
  price: number;
  oldPrice?: number | null;
  discountLabel: string;
  stockStatus: number;
  isHot: boolean;
  isFeatured: boolean;
  isActive: boolean;
  stockQuantity: number;
}

export interface AdminProductDetailDto extends AdminProductListItemDto {
  keyVisualUrl?: string;
  subBarType?: string;
  storeUrl?: string;
  specs?: { group: string; key: string; value: string }[];
  galleryImages?: string[] | null;
}

export interface AdminOrderSummaryDto {
  id: number;
  orderCode: string;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  total: number;
  status: string;
  statusText: string;
  itemsCount: number;
  createdAt: string;
  shippingCarrier: string;
  trackingNumber: string;
}

export interface OrderItemDto {
  productId?: number | null;
  productSlug: string;
  productName: string;
  selectedSpecs: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface AdminOrderDetailDto {
  id: number;
  orderCode: string;
  customerId?: number | null;
  customerName: string;
  email: string;
  phone: string;
  address: string;
  note: string;
  subtotal: number;
  shippingFee: number;
  total: number;
  status: string;
  statusText: string;
  createdAt: string;
  items: OrderItemDto[];
  shippingCarrier: string;
  trackingNumber: string;
  internalNotes?: string | null;
  couponCode?: string | null;
  discountAmount: number;
}

export interface CustomerOrderSummaryDto {
  id: number;
  orderCode: string;
  createdAt: string;
  total: number;
  status: string;
  statusText: string;
  itemsCount: number;
  shippingCarrier: string;
  trackingNumber: string;
}

export interface CustomerDetailWithOrdersDto {
  id: number;
  email: string;
  fullName: string;
  phoneNumber: string;
  tier: string;
  points: number;
  isActive: boolean;
  totalSpent: number;
  orderCount: number;
  orders: CustomerOrderSummaryDto[];
}

export interface CustomerItemDto {
  id: number;
  email: string;
  fullName: string;
  phoneNumber: string;
  tier: number;
  tierName: string;
  points: number;
  isActive: boolean;
  cartItemCount: number;
  createdAt: string;
}

export interface ArticleDto {
  id: number;
  title: string;
  excerpt?: string | null;
  tag: string;
  imageUrl: string;
  href: string;
  publishedDate?: string | null;
  section: number;
  isBig: boolean;
  overlayText?: string | null;
  contentHtml?: string | null;
  author?: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string | null;
}

export interface ProductCategoryDto {
  id: number;
  label: string;
  imageUrl: string;
  href: string;
  sortOrder: number;
  isActive: boolean;
}

export interface HeroSlideDto {
  id: number;
  imageUrl: string;
  altText: string;
  href?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface CouponItemDto {
  id: number;
  code: string;
  title: string;
  description: string;
  discountType: number;
  discountTypeText: string;
  discountValue: number;
  minOrderValue: number;
  maxDiscountAmount?: number | null;
  validFrom?: string | null;
  validTo?: string | null;
  usageLimit: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface ProductReviewDto {
  id: string;
  productSlug: string;
  authorName: string;
  title: string;
  content: string;
  rating: number;
  isApproved: boolean;
  createdAtUtc: string;
  adminReply?: string | null;
  repliedAt?: string | null;
  repliedBy?: string | null;
}

export interface AdminUserDto {
  id: number;
  username: string;
  fullName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface SiteSettingDto {
  key: string;
  value: string;
  description?: string;
}

export interface WarrantyRecordDto {
  id: number;
  serialNumber: string;
  productModel: string;
  purchaseDate: string;
  expiryDate: string;
  status: number;
  statusText: string;
  serviceCenter: string;
}

export interface DealerDto {
  id: number;
  name: string;
  slug: string;
  logoUrl: string;
  websiteUrl: string;
  hotline: string;
  isOfficialPartner: boolean;
  storeCount: number;
  cityCoverage: string;
}

export interface AuditLogDto {
  id: number;
  username: string;
  action: string;
  entityName: string;
  entityId?: string | null;
  details: string;
  ipAddress?: string | null;
  createdAt: string;
}

export interface MediaFileDto {
  fileName: string;
  url: string;
  size: number;
  createdAt?: string;
}

export interface FooterLinkDto {
  id: number;
  label: string;
  href: string;
  group: number;
  sortOrder: number;
  isActive: boolean;
}

export interface CampaignDto {
  id: number;
  badge: string;
  title: string;
  period: string;
  desc: string;
  img: string;
  ctaText: string;
  ctaLink: string;
  isActive: boolean;
  sortOrder: number;
}

export interface SoftwareDownloadDto {
  id: number;
  name: string;
  version: string;
  size: string;
  desc: string;
  featuresJson: string;
  os: string;
  badge: string;
  downloadUrl: string;
  isActive: boolean;
  sortOrder: number;
}

export interface VideoItemDto {
  id: number;
  title: string;
  videoUrl: string;
  thumbnailUrl: string;
  isBig: boolean;
  sortOrder: number;
  isActive: boolean;
}

export interface WallpaperItemDto {
  id: number;
  title: string;
  resolution: string;
  imageUrl: string;
  downloadUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface InnovationItemDto {
  id: number;
  tag: string;
  title: string;
  description: string;
  highlightsJson: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AboutStoryItemDto {
  id: number;
  yearTag: string;
  heading: string;
  content: string;
  imageUrl?: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ServiceCenterDto {
  id: number;
  name: string;
  city: string;
  address: string;
  phone: string;
  operatingHours: string;
  sortOrder: number;
  isActive: boolean;
}

export interface WarrantyPolicyDto {
  id: number;
  title: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductImageDto {
  id: number;
  productId: number;
  imageUrl: string;
  caption?: string | null;
  sortOrder: number;
}

export interface NewsletterItemDto {
  id: string;
  email: string;
  subscribedAtUtc: string;
}

export interface SocialChannelItemDto {
  id: number;
  name: string;
  membersCount: string;
  description: string;
  link: string;
  buttonText: string;
  sortOrder: number;
  isActive: boolean;
}

export interface EliteTierItemDto {
  id: number;
  tier: string;
  pointsRange: string;
  perk: string;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductSpecItemDto {
  id: number;
  productId: number;
  specGroup: string;
  specKey: string;
  specValue: string;
  orderIndex: number;
}

export function getAdminToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(ADMIN_TOKEN_KEY);
}

export function getAdminUser(): AdminAuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(ADMIN_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminAuthUser;
  } catch {
    return null;
  }
}

export function saveAdminAuth(auth: LoginResponse): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(ADMIN_TOKEN_KEY, auth.token);
  localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(auth.user));
}

export function clearAdminAuth(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ADMIN_TOKEN_KEY);
  localStorage.removeItem(ADMIN_USER_KEY);
}

/** Chuẩn hóa enum trả về từ BE (dạng tên chuỗi hoặc số) sang index chuỗi cho Select/Badge. */
export function normalizeEnumIndex(
  value: number | string | null | undefined,
  nameMap: Record<string, string>,
  fallback = "0"
): string {
  if (value === null || value === undefined || value === "") return fallback;
  const str = String(value).trim();
  if (/^-?\d+$/.test(str)) return str;
  const hit = nameMap[str] ?? nameMap[str.toLowerCase()];
  return hit ?? fallback;
}

export class AdminApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function adminFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getAdminToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    const isAuthCall = path.startsWith("/auth/");
    if (!isAuthCall) {
      clearAdminAuth();
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/vn/account/login")) {
        window.location.href = "/vn/account/login?redirect=/admin";
      }
      throw new AdminApiError(401, "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
    }
    let msg = "Tên đăng nhập hoặc mật khẩu không đúng.";
    try {
      const data = await res.json();
      msg = data?.message || data?.title || msg;
    } catch {
      // ignore json parse error
    }
    throw new AdminApiError(401, msg);
  }

  if (!res.ok) {
    let msg = `Lỗi ${res.status}`;
    try {
      const data = await res.json();
      msg = data?.message || data?.title || msg;
      if (data?.errors && typeof data.errors === "object") {
        const firstErr = Object.values(data.errors).flat()[0];
        if (typeof firstErr === "string") msg = firstErr;
      }
    } catch {
      // ignore json parse error
    }
    throw new AdminApiError(res.status, msg);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export function formatVnd(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export async function downloadAdminFile(path: string, fallbackName: string): Promise<void> {
  const token = getAdminToken();
  const res = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new AdminApiError(res.status, `Tải file thất bại (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const AdminApi = {
  auth: {
    login: (username: string, password: string) =>
      adminFetch<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      }),
    me: () => adminFetch<{ username: string; role: string }>("/auth/me"),
  },
  dashboard: {
    getStats: () => adminFetch<DashboardStatsDto>("/admin/dashboard"),
  },
  reports: {
    salesSummary: (fromDate?: string, toDate?: string) => {
      const q = new URLSearchParams();
      if (fromDate) q.set("fromDate", fromDate);
      if (toDate) q.set("toDate", toDate);
      const qs = q.toString();
      return adminFetch<SalesSummaryDto>(`/admin/reports/sales-summary${qs ? `?${qs}` : ""}`);
    },
    topProducts: (limit = 5) =>
      adminFetch<TopProductReportDto[]>(`/admin/reports/top-products?limit=${limit}`),
    inventory: () =>
      adminFetch<InventoryReportDto>("/admin/reports/inventory"),
    warranty: () =>
      adminFetch<WarrantyReportDto>("/admin/reports/warranty"),
    customers: () =>
      adminFetch<CustomerAnalyticsDto>("/admin/reports/customers"),
  },
  products: {
    list: (params: { page?: number; pageSize?: number; search?: string; category?: string; stockStatus?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.search) q.set("search", params.search);
      if (params.category) q.set("category", params.category);
      if (params.stockStatus !== undefined && params.stockStatus !== "") q.set("stockStatus", params.stockStatus);
      return adminFetch<PagedResult<AdminProductListItemDto>>(`/admin/products?${q.toString()}`);
    },
    getById: (id: number) => adminFetch<AdminProductDetailDto>(`/admin/products/${id}`),
    create: (payload: Record<string, unknown>) =>
      adminFetch<AdminProductDetailDto>("/admin/products", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Record<string, unknown>) =>
      adminFetch<void>(`/admin/products/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    updatePrice: (id: number, payload: { price: number; oldPrice?: number | null; discountLabel?: string; stockStatus: number; stockQuantity?: number }) =>
      adminFetch<unknown>(`/admin/products/${id}/price`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/products/${id}`, { method: "DELETE" }),
  },
  orders: {
    list: (params: { page?: number; pageSize?: number; status?: string; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.status) q.set("status", params.status);
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<AdminOrderSummaryDto>>(`/admin/orders?${q.toString()}`);
    },
    getById: (id: number) => adminFetch<AdminOrderDetailDto>(`/admin/orders/${id}`),
    updateStatus: (id: number, payload: { status: string; shippingCarrier?: string; trackingNumber?: string; internalNotes?: string }) =>
      adminFetch<void>(`/admin/orders/${id}/status`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/orders/${id}`, { method: "DELETE" }),
  },
  customers: {
    list: (params: { page?: number; pageSize?: number; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<CustomerItemDto>>(`/admin/customers?${q.toString()}`);
    },
    getOrders: (id: number) =>
      adminFetch<CustomerDetailWithOrdersDto>(`/admin/customers/${id}/orders`),
    update: (id: number, payload: { fullName: string; phoneNumber: string; tier: number; points: number; isActive: boolean }) =>
      adminFetch<void>(`/admin/customers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    resetPassword: (id: number, newPassword?: string) =>
      adminFetch<{ success: boolean; newPassword: string; message: string }>(`/admin/customers/${id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword: newPassword || null }),
      }),
    adjustPoints: (id: number, deltaPoints: number, reason?: string) =>
      adminFetch<CustomerItemDto>(`/admin/customers/${id}/adjust-points`, {
        method: "POST",
        body: JSON.stringify({ deltaPoints, reason: reason || null }),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/customers/${id}`, { method: "DELETE" }),
  },
  articles: {
    list: (params: { page?: number; pageSize?: number; section?: string; tag?: string; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.section) q.set("section", params.section);
      if (params.tag) q.set("tag", params.tag);
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<ArticleDto>>(`/admin/articles?${q.toString()}`);
    },
    tags: () => adminFetch<string[]>("/admin/articles/tags"),
    create: (payload: Record<string, unknown>) =>
      adminFetch<ArticleDto>("/admin/articles", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Record<string, unknown>) =>
      adminFetch<ArticleDto>(`/admin/articles/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/articles/${id}`, { method: "DELETE" }),
  },
  categories: {
    list: () => adminFetch<ProductCategoryDto[]>("/admin/product-categories"),
    create: (payload: Omit<ProductCategoryDto, "id">) =>
      adminFetch<ProductCategoryDto>("/admin/product-categories", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<ProductCategoryDto, "id">) =>
      adminFetch<ProductCategoryDto>(`/admin/product-categories/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/product-categories/${id}`, { method: "DELETE" }),
  },
  heroSlides: {
    list: () => adminFetch<HeroSlideDto[]>("/admin/hero-slides"),
    create: (payload: Omit<HeroSlideDto, "id">) =>
      adminFetch<HeroSlideDto>("/admin/hero-slides", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<HeroSlideDto, "id">) =>
      adminFetch<HeroSlideDto>(`/admin/hero-slides/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/hero-slides/${id}`, { method: "DELETE" }),
  },
  coupons: {
    list: (params: { page?: number; pageSize?: number; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<CouponItemDto>>(`/admin/coupons?${q.toString()}`);
    },
    create: (payload: Record<string, unknown>) =>
      adminFetch<CouponItemDto>("/admin/coupons", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Record<string, unknown>) =>
      adminFetch<void>(`/admin/coupons/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    toggleActive: (id: number) =>
      adminFetch<void>(`/admin/coupons/${id}/toggle-active`, { method: "PUT" }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/coupons/${id}`, { method: "DELETE" }),
  },
  reviews: {
    list: (params: { page?: number; pageSize?: number; approved?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.approved) q.set("approved", params.approved);
      return adminFetch<PagedResult<ProductReviewDto>>(`/admin/reviews?${q.toString()}`);
    },
    approve: (id: string) =>
      adminFetch<void>(`/admin/reviews/${id}/approve`, { method: "PUT" }),
    reject: (id: string) =>
      adminFetch<void>(`/admin/reviews/${id}/reject`, { method: "PUT" }),
    reply: (id: string, reply: string) =>
      adminFetch<void>(`/admin/reviews/${id}/reply`, {
        method: "POST",
        body: JSON.stringify({ reply }),
      }),
    delete: (id: string) =>
      adminFetch<void>(`/admin/reviews/${id}`, { method: "DELETE" }),
  },
  users: {
    list: () => adminFetch<AdminUserDto[]>("/admin/users"),
    create: (payload: { username: string; password: string; fullName: string; role: number; isActive: boolean }) =>
      adminFetch<AdminUserDto>("/admin/users", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: { fullName: string; role: number; isActive: boolean }) =>
      adminFetch<AdminUserDto>(`/admin/users/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    resetPassword: (id: number, newPassword: string) =>
      adminFetch<void>(`/admin/users/${id}/password`, {
        method: "PUT",
        body: JSON.stringify({ newPassword }),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/users/${id}`, { method: "DELETE" }),
  },
  siteSettings: {
    list: () => adminFetch<SiteSettingDto[]>("/admin/site-settings"),
    update: (key: string, payload: { value: string }) =>
      adminFetch<SiteSettingDto>(`/admin/site-settings/${encodeURIComponent(key)}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    updateRange: (settings: Record<string, string>) =>
      adminFetch<SiteSettingDto[]>("/admin/site-settings", {
        method: "PUT",
        body: JSON.stringify({
          settings: Object.entries(settings).map(([key, value]) => ({ key, value })),
        }),
      }),
  },
  account: {
    changePassword: (currentPassword: string, newPassword: string) =>
      adminFetch<void>("/admin/account/password", {
        method: "PUT",
        body: JSON.stringify({ currentPassword, newPassword }),
      }),
  },
  warranty: {
    list: (params: { page?: number; pageSize?: number; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<WarrantyRecordDto>>(`/admin/warranty?${q.toString()}`);
    },
    create: (payload: Record<string, unknown>) =>
      adminFetch<WarrantyRecordDto>("/admin/warranty", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Record<string, unknown>) =>
      adminFetch<WarrantyRecordDto>(`/admin/warranty/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/warranty/${id}`, { method: "DELETE" }),
  },
  dealers: {
    list: (params: { page?: number; pageSize?: number; search?: string } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      if (params.search) q.set("search", params.search);
      return adminFetch<PagedResult<DealerDto>>(`/admin/dealers?${q.toString()}`);
    },
    create: (payload: Record<string, unknown>) =>
      adminFetch<DealerDto>("/admin/dealers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Record<string, unknown>) =>
      adminFetch<DealerDto>(`/admin/dealers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/dealers/${id}`, { method: "DELETE" }),
  },
  media: {
    list: () => adminFetch<MediaFileDto[]>("/admin/media"),
    upload: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      const token = getAdminToken();
      const res = await fetch(`${API_BASE}/admin/media/upload`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      if (!res.ok) {
        let msg = `Upload thất bại (${res.status})`;
        try {
          const data = await res.json();
          if (data?.message) msg = data.message;
        } catch {
          // ignore
        }
        throw new AdminApiError(res.status, msg);
      }
      return res.json() as Promise<MediaFileDto>;
    },
    delete: (fileName: string) =>
      adminFetch<void>(`/admin/media/${encodeURIComponent(fileName)}`, {
        method: "DELETE",
      }),
  },
  auditLogs: {
    list: (params: { page?: number; pageSize?: number } = {}) => {
      const q = new URLSearchParams();
      if (params.page) q.set("page", String(params.page));
      if (params.pageSize) q.set("pageSize", String(params.pageSize));
      return adminFetch<PagedResult<AuditLogDto>>(`/admin/audit-logs?${q.toString()}`);
    },
  },
  backup: {
    summary: () => adminFetch<Record<string, number>>("/admin/backup/summary"),
    restore: (jsonData: unknown) =>
      adminFetch<{ message?: string }>("/admin/backup/restore", {
        method: "POST",
        body: JSON.stringify(jsonData),
      }),
  },
  productSpecs: {
    list: (productId: number) =>
      adminFetch<ProductSpecItemDto[]>(`/admin/products/${productId}/specs`),
    create: (
      productId: number,
      payload: { specGroup: string; specKey: string; specValue: string; orderIndex: number }
    ) =>
      adminFetch<ProductSpecItemDto>(`/admin/products/${productId}/specs`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (
      specId: number,
      payload: { specGroup: string; specKey: string; specValue: string; orderIndex: number }
    ) =>
      adminFetch<ProductSpecItemDto>(`/admin/products/specs/${specId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (specId: number) =>
      adminFetch<void>(`/admin/products/specs/${specId}`, { method: "DELETE" }),
  },
  community: {
    listChannels: () => adminFetch<SocialChannelItemDto[]>("/admin/community/channels"),
    createChannel: (payload: Omit<SocialChannelItemDto, "id">) =>
      adminFetch<SocialChannelItemDto>("/admin/community/channels", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateChannel: (id: number, payload: Omit<SocialChannelItemDto, "id">) =>
      adminFetch<SocialChannelItemDto>(`/admin/community/channels/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    deleteChannel: (id: number) =>
      adminFetch<void>(`/admin/community/channels/${id}`, { method: "DELETE" }),
    listTiers: () => adminFetch<EliteTierItemDto[]>("/admin/community/tiers"),
    createTier: (payload: Omit<EliteTierItemDto, "id">) =>
      adminFetch<EliteTierItemDto>("/admin/community/tiers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    updateTier: (id: number, payload: Omit<EliteTierItemDto, "id">) =>
      adminFetch<EliteTierItemDto>(`/admin/community/tiers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    deleteTier: (id: number) =>
      adminFetch<void>(`/admin/community/tiers/${id}`, { method: "DELETE" }),
  },
  footerLinks: {
    list: () => adminFetch<FooterLinkDto[]>("/admin/footer-links"),
    create: (payload: Omit<FooterLinkDto, "id">) =>
      adminFetch<FooterLinkDto>("/admin/footer-links", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<FooterLinkDto, "id">) =>
      adminFetch<FooterLinkDto>(`/admin/footer-links/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/footer-links/${id}`, { method: "DELETE" }),
  },
  campaigns: {
    list: () => adminFetch<CampaignDto[]>("/admin/campaigns"),
    create: (payload: Omit<CampaignDto, "id">) =>
      adminFetch<CampaignDto>("/admin/campaigns", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<CampaignDto, "id">) =>
      adminFetch<CampaignDto>(`/admin/campaigns/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/campaigns/${id}`, { method: "DELETE" }),
  },
  downloads: {
    list: () => adminFetch<SoftwareDownloadDto[]>("/admin/downloads"),
    create: (payload: Omit<SoftwareDownloadDto, "id">) =>
      adminFetch<SoftwareDownloadDto>("/admin/downloads", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<SoftwareDownloadDto, "id">) =>
      adminFetch<SoftwareDownloadDto>(`/admin/downloads/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/downloads/${id}`, { method: "DELETE" }),
  },
  videos: {
    list: () => adminFetch<VideoItemDto[]>("/admin/videos"),
    create: (payload: Omit<VideoItemDto, "id">) =>
      adminFetch<VideoItemDto>("/admin/videos", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<VideoItemDto, "id">) =>
      adminFetch<VideoItemDto>(`/admin/videos/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/videos/${id}`, { method: "DELETE" }),
  },
  wallpapers: {
    list: () => adminFetch<WallpaperItemDto[]>("/admin/wallpapers"),
    create: (payload: Omit<WallpaperItemDto, "id">) =>
      adminFetch<WallpaperItemDto>("/admin/wallpapers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<WallpaperItemDto, "id">) =>
      adminFetch<WallpaperItemDto>(`/admin/wallpapers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/wallpapers/${id}`, { method: "DELETE" }),
  },
  innovations: {
    list: () => adminFetch<InnovationItemDto[]>("/admin/innovations"),
    create: (payload: Omit<InnovationItemDto, "id">) =>
      adminFetch<InnovationItemDto>("/admin/innovations", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<InnovationItemDto, "id">) =>
      adminFetch<InnovationItemDto>(`/admin/innovations/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/innovations/${id}`, { method: "DELETE" }),
  },
  aboutStories: {
    list: () => adminFetch<AboutStoryItemDto[]>("/admin/about-stories"),
    create: (payload: Omit<AboutStoryItemDto, "id">) =>
      adminFetch<AboutStoryItemDto>("/admin/about-stories", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<AboutStoryItemDto, "id">) =>
      adminFetch<AboutStoryItemDto>(`/admin/about-stories/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/about-stories/${id}`, { method: "DELETE" }),
  },
  serviceCenters: {
    list: () => adminFetch<ServiceCenterDto[]>("/admin/service-centers"),
    create: (payload: Omit<ServiceCenterDto, "id">) =>
      adminFetch<ServiceCenterDto>("/admin/service-centers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<ServiceCenterDto, "id">) =>
      adminFetch<ServiceCenterDto>(`/admin/service-centers/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/service-centers/${id}`, { method: "DELETE" }),
  },
  warrantyPolicies: {
    list: () => adminFetch<WarrantyPolicyDto[]>("/admin/warranty-policies"),
    create: (payload: Omit<WarrantyPolicyDto, "id">) =>
      adminFetch<WarrantyPolicyDto>("/admin/warranty-policies", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    update: (id: number, payload: Omit<WarrantyPolicyDto, "id">) =>
      adminFetch<WarrantyPolicyDto>(`/admin/warranty-policies/${id}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    delete: (id: number) =>
      adminFetch<void>(`/admin/warranty-policies/${id}`, { method: "DELETE" }),
  },
  productImages: {
    list: (productId: number) =>
      adminFetch<ProductImageDto[]>(`/admin/products/${productId}/images`),
    create: (productId: number, payload: { imageUrl: string; caption?: string; sortOrder: number }) =>
      adminFetch<ProductImageDto>(`/admin/products/${productId}/images`, {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    delete: (productId: number, imageId: number) =>
      adminFetch<void>(`/admin/products/${productId}/images/${imageId}`, {
        method: "DELETE",
      }),
  },
  newsletter: {
    list: () => adminFetch<PagedResult<NewsletterItemDto>>("/admin/newsletter?page=1&pageSize=100"),
    add: (email: string) =>
      adminFetch<{ success?: boolean }>("/public/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({ email }),
      }),
    delete: (id: string) =>
      adminFetch<void>(`/admin/newsletter/${id}`, { method: "DELETE" }),
  },
};
