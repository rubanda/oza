import Image from "next/image"

import { cn } from "@workspace/ui/lib/utils"

const LOGO = {
  light: { src: "/logo.png", width: 650, height: 256 },
  dark: { src: "/logo-on-dark.png", width: 649, height: 256 },
} as const

export function OzaLogo({
  className,
  priority = false,
  tone = "auto",
}: {
  className?: string
  priority?: boolean
  tone?: "auto" | "light" | "dark" | "invert"
}) {
  const frameClass = cn(
    "inline-flex h-8 w-auto max-w-full shrink-0 items-center self-start",
    className
  )

  if (tone === "light" || tone === "dark") {
    const logo = LOGO[tone]
    return (
      <span className={frameClass}>
        <Image
          src={logo.src}
          alt="Oza"
          width={logo.width}
          height={logo.height}
          priority={priority}
          className="h-full w-auto max-w-full object-contain"
        />
      </span>
    )
  }

  const lightClass = tone === "invert" ? "hidden dark:block" : "dark:hidden"
  const darkClass = tone === "invert" ? "dark:hidden" : "hidden dark:block"

  return (
    <span className={frameClass}>
      <Image
        src={LOGO.light.src}
        alt="Oza"
        width={LOGO.light.width}
        height={LOGO.light.height}
        priority={priority}
        className={cn("h-full w-auto max-w-full object-contain", lightClass)}
      />
      <Image
        src={LOGO.dark.src}
        alt="Oza"
        width={LOGO.dark.width}
        height={LOGO.dark.height}
        priority={priority}
        className={cn("h-full w-auto max-w-full object-contain", darkClass)}
      />
    </span>
  )
}
