"use client"

import { useEffect, useMemo, useState } from "react"

import { cn } from "@workspace/ui/lib/utils"

import {
  formatKigaliMonthDay,
  formatKigaliShortWeekday,
} from "@/lib/dates"
import { formatRwf } from "@/lib/money"
import {
  computeWeekdayCarsSeries,
  type ReportDailyPoint,
  type ReportHourlyPoint,
} from "@/lib/report"

type ChartMode = "daily" | "hourly" | "weekday"

type ChartBarItem = {
  key: string
  value: number
  displayValue: string
  label: string
  subLabel?: string
  readoutTitle: string
  readoutDetail: string
  ariaLabel: string
  isSelectedDate: boolean
}

const SKELETON_HEIGHTS = [32, 58, 44, 82, 66, 94, 52]

const WEEKDAY_FULL_NAMES: Record<string, string> = {
  Mon: "Mondays",
  Tue: "Tuesdays",
  Wed: "Wednesdays",
  Thu: "Thursdays",
  Fri: "Fridays",
  Sat: "Saturdays",
  Sun: "Sundays",
}

function formatHour(hour: number) {
  return `${String(hour).padStart(2, "0")}:00`
}

function formatCount(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

function formatCars(count: number) {
  return `${count} ${count === 1 ? "car" : "cars"}`
}

function evenlySpacedIndices(length: number, targetCount: number) {
  if (length <= targetCount) {
    return Array.from({ length }, (_, index) => index)
  }
  const indices: number[] = []
  for (let i = 0; i < targetCount; i += 1) {
    const idx = Math.round((i * (length - 1)) / (targetCount - 1))
    if (!indices.includes(idx)) indices.push(idx)
  }
  return indices
}

function niceAxisMax(maxValue: number) {
  if (maxValue <= 0) return 0
  if (Number.isInteger(maxValue)) return maxValue
  return Math.ceil(maxValue)
}

export function ReportCarsChart({
  dailyCars,
  hourlyCars,
  isSingleDay,
  selectedDate,
  loading,
}: {
  dailyCars: ReportDailyPoint[]
  hourlyCars: ReportHourlyPoint[]
  isSingleDay: boolean
  selectedDate: string
  loading: boolean
}) {
  const firstDate = dailyCars[0]?.date ?? ""
  const lastDate = dailyCars[dailyCars.length - 1]?.date ?? ""
  const showWeekdayToggle = !isSingleDay && dailyCars.length > 7
  const showHourlyToggle = isSingleDay

  const [mode, setMode] = useState<ChartMode>("daily")
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null)

  useEffect(() => {
    setMode("daily")
    setHoveredIndex(null)
    setPinnedIndex(null)
  }, [isSingleDay, selectedDate, firstDate, lastDate])

  const effectiveMode: ChartMode =
    mode === "hourly" && !showHourlyToggle
      ? "daily"
      : mode === "weekday" && !showWeekdayToggle
        ? "daily"
        : mode

  const weekdayCars = useMemo(
    () => (showWeekdayToggle ? computeWeekdayCarsSeries(dailyCars) : []),
    [dailyCars, showWeekdayToggle]
  )

  const bars = useMemo<ChartBarItem[]>(() => {
    if (effectiveMode === "hourly") {
      return hourlyCars.map((point) => {
        const startHour = formatHour(point.hour)
        const endHour = formatHour((point.hour + 1) % 24)
        const detail = `${formatCars(point.cars)} · ${formatRwf(point.gross)}`
        return {
          key: `hour-${point.hour}`,
          value: point.cars,
          displayValue: String(point.cars),
          label: `${String(point.hour).padStart(2, "0")}h`,
          readoutTitle: `${startHour}–${endHour}`,
          readoutDetail: detail,
          ariaLabel: `${startHour} to ${endHour}: ${detail}`,
          isSelectedDate: false,
        }
      })
    }

    if (effectiveMode === "weekday") {
      return weekdayCars.map((point) => {
        const avgLabel = `${formatCount(point.averageCars)}/day`
        const detail = `${formatCars(point.cars)} · ${avgLabel}`
        return {
          key: `weekday-${point.weekday}`,
          value: point.averageCars,
          displayValue: formatCount(point.averageCars),
          label: point.label,
          readoutTitle: WEEKDAY_FULL_NAMES[point.label] ?? point.label,
          readoutDetail: detail,
          ariaLabel: `${WEEKDAY_FULL_NAMES[point.label] ?? point.label}: ${detail}`,
          isSelectedDate: false,
        }
      })
    }

    return dailyCars.map((point) => {
      const weekday = formatKigaliShortWeekday(point.date)
      const monthDay = formatKigaliMonthDay(point.date)
      const dayNumber = point.date.slice(8, 10).replace(/^0/, "")
      const detail = `${formatCars(point.cars)} · ${formatRwf(point.gross)}`
      return {
        key: point.date,
        value: point.cars,
        displayValue: String(point.cars),
        label: weekday,
        subLabel: dayNumber,
        readoutTitle: `${weekday}, ${monthDay}`,
        readoutDetail: detail,
        ariaLabel: `${weekday}, ${monthDay}: ${detail}`,
        isSelectedDate: isSingleDay && point.date === selectedDate,
      }
    })
  }, [dailyCars, effectiveMode, hourlyCars, isSingleDay, selectedDate, weekdayCars])

  const totalCars = useMemo(() => {
    if (effectiveMode === "hourly") {
      return hourlyCars.reduce((sum, point) => sum + point.cars, 0)
    }
    return dailyCars.reduce((sum, point) => sum + point.cars, 0)
  }, [dailyCars, effectiveMode, hourlyCars])

  const rawMax = useMemo(
    () => bars.reduce((max, bar) => (bar.value > max ? bar.value : max), 0),
    [bars]
  )
  const axisMax = niceAxisMax(rawMax)
  const axisMid = axisMax > 1 ? Math.round(axisMax / 2) : null

  const peakIndex = useMemo(() => {
    if (rawMax <= 0) return -1
    let best = 0
    for (let i = 1; i < bars.length; i += 1) {
      if ((bars[i]?.value ?? 0) > (bars[best]?.value ?? 0)) {
        best = i
      }
    }
    return best
  }, [bars, rawMax])

  const activeIndex = hoveredIndex ?? pinnedIndex
  const activeBar = activeIndex !== null ? bars[activeIndex] ?? null : null
  const peakBar = peakIndex >= 0 ? bars[peakIndex] ?? null : null

  const heading =
    effectiveMode === "hourly"
      ? "Cars by hour"
      : effectiveMode === "weekday"
        ? "Cars by weekday"
        : "Cars by day"

  const defaultLeftSummary = useMemo(() => {
    if (effectiveMode === "hourly") {
      const start = hourlyCars[0] ? formatHour(hourlyCars[0].hour) : "07:00"
      const end =
        hourlyCars.length > 0
          ? formatHour(hourlyCars[hourlyCars.length - 1]!.hour)
          : "19:00"
      return `${formatCars(totalCars)} · ${start}–${end}`
    }
    if (effectiveMode === "weekday") {
      return `${formatCars(totalCars)} · Mon–Sun avg`
    }
    const dayCount = dailyCars.length || 1
    const avg = Math.round((totalCars / dayCount) * 10) / 10
    return `${formatCars(totalCars)} · ${formatCount(avg)}/day avg`
  }, [dailyCars.length, effectiveMode, hourlyCars, totalCars])

  const defaultRightSummary = useMemo(() => {
    if (!peakBar || rawMax <= 0) return null
    if (effectiveMode === "hourly") {
      return `Peak ${peakBar.displayValue} · ${peakBar.readoutTitle.split("–")[0]}`
    }
    if (effectiveMode === "weekday") {
      return `Busiest ${peakBar.label} · ${peakBar.displayValue}/day`
    }
    const point = dailyCars[peakIndex]
    const dateLabel = point
      ? `${formatKigaliShortWeekday(point.date)} ${formatKigaliMonthDay(point.date)}`
      : peakBar.readoutTitle
    return `Peak ${peakBar.displayValue} · ${dateLabel}`
  }, [dailyCars, effectiveMode, peakBar, peakIndex, rawMax])

  const emptyMessage =
    effectiveMode === "hourly"
      ? "No cars recorded on this date."
      : isSingleDay
        ? "No cars recorded in the last 7 days."
        : "No cars recorded in this period."

  const xLabelStep =
    bars.length <= 7 ? 1 : bars.length <= 10 ? 2 : 3
  const multiDayAxisIndices =
    bars.length > 14 ? evenlySpacedIndices(bars.length, 4) : []

  function switchMode(nextMode: ChartMode) {
    setMode(nextMode)
    setHoveredIndex(null)
    setPinnedIndex(null)
  }

  return (
    <section className="grid gap-2">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm text-muted-foreground">{heading}</h2>
        {showHourlyToggle || showWeekdayToggle ? (
          <div
            className="inline-flex bg-muted p-0.5"
            role="group"
            aria-label="Chart grouping"
          >
            <button
              type="button"
              aria-pressed={effectiveMode === "daily"}
              onClick={() => switchMode("daily")}
              className={cn(
                "min-h-9 px-2.5 text-xs font-medium",
                effectiveMode === "daily"
                  ? "bg-card text-foreground dark:bg-background"
                  : "text-muted-foreground"
              )}
            >
              {isSingleDay ? "7 days" : "Daily"}
            </button>
            <button
              type="button"
              aria-pressed={
                effectiveMode === (showHourlyToggle ? "hourly" : "weekday")
              }
              onClick={() =>
                switchMode(showHourlyToggle ? "hourly" : "weekday")
              }
              className={cn(
                "min-h-9 px-2.5 text-xs font-medium",
                effectiveMode === (showHourlyToggle ? "hourly" : "weekday")
                  ? "bg-card text-foreground dark:bg-background"
                  : "text-muted-foreground"
              )}
            >
              {showHourlyToggle ? "By hour" : "Weekday"}
            </button>
          </div>
        ) : null}
      </div>

      <div className="overflow-hidden bg-card dark:bg-secondary">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-4 py-2.5 text-xs tabular-nums sm:text-sm">
          {loading ? (
            <>
              <div className="h-4 w-36 animate-pulse bg-muted" />
              <div className="h-4 w-24 animate-pulse bg-muted" />
            </>
          ) : activeBar ? (
            <>
              <p className="font-medium text-foreground">
                {activeBar.readoutTitle}
              </p>
              <p className="text-muted-foreground">{activeBar.readoutDetail}</p>
            </>
          ) : (
            <>
              <p className="text-foreground">{defaultLeftSummary}</p>
              {defaultRightSummary ? (
                <p className="text-muted-foreground">{defaultRightSummary}</p>
              ) : null}
            </>
          )}
        </div>

        {loading ? (
          <div className="flex h-44 items-end gap-2 px-4 pt-6 pb-4">
            {SKELETON_HEIGHTS.map((height, index) => (
              <div
                key={index}
                className="flex-1 animate-pulse bg-muted"
                style={{ height: `${height}%` }}
              />
            ))}
          </div>
        ) : totalCars === 0 ? (
          <p className="flex h-36 items-center justify-center px-4 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <div className="px-4 pt-4 pb-3">
            <div className="flex gap-2">
              <div
                className="flex h-36 w-6 shrink-0 flex-col justify-between pb-[2px] text-right text-[10px] leading-none text-muted-foreground tabular-nums"
                aria-hidden="true"
              >
                <span>{axisMax}</span>
                <span>{axisMid ?? ""}</span>
                <span>0</span>
              </div>

              <div
                className="relative min-w-0 flex-1"
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <div
                  className="pointer-events-none absolute inset-x-0 top-0 h-36"
                  aria-hidden="true"
                >
                  <div className="absolute inset-x-0 top-0 border-t border-border/70" />
                  <div className="absolute inset-x-0 top-1/2 border-t border-border/70" />
                  <div className="absolute inset-x-0 bottom-0 border-t border-border" />
                </div>

                <div
                  className={cn(
                    "relative z-10 flex h-36 items-end",
                    bars.length <= 14 ? "gap-1 sm:gap-2" : "gap-[2px]"
                  )}
                >
                  {bars.map((bar, index) => {
                    const isActive = activeIndex === index
                    const isPinned = pinnedIndex === index
                    const isPeak = index === peakIndex
                    const hasFocus = activeIndex !== null
                    const heightPct =
                      axisMax > 0 && bar.value > 0
                        ? Math.max(4, (bar.value / axisMax) * 100)
                        : 0

                    let barColor = "bg-foreground/75"
                    if (effectiveMode === "daily" && isSingleDay) {
                      barColor =
                        isActive || bar.isSelectedDate
                          ? "bg-foreground"
                          : hasFocus
                            ? "bg-[var(--chart-4)]"
                            : "bg-[var(--chart-3)]"
                    } else if (hasFocus) {
                      barColor = isActive
                        ? "bg-foreground"
                        : "bg-[var(--chart-4)]"
                    } else if (isPeak) {
                      barColor = "bg-foreground"
                    }

                    return (
                      <button
                        key={bar.key}
                        type="button"
                        aria-label={bar.ariaLabel}
                        aria-pressed={isPinned}
                        onMouseEnter={() => setHoveredIndex(index)}
                        onFocus={() => setHoveredIndex(index)}
                        onBlur={() => setHoveredIndex(null)}
                        onClick={() =>
                          setPinnedIndex((current) =>
                            current === index ? null : index
                          )
                        }
                        className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-ring"
                      >
                        {bars.length <= 14 && bar.value > 0 ? (
                          <span
                            className={cn(
                              "mb-1 text-[10px] leading-none tabular-nums",
                              isActive || bar.isSelectedDate
                                ? "font-semibold text-foreground"
                                : "text-muted-foreground"
                            )}
                          >
                            {bar.displayValue}
                          </span>
                        ) : null}
                        {bar.value > 0 ? (
                          <span
                            className={cn(
                              "block w-full transition-[height,background-color] duration-150",
                              bars.length <= 14 ? "max-w-10" : "",
                              barColor
                            )}
                            style={{
                              height: `${heightPct}%`,
                              maxHeight:
                                bars.length <= 14
                                  ? "calc(100% - 14px)"
                                  : "100%",
                            }}
                          />
                        ) : (
                          <span className="block h-[2px] w-full max-w-10 bg-border" />
                        )}
                      </button>
                    )
                  })}
                </div>

                {bars.length <= 14 ? (
                  <div
                    className={cn(
                      "mt-2 flex text-center text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]",
                      bars.length <= 14 ? "gap-1 sm:gap-2" : "gap-[2px]"
                    )}
                    aria-hidden="true"
                  >
                    {bars.map((bar, index) => {
                      const showLabel =
                        index % xLabelStep === 0 ||
                        index === bars.length - 1 ||
                        bar.isSelectedDate
                      const active =
                        activeIndex === index || bar.isSelectedDate
                      return (
                        <div key={bar.key} className="min-w-0 flex-1 truncate">
                          {showLabel ? (
                            <span
                              className={cn(
                                active ? "font-semibold text-foreground" : ""
                              )}
                            >
                              <span className="block">{bar.label}</span>
                              {bar.subLabel ? (
                                <span className="block">{bar.subLabel}</span>
                              ) : null}
                            </span>
                          ) : null}
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div
                    className="mt-2 flex items-center justify-between text-[10px] leading-tight text-muted-foreground tabular-nums sm:text-[11px]"
                    aria-hidden="true"
                  >
                    {multiDayAxisIndices.map((idx) => {
                      const point = dailyCars[idx]
                      if (!point) return null
                      return (
                        <span key={point.date}>
                          {formatKigaliMonthDay(point.date)}
                        </span>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
