"use client"

import { useEffect, useId, useState } from "react"
import { createPortal } from "react-dom"
import { X } from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

export function BottomSheet({
  open,
  title,
  subtitle,
  actionLabel,
  showClose = false,
  hideHeader = false,
  onAction,
  onClose,
  children,
  footer,
}: {
  open: boolean
  title: string
  subtitle?: string
  actionLabel?: string
  showClose?: boolean
  hideHeader?: boolean
  onAction?: () => void
  onClose: () => void
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const titleId = useId()
  const [present, setPresent] = useState(open)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (open) {
      setPresent(true)
      const frame = window.requestAnimationFrame(() => setVisible(true))
      const previousOverflow = document.body.style.overflow
      document.body.style.overflow = "hidden"
      return () => {
        window.cancelAnimationFrame(frame)
        document.body.style.overflow = previousOverflow
      }
    }

    setVisible(false)
    const timeout = window.setTimeout(() => setPresent(false), 280)
    return () => window.clearTimeout(timeout)
  }, [open])

  useEffect(() => {
    if (!open) return

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onClose])

  if (!present || typeof document === "undefined") return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:pl-64">
      <button
        type="button"
        aria-label="Close"
        data-open={visible ? "true" : "false"}
        className="sheet-overlay absolute inset-0 bg-foreground/30"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-open={visible ? "true" : "false"}
        className="sheet-panel relative z-10 flex max-h-[88dvh] w-full max-w-lg flex-col bg-background pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))] md:max-h-[min(80dvh,40rem)] md:pb-0"
      >
        <div className="flex justify-center pt-2 md:hidden" aria-hidden="true">
          <span className="h-1 w-10 bg-border" />
        </div>
        {hideHeader ? (
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
        ) : (
          <div className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0 py-1">
              <h2 id={titleId} className="text-lg font-medium tracking-tight">
                {title}
              </h2>
              {subtitle ? (
                <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center">
              {actionLabel ? (
                <button
                  type="button"
                  onClick={onAction ?? onClose}
                  className="min-h-12 px-2 text-sm font-medium text-muted-foreground"
                >
                  {actionLabel}
                </button>
              ) : null}
              {showClose ? (
                <button
                  type="button"
                  aria-label="Close"
                  onClick={onClose}
                  className="inline-flex size-12 items-center justify-center text-muted-foreground"
                >
                  <X className="size-5" aria-hidden="true" />
                </button>
              ) : null}
            </div>
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
          {children}
        </div>
        {footer ? (
          <div className={cn("border-t border-border p-3")}>{footer}</div>
        ) : null}
      </div>
    </div>,
    document.body
  )
}
