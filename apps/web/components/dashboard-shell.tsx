"use client"

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import {
  ChartColumn,
  ClipboardList,
  FileBarChart,
  MoreHorizontal,
  PanelLeft,
  Plus,
  PlusCircle,
  Settings,
  Users,
  Wrench,
} from "lucide-react"

import { cn } from "@workspace/ui/lib/utils"

import { OzaLogo } from "@/components/oza-logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { UserAvatar } from "@/components/user-avatar"
import { authClient } from "@/lib/auth-client"

const COLLAPSE_KEY = "oza-sidebar-collapsed"
const COLLAPSE_EVENT = "oza-sidebar-collapsed"
const DASHBOARD_PREFETCH_HREFS = [
  "/dashboard/new",
  "/dashboard/queue",
  "/dashboard/workers",
  "/dashboard/report",
  "/dashboard/equipment",
  "/dashboard/settings",
  "/dashboard/profile",
] as const

const operations = [
  { href: "/dashboard/queue", label: "Queue", icon: ClipboardList, countKey: "queue" },
  { href: "/dashboard/workers", label: "Workers", icon: Users, countKey: "workers" },
  { href: "/dashboard/report", label: "Report", icon: ChartColumn },
] as const

const mobileTabs = [
  { href: "/dashboard/new", label: "New Wash", icon: PlusCircle },
  { href: "/dashboard/queue", label: "Queue", icon: ClipboardList },
  { href: "/dashboard/workers", label: "Workers", icon: Users },
  { href: "/dashboard/report", label: "Report", icon: FileBarChart },
] as const

function subscribeCollapsed(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange)
  window.addEventListener(COLLAPSE_EVENT, onStoreChange)
  return () => {
    window.removeEventListener("storage", onStoreChange)
    window.removeEventListener(COLLAPSE_EVENT, onStoreChange)
  }
}

function getCollapsedSnapshot() {
  return window.localStorage.getItem(COLLAPSE_KEY) === "1"
}

function getCollapsedServerSnapshot() {
  return false
}

function setCollapsedPreference(collapsed: boolean) {
  window.localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0")
  window.dispatchEvent(new Event(COLLAPSE_EVENT))
}

function pageTitle(pathname: string) {
  if (pathname.startsWith("/dashboard/new")) return "New Wash"
  if (pathname.startsWith("/dashboard/queue")) return "Queue"
  if (pathname.startsWith("/dashboard/workers")) return "Workers"
  if (pathname.startsWith("/dashboard/report")) return "Report"
  if (pathname.startsWith("/dashboard/equipment")) return "Equipment"
  if (pathname.startsWith("/dashboard/settings/payments")) return "Payment methods"
  if (pathname.startsWith("/dashboard/settings/team")) return "Team"
  if (pathname.startsWith("/dashboard/settings")) return "Settings"
  if (pathname.startsWith("/dashboard/profile")) return "Profile"
  return "Dashboard"
}

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT"
}

function DashboardLink({
  prefetch: _prefetch,
  ...props
}: React.ComponentProps<typeof Link>) {
  return <Link {...props} prefetch={false} />
}

function CountBadge({
  value,
  tone = "muted",
  collapsed,
  title,
}: {
  value: number
  tone?: "muted" | "alert"
  collapsed?: boolean
  title?: string
}) {
  if (value <= 0) return null
  const label = value > 99 ? "99+" : String(value)

  if (collapsed) {
    return (
      <span
        title={title}
        className={cn(
          "absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-medium",
          tone === "alert"
            ? "bg-foreground text-background"
            : "bg-black/16 text-foreground dark:bg-white/18"
        )}
      >
        {label}
      </span>
    )
  }

  return (
    <span
      title={title}
      className={cn(
        "ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-medium",
        tone === "alert"
          ? "bg-foreground text-background"
          : "bg-black/6 text-muted-foreground dark:bg-white/10"
      )}
    >
      {label}
    </span>
  )
}

