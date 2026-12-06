import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Users,
  FileText,
  FolderTree,
  Images,
  TicketPercent,
  MessageSquareQuote,
  UserCog,
  Settings,
  ShieldAlert,
  Store,
  ImagePlus,
  History,
  HelpCircle,
  Bug,
  Layers,
  type LucideIcon,
} from "lucide-react";

export interface NavSubItem {
  title: string;
  href: string;
}

export interface NavItem {
  title: string;
  href: string;
  icon: LucideIcon;
  badgeKey?: "ordersPending" | "pendingReviewsTotal";
  adminOnly?: boolean;
  items?: NavSubItem[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const ADMIN_TEAMS = [
  {
    name: "ROG Admin",
    plan: "Shadcn Dashboard",
    shortcut: "⌘1",
  },
  {
    name: "ROG Storefront",
    plan: "E-Commerce VN",
    shortcut: "⌘2",
  },
  {
    name: "ROG Care",
    plan: "Warranty & Service",
    shortcut: "⌘3",
  },
];

export const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: "General",
    items: [
      { title: "Dashboard", href: "/admin", icon: LayoutDashboard },
      {
        title: "Đơn hàng",
        href: "/admin/orders",
        icon: ShoppingCart,
        badgeKey: "ordersPending",
      },
      { title: "Sản phẩm", href: "/admin/products", icon: Package },
      { title: "Khách hàng", href: "/admin/customers", icon: Users },
    ],
  },
  {
    label: "Pages & CMS",
    items: [
      { title: "Bài viết", href: "/admin/articles", icon: FileText },
      { title: "Danh mục", href: "/admin/categories", icon: FolderTree },
      { title: "Hero Slides", href: "/admin/hero-slides", icon: Images },
      { title: "Mã giảm giá", href: "/admin/coupons", icon: TicketPercent },
      {
        title: "Đánh giá",
        href: "/admin/reviews",
        icon: MessageSquareQuote,
        badgeKey: "pendingReviewsTotal",
      },
      { title: "Bảo hành", href: "/admin/warranty", icon: ShieldAlert },
      { title: "Đại lý", href: "/admin/dealers", icon: Store },
      { title: "Media", href: "/admin/media", icon: ImagePlus },
      {
        title: "Storefront CMS",
        href: "/admin/footer-links",
        icon: Layers,
        items: [
          { title: "Footer & Social Links", href: "/admin/footer-links" },
          { title: "Sự kiện (/vn/events)", href: "/admin/campaigns" },
          { title: "Tải về & Hình nền", href: "/admin/downloads" },
          { title: "Videos ROG", href: "/admin/videos" },
          { title: "Công nghệ & Về ROG", href: "/admin/innovations" },
          { title: "Cộng đồng (/vn/community)", href: "/admin/community" },
          { title: "Trung tâm & Chính sách BH", href: "/admin/support-cms" },
          { title: "Newsletter", href: "/admin/newsletter" },
        ],
      },
      {
        title: "Errors",
        href: "/admin/errors",
        icon: Bug,
        items: [
          { title: "Unauthorized (401)", href: "/admin/errors/401" },
          { title: "Forbidden (403)", href: "/admin/errors/403" },
          { title: "Not Found (404)", href: "/admin/errors/404" },
          { title: "Server Error (500)", href: "/admin/errors/500" },
          { title: "Maintenance (503)", href: "/admin/errors/503" },
        ],
      },
    ],
  },
  {
    label: "Other",
    items: [
      {
        title: "Tài khoản Admin",
        href: "/admin/users",
        icon: UserCog,
        adminOnly: true,
      },
      {
        title: "Nhật ký & Backup",
        href: "/admin/audit-logs",
        icon: History,
        adminOnly: true,
      },
      { title: "Settings", href: "/admin/settings", icon: Settings },
      { title: "Help Center", href: "/admin/help-center", icon: HelpCircle },
    ],
  },
];
