import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { APIError, createAuthMiddleware } from "better-auth/api"
import { nextCookies } from "better-auth/next-js"

import { db } from "@/db"
import { schema } from "@/db/schema"
import { sendPasswordResetEmail } from "@/lib/email"
import { MIN_PASSWORD_LENGTH } from "@/lib/password"

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60,
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: MIN_PASSWORD_LENGTH,
    resetPasswordTokenExpiresIn: 60 * 60,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, token }) => {
      await sendPasswordResetEmail({
        to: user.email,
        token,
      })
    },
  },
  verification: {
    storeIdentifier: "hashed",
  },
  hooks: {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return

      const password =
        ctx.body && typeof ctx.body === "object" && "password" in ctx.body
          ? String(ctx.body.password ?? "")
          : ""

      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new APIError("UNAUTHORIZED", {
          message: "Invalid email or password",
          code: "INVALID_EMAIL_OR_PASSWORD",
        })
      }
    }),
  },
  user: {
    additionalFields: {
      role: {
        type: ["OWNER", "MANAGER"],
        required: false,
        defaultValue: "OWNER",
        input: false,
      },
      carWashId: {
        type: "string",
        required: false,
        input: false,
      },
      isActive: {
        type: "boolean",
        required: false,
        defaultValue: true,
        input: false,
      },
    },
  },
  plugins: [nextCookies()],
})

export type SessionUser = typeof auth.$Infer.Session.user
