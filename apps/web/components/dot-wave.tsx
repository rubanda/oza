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
    let running = true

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
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.max(1, Math.floor(rect.width * ratio))
      canvas.height = Math.max(1, Math.floor(rect.height * ratio))
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    function draw() {
      if (!canvas || !context || !running) return
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      context.clearRect(0, 0, width, height)

      const time = frame * 0.016
      const columns = Math.max(72, Math.floor(width / 6))
      const rows = Math.max(16, Math.floor(height / 7))
      const color = ink()
      const darkSurface =
        tone === "dark" ||
        (tone === "auto" && document.documentElement.classList.contains("dark"))

      for (let column = 0; column < columns; column += 1) {
        const columnProgress = column / columns
        const x = columnProgress * width * 1.18 - width * 0.09
        const crest =
          Math.sin(columnProgress * Math.PI * 1.35 + time * 0.7) * height * 0.28 +
          Math.sin(columnProgress * 7.5 - time) * height * 0.05
        const center = height * 0.46 + crest - columnProgress * height * 0.08

        for (let row = 0; row < rows; row += 1) {
          const offset = (row - rows / 2) * (height / (rows + 4))
          const y = center + offset
          if (y < -2 || y > height + 2) continue

          const edge = 1 - Math.abs(row - rows / 2) / (rows / 2)
          const alpha = 0.18 + edge * (darkSurface ? 0.72 : 0.62)
          context.fillStyle = `rgba(${color}, ${alpha})`
          context.fillRect(x, y, 1.7, 1.7)
        }
      }

      if (!reduceMotion) {
        frame += 1
        raf = window.requestAnimationFrame(draw)
      }
    }

    resize()
    draw()
    window.addEventListener("resize", resize)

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
      running = false
      window.cancelAnimationFrame(raf)
      window.removeEventListener("resize", resize)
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
