import { passwordLengthError } from "@/lib/password"

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export type FieldErrors = Record<string, string>

export function validateEmail(email: string) {
  const value = email.trim()
  if (!value) return "Enter your email."
  if (!EMAIL_PATTERN.test(value)) return "Enter a valid email."
  return null
}

export function validateLoginFields(input: {
  email: string
  password: string
}) {
  const errors: FieldErrors = {}
  const emailError = validateEmail(input.email)
  if (emailError) errors.email = emailError
  if (!input.password) {
    errors.password = "Enter your password."
  } else {
    const passwordError = passwordLengthError(input.password)
    if (passwordError) errors.password = passwordError
  }
  return errors
}

export function validateSignupFields(input: {
  name: string
  email: string
  password: string
}) {
  const errors: FieldErrors = {}
  if (input.name.trim().length < 2) {
    errors.name = "Enter your name."
  }
  const emailError = validateEmail(input.email)
  if (emailError) errors.email = emailError
  const passwordError = passwordLengthError(input.password)
  if (passwordError) errors.password = passwordError
  return errors
}

export function validateForgotPasswordFields(input: { email: string }) {
  const errors: FieldErrors = {}
  const emailError = validateEmail(input.email)
  if (emailError) errors.email = emailError
  return errors
}

export function validateResetPasswordFields(input: {
  password: string
  confirmPassword: string
}) {
  const errors: FieldErrors = {}
  const passwordError = passwordLengthError(input.password)
  if (passwordError) errors.password = passwordError
  if (!input.confirmPassword) {
    errors.confirmPassword = "Confirm your new password."
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "New passwords do not match."
  }
  return errors
}

export function hasFieldErrors(errors: FieldErrors) {
  return Object.keys(errors).length > 0
}
