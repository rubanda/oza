import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"

export type EmailMessage = {
  to: string
  subject: string
  text: string
  html?: string
}

const outbox: EmailMessage[] = []

function appUrl() {
  return (
    process.env.NEXT_PUBLIC_APP_URL ??
    process.env.BETTER_AUTH_URL ??
    "http://localhost:3000"
  )
}

export function getEmailOutbox() {
  return [...outbox]
}

export function clearEmailOutbox() {
  outbox.length = 0
}

async function writeDevEmail(message: EmailMessage) {
  const filePath = path.join(process.cwd(), ".dev-email.txt")
  await mkdir(path.dirname(filePath), { recursive: true })
  await writeFile(
    filePath,
    [`To: ${message.to}`, `Subject: ${message.subject}`, "", message.text].join(
      "\n"
    ),
    "utf8"
  )
}

export async function sendEmail(message: EmailMessage) {
  outbox.push(message)

  const apiKey = process.env.RESEND_API_KEY
  if (apiKey) {
    const from = process.env.EMAIL_FROM ?? "Oza <noreply@oza.rw>"
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
    })

    if (!response.ok) {
      console.error("Could not send email.")
    }
    return
  }

  if (process.env.NODE_ENV === "production") {
    console.error("Email provider is not configured. Message was not sent.")
    return
  }

  await writeDevEmail(message)
  console.info(
    `[email:dev] ${message.subject} queued. Open apps/web/.dev-email.txt to read it.`
  )
}

export async function sendPasswordResetEmail(input: {
  to: string
  token: string
}) {
  const url = `${appUrl()}/reset-password?token=${encodeURIComponent(input.token)}`
  const text = [
    "Reset your Oza password using this link. It expires in 1 hour and can be used once.",
    url,
    "",
    "If you did not request a password reset, you can ignore this email.",
  ].join("\n")

  await sendEmail({
    to: input.to,
    subject: "Reset your Oza password",
    text,
    html: `<p>Reset your Oza password using this link. It expires in 1 hour and can be used once.</p><p><a href="${url}">Reset password</a></p><p>If you did not request a password reset, you can ignore this email.</p>`,
  })
}