function NavRow({
  href,
  label,
  icon: Icon,
  active,
  collapsed,
  count,
  countTitle,
  tone,
  tipWarm,
  onTip,
}: {
  href: string
  label: string
  icon: typeof ClipboardList
  active: boolean
  collapsed: boolean
  count?: number
  countTitle?: string
  tone?: "muted" | "alert"
  tipWarm: boolean
  onTip: () => void
}) {
  const accessibleName = count
    ? `${label}, ${countTitle ?? `${count}`}`
    : label

  return (
    <DashboardLink
      href={href}
      aria-current={active ? "page" : undefined}
      aria-label={collapsed || count ? accessibleName : undefined}
      title={countTitle}
      onMouseEnter={onTip}
      onFocus={onTip}
      className={cn(
        "group/item relative flex items-center text-sm font-medium text-sidebar-foreground",
        collapsed
          ? "mx-auto size-10 justify-center rounded-[10px]"
          : "min-h-10 gap-3 rounded-[10px] px-3",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "hover:bg-sidebar-accent/70"
      )}
    >
      <Icon className="size-[18px] shrink-0 text-muted-foreground" />
      {collapsed ? null : <span className="truncate">{label}</span>}
      {count ? (
        <CountBadge
          value={count}
          tone={tone}
          collapsed={collapsed}
          title={countTitle}
        />
      ) : null}
      {collapsed ? (
        <span
          className={cn(
            "pointer-events-none absolute top-1/2 left-[calc(100%+10px)] z-50 -translate-y-1/2 rounded-[8px] bg-foreground px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0 shadow-sm",
            "transition-[opacity,transform] duration-150 ease-[var(--ease-out)]",
            "translate-x-0.5 group-hover/item:translate-x-0 group-hover/item:opacity-100 group-focus-visible/item:translate-x-0 group-focus-visible/item:opacity-100",
            tipWarm ? "delay-0" : "delay-300 group-hover/item:delay-300"
          )}
        >
          {countTitle ? `${label} · ${countTitle}` : label}
        </span>
      ) : null}
    </DashboardLink>
  )
}

