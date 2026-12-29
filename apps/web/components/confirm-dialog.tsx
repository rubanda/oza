"use client"

import { useEffect, useId, useRef } from "react"
import { createPortal } from "react-dom"

import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

import { statusTextClass } from "@/lib/status"

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  pending = false,
  pendingLabel,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean
  title: string
  description?: string
  confirmLabel: string
  cancelLabel?: string
  pending?: boolean
  pendingLabel?: string
  onConfirm: () => void
  onCancel: () => void
  children?: React.ReactNode
}) {
  const titleId = useId()
  const descriptionId = useId()
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    cancelRef.current?.focus()

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !pending) {
        event.stopImmediatePropagation()
        onCancel()
      }
    }

    window.addEventListener("keydown", onKeyDown, true)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener("keydown", onKeyDown, true)
    }
  }, [open, onCancel, pending])

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end justify-center p-0 md:items-center md:p-4 md:pl-64">
      <button
        type="button"
        aria-label="Dismiss confirmation"
        className="absolute inset-0 bg-foreground/30"
        disabled={pending}
        onClick={() => {
          if (!pending) onCancel()
        }}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="relative z-10 flex w-full max-w-lg flex-col bg-background pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:pb-0"
      >
        <div className="grid gap-3 px-4 py-4">
          <h2 id={titleId} className="text-lg font-medium tracking-tight">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="text-sm text-muted-foreground">
              {description}
            </p>
          ) : null}
          {children}
        </div>
        <div className="grid grid-cols-2 gap-2 border-t border-border p-3">
          <Button
            ref={cancelRef}
            type="button"
            variant="secondary"
            className="min-h-12 text-base"
            disabled={pending}
            onClick={onCancel}
          >
            {cancelLabel}
          </Button>
          <button
            type="button"
            disabled={pending}
            onClick={onConfirm}
            className={cn(
              "min-h-12 bg-secondary text-base font-medium hover:bg-secondary/80 disabled:opacity-50",
              statusTextClass("danger")
            )}
          >
            {pending ? (pendingLabel ?? confirmLabel) : confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
