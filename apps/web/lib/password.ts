export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 128

export const PASSWORD_TOO_SHORT_MESSAGE = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
export const PASSWORD_TOO_LONG_MESSAGE = `Use at most ${MAX_PASSWORD_LENGTH} characters.`
export const PASSWORDS_DO_NOT_MATCH_MESSAGE = "New passwords do not match."

export function passwordLengthError(password: string) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return PASSWORD_TOO_SHORT_MESSAGE
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return PASSWORD_TOO_LONG_MESSAGE
  }
  return null
}

export function isPasswordLongEnough(password: string) {
  return password.length >= MIN_PASSWORD_LENGTH
}
