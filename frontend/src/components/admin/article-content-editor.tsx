"use client";

import * as React from "react";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  Quote,
  Link as LinkIcon,
  ImagePlus,
  Eye,
  Code2,
  Loader2,
} from "lucide-react";
import { AdminApi } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

interface ArticleContentEditorProps {
  value: string;
  onChange: (html: string) => void;
}

export function ArticleContentEditor({
  value,
  onChange,
}: ArticleContentEditorProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [mode, setMode] = React.useState<"write" | "preview">("write");
  const [uploading, setUploading] = React.useState(false);
  const [error, setError] = React.useState("");

  function wrapSelection(before: string, after: string, fallback = "Nội dung") {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${before}${fallback}${after}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${before}${selected}${after}${value.slice(end)}`;
    onChange(next);
    setTimeout(() => {
      el.focus();
      const cursor = start + before.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    }, 0);
  }

  async function handleInsertImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const res = await AdminApi.media.upload(file);
      wrapSelection(
        `\n<figure class="my-4">\n  <img src="${res.url}" alt="${file.name}" />\n</figure>\n`,
        "",
        ""
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload ảnh thất bại");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label>Nội dung chi tiết bài viết (HTML / Docs)</Label>
        <div className="bg-muted inline-flex rounded-md p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors",
              mode === "write"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Code2 className="size-3.5" />
            Soạn thảo
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={cn(
              "inline-flex items-center gap-1 rounded px-2.5 py-1 font-medium transition-colors",
              mode === "preview"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Eye className="size-3.5" />
            Xem trước
          </button>
        </div>
      </div>

      {mode === "write" ? (
        <div className="rounded-lg border overflow-hidden">
          <div className="bg-muted/40 flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Tiêu đề H2"
              onClick={() => wrapSelection("<h2>", "</h2>\n", "Tiêu đề mục")}
            >
              <Heading2 className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Tiêu đề H3"
              onClick={() => wrapSelection("<h3>", "</h3>\n", "Tiêu đề phụ")}
            >
              <Heading3 className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="In đậm"
              onClick={() => wrapSelection("<strong>", "</strong>", "Chữ đậm")}
            >
              <Bold className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="In nghiêng"
              onClick={() => wrapSelection("<em>", "</em>", "Chữ nghiêng")}
            >
              <Italic className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Danh sách"
              onClick={() =>
                wrapSelection("\n<ul>\n  <li>", "</li>\n</ul>\n", "Mục 1")
              }
            >
              <List className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Trích dẫn"
              onClick={() =>
                wrapSelection("\n<blockquote>", "</blockquote>\n", "Trích dẫn")
              }
            >
              <Quote className="size-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              title="Chèn liên kết"
              onClick={() =>
                wrapSelection('<a href="/vn">', "</a>", "Xem chi tiết")
              }
            >
              <LinkIcon className="size-3.5" />
            </Button>

            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              className="hidden"
              onChange={handleInsertImage}
            />
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="ml-auto"
            >
              {uploading ? (
                <Loader2 className="mr-1 size-3 animate-spin" />
              ) : (
                <ImagePlus className="mr-1 size-3" />
              )}
              Chèn ảnh từ thiết bị
            </Button>
          </div>

          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="<p>Nhập nội dung chi tiết bài viết tại đây...</p>"
            className="min-h-[220px] rounded-none border-0 font-mono text-xs focus-visible:ring-0"
          />
        </div>
      ) : (
        <div className="bg-background min-h-[260px] rounded-lg border p-4 text-sm leading-relaxed prose prose-sm dark:prose-invert max-w-none overflow-y-auto">
          {value.trim() ? (
            <div dangerouslySetInnerHTML={{ __html: value }} />
          ) : (
            <p className="text-muted-foreground">Chưa có nội dung để xem trước.</p>
          )}
        </div>
      )}

      {error && <p className="text-destructive text-xs">{error}</p>}
    </div>
  );
}
