/**
 * Akses penyimpanan peramban yang tahan blokir (mode privat / cookie ditolak).
 *
 * Mengakses properti `localStorage`/`sessionStorage` sendiri bisa melempar,
 * begitu pula `getItem`/`setItem`/`removeItem`. Akses dari App.tsx dan
 * PwaPrompts.tsx lewat helper ini: gagal baca berarti `null`, gagal tulis/hapus
 * dilewati tanpa membuat aplikasi jatuh.
 */
import { safeLocalStorage } from "./pwaInstall";

function safeSessionStorage(): Storage | null {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

export function readLocalItem(key: string): string | null {
  try {
    return safeLocalStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeLocalItem(key: string, value: string): void {
  try {
    safeLocalStorage()?.setItem(key, value);
  } catch {
    /* penyimpanan diblokir/penuh: lewati, aplikasi tetap jalan */
  }
}

export function removeLocalItem(key: string): void {
  try {
    safeLocalStorage()?.removeItem(key);
  } catch {
    /* penyimpanan diblokir: lewati */
  }
}

export function readSessionItem(key: string): string | null {
  try {
    return safeSessionStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function writeSessionItem(key: string, value: string): void {
  try {
    safeSessionStorage()?.setItem(key, value);
  } catch {
    /* penyimpanan sesi diblokir/penuh: lewati */
  }
}

export function removeSessionItem(key: string): void {
  try {
    safeSessionStorage()?.removeItem(key);
  } catch {
    /* penyimpanan sesi diblokir: lewati */
  }
}
