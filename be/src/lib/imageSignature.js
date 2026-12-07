/*
 * File signature ("magic bytes") checks for uploaded images. The MIME type in a data URL is
 * chosen by the client, so the bytes must be checked too before a file is stored (QA-14).
 */

export function isPng(buffer) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return buffer.length >= 8 && sig.every((byte, i) => buffer[i] === byte);
}

export function isJpeg(buffer) {
  return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

export function isWebp(buffer) {
  return (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  );
}

const CHECKS = {
  "image/png": isPng,
  "image/jpeg": isJpeg,
  "image/webp": isWebp,
};

/**
 * True when the bytes really are the image type the client claimed.
 * Unknown MIME types never match.
 *
 * @param {Buffer} buffer
 * @param {string} mimeType
 */
export function matchesImageMime(buffer, mimeType) {
  const check = CHECKS[mimeType];
  return Boolean(check && check(buffer));
}
