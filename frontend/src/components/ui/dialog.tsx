"use client"

import * as React from "react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode
}

function Dialog({ open, onOpenChange, children }: DialogProps) {
  React.useEffect(() => {
    if (!open) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onOpenChange(false)
    }
    window.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener("keydown", onKey)
    }
  }, [open, onOpenChange])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-[1px] animate-in fade-in-0"
        onClick={() => onOpenChange(false)}
      />
      <div className="relative z-50 flex max-h-full w-full justify-center">{children}</div>
    </div>
  )
}

function DialogContent({
  className,
  children,
  onClose,
}: React.ComponentProps<"div"> & { onClose?: () => void }) {
  return (
    <div
      data-slot="dialog-content"
      className={cn(
        "bg-background text-foreground relative flex w-full max-w-lg flex-col rounded-xl border shadow-lg max-h-[90vh] overflow-hidden",
        className
      )}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="bg-background/90 text-muted-foreground hover:bg-muted hover:text-foreground ring-offset-background focus:ring-ring absolute top-3.5 right-3.5 z-30 rounded-md border p-1 transition-colors focus:ring-2 focus:ring-offset-2 focus:outline-hidden"
          aria-label="Đóng"
          title="Đóng"
        >
          <X className="size-4" />
        </button>
      )}
      <div className="min-h-0 flex-1 max-h-[calc(90vh-2px)] space-y-4 overflow-y-auto overflow-x-hidden p-6 has-[[data-slot=dialog-footer]]:pb-0 [&>*]:min-w-0">
        {children}
      </div>
    </div>
  )
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-1.5 pr-9 text-left", className)}
      {...props}
    />
  )
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "sticky bottom-0 z-20 -mx-6 mt-4 flex flex-col-reverse gap-2 border-t bg-background px-6 py-4 shadow-[0_-6px_16px_-10px_rgba(0,0,0,0.22)] sm:flex-row sm:justify-end",
        className
      )}
      {...props}
    />
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...props}
    />
  )
}

function DialogDescription({ className, ...props }: React.ComponentProps<"p">) {
  return (
    <p
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
}
