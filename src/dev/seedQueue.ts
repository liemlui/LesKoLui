/**
 * Antrean serial untuk pemuat data contoh.
 *
 * `seedDummyData()` dipanggil otomatis saat aplikasi DEV dimuat dan bisa
 * dipanggil lagi oleh tes (`window.seedDummy(true)`). Dulu pemanggilan kedua
 * saat seed pertama masih berjalan langsung`return`, sehingga `await
 * seedDummy(true)` selesai padahal data masih ditulis — tepat sebelum baris
 * tagihan legacy ada, dan `markPaymentTransferred` melempar "Payment not found".
 * Dengan antrean ini setiap pemanggilan menunggu tugas sebelumnya selesai, lalu
 * menjalankan tugasnya sendiri secara berurutan; `await` benar-benar berarti
 * pekerjaan selesai.
 */
export function buatAntreanSerial(): <T>(tugas: () => Promise<T>) => Promise<T> {
  let ekor: Promise<unknown> = Promise.resolve();
  return <T,>(tugas: () => Promise<T>): Promise<T> => {
    const hasil = ekor.then(tugas, tugas);
    // Kegagalan satu tugas tidak boleh mematikan antrean untuk tugas berikutnya;
    // galatnya tetap diteruskan ke pemanggil lewat `hasil`.
    ekor = hasil.then(
      () => undefined,
      () => undefined,
    );
    return hasil;
  };
}
