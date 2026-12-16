import { useMemo } from 'react';
import { View } from 'react-native';

import { qrMatrix } from '@/lib/qr';

/**
 * QR code drawn with plain Views (no SVG dependency). Consecutive dark modules in a row
 * are merged into one bar, so a typical UPI QR is ~300 views instead of ~1,000.
 */
export function QRCode({ value, size = 180, color = '#1C1917' }: { value: string; size?: number; color?: string }) {
  const rows = useMemo(() => qrMatrix(value), [value]);
  const n = rows.length;
  const cell = size / n;

  return (
    <View style={{ width: size, height: size, backgroundColor: 'white' }}>
      {rows.map((row, r) => {
        const bars: { start: number; len: number }[] = [];
        let c = 0;
        while (c < n) {
          if (!row[c]) {
            c++;
            continue;
          }
          const start = c;
          while (c < n && row[c]) c++;
          bars.push({ start, len: c - start });
        }
        return bars.map((b) => (
          <View
            key={`${r}-${b.start}`}
            style={{ position: 'absolute', top: r * cell, left: b.start * cell, width: b.len * cell + 0.5, height: cell + 0.5, backgroundColor: color }}
          />
        ));
      })}
    </View>
  );
}
