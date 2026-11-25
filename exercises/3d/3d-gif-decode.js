/**
 * 3d-gif-decode.js — Tách GIF thành 1 tấm sprite sheet (atlas) bằng JS thuần (không cần canvas),
 * dùng được cả trong Worker lẫn luồng chính (dự phòng khi máy không chạy được Worker).
 * Trả: { W, H, cols, rows, n, delays, bbox, aw, ah, rgba(ArrayBuffer), frames, step }
 */
import { parseGIF, decompressFrames } from 'https://cdn.jsdelivr.net/npm/gifuct-js@2.1.2/+esm';

export function decodeGif(buf, maxAtlas = 2048) {
  const gif = parseGIF(buf);
  const frames = decompressFrames(gif, true);
  if (!frames.length) throw new Error('GIF rỗng');
  const W = gif.lsd.width, H = gif.lsd.height;

  // Quá nhiều frame → lấy cách quãng để atlas không vượt maxAtlas (máy yếu)
  let step = 1, n, cols, rows;
  const fit = () => {
    n = Math.ceil(frames.length / step);
    cols = Math.ceil(Math.sqrt(n));
    rows = Math.ceil(n / cols);
    return cols * W <= maxAtlas && rows * H <= maxAtlas;
  };
  while (!fit()) step++;

  const aw = cols * W, ah = rows * H;
  const atlas = new Uint8ClampedArray(aw * ah * 4);
  const comp = new Uint8ClampedArray(W * H * 4);   // khung đang ghép
  let saved = null, prev = null, k = 0;
  let minX = W, minY = H, maxX = -1, maxY = -1;
  const delays = [];

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    // disposal của frame trước
    if (prev) {
      if (prev.disposalType === 2) clearRect(comp, W, prev.dims);
      else if (prev.disposalType === 3 && saved) comp.set(saved);
    }
    if (f.disposalType === 3) saved = comp.slice();
    // vẽ patch (bỏ điểm trong suốt — giống drawImage)
    const { left, top, width, height } = f.dims;
    const p = f.patch;
    for (let y = 0; y < height; y++) {
      const cy = top + y; if (cy < 0 || cy >= H) continue;
      for (let x = 0; x < width; x++) {
        const cx = left + x; if (cx < 0 || cx >= W) continue;
        const si = (y * width + x) * 4;
        if (p[si + 3] === 0) continue;
        const di = (cy * W + cx) * 4;
        comp[di] = p[si]; comp[di + 1] = p[si + 1]; comp[di + 2] = p[si + 2]; comp[di + 3] = p[si + 3];
      }
    }
    if (i % step === 0) {
      const c = k % cols, r = (k / cols) | 0;
      const ox = c * W, oy = r * H;
      for (let y = 0; y < H; y++) {
        const srcRow = y * W * 4;
        atlas.set(comp.subarray(srcRow, srcRow + W * 4), ((oy + y) * aw + ox) * 4);
        for (let x = 0; x < W; x++) {
          if (comp[srcRow + x * 4 + 3] > 40) {
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      delays.push((f.delay || 40) * step);
      k++;
    }
    prev = f;
  }
  if (maxY < 0) { minX = 0; minY = 0; maxX = W - 1; maxY = H - 1; }
  return { W, H, cols, rows, n: k, delays, bbox: { minX, minY, maxX, maxY }, aw, ah, rgba: atlas.buffer, frames: frames.length, step };
}

function clearRect(comp, W, d) {
  for (let y = d.top; y < d.top + d.height; y++) {
    if (y < 0) continue;
    if (y >= comp.length / (W * 4)) break;
    const start = (y * W + Math.max(0, d.left)) * 4;
    const end = (y * W + Math.min(W, d.left + d.width)) * 4;
    if (end > start) comp.fill(0, start, end);
  }
}
