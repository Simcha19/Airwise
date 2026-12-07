import { createContext, useContext, useState } from "react";

// Local-only accounts: stored in this browser, never sent anywhere.
// Passwords are kept as salted PBKDF2 hashes. This is NOT real security
// (anyone with access to the browser can see the data); swap in a real backend before launch.
const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const USERS = "airwise:users", SESSION = "airwise:session";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const fail = (code, message) => Object.assign(new Error(message), { code });
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const toUser = (email, u) => ({ uid: email, email, displayName: u.name });

async function hash(pw, salt) {
  if (!globalThis.crypto?.subtle) throw fail("insecure", "Sign-in needs a secure page. Open the app on localhost or https.");
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 150000, hash: "SHA-256" }, key, 256));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const e = read(SESSION, null);
    const u = e && read(USERS, {})[e];
    return u ? toUser(e, u) : null;
  });

  const value = {
    user,
    loading: false,
    async signup(name, email, pw) {
      const e = email.trim().toLowerCase();
      const users = read(USERS, {});
      if (users[e]) throw fail("exists", "That email already has an account. Log in instead.");
      const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
      const u = { name: name.trim(), salt, hash: await hash(pw, salt) };
      write(USERS, { ...users, [e]: u });
      write(SESSION, e);
      setUser(toUser(e, u));
    },
    async login(email, pw) {
      const e = email.trim().toLowerCase();
      const u = read(USERS, {})[e];
      if (!u || (await hash(pw, u.salt)) !== u.hash) throw fail("bad", "Email or password is incorrect.");
      write(SESSION, e);
      setUser(toUser(e, u));
    },
    logout() { try { localStorage.removeItem(SESSION); } catch {} setUser(null); },
    async deleteAccount() {
      const users = read(USERS, {});
      delete users[user.uid];
      write(USERS, users);
      try { localStorage.removeItem(SESSION); } catch {}
      setUser(null);
    },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const friendlyError = (e) => e?.message || "Something went wrong. Please try again.";
