import Image from "next/image"

import { cn } from "@workspace/ui/lib/utils"

const LOGO = {
  light: { src: "/logo.png", width: 650, height: 256 },
  dark: { src: "/logo-on-dark.png", width: 649, height: 256 },
} as const

export function OzaLogo({
  className,
  priority = false,
  tone = "light",
}: {
  className?: string
  priority?: boolean
  tone?: "light" | "dark"
}) {
  const logo = LOGO[tone]

  return (
    <Image
      src={logo.src}
      alt="Oza"
      width={logo.width}
      height={logo.height}
      priority={priority}
      className={cn("h-8 w-auto max-w-full shrink-0 self-start object-contain", className)}
    />
  )
}
