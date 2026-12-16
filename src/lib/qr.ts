import createQR from 'qrcode-generator';

/** QR matrix (true = dark) for any text, error-correction M. */
export function qrMatrix(text: string): boolean[][] {
  const qr = createQR(0, 'M');
  qr.addData(text, 'Byte');
  qr.make();
  const n = qr.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => qr.isDark(r, c)));
}

/** Standalone SVG string — used inside the HTML receipt / PDF. */
export function qrSvg(text: string, cell = 4, margin = 2): string {
  const m = qrMatrix(text);
  const size = (m.length + margin * 2) * cell;
  let path = '';
  m.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      if (!row[c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < row.length && row[c]) c++;
      path += `M${(start + margin) * cell},${(r + margin) * cell}h${(c - start) * cell}v${cell}h-${(c - start) * cell}z`;
    }
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="100%" height="100%" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}
