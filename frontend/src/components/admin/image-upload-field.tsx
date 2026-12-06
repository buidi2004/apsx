"use client";

import * as React from "react";
import { Upload, FolderOpen, X, Loader2, ImageIcon } from "lucide-react";
import { AdminApi, type MediaFileDto } from "@/lib/admin-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  required?: boolean;
  placeholder?: string;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  required,
  placeholder = "/uploads/... hoặc https://...",
}: ImageUploadFieldProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const [error, setError] = React.useState("");
  const [libraryOpen, setLibraryOpen] = React.useState(false);
  const [libraryFiles, setLibraryFiles] = React.useState<MediaFileDto[]>([]);
  const [loadingLib, setLoadingLib] = React.useState(false);

  async function processFile(file: File) {
    setError("");
    setUploading(true);
    try {
      const res = await AdminApi.media.upload(file);
      onChange(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload ảnh thất bại");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function openLibrary() {
    setLibraryOpen((prev) => !prev);
    if (!libraryOpen) {
      setLoadingLib(true);
      try {
        setLibraryFiles(await AdminApi.media.list());
      } catch {
        // ignore
      } finally {
        setLoadingLib(false);
      }
    }
  }

  return (
    <div className="space-y-2">
      <Label>
        {label} {required && "*"}
      </Label>

      <div className="flex flex-wrap gap-2">
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          required={required}
          className="min-w-48 flex-1"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) processFile(f);
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          title="Tải ảnh lên từ thiết bị"
        >
          {uploading ? (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          ) : (
            <Upload className="mr-1.5 size-3.5" />
          )}
          Tải ảnh
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={openLibrary}
          title="Chọn từ thư viện Media"
        >
          <FolderOpen className="mr-1.5 size-3.5" />
          Thư viện
        </Button>
      </div>

      {/* Dropzone / Preview */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f) processFile(f);
        }}
        className={cn(
          "relative flex items-center gap-3 rounded-lg border border-dashed p-2.5 transition-colors",
          dragOver
            ? "border-primary bg-primary/5"
            : "border-border bg-muted/20"
        )}
      >
        {value ? (
          <>
            <div className="bg-muted size-14 shrink-0 overflow-hidden rounded-md border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={value}
                alt="Preview"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1 text-xs">
              <p className="truncate font-medium">{value}</p>
              <p className="text-muted-foreground">
                Kéo thả ảnh mới vào đây để thay thế
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => onChange("")}
              title="Xóa ảnh"
              className="text-destructive hover:bg-destructive/10"
            >
              <X className="size-3" />
              Xóa ảnh
            </Button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="text-muted-foreground flex w-full items-center justify-center gap-2 py-2 text-xs hover:text-foreground"
          >
            <ImageIcon className="size-4" />
            <span>Kéo thả ảnh vào đây hoặc bấm để chọn từ thiết bị (JPG, PNG, WEBP, AVIF)</span>
          </button>
        )}
      </div>

      {error && <p className="text-destructive text-xs">{error}</p>}

      {libraryOpen && (
        <div className="bg-popover rounded-lg border p-2.5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>Thư viện ảnh đã tải lên</span>
            <button
              type="button"
              onClick={() => setLibraryOpen(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              Đóng
            </button>
          </div>
          {loadingLib ? (
            <div className="py-4 text-center">
              <Loader2 className="mx-auto size-4 animate-spin text-muted-foreground" />
            </div>
          ) : libraryFiles.length === 0 ? (
            <p className="text-muted-foreground py-3 text-center text-xs">
              Thư viện trống.
            </p>
          ) : (
            <div className="grid grid-cols-4 gap-2 max-h-40 overflow-y-auto">
              {libraryFiles.map((f) => (
                <button
                  key={f.fileName}
                  type="button"
                  onClick={() => {
                    onChange(f.url);
                    setLibraryOpen(false);
                  }}
                  className="hover:ring-primary aspect-video overflow-hidden rounded border hover:ring-2"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={f.url}
                    alt={f.fileName}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
