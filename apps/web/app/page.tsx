import { redirect } from "next/navigation"

import { getSession, postAuthPath } from "@/lib/session"

export default async function Page() {
  const session = await getSession()
  if (!session?.user) redirect("/login")
  redirect(postAuthPath(session.user))
}
