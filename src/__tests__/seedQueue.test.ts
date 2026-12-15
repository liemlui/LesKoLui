import { describe, expect, it } from "vitest";
import { buatAntreanSerial } from "../dev/seedQueue";

/** Tunggu satu putaran microtask supaya tugas berantrean sempat maju. */
const putaran = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe("antrean serial pemuat data contoh (D8)", () => {
  it("pemanggilan kedua menunggu pemanggilan pertama selesai, lalu berjalan sesudahnya", async () => {
    const antre = buatAntreanSerial();
    const jejak: string[] = [];
    let lepas!: () => void;
    const gerbang = new Promise<void>((resolve) => { lepas = resolve; });

    const pertama = antre(async () => {
      jejak.push("mulai-1");
      await gerbang;
      jejak.push("selesai-1");
      return "satu";
    });
    const kedua = antre(async () => {
      jejak.push("mulai-2");
      return "dua";
    });

    await putaran();
    expect(jejak).toEqual(["mulai-1"]);

    lepas();
    await Promise.all([pertama, kedua]);
    expect(jejak).toEqual(["mulai-1", "selesai-1", "mulai-2"]);
  });

  it("await pemanggilan kedua baru selesai setelah tugasnya sendiri selesai", async () => {
    const antre = buatAntreanSerial();
    let selesai = false;
    const pertama = antre(async () => {
      await putaran();
    });
    const kedua = antre(async () => {
      await putaran();
      selesai = true;
    });

    await kedua;
    expect(selesai).toBe(true);
    await pertama;
  });

  it("kegagalan satu tugas diteruskan ke pemanggilnya tanpa memblokir tugas berikutnya", async () => {
    const antre = buatAntreanSerial();
    const gagal = antre(async () => {
      throw new Error("rusak");
    });
    const sesudah = antre(async () => "jalan");

    await expect(gagal).rejects.toThrow("rusak");
    await expect(sesudah).resolves.toBe("jalan");
  });
});
