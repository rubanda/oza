export type StatusTone =
  | "warning"
  | "progress"
  | "positive"
  | "danger"
  | "neutral"

export const STATUS_TEXT_CLASSES: Record<StatusTone, string> = {
  warning: "text-status-warning",
  progress: "text-status-progress",
  positive: "text-status-positive",
  danger: "text-status-danger",
  neutral: "text-muted-foreground",
}

export const STATUS_BADGE_CLASSES: Record<StatusTone, string> = {
  warning: "bg-status-warning-bg text-status-warning",
  progress: "bg-status-progress-bg text-status-progress",
  positive: "bg-status-positive-bg text-status-positive",
  danger: "bg-status-danger-bg text-status-danger",
  neutral: "bg-secondary text-secondary-foreground",
}

export const STATUS_DOT_CLASSES: Record<StatusTone, string> = {
  warning: "bg-status-warning",
  progress: "bg-status-progress",
  positive: "bg-status-positive",
  danger: "bg-status-danger",
  neutral: "bg-muted-foreground",
}

export function statusTextClass(tone: StatusTone) {
  return STATUS_TEXT_CLASSES[tone]
}

export function statusBadgeClass(tone: StatusTone) {
  return STATUS_BADGE_CLASSES[tone]
}

export function statusDotClass(tone: StatusTone) {
  return STATUS_DOT_CLASSES[tone]
}
