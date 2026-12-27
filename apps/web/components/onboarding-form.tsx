"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { Button } from "@workspace/ui/components/button"

import { completeOnboarding } from "@/actions/onboarding"
import { OzaLogo } from "@/components/oza-logo"
import { Rule, SectionLabel } from "@/components/site-format"
import { Card, Input, Label } from "@/components/ui/field"

export function OnboardingForm() {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(formData: FormData) {
    setPending(true)
    setError(null)
    const result = await completeOnboarding({
      name: String(formData.get("name") ?? ""),
      location: String(formData.get("location") ?? ""),
    })
    setPending(false)
    if (!result.ok) {
      setError(result.error)
      toast.error(result.error)
      return
    }
    toast.success("Car wash created")
    router.push("/dashboard/settings")
  }

  return (
    <Card className="w-full max-w-md p-6">
      <OzaLogo priority className="h-8" />
      <div className="mt-6">
        <SectionLabel>Setup</SectionLabel>
        <h1 className="mt-3 text-2xl font-medium tracking-tight">
          Set up your car wash
        </h1>
        <Rule />
      </div>
      <p className="mt-4 text-sm leading-6 text-muted-foreground">
        We will add Small Car, SUV, and Big Truck categories so you can start
        logging washes.
      </p>
      <form action={onSubmit} className="mt-6 flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Car wash name</Label>
          <Input id="name" name="name" required enterKeyHint="next" />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="location">Location</Label>
          <Input
            id="location"
            name="location"
            placeholder="Kigali"
            enterKeyHint="done"
          />
        </div>
        {error ? <p className="text-sm">{error}</p> : null}
        <Button type="submit" className="min-h-12" disabled={pending}>
          {pending ? "Saving..." : "Continue"}
          <span aria-hidden="true" className="ml-1">
            ›
          </span>
        </Button>
      </form>
    </Card>
  )
}
