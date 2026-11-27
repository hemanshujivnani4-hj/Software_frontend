/**
 * Deterministic QR-style matrix SVG generator for CTFMS pass codes.
 * Includes standard 3-corner finder patterns and a deterministic data matrix.
 */
function fnv1aHash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function isFinderCell(r, c, size) {
  const topLeft = r < 7 && c < 7;
  const topRight = r < 7 && c >= size - 7;
  const bottomLeft = r >= size - 7 && c < 7;
  if (!topLeft && !topRight && !bottomLeft) return null;

  const lr = r >= size - 7 ? r - (size - 7) : r;
  const lc = c >= size - 7 ? c - (size - 7) : c;
  if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
  if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
  return false;
}

export function renderPassQrSvg(passCode, pxSize = 96) {
  const size = 21;
  let state = fnv1aHash(passCode || 'CTFMS');
  const rects = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const finder = isFinderCell(r, c, size);
      let dark = false;
      if (finder !== null) {
        dark = finder;
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        dark = ((state >>> 28) & 1) === 1;
      }
      if (dark) {
        rects.push(`<rect x="${c}" y="${r}" width="1" height="1" fill="#0f172a"/>`);
      }
    }
  }

  return `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${pxSize}" height="${pxSize}" role="img" aria-label="Pass QR code for ${escapeHtml(passCode)}">
      <rect width="${size}" height="${size}" fill="#ffffff"/>
      ${rects.join('')}
    </svg>
  `;
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
