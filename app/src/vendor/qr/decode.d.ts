// OURS, not the package's: the types the scanner needs of decode.js
// (see README.md — the package's own declarations point at source
// files that are not copied here).

export interface QrImage {
  width: number;
  height: number;
  /** RGBA (or RGB) pixels, row by row — a canvas ImageData's `data`. */
  data: Uint8Array | Uint8ClampedArray;
}

/** The text of the first QR code in the picture. THROWS when it finds
 *  none. */
export declare const decodeQR: (img: QrImage, opts?: { effort?: number; timeLimit?: number }) => string;
export default decodeQR;
