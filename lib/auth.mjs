import { cookies } from "next/headers";
import { userFromToken } from "./db.mjs";

export const SESSION_COOKIE = "rc_session";

/** The signed-in user for the current request, or null. */
export function getUser() {
  return userFromToken(cookies().get(SESSION_COOKIE)?.value);
}

export function sessionCookie(token, maxAge) {
  return { name: SESSION_COOKIE, value: token, httpOnly: true, sameSite: "lax", path: "/", maxAge, secure: process.env.COOKIE_SECURE === "true" };
}
