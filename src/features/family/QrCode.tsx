/**
 * The code, drawn as a QR the other phone's camera can read.
 *
 * It is an SVG of rectangles rather than a canvas, so it prints, scales and
 * screenshots at any size without going blurry, and it needs no library.
 */
import { qrMatrix } from '../../lib/family/qr';

export function QrCode({ payload, size = 180 }: { payload: string; size?: number }) {
  const matrix = qrMatrix(payload);
  const quiet = 4;
  const span = matrix.length + quiet * 2;
  return (
    <svg
      role="img"
      aria-label="كود الربط"
      width={size}
      height={size}
      viewBox={`0 0 ${span} ${span}`}
      shapeRendering="crispEdges"
      style={{ display: 'block' }}
    >
      <rect width={span} height={span} fill="#fff" />
      {matrix.map((row, y) =>
        row.map((dark, x) =>
          dark ? (
            <rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1} height={1} fill="#0f1a16" />
          ) : null,
        ),
      )}
      <title>{payload}</title>
    </svg>
  );
}