function SidebarBody({
  branchName,
  location,
  userName,
  userImage,
  role,
  counts,
  collapsed,
  pathname,
}: {
  branchName: string
  location: string
  userName: string
  userImage: string | null
  role: string
  counts: { queue: number; workers: number; equipment: number }
  collapsed: boolean
  pathname: string
}) {
  const router = useRouter()
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [tipWarm, setTipWarm] = useState(false)
  const place = [branchName, location].filter(Boolean).join(" · ")
  const newWashActive = pathname.startsWith("/dashboard/new")
  const settingsActive = pathname.startsWith("/dashboard/settings")
  const equipmentActive = pathname.startsWith("/dashboard/equipment")

  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return

    function onPointerDown(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false)
    }

    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [menuOpen])

  const markTip = useCallback(() => {
    setTipWarm(true)
  }, [])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className={cn("px-4 pt-5", collapsed && "px-0 pt-4")}>
        {collapsed ? (
          <DashboardLink
            href="/dashboard/new"
            aria-label="Oza"
            className="mx-auto flex size-9 items-center justify-center rounded-[10px] bg-foreground text-sm font-semibold text-background"
          >
            O
          </DashboardLink>
        ) : (
          <div className="px-1">
            <DashboardLink
              href="/dashboard/new"
              className="text-[1.35rem] leading-none font-semibold tracking-tight text-sidebar-foreground"
            >
              Oza
            </DashboardLink>
            <p className="mt-1.5 truncate text-sm text-muted-foreground">{place}</p>
          </div>
        )}

        <DashboardLink
          href="/dashboard/new"
          aria-current={newWashActive ? "page" : undefined}
          aria-label={collapsed ? "New Wash" : undefined}
          onMouseEnter={markTip}
          onFocus={markTip}
          className={cn(
            "group/item relative mt-4 flex items-center bg-card text-sm font-medium text-sidebar-foreground shadow-[0_0_0_1px_rgb(0_0_0/6%)] dark:bg-secondary dark:shadow-none",
            collapsed
              ? "mx-auto size-10 justify-center rounded-[10px]"
              : "min-h-11 gap-2 rounded-[12px] px-3",
            newWashActive && "shadow-[0_0_0_1px_rgb(0_0_0/14%)]"
          )}
        >
          <Plus className="size-[18px] shrink-0" />
          {collapsed ? null : (
            <>
              <span>New Wash</span>
              <kbd className="ml-auto rounded-[6px] bg-black/5 px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground dark:bg-white/10">
                N
              </kbd>
            </>
          )}
          {collapsed ? (
            <span
              className={cn(
                "pointer-events-none absolute top-1/2 left-[calc(100%+10px)] z-50 -translate-y-1/2 rounded-[8px] bg-foreground px-2 py-1 text-xs font-medium whitespace-nowrap text-background opacity-0",
                "transition-[opacity,transform] duration-150 ease-[var(--ease-out)]",
                "group-hover/item:opacity-100 group-focus-visible/item:opacity-100",
                tipWarm ? "delay-0" : "delay-300"
              )}
            >
              New Wash
            </span>
          ) : null}
        </DashboardLink>
      </div>

      <nav
        className={cn(
          "mt-5 flex min-h-0 flex-1 flex-col",
          collapsed ? "overflow-visible px-2" : "px-3"
        )}
      >
        <div className={cn("min-h-0 flex-1", collapsed ? "overflow-visible" : "overflow-y-auto")}>
        {collapsed ? null : (
          <p className="px-3 pb-2 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Operations
          </p>
        )}
        <div className="flex flex-col gap-0.5">
          {operations.map((item) => (
            <NavRow
              key={item.href}
              href={item.href}
              label={item.label}
              icon={item.icon}
              active={pathname.startsWith(item.href)}
              collapsed={collapsed}
              count={"countKey" in item ? counts[item.countKey] : undefined}
              countTitle={
                "countKey" in item && item.countKey === "queue"
                  ? `${counts.queue} ${counts.queue === 1 ? "wash" : "washes"} in progress`
                  : "countKey" in item && item.countKey === "workers"
                    ? `${counts.workers} active workers`
                    : undefined
              }
              tipWarm={tipWarm}
              onTip={markTip}
            />
          ))}
        </div>

        {collapsed ? (
          <div className="mx-auto my-3 h-px w-6 bg-sidebar-border" />
        ) : (
          <p className="mt-5 px-3 pb-2 text-[11px] font-medium tracking-[0.08em] text-muted-foreground uppercase">
            Site
          </p>
        )}
        <NavRow
          href="/dashboard/equipment"
          label="Equipment"
          icon={Wrench}
          active={equipmentActive}
          collapsed={collapsed}
          count={counts.equipment}
          countTitle={`${counts.equipment} out of service`}
          tone="alert"
          tipWarm={tipWarm}
          onTip={markTip}
        />
        </div>

        <div className="flex flex-col gap-2 pt-4 pb-4">
          <NavRow
            href="/dashboard/settings"
            label="Settings"
            icon={Settings}
            active={settingsActive}
            collapsed={collapsed}
            tipWarm={tipWarm}
            onTip={markTip}
          />

          <div
            className={cn(
              "border-t border-sidebar-border pt-3",
              collapsed ? "flex flex-col items-center gap-2" : "px-1"
            )}
          >
            <div
              className={cn(
                "flex items-center",
                collapsed ? "mt-1 flex-col gap-1" : "gap-2"
              )}
            >
              <DashboardLink
                href="/dashboard/profile"
                aria-label="Profile"
                className={cn(
                  "flex min-w-0 items-center rounded-[10px] hover:bg-sidebar-accent/70",
                  collapsed ? "justify-center" : "flex-1 gap-2 px-1 py-1"
                )}
              >
                <UserAvatar name={userName} image={userImage} />
                {collapsed ? null : (
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-sidebar-foreground">
                      {role}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {branchName} branch
                    </p>
                  </div>
                )}
              </DashboardLink>
              <div
                ref={menuRef}
                className={cn("relative flex items-center", collapsed && "flex-col")}
              >
                <ThemeToggle className="size-8 bg-transparent hover:bg-sidebar-accent [&_svg]:size-4" />
                <button
                  type="button"
                  aria-label="Account menu"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-controls={menuId}
                  onClick={() => setMenuOpen((open) => !open)}
                  className="inline-flex size-8 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground"
                >
                  <MoreHorizontal className="size-4" />
                </button>
                <div
                  id={menuId}
                  role="menu"
                  aria-hidden={!menuOpen}
                  data-open={menuOpen}
                  className={cn(
                    "absolute z-50 w-40 origin-bottom-right rounded-[12px] border border-border bg-popover p-1 shadow-sm",
                    "transition-[opacity,transform] duration-150 ease-[var(--ease-out)]",
                    "data-[open=false]:pointer-events-none data-[open=false]:scale-95 data-[open=false]:opacity-0",
                    "data-[open=true]:scale-100 data-[open=true]:opacity-100",
                    collapsed
                      ? "bottom-0 left-[calc(100%+8px)] origin-bottom-left"
                      : "right-0 bottom-[calc(100%+8px)]"
                  )}
                >
                  <DashboardLink
                    href="/dashboard/profile"
                    role="menuitem"
                    className="flex min-h-9 w-full items-center rounded-[8px] px-2.5 text-left text-sm hover:bg-sidebar-accent"
                    onClick={() => setMenuOpen(false)}
                  >
                    Profile
                  </DashboardLink>
                  <button
                    type="button"
                    role="menuitem"
                    className="flex min-h-9 w-full items-center rounded-[8px] px-2.5 text-left text-sm hover:bg-sidebar-accent"
                    onClick={async () => {
                      setMenuOpen(false)
                      await authClient.signOut()
                      router.push("/login")
                      router.refresh()
                    }}
                  >
                    Sign out
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </nav>
    </div>
  )
}

