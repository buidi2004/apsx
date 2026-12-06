"use client";

import * as React from "react";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  Images,
  Cpu,
  Eye,
} from "lucide-react";
import {
  AdminApi,
  formatVnd,
  getAdminUser,
  normalizeEnumIndex,
  type AdminProductListItemDto,
  type AdminProductDetailDto,
  type ProductCategoryDto,
  type ProductImageDto,
  type ProductSpecItemDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const STOCK_ENUM_MAP: Record<string, string> = {
  InStock: "0",
  instock: "0",
  OutOfStock: "1",
  outofstock: "1",
  PreOrder: "2",
  preorder: "2",
};

const FALLBACK_CATEGORIES = [
  { slug: "laptops", label: "Laptop Gaming" },
  { slug: "motherboards", label: "Bo mạch chủ" },
  { slug: "graphics-cards", label: "Card đồ họa" },
  { slug: "monitors", label: "Màn hình" },
  { slug: "phones", label: "Điện thoại" },
  { slug: "desktops", label: "Máy bộ PC" },
  { slug: "gaming-handhelds", label: "Gaming Handhelds" },
  { slug: "keyboards", label: "Bàn phím" },
  { slug: "mice-mouse-pads", label: "Chuột & Lót chuột" },
  { slug: "headsets-audio", label: "Tai nghe & Audio" },
  { slug: "networking", label: "Thiết bị mạng" },
  { slug: "cooling", label: "Làm mát" },
];

function extractCategorySlug(href: string): string {
  const clean = href.replace(/^https?:\/\/[^/]+/, "").replace(/^\/vn\//, "").replace(/^\/+/, "").replace(/-group\/?$/, "");
  return clean || "laptops";
}

export default function AdminProductsPage() {
  const [items, setItems] = React.useState<AdminProductListItemDto[]>([]);
  const [categories, setCategories] = React.useState<{ slug: string; label: string }[]>(FALLBACK_CATEGORIES);
  const [totalCount, setTotalCount] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [categoryFilter, setCategoryFilter] = React.useState("");
  const [stockFilter, setStockFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  // Detail modal
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detailData, setDetailData] = React.useState<AdminProductDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = React.useState(false);

  // Create / Edit modal
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<AdminProductListItemDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [slug, setSlug] = React.useState("");
  const [name, setName] = React.useState("");
  const [categorySlug, setCategorySlug] = React.useState("laptops");
  const [modelCode, setModelCode] = React.useState("");
  const [tagline, setTagline] = React.useState("");
  const [thumbnailUrl, setThumbnailUrl] = React.useState("");
  const [keyVisualUrl, setKeyVisualUrl] = React.useState("");
  const [price, setPrice] = React.useState("0");
  const [oldPrice, setOldPrice] = React.useState("");
  const [discountLabel, setDiscountLabel] = React.useState("");
  const [stockStatus, setStockStatus] = React.useState("0");
  const [stockQuantity, setStockQuantity] = React.useState("15");
  const [isHot, setIsHot] = React.useState(false);
  const [isFeatured, setIsFeatured] = React.useState(false);
  const [isActive, setIsActive] = React.useState(true);

  // Gallery modal
  const [galleryProduct, setGalleryProduct] = React.useState<AdminProductListItemDto | null>(null);
  const [galleryItems, setGalleryItems] = React.useState<ProductImageDto[]>([]);
  const [galleryUrl, setGalleryUrl] = React.useState("");
  const [galleryCaption, setGalleryCaption] = React.useState("");
  const [gallerySaving, setGallerySaving] = React.useState(false);

  // Specs modal
  const [specsProduct, setSpecsProduct] = React.useState<AdminProductListItemDto | null>(null);
  const [specsItems, setSpecsItems] = React.useState<ProductSpecItemDto[]>([]);
  const [editingSpecId, setEditingSpecId] = React.useState<number | null>(null);
  const [specGroup, setSpecGroup] = React.useState("Cấu hình");
  const [specKey, setSpecKey] = React.useState("");
  const [specValue, setSpecValue] = React.useState("");
  const [specSaving, setSpecSaving] = React.useState(false);

  const isAdmin = getAdminUser()?.role === "Admin";

  React.useEffect(() => {
    AdminApi.categories
      .list()
      .then((cats: ProductCategoryDto[]) => {
        if (cats && cats.length > 0) {
          const map = new Map<string, string>();
          for (const fc of FALLBACK_CATEGORIES) map.set(fc.slug, fc.label);
          for (const c of cats) {
            const s = extractCategorySlug(c.href);
            if (!map.has(s)) map.set(s, c.label);
          }
          setCategories(Array.from(map.entries()).map(([s, label]) => ({ slug: s, label })));
        }
      })
      .catch(() => {});
  }, []);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await AdminApi.products.list({
        page,
        pageSize: 12,
        search: search.trim() || undefined,
        category: categoryFilter || undefined,
        stockStatus: stockFilter || undefined,
      });
      setItems(res.items);
      setTotalCount(res.totalCount);
      setTotalPages(Math.max(res.totalPages || 1, 1));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryFilter, stockFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  async function openDetail(item: AdminProductListItemDto) {
    setDetailOpen(true);
    setDetailLoading(true);
    try {
      setDetailData(await AdminApi.products.getById(item.id));
    } catch {
      setDetailData(item);
    } finally {
      setDetailLoading(false);
    }
  }

  function openCreate() {
    setEditing(null);
    setSlug("");
    setName("");
    setCategorySlug(categoryFilter || "laptops");
    setModelCode("");
    setTagline("");
    setThumbnailUrl("");
    setKeyVisualUrl("");
    setPrice("0");
    setOldPrice("");
    setDiscountLabel("");
    setStockStatus("0");
    setStockQuantity("15");
    setIsHot(false);
    setIsFeatured(false);
    setIsActive(true);
    setDialogOpen(true);
  }

  async function openEdit(item: AdminProductListItemDto) {
    setEditing(item);
    setSlug(item.slug);
    setName(item.name);
    setCategorySlug(item.categorySlug || "laptops");
    setModelCode(item.modelCode || "");
    setTagline(item.tagline || "");
    setThumbnailUrl(item.thumbnailUrl || "");
    setKeyVisualUrl("");
    setPrice(String(item.price));
    setOldPrice(item.oldPrice ? String(item.oldPrice) : "");
    setDiscountLabel(item.discountLabel || "");
    setStockStatus(normalizeEnumIndex(item.stockStatus, STOCK_ENUM_MAP, "0"));
    setStockQuantity(String(item.stockQuantity ?? 15));
    setIsHot(item.isHot);
    setIsFeatured(item.isFeatured);
    setIsActive(item.isActive ?? true);
    setDialogOpen(true);

    try {
      const full = await AdminApi.products.getById(item.id);
      setKeyVisualUrl(full.keyVisualUrl || "");
      if (full.stockQuantity !== undefined) setStockQuantity(String(full.stockQuantity));
      if (full.discountLabel) setDiscountLabel(full.discountLabel);
    } catch {
      // keep list item values
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (editing) {
        await AdminApi.products.update(editing.id, {
          name,
          tagline,
          modelCode,
          categorySlug,
          thumbnailUrl,
          keyVisualUrl: keyVisualUrl || undefined,
          isHot,
          isFeatured,
          isActive,
        });
        await AdminApi.products.updatePrice(editing.id, {
          price: Number(price) || 0,
          oldPrice: oldPrice ? Number(oldPrice) : null,
          discountLabel,
          stockStatus: Number(stockStatus),
          stockQuantity: Number(stockQuantity) || 0,
        });
      } else {
        const created = await AdminApi.products.create({
          slug: slug.trim(),
          name: name.trim(),
          categorySlug,
          modelCode,
          tagline,
          thumbnailUrl,
          keyVisualUrl,
          price: Number(price) || 0,
          oldPrice: oldPrice ? Number(oldPrice) : null,
          discountLabel,
          stockStatus: Number(stockStatus),
          stockQuantity: Number(stockQuantity) || 15,
        });
        if (created?.id && (isHot || isFeatured || !isActive)) {
          await AdminApi.products.update(created.id, {
            isHot,
            isFeatured,
            isActive,
          });
        }
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu sản phẩm thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function openGallery(p: AdminProductListItemDto) {
    setGalleryProduct(p);
    setGalleryUrl("");
    setGalleryCaption("");
    try {
      setGalleryItems(await AdminApi.productImages.list(p.id));
    } catch {
      setGalleryItems([]);
    }
  }

  async function handleAddGallery(e: React.FormEvent) {
    e.preventDefault();
    if (!galleryProduct || !galleryUrl) return;
    setGallerySaving(true);
    try {
      await AdminApi.productImages.create(galleryProduct.id, {
        imageUrl: galleryUrl,
        caption: galleryCaption || undefined,
        sortOrder: galleryItems.length,
      });
      setGalleryUrl("");
      setGalleryCaption("");
      setGalleryItems(await AdminApi.productImages.list(galleryProduct.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Thêm ảnh gallery thất bại");
    } finally {
      setGallerySaving(false);
    }
  }

  async function handleDeleteGallery(imageId: number) {
    if (!galleryProduct) return;
    try {
      await AdminApi.productImages.delete(galleryProduct.id, imageId);
      setGalleryItems(await AdminApi.productImages.list(galleryProduct.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa ảnh gallery thất bại");
    }
  }

  async function openSpecs(p: AdminProductListItemDto) {
    setSpecsProduct(p);
    setEditingSpecId(null);
    setSpecGroup("Cấu hình");
    setSpecKey("");
    setSpecValue("");
    try {
      setSpecsItems(await AdminApi.productSpecs.list(p.id));
    } catch {
      setSpecsItems([]);
    }
  }

  async function handleSaveSpec(e: React.FormEvent) {
    e.preventDefault();
    if (!specsProduct || !specKey || !specValue) return;
    setSpecSaving(true);
    try {
      if (editingSpecId !== null) {
        const existing = specsItems.find((s) => s.id === editingSpecId);
        await AdminApi.productSpecs.update(editingSpecId, {
          specGroup: specGroup || "Cấu hình",
          specKey,
          specValue,
          orderIndex: existing?.orderIndex ?? 0,
        });
      } else {
        await AdminApi.productSpecs.create(specsProduct.id, {
          specGroup: specGroup || "Cấu hình",
          specKey,
          specValue,
          orderIndex: specsItems.length,
        });
      }
      setEditingSpecId(null);
      setSpecGroup("Cấu hình");
      setSpecKey("");
      setSpecValue("");
      setSpecsItems(await AdminApi.productSpecs.list(specsProduct.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu thông số thất bại");
    } finally {
      setSpecSaving(false);
    }
  }

  async function handleDeleteSpec(specId: number) {
    if (!specsProduct) return;
    try {
      await AdminApi.productSpecs.delete(specId);
      setSpecsItems(await AdminApi.productSpecs.list(specsProduct.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thông số thất bại");
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa sản phẩm này?")) return;
    try {
      await AdminApi.products.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Sản phẩm</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý {totalCount} sản phẩm, danh mục, giá bán, tồn kho, gallery & thông số.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm sản phẩm
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      {/* Search & Category Filter Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Tìm tên, slug, mã model..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          className="sm:w-56"
        >
          <option value="">Tất cả danh mục</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label} ({c.slug})
            </option>
          ))}
        </Select>
        <Select
          value={stockFilter}
          onChange={(e) => {
            setPage(1);
            setStockFilter(e.target.value);
          }}
          className="sm:w-44"
        >
          <option value="">Tất cả trạng thái kho</option>
          <option value="0">Còn hàng</option>
          <option value="1">Hết hàng</option>
          <option value="2">Đặt trước</option>
        </Select>
      </div>

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Ảnh</TableHead>
                <TableHead>Sản phẩm</TableHead>
                <TableHead>Danh mục</TableHead>
                <TableHead>Giá bán</TableHead>
                <TableHead>Kho / SL</TableHead>
                <TableHead>Nhãn</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                    Không tìm thấy sản phẩm.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>
                      {p.thumbnailUrl ? (
                        <div className="bg-muted size-10 overflow-hidden rounded border">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={p.thumbnailUrl}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="bg-muted size-10 rounded border" />
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="font-medium max-w-xs truncate">{p.name}</div>
                      <div className="text-muted-foreground text-xs font-mono">
                        {p.modelCode || p.slug}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{p.categorySlug}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{formatVnd(p.price)}</div>
                      {p.oldPrice ? (
                        <div className="text-muted-foreground text-xs line-through">
                          {formatVnd(p.oldPrice)}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const st = normalizeEnumIndex(p.stockStatus, STOCK_ENUM_MAP, "0");
                        return (
                          <div className="flex flex-col gap-1">
                            <Badge
                              variant={
                                st === "0"
                                  ? "success"
                                  : st === "1"
                                  ? "destructive"
                                  : "warning"
                              }
                            >
                              {st === "0"
                                ? "Còn hàng"
                                : st === "1"
                                ? "Hết hàng"
                                : "Đặt trước"}
                            </Badge>
                            <span className="text-muted-foreground text-[11px]">
                              SL: {p.stockQuantity ?? 15}
                            </span>
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="space-x-1">
                      {!p.isActive && <Badge variant="secondary">Ẩn</Badge>}
                      {p.isHot && <Badge variant="destructive">HOT</Badge>}
                      {p.isFeatured && <Badge variant="secondary">Nổi bật</Badge>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openDetail(p)}
                          title="Xem chi tiết"
                        >
                          <Eye className="size-3.5" />
                          Chi tiết
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openSpecs(p)}
                          title="Thông số kỹ thuật"
                        >
                          <Cpu className="size-3.5" />
                          Thông số
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openGallery(p)}
                          title="Gallery ảnh"
                        >
                          <Images className="size-3.5" />
                          Ảnh
                        </Button>
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => openEdit(p)}
                          title="Sửa"
                        >
                          <Pencil className="size-3.5" />
                          Sửa
                        </Button>
                        {isAdmin && (
                          <Button
                            variant="destructive"
                            size="xs"
                            onClick={() => handleDelete(p.id)}
                            title="Xóa"
                          >
                            <Trash2 className="size-3.5" />
                            Xóa
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>
          Trang {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Trước
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Sau
          </Button>
        </div>
      </div>

      {/* Product Detail Dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-w-2xl" onClose={() => setDetailOpen(false)}>
          <DialogHeader>
            <DialogTitle>{detailData?.name || "Chi tiết sản phẩm"}</DialogTitle>
          </DialogHeader>
          {detailLoading ? (
            <div className="py-10 text-center">
              <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
            </div>
          ) : detailData ? (
            <div className="space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                {detailData.thumbnailUrl && (
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">Thumbnail</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detailData.thumbnailUrl}
                      alt={detailData.name}
                      className="aspect-video w-full rounded-lg border object-cover"
                    />
                  </div>
                )}
                {detailData.keyVisualUrl && (
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-muted-foreground">Key Visual</div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={detailData.keyVisualUrl}
                      alt={detailData.name}
                      className="aspect-video w-full rounded-lg border object-cover"
                    />
                  </div>
                )}
              </div>

              <div className="grid gap-2 sm:grid-cols-2 rounded-lg border p-3 bg-muted/20">
                <div><strong>Slug:</strong> <code className="text-xs">{detailData.slug}</code></div>
                <div><strong>Danh mục:</strong> {detailData.categorySlug}</div>
                <div><strong>Mã Model:</strong> {detailData.modelCode || "—"}</div>
                <div><strong>Giá bán:</strong> {formatVnd(detailData.price)}</div>
                <div><strong>Số lượng kho:</strong> {detailData.stockQuantity ?? 15}</div>
                <div><strong>Nhãn giảm giá:</strong> {detailData.discountLabel || "—"}</div>
              </div>

              {detailData.tagline && (
                <div>
                  <div className="font-medium mb-1">Mô tả ngắn</div>
                  <p className="text-muted-foreground">{detailData.tagline}</p>
                </div>
              )}

              {detailData.specs && detailData.specs.length > 0 && (
                <div>
                  <div className="font-medium mb-1">Thông số kỹ thuật ({detailData.specs.length})</div>
                  <div className="rounded-lg border divide-y max-h-44 overflow-y-auto">
                    {detailData.specs.map((s, idx) => (
                      <div key={idx} className="flex justify-between px-3 py-1.5 text-xs gap-4">
                        <span className="text-muted-foreground">[{s.group}] {s.key}</span>
                        <span className="font-medium text-right">{s.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setDetailOpen(false)}>
                  Đóng
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    const matched = items.find((item) => item.id === detailData.id);
                    if (matched) {
                      setDetailOpen(false);
                      openEdit(matched);
                    }
                  }}
                >
                  <Pencil className="mr-1.5 size-3.5" />
                  Sửa sản phẩm
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Create / Edit Product Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl" onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Cập nhật sản phẩm" : "Thêm sản phẩm mới"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            {error && (
              <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-3 py-2 text-xs">
                {error}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tên sản phẩm *</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Slug *</Label>
                <Input
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  disabled={!!editing}
                  placeholder="rog-strix-scar-18"
                  required
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Danh mục phân loại *</Label>
                <Select
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label} ({c.slug})
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Mã Model</Label>
                <Input
                  value={modelCode}
                  onChange={(e) => setModelCode(e.target.value)}
                  placeholder="G834JYR"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Tagline / Mô tả ngắn</Label>
              <Input
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>

            <ImageUploadField
              label="Ảnh Thumbnail"
              value={thumbnailUrl}
              onChange={setThumbnailUrl}
            />

            <ImageUploadField
              label="Ảnh Key Visual (tùy chọn)"
              value={keyVisualUrl}
              onChange={setKeyVisualUrl}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Giá bán (VND)</Label>
                <Input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Giá cũ (VND)</Label>
                <Input
                  type="number"
                  value={oldPrice}
                  onChange={(e) => setOldPrice(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Nhãn giảm giá</Label>
                <Input
                  value={discountLabel}
                  onChange={(e) => setDiscountLabel(e.target.value)}
                  placeholder="-10% / HOT"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Trạng thái kho</Label>
                <Select
                  value={stockStatus}
                  onChange={(e) => setStockStatus(e.target.value)}
                >
                  <option value="0">Còn hàng</option>
                  <option value="1">Hết hàng</option>
                  <option value="2">Đặt trước</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Số lượng tồn kho</Label>
                <Input
                  type="number"
                  min={0}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch checked={isHot} onCheckedChange={setIsHot} id="hot" />
                <Label htmlFor="hot">Sản phẩm HOT</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={isFeatured}
                  onCheckedChange={setIsFeatured}
                  id="feat"
                />
                <Label htmlFor="feat">Nổi bật</Label>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  id="prod-act"
                />
                <Label htmlFor="prod-act">Hiển thị sản phẩm</Label>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 size-4 animate-spin" />}
                {editing ? "Lưu thay đổi" : "Tạo sản phẩm"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Gallery Dialog */}
      <Dialog open={!!galleryProduct} onOpenChange={(o) => !o && setGalleryProduct(null)}>
        <DialogContent className="max-w-2xl" onClose={() => setGalleryProduct(null)}>
          <DialogHeader>
            <DialogTitle>Gallery ảnh: {galleryProduct?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAddGallery} className="space-y-3 border-b pb-4">
            <ImageUploadField
              label="Thêm ảnh vào Gallery"
              value={galleryUrl}
              onChange={setGalleryUrl}
              required
            />
            <div className="flex gap-2">
              <Input
                placeholder="Chú thích ảnh (tùy chọn)"
                value={galleryCaption}
                onChange={(e) => setGalleryCaption(e.target.value)}
              />
              <Button type="submit" disabled={gallerySaving || !galleryUrl}>
                {gallerySaving && <Loader2 className="mr-2 size-4 animate-spin" />}
                Thêm ảnh
              </Button>
            </div>
          </form>
          <div className="grid grid-cols-3 gap-3 max-h-64 overflow-y-auto pt-2">
            {galleryItems.length === 0 ? (
              <p className="col-span-3 text-center text-sm text-muted-foreground py-6">
                Chưa có ảnh gallery nào.
              </p>
            ) : (
              galleryItems.map((img) => (
                <div key={img.id} className="relative group rounded-lg border overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.imageUrl} alt={img.caption || ""} className="aspect-video w-full object-cover" />
                  {isAdmin && (
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      onClick={() => handleDeleteGallery(img.id)}
                      className="absolute top-1.5 right-1.5 shadow-sm"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="size-3" />
                      Xóa
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setGalleryProduct(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Specs Dialog */}
      <Dialog open={!!specsProduct} onOpenChange={(o) => !o && setSpecsProduct(null)}>
        <DialogContent className="max-w-2xl" onClose={() => setSpecsProduct(null)}>
          <DialogHeader>
            <DialogTitle>Thông số kỹ thuật: {specsProduct?.name}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveSpec} className="grid gap-2 sm:grid-cols-4 border-b pb-4">
            <Input
              placeholder="Nhóm (VD: CPU)"
              value={specGroup}
              onChange={(e) => setSpecGroup(e.target.value)}
            />
            <Input
              placeholder="Tên thông số *"
              value={specKey}
              onChange={(e) => setSpecKey(e.target.value)}
              required
            />
            <Input
              placeholder="Giá trị *"
              value={specValue}
              onChange={(e) => setSpecValue(e.target.value)}
              required
            />
            <div className="flex gap-1.5">
              <Button type="submit" disabled={specSaving} className="flex-1">
                {specSaving && <Loader2 className="mr-1 size-4 animate-spin" />}
                {editingSpecId !== null ? "Lưu thông số" : "Thêm"}
              </Button>
              {editingSpecId !== null && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEditingSpecId(null);
                    setSpecGroup("Cấu hình");
                    setSpecKey("");
                    setSpecValue("");
                  }}
                >
                  Hủy
                </Button>
              )}
            </div>
          </form>
          <div className="max-h-64 overflow-y-auto divide-y text-sm">
            {specsItems.length === 0 ? (
              <p className="text-center text-muted-foreground py-6">
                Chưa có thông số nào.
              </p>
            ) : (
              specsItems.map((sp) => (
                <div key={sp.id} className="flex items-center justify-between py-2 gap-2">
                  <div className="min-w-0">
                    <span className="text-muted-foreground text-xs">[{sp.specGroup}] </span>
                    <span className="font-medium">{sp.specKey}:</span>{" "}
                    <span>{sp.specValue}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setEditingSpecId(sp.id);
                        setSpecGroup(sp.specGroup);
                        setSpecKey(sp.specKey);
                        setSpecValue(sp.specValue);
                      }}
                    >
                      <Pencil className="size-3" />
                      Sửa
                    </Button>
                    {isAdmin && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        onClick={() => handleDeleteSpec(sp.id)}
                      >
                        <Trash2 className="size-3" />
                        Xóa
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSpecsProduct(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
