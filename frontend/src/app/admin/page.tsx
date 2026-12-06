"use client";

import * as React from "react";
import Link from "next/link";
import {
  DollarSign,
  ShoppingCart,
  Package,
  Users,
  Download,
  AlertTriangle,
  MessageSquareQuote,
  TrendingUp,
  FileText,
  Images,
  FolderTree,
  TicketPercent,
} from "lucide-react";
import {
  AdminApi,
  downloadAdminFile,
  formatVnd,
  type DashboardStatsDto,
  type SalesSummaryDto,
  type AdminOrderSummaryDto,
  type TopProductReportDto,
  type InventoryReportDto,
  type WarrantyReportDto,
  type CustomerAnalyticsDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  VerticalBarChart,
  GroupedBarChart,
  DonutChart,
  HorizontalBarList,
} from "@/components/admin/dashboard-charts";

const STATUS_COLORS: Record<string, string> = {
  Completed: "#10b981",
  Confirmed: "#3b82f6",
  Shipping: "#8b5cf6",
  Pending: "#f59e0b",
  Cancelled: "#ef4444",
};

const TIER_COLORS = ["#64748b", "#94a3b8", "#f59e0b", "#6366f1"];

export default function AdminDashboardPage() {
  const [stats, setStats] = React.useState<DashboardStatsDto | null>(null);
  const [sales, setSales] = React.useState<SalesSummaryDto | null>(null);
  const [recentOrders, setRecentOrders] = React.useState<AdminOrderSummaryDto[]>([]);
  const [topProducts, setTopProducts] = React.useState<TopProductReportDto[]>([]);
  const [inventory, setInventory] = React.useState<InventoryReportDto | null>(null);
  const [warranty, setWarranty] = React.useState<WarrantyReportDto | null>(null);
  const [customers, setCustomers] = React.useState<CustomerAnalyticsDto | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([
      AdminApi.dashboard.getStats(),
      AdminApi.reports.salesSummary().catch(() => null),
      AdminApi.orders.list({ page: 1, pageSize: 5 }).catch(() => null),
      AdminApi.reports.topProducts(6).catch(() => []),
      AdminApi.reports.inventory().catch(() => null),
      AdminApi.reports.warranty().catch(() => null),
      AdminApi.reports.customers().catch(() => null),
    ])
      .then(([s, sal, ord, top, inv, war, cust]) => {
        if (!active) return;
        setStats(s);
        setSales(sal);
        setRecentOrders(ord?.items ?? []);
        setTopProducts(top ?? []);
        setInventory(inv);
        setWarranty(war);
        setCustomers(cust);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Không thể tải dữ liệu dashboard");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const revenueBarData = (sales?.dailyRevenue?.slice(-14) ?? []).map((pt) => ({
    label: pt.date.slice(5),
    value: pt.revenue,
    subLabel: `${pt.orderCount} đơn`,
  }));

  const orderStatusSlices = (sales?.statusBreakdown ?? []).map((st) => ({
    label: st.statusText || st.status,
    value: st.count,
    color: STATUS_COLORS[st.status] || "#64748b",
  }));

  const inventorySlices = inventory
    ? [
        { label: "Còn hàng", value: inventory.inStockCount, color: "#10b981" },
        { label: "Hết hàng", value: inventory.outOfStockCount, color: "#ef4444" },
        { label: "Đặt trước", value: inventory.preOrderCount, color: "#f59e0b" },
        { label: "Tạm ẩn", value: inventory.inactiveCount, color: "#94a3b8" },
      ]
    : [];

  const warrantySlices = warranty
    ? [
        { label: "Còn bảo hành", value: warranty.activeCount, color: "#10b981" },
        { label: "Hết hạn", value: warranty.expiredCount, color: "#ef4444" },
        { label: "Đang sửa", value: warranty.inServiceCount, color: "#3b82f6" },
      ]
    : [];

  const categoryBarData = (inventory?.categoryBreakdown ?? []).slice(0, 8).map((c) => ({
    label: c.categoryName || c.categorySlug,
    primary: c.totalProducts,
    secondary: c.inStockProducts,
  }));

  const tierSlices = (customers?.tierBreakdown ?? []).map((t, idx) => ({
    label: t.tier,
    value: t.count,
    color: TIER_COLORS[idx % TIER_COLORS.length],
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            Tổng quan hoạt động kinh doanh, biểu đồ doanh thu, kho và bảo hành.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadAdminFile("/admin/reports/export/sales-csv", "sales-report.csv").catch(
                (err) => setError(err instanceof Error ? err.message : "Xuất CSV thất bại")
              )
            }
          >
            <Download className="mr-2 size-4" />
            Xuất CSV Doanh thu
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
          <TabsTrigger value="content">Content CMS</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* 4 KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Tổng doanh thu (30d)
                </CardTitle>
                <DollarSign className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {loading ? "—" : formatVnd(sales?.totalRevenue ?? 0)}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  Hoàn thành: {formatVnd(sales?.completedRevenue ?? 0)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Đơn hàng</CardTitle>
                <ShoppingCart className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {loading ? "—" : stats?.ordersTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.ordersPending ?? 0} đơn đang chờ xử lý
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Sản phẩm</CardTitle>
                <Package className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {loading ? "—" : stats?.productsTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.productsInStock ?? 0} còn hàng ·{" "}
                  {stats?.lowStockProductsTotal ?? 0} sắp hết
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Khách hàng</CardTitle>
                <Users className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {loading ? "—" : stats?.customersTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.warrantyRecordsTotal ?? 0} hồ sơ bảo hành
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Row 2: Vertical Bar Chart (Doanh thu) + Recent Orders */}
          <div className="grid gap-4 lg:grid-cols-7">
            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle>Tổng quan doanh thu (Biểu đồ cột)</CardTitle>
                <CardDescription>
                  Doanh thu 14 ngày gần nhất (VND)
                </CardDescription>
              </CardHeader>
              <CardContent>
                <VerticalBarChart
                  data={revenueBarData}
                  formatValue={(v) =>
                    v >= 1_000_000
                      ? `${(v / 1_000_000).toFixed(1)}M`
                      : v >= 1_000
                      ? `${Math.round(v / 1_000)}K`
                      : String(v)
                  }
                  height={270}
                  emptyText="Chưa có dữ liệu doanh thu 14 ngày qua."
                />
              </CardContent>
            </Card>

            <Card className="lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Đơn hàng gần đây</CardTitle>
                  <CardDescription>
                    {recentOrders.length} đơn hàng mới nhất
                  </CardDescription>
                </div>
                <Link href="/admin/orders">
                  <Button variant="ghost" size="sm">
                    Xem tất cả
                  </Button>
                </Link>
              </CardHeader>
              <CardContent className="space-y-4">
                {recentOrders.length === 0 ? (
                  <p className="text-muted-foreground text-sm">
                    Chưa có đơn hàng nào.
                  </p>
                ) : (
                  recentOrders.map((o) => (
                    <div
                      key={o.id}
                      className="flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="size-9 shrink-0">
                          <AvatarFallback>
                            {o.customerName.slice(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium leading-none">
                            {o.customerName}
                          </p>
                          <p className="text-muted-foreground truncate text-xs mt-1">
                            {o.orderCode} · {o.email}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-medium">
                          {formatVnd(o.total)}
                        </p>
                        <Badge
                          variant={
                            o.status === "Completed"
                              ? "success"
                              : o.status === "Cancelled"
                              ? "destructive"
                              : "secondary"
                          }
                          className="mt-1 text-[10px]"
                        >
                          {o.statusText || o.status}
                        </Badge>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          {/* Row 3: 3 Donut / Pie Charts */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Trạng thái đơn hàng</CardTitle>
                <CardDescription>Tỷ lệ đơn 30 ngày qua</CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  data={orderStatusSlices}
                  centerLabel="Đơn hàng"
                  size={150}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tình trạng kho hàng</CardTitle>
                <CardDescription>Phân bổ tồn kho sản phẩm</CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  data={inventorySlices}
                  centerLabel="Sản phẩm"
                  size={150}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tình trạng bảo hành</CardTitle>
                <CardDescription>
                  {warranty?.expiringSoonCount ?? 0} hồ sơ sắp hết hạn
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  data={warrantySlices}
                  centerLabel="Bảo hành"
                  size={150}
                />
              </CardContent>
            </Card>
          </div>

          {/* Row 4: Grouped Bar Chart (Category Stock) + Horizontal Bar Chart (Top Products) */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Sản phẩm theo danh mục (Biểu đồ cột ghép)
                </CardTitle>
                <CardDescription>
                  So sánh tổng số sản phẩm và số lượng còn hàng
                </CardDescription>
              </CardHeader>
              <CardContent>
                <GroupedBarChart
                  data={categoryBarData}
                  primaryLabel="Tổng SP"
                  secondaryLabel="Còn hàng"
                  height={220}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">
                  Top sản phẩm bán chạy (Biểu đồ ngang)
                </CardTitle>
                <CardDescription>Xếp hạng theo doanh thu</CardDescription>
              </CardHeader>
              <CardContent>
                <HorizontalBarList
                  data={topProducts.map((p) => ({
                    label: p.name,
                    value: p.totalRevenue,
                    hint: `${p.quantitySold} đã bán`,
                  }))}
                  formatValue={(v) => formatVnd(v)}
                />
              </CardContent>
            </Card>
          </div>

          {/* Row 5: Alerts */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Cảnh báo tồn kho thấp
                </CardTitle>
                <AlertTriangle className="size-4 text-amber-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.lowStockProductsTotal ?? 0}
                </div>
                <Link
                  href="/admin/products"
                  className="text-primary text-xs hover:underline mt-1 inline-block"
                >
                  Kiểm tra kho sản phẩm →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Đánh giá chờ duyệt
                </CardTitle>
                <MessageSquareQuote className="size-4 text-blue-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.pendingReviewsTotal ?? 0}
                </div>
                <Link
                  href="/admin/reviews"
                  className="text-primary text-xs hover:underline mt-1 inline-block"
                >
                  Duyệt đánh giá ngay →
                </Link>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">
                  Giá trị đơn trung bình
                </CardTitle>
                <TrendingUp className="size-4 text-emerald-500" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {formatVnd(sales?.averageOrderValue ?? 0)}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  Tỉ lệ hủy: {(sales?.cancellationRate ?? 0).toFixed(1)}%
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Phân bổ hạng khách hàng (Biểu đồ tròn)</CardTitle>
                <CardDescription>
                  Tổng điểm đã phát hành: {customers?.totalPointsIssued ?? 0}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <DonutChart
                  data={tierSlices}
                  centerLabel="Thành viên"
                  size={170}
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Bảo hành theo trung tâm (Biểu đồ ngang)</CardTitle>
                <CardDescription>
                  Số lượng hồ sơ tiếp nhận tại từng trung tâm
                </CardDescription>
              </CardHeader>
              <CardContent>
                <HorizontalBarList
                  data={(warranty?.byServiceCenter ?? []).map((c) => ({
                    label: c.centerName,
                    value: c.count,
                    hint: "hồ sơ",
                  }))}
                />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="content" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Bài viết</CardTitle>
                <FileText className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.articlesTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.articlesActive ?? 0} đang hiển thị
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Danh mục</CardTitle>
                <FolderTree className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.productCategoriesTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.productCategoriesActive ?? 0} đang bật
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Hero Slides</CardTitle>
                <Images className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.heroSlidesTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.heroSlidesActive ?? 0} đang bật
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium">Mã giảm giá</CardTitle>
                <TicketPercent className="text-muted-foreground size-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {stats?.couponsTotal ?? 0}
                </div>
                <p className="text-muted-foreground text-xs mt-1">
                  {stats?.siteSettingsTotal ?? 0} cấu hình site
                </p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
