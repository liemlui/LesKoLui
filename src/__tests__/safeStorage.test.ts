import { afterEach, describe, expect, it } from "vitest";
import {
  readLocalItem,
  readSessionItem,
  removeLocalItem,
  removeSessionItem,
  writeLocalItem,
  writeSessionItem,
} from "../lib/safeStorage";

function fakeStorage(awal: Record<string, string> = {}) {
  const data = new Map(Object.entries(awal));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
    isi: () => data,
  };
}

const storageYangMelempar = {
  getItem: () => { throw new Error("getItem blocked"); },
  setItem: () => { throw new Error("setItem blocked"); },
  removeItem: () => { throw new Error("removeItem blocked"); },
};

const descriptorAsli = {
  localStorage: Object.getOwnPropertyDescriptor(globalThis, "localStorage"),
  sessionStorage: Object.getOwnPropertyDescriptor(globalThis, "sessionStorage"),
};

function pasangStorage(nama: "localStorage" | "sessionStorage", descriptor: PropertyDescriptor) {
  Object.defineProperty(globalThis, nama, { configurable: true, ...descriptor });
}

afterEach(() => {
  for (const nama of ["localStorage", "sessionStorage"] as const) {
    const asli = descriptorAsli[nama];
    if (asli) Object.defineProperty(globalThis, nama, asli);
    else delete (globalThis as Record<string, unknown>)[nama];
  }
});

describe("safeStorage — localStorage", () => {
  it("membaca, menulis, dan menghapus seperti biasa saat storage normal", () => {
    pasangStorage("localStorage", { value: fakeStorage() });
    writeLocalItem("kunci", "nilai");
    expect(readLocalItem("kunci")).toBe("nilai");
    removeLocalItem("kunci");
    expect(readLocalItem("kunci")).toBeNull();
  });

  it("properti localStorage yang melempar saat diakses tidak membuat crash", () => {
    pasangStorage("localStorage", {
      get() { throw new Error("property blocked"); },
    });
    expect(readLocalItem("kunci")).toBeNull();
    expect(() => writeLocalItem("kunci", "nilai")).not.toThrow();
    expect(() => removeLocalItem("kunci")).not.toThrow();
  });

  it("getItem/setItem/removeItem yang melempar diperlakukan sebagai tidak ada nilai/dilewati", () => {
    pasangStorage("localStorage", { value: storageYangMelempar });
    expect(readLocalItem("kunci")).toBeNull();
    expect(() => writeLocalItem("kunci", "nilai")).not.toThrow();
    expect(() => removeLocalItem("kunci")).not.toThrow();
  });
});

describe("safeStorage — sessionStorage", () => {
  it("membaca, menulis, dan menghapus seperti biasa saat storage normal", () => {
    pasangStorage("sessionStorage", { value: fakeStorage() });
    writeSessionItem("kunci", "1");
    expect(readSessionItem("kunci")).toBe("1");
    removeSessionItem("kunci");
    expect(readSessionItem("kunci")).toBeNull();
  });

  it("properti sessionStorage yang melempar saat diakses tidak membuat crash", () => {
    pasangStorage("sessionStorage", {
      get() { throw new Error("property blocked"); },
    });
    expect(readSessionItem("kunci")).toBeNull();
    expect(() => writeSessionItem("kunci", "1")).not.toThrow();
    expect(() => removeSessionItem("kunci")).not.toThrow();
  });

  it("getItem/setItem/removeItem yang melempar diperlakukan sebagai tidak ada nilai/dilewati", () => {
    pasangStorage("sessionStorage", { value: storageYangMelempar });
    expect(readSessionItem("kunci")).toBeNull();
    expect(() => writeSessionItem("kunci", "1")).not.toThrow();
    expect(() => removeSessionItem("kunci")).not.toThrow();
  });
});
