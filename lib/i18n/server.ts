import { cookies, headers } from "next/headers"
import {
  DEFAULT_LOCALE,
  getDictionary,
  isLocale,
  LOCALE_COOKIE,
  type Dictionary,
  type Locale,
} from "../i18n"

/**
 * Read the locale from the `qm_locale` cookie (server components only).
 * Without a cookie, follow the browser language: French stays the default
 * unless the first language the browser asks for is English.
 */
export async function getLocale(): Promise<Locale> {
  const store = await cookies()
  const value = store.get(LOCALE_COOKIE)?.value
  if (isLocale(value)) return value
  const accept = (await headers()).get("accept-language") ?? ""
  return localeFromAcceptLanguage(accept)
}

export function localeFromAcceptLanguage(accept: string): Locale {
  for (const part of accept.split(",")) {
    const tag = part.split(";")[0].trim().toLowerCase().slice(0, 2)
    if (isLocale(tag)) return tag
  }
  return DEFAULT_LOCALE
}

/** Locale + dictionary in one call for server components. */
export async function getI18n(): Promise<{ locale: Locale; dict: Dictionary }> {
  const locale = await getLocale()
  return { locale, dict: getDictionary(locale) }
}
