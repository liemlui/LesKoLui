// Deklarasi tipe untuk fungsi serverless `api/drive/token.js`.
//
// Berkas ini ada supaya tes di `src/` bisa mengimpor handler tanpa memaksa
// `allowJs` di tsconfig. Vercel mengabaikan berkas .d.ts saat deploy.

export declare const MIN_SECRET_LENGTH: number;

export default function handler(req: unknown, res: unknown): Promise<void>;
