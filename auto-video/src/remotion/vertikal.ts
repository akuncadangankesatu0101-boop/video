/**
 * Tata letak dua gaya Shorts vertikal (1080x1920).
 *
 * - vertikal-cepat: gambar penuh satu layar (atau foto sebagai kartu di atas hitam), potongan
 *   cepat, angka tahun besar di sepertiga bawah, garis kemajuan di bawahnya.
 * - vertikal-bingkai: footage ditaruh dalam pita 16:9 di tengah, teks editorial di atas dan
 *   di bawahnya, tanpa garis kemajuan; iramanya lebih lambat.
 */
export const VW = 1080, VH = 1920;
export type VLayout = "vertikal-cepat" | "vertikal-bingkai";

export interface Tata {
  M: number;
  /** Kotak kartu untuk foto dokumen (dipakai gaya cepat). */
  card: { x: number; y: number; w: number; h: number };
  /** Pita 16:9 tempat footage tampil (dipakai gaya bingkai). */
  win: { y: number; h: number };
  ruleTop: number; ruleBottom: number;
  yearTop: number; yearSize: number; yearUnit: number;
  sayTop: number; saySize: number; sayWidth: number;
  noteTop: number; noteSize: number;
  quoteTop: number; quoteSize: number;
  titleTop: number; titleSize: number; kickerTop: number; kickerSize: number;
  wordTop: number; wordSize: number;
  creditsTop: number; creditsSize: number; creditsHead: number;
  progressTop: number; tagTop: number; tagSize: number;
}

const dasar = {
  card: { x: 40, y: 200, w: 1000, h: 920 },
  win: { y: 640, h: 608 },
  ruleTop: 630, ruleBottom: 1258,
  quoteTop: 392, quoteSize: 64,
  noteTop: 1450, noteSize: 30,
  wordTop: 1120, wordSize: 100,
  progressTop: 0,
  creditsTop: 1310, creditsSize: 33, creditsHead: 50,
};

export const TATA: Record<"cepat" | "bingkai", Tata> = {
  cepat: {
    ...dasar,
    M: 64,
    card: { x: 40, y: 200, w: 1000, h: 920 },
    win: { y: 640, h: 608 },
    yearTop: 1140, yearSize: 168, yearUnit: 0.34,
    sayTop: 1348, saySize: 56, sayWidth: 862,
    noteTop: 1520, noteSize: 29,
    quoteTop: 1330, quoteSize: 58,
    titleTop: 860, titleSize: 150, kickerTop: 1224, kickerSize: 44,
    wordTop: 1120, wordSize: 104,
    creditsTop: 1180, creditsSize: 34, creditsHead: 52,
    progressTop: 1594, tagTop: 1616, tagSize: 20,
  },
  bingkai: {
    ...dasar,
    M: 80,
    card: { x: 80, y: 640, w: 920, h: 608 },
    win: { y: 640, h: 608 },
    yearTop: 400, yearSize: 132, yearUnit: 0.36,
    sayTop: 1312, saySize: 62, sayWidth: 920,
    noteTop: 1450, noteSize: 30,
    quoteTop: 388, quoteSize: 64,
    titleTop: 880, titleSize: 132, kickerTop: 1312, kickerSize: 42,
    wordTop: 1300, wordSize: 88,
    creditsTop: 1310, creditsSize: 33, creditsHead: 50,
    progressTop: 0, tagTop: 1584, tagSize: 21,
  },
};