export function DashboardShell({
  branchName,
  location,
  userName,
  userImage,
  role,
  counts,
  children,
}: {
  branchName: string
  location: string
  userName: string
  userImage: string | null
  role: string
  counts: { queue: number; workers: number; equipment: number }
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const router = useRouter()
  const collapsed = useSyncExternalStore(
    subscribeCollapsed,
    getCollapsedSnapshot,
    getCollapsedServerSnapshot
  )
  const [moreOpen, setMoreOpen] = useState(false)
  const title = pageTitle(pathname)
  const moreActive =
    pathname.startsWith("/dashboard/equipment") ||
    pathname.startsWith("/dashboard/settings") ||
    pathname.startsWith("/dashboard/profile")

  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  useEffect(() => {
    for (const href of DASHBOARD_PREFETCH_HREFS) {
      router.prefetch(href, { kind: "full" })
    }
  }, [router])

  useEffect(() => {
    if (!moreOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMoreOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [moreOpen])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "n" && event.key !== "N") return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isTypingTarget(event.target)) return
      event.preventDefault()
      router.push("/dashboard/new")
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [router])

  return (
    <div className="flex min-h-dvh bg-background font-sans">
      <aside
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 border-r border-sidebar-border bg-sidebar pt-[env(safe-area-inset-top,0px)] md:flex md:flex-col",
          collapsed ? "w-[68px]" : "w-[248px]"
        )}
      >
        <SidebarBody
          branchName={branchName}
          location={location}
          userName={userName}
          userImage={userImage}
          role={role}
          counts={counts}
          collapsed={collapsed}
          pathname={pathname}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 pt-[env(safe-area-inset-top,0px)] md:hidden">
          <div className="flex min-h-16 items-center justify-between px-4">
            <OzaLogo className="h-6" />
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <DashboardLink
                href="/dashboard/settings"
                className="inline-flex min-h-12 items-center bg-secondary px-3 text-sm font-medium"
              >
                Settings
              </DashboardLink>
            </div>
          </div>
        </header>

        <header className="sticky top-0 z-30 hidden border-b border-border bg-card/95 pt-[env(safe-area-inset-top,0px)] backdrop-blur-sm md:block">
          <div className="flex h-12 items-center gap-3 px-4">
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsedPreference(!collapsed)}
              className="inline-flex size-8 items-center justify-center rounded-[8px] text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <PanelLeft className="size-4" />
            </button>
            <p className="min-w-0 truncate text-sm">
              <span className="text-muted-foreground">{branchName}</span>
              <span className="mx-1.5 text-muted-foreground">/</span>
              <span className="font-medium text-foreground">{title}</span>
            </p>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-[calc(8rem+env(safe-area-inset-bottom,0px))] md:px-6 md:pb-8">
          {children}
        </main>
      </div>

      {moreOpen ? (
        <button
          type="button"
          aria-label="Close more menu"
          className="fixed inset-0 z-30 bg-foreground/20 md:hidden"
          onClick={() => setMoreOpen(false)}
        />
      ) : null}

      {moreOpen ? (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom,0px))] z-40 border-t border-border bg-background p-3 md:hidden">
          <DashboardLink
            href="/dashboard/equipment"
            className="flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
            onClick={() => setMoreOpen(false)}
          >
            <Wrench className="size-5" />
            Equipment
          </DashboardLink>
          <DashboardLink
            href="/dashboard/profile"
            className="flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
            onClick={() => setMoreOpen(false)}
          >
            <UserAvatar name={userName} image={userImage} className="size-5 text-[10px]" />
            Profile
          </DashboardLink>
          <DashboardLink
            href="/dashboard/settings"
            className="flex min-h-12 items-center gap-3 px-3 text-sm font-medium"
            onClick={() => setMoreOpen(false)}
          >
            <Settings className="size-5" />
            Settings
          </DashboardLink>
          <button
            type="button"
            className="flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm font-medium"
            onClick={async () => {
              setMoreOpen(false)
              if (
                !window.confirm("Sign out of Oza on this device?")
              ) {
                return
              }
              await authClient.signOut()
              router.push("/login")
              router.refresh()
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background pb-[env(safe-area-inset-bottom,0px)] md:hidden">
        <div className="grid grid-cols-5">
          {mobileTabs.map((tab) => {
            const active = pathname.startsWith(tab.href)
            const Icon = tab.icon
            return (
              <DashboardLink
                key={tab.href}
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                {tab.label}
              </DashboardLink>
            )
          })}
          <button
            type="button"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium",
              moreActive || moreOpen
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground"
            )}
          >
            <MoreHorizontal className="size-5" />
            More
          </button>
        </div>
      </nav>
    </div>
  )
}
