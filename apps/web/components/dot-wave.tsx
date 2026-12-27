"use client"

import { useEffect, useRef } from "react"

import { cn } from "@workspace/ui/lib/utils"

export function DotWave({
  className,
  tone = "light",
}: {
  className?: string
  tone?: "light" | "dark" | "auto"
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const context = canvas.getContext("2d")
    if (!context) return

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    let frame = 0
    let raf = 0
    let width = 0
    let height = 0
    let disposed = false
    let inView = true
    let pageVisible = document.visibilityState !== "hidden"
    let columnXs: number[] = []
    let columnCenters: number[] = []

    function ink() {
      if (tone === "dark") return "255, 255, 255"
      if (tone === "auto" && document.documentElement.classList.contains("dark")) {
        return "255, 255, 255"
      }
      return "17, 17, 17"
    }

    function resize() {
      if (!canvas || !context) return
      const rect = canvas.getBoundingClientRect()
      width = rect.width
      height = rect.height
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(width * ratio))
      canvas.height = Math.max(1, Math.floor(height * ratio))
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    function canAnimate() {
      return !disposed && !reduceMotion && inView && pageVisible
    }

    function schedule() {
      if (raf || !canAnimate()) return
      raf = window.requestAnimationFrame(draw)
    }

    function stop() {
      if (!raf) return
      window.cancelAnimationFrame(raf)
      raf = 0
    }

    function draw() {
      raf = 0
      if (!canvas || !context || disposed) return
      context.clearRect(0, 0, width, height)

      const time = frame * 0.016
      const columns = Math.max(72, Math.floor(width / 6))
      const rows = Math.max(16, Math.floor(height / 7))
      const color = ink()
      const darkSurface =
        tone === "dark" ||
        (tone === "auto" && document.documentElement.classList.contains("dark"))
      const rowStep = height / (rows + 4)
      const halfRows = rows / 2
      const alphaScale = darkSurface ? 0.72 : 0.62

      if (columnXs.length !== columns) {
        columnXs = new Array(columns)
        columnCenters = new Array(columns)
      }

      for (let column = 0; column < columns; column += 1) {
        const columnProgress = column / columns
        columnXs[column] = columnProgress * width * 1.18 - width * 0.09
        const crest =
          Math.sin(columnProgress * Math.PI * 1.35 + time * 0.7) * height * 0.28 +
          Math.sin(columnProgress * 7.5 - time) * height * 0.05
        columnCenters[column] = height * 0.46 + crest - columnProgress * height * 0.08
      }

      for (let row = 0; row < rows; row += 1) {
        const offset = (row - halfRows) * rowStep
        const edge = 1 - Math.abs(row - halfRows) / halfRows
        const alpha = 0.18 + edge * alphaScale
        context.fillStyle = `rgba(${color}, ${alpha})`

        for (let column = 0; column < columns; column += 1) {
          const y = columnCenters[column]! + offset
          if (y < -2 || y > height + 2) continue
          context.fillRect(columnXs[column]!, y, 1.7, 1.7)
        }
      }

      if (canAnimate()) {
        frame += 1
        schedule()
      }
    }

    function onVisibilityChange() {
      pageVisible = document.visibilityState !== "hidden"
      if (canAnimate()) {
        schedule()
      } else {
        stop()
      }
    }

    const intersectionObserver =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver((entries) => {
            inView = entries.some((entry) => entry.isIntersecting)
            if (canAnimate()) {
              schedule()
            } else {
              stop()
            }
          })
        : null
    intersectionObserver?.observe(canvas)

    resize()
    draw()
    window.addEventListener("resize", resize)
    document.addEventListener("visibilitychange", onVisibilityChange)

    const observer =
      tone === "auto"
        ? new MutationObserver(() => {
            if (reduceMotion) draw()
          })
        : null
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    })

    return () => {
      disposed = true
      stop()
      window.removeEventListener("resize", resize)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      intersectionObserver?.disconnect()
      observer?.disconnect()
    }
  }, [tone])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn("pointer-events-none block h-full w-full", className)}
    />
  )
}
