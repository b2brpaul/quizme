import { cookies } from "next/headers"
import { safeTimeZone, TZ_COOKIE } from "./day"

/** The user's time zone, from the cookie the browser sets (server components only). */
export async function getTimeZone(): Promise<string> {
  const store = await cookies()
  return safeTimeZone(store.get(TZ_COOKIE)?.value)
}
