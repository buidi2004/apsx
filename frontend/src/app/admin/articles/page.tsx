"use client";

import * as React from "react";
import { Plus, Search, Pencil, Trash2, Loader2 } from "lucide-react";
import {
  AdminApi,
  getAdminUser,
  normalizeEnumIndex,
  type ArticleDto,
} from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { ImageUploadField } from "@/components/admin/image-upload-field";
import { ArticleContentEditor } from "@/components/admin/article-content-editor";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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

const ARTICLE_SECTION_MAP: Record<string, string> = {
  Highlights: "1",
  highlights: "1",
  Listing: "2",
  listing: "2",
};

export default function AdminArticlesPage() {
  const [items, setItems] = React.useState<ArticleDto[]>([]);
  const [tags, setTags] = React.useState<string[]>([]);
  const [page, setPage] = React.useState(1);
  const [totalPages, setTotalPages] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [tagFilter, setTagFilter] = React.useState("");
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState("");

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<ArticleDto | null>(null);
  const [saving, setSaving] = React.useState(false);

  const [title, setTitle] = React.useState("");
  const [excerpt, setExcerpt] = React.useState("");
  const [tag, setTag] = React.useState("Guides");
  const [imageUrl, setImageUrl] = React.useState("");
  const [href, setHref] = React.useState("");
  const [section, setSection] = React.useState("2");
  const [author, setAuthor] = React.useState("ROG Editor");
  const [publishedDate, setPublishedDate] = React.useState("");
  const [overlayText, setOverlayText] = React.useState("");
  const [contentHtml, setContentHtml] = React.useState("");
  const [isBig, setIsBig] = React.useState(false);
  const [sortOrder, setSortOrder] = React.useState("0");
  const [isActive, setIsActive] = React.useState(true);

  const isAdmin = getAdminUser()?.role === "Admin";

  const load = React.useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [res, t] = await Promise.all([
        AdminApi.articles.list({
          page,
          pageSize: 12,
          search: search.trim() || undefined,
          tag: tagFilter || undefined,
        }),
        AdminApi.articles.tags().catch(() => []),
      ]);
      setItems(res.items);
      setTotalPages(Math.max(res.totalPages || 1, 1));
      setTags(t);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi tải bài viết");
    } finally {
      setLoading(false);
    }
  }, [page, search, tagFilter]);

  React.useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditing(null);
    setTitle("");
    setExcerpt("");
    setTag("Guides");
    setImageUrl("");
    setHref("");
    setSection("2");
    setAuthor("ROG Editor");
    setPublishedDate(new Date().toISOString().slice(0, 10));
    setOverlayText("");
    setContentHtml("");
    setIsBig(false);
    setSortOrder("0");
    setIsActive(true);
    setDialogOpen(true);
  }

  function openEdit(a: ArticleDto) {
    setEditing(a);
    setTitle(a.title);
    setExcerpt(a.excerpt || "");
    setTag(a.tag);
    setImageUrl(a.imageUrl);
    setHref(a.href);
    setSection(normalizeEnumIndex(a.section, ARTICLE_SECTION_MAP, "2"));
    setAuthor(a.author || "ROG Editor");
    setPublishedDate(a.publishedDate ? a.publishedDate.slice(0, 10) : "");
    setOverlayText(a.overlayText || "");
    setContentHtml(a.contentHtml || "");
    setIsBig(a.isBig);
    setSortOrder(String(a.sortOrder));
    setIsActive(a.isActive);
    setDialogOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      title,
      excerpt,
      tag,
      imageUrl,
      href,
      publishedDate: publishedDate ? new Date(publishedDate).toISOString() : null,
      section: Number(section),
      isBig,
      overlayText: overlayText || null,
      contentHtml: contentHtml || null,
      author: author || "ROG Editor",
      sortOrder: Number(sortOrder) || 0,
      isActive,
    };
    try {
      if (editing) {
        await AdminApi.articles.update(editing.id, payload);
      } else {
        await AdminApi.articles.create(payload);
      }
      setDialogOpen(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu bài viết thất bại");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (!confirm("Xóa bài viết này?")) return;
    try {
      await AdminApi.articles.delete(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa thất bại");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bài viết</h1>
          <p className="text-muted-foreground text-sm">
            Quản lý tin tức Highlights & Listing trên trang chủ ROG.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="mr-2 size-4" />
          Thêm bài viết
        </Button>
      </div>

      {error && (
        <div className="bg-destructive/10 text-destructive rounded-lg border border-destructive/20 px-4 py-2.5 text-sm">
          {error}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 max-w-sm">
          <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Tìm tiêu đề bài viết..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={tagFilter}
          onChange={(e) => {
            setPage(1);
            setTagFilter(e.target.value);
          }}
          className="sm:w-48"
        >
          <option value="">Tất cả chuyên mục</option>
          {tags.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
      </div>

      <Card className="py-0 overflow-hidden">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tiêu đề</TableHead>
                <TableHead>Tag</TableHead>
                <TableHead>Khu vực</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-28 text-center">
                    <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                    Chưa có bài viết nào.
                  </TableCell>
                </TableRow>
              ) : (
                items.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="font-medium max-w-md truncate">{a.title}</div>
                      <div className="text-muted-foreground text-xs truncate max-w-md">
                        {a.href}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{a.tag}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {normalizeEnumIndex(a.section, ARTICLE_SECTION_MAP, "2") === "1"
                        ? "Highlights"
                        : "Listing"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={a.isActive ? "success" : "secondary"}>
                        {a.isActive ? "Hiển thị" : "Ẩn"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right"><div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="xs"
                        
                        
                        onClick={() => openEdit(a)}><Pencil className="size-3.5" /> Sửa</Button>
                      {isAdmin && (
                        <Button variant="destructive" size="xs"
                          
                          
                          onClick={() => handleDelete(a.id)}><Trash2 className="size-3.5" /> Xóa</Button>
                      )}
                    </div></TableCell>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-3xl" onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Chỉnh sửa bài viết" : "Thêm bài viết mới"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tiêu đề *</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Tag / Chuyên mục *</Label>
                <Input
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label>Khu vực</Label>
                <Select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                >
                  <option value="1">Highlights</option>
                  <option value="2">Listing</option>
                </Select>
              </div>
            </div>
            <ImageUploadField
              label="Ảnh bài viết"
              value={imageUrl}
              onChange={setImageUrl}
              required
            />
            <div className="space-y-1.5">
              <Label>Đường dẫn (Href) *</Label>
              <Input
                value={href}
                onChange={(e) => setHref(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Mô tả ngắn</Label>
              <Textarea
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
              />
            </div>

            <ArticleContentEditor
              value={contentHtml}
              onChange={setContentHtml}
            />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Tác giả</Label>
                <Input
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Ngày đăng</Label>
                <Input
                  type="date"
                  value={publishedDate}
                  onChange={(e) => setPublishedDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Overlay Text (Highlights)</Label>
                <Input
                  value={overlayText}
                  onChange={(e) => setOverlayText(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 items-center">
              <div className="space-y-1.5">
                <Label>Thứ tự sắp xếp</Label>
                <Input
                  type="number"
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <Switch
                  checked={isBig}
                  onCheckedChange={setIsBig}
                  id="art-big"
                />
                <Label htmlFor="art-big">Bài lớn (Highlights)</Label>
              </div>
              <div className="flex items-center gap-2 pt-5">
                <Switch
                  checked={isActive}
                  onCheckedChange={setIsActive}
                  id="art-active"
                />
                <Label htmlFor="art-active">Hiển thị bài viết</Label>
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
                Lưu
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
