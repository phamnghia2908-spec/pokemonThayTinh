/**
 * 3d-gif-worker.js — Luồng nền tải + tách GIF Showdown (xem 3d-gif-decode.js).
 * Nhận { url, maxAtlas } → trả { ok, url, ...atlas } hoặc { ok:false, url, error }.
 */
import { decodeGif } from './3d-gif-decode.js';

self.onmessage = async (e) => {
  const { url, maxAtlas = 2048 } = e.data;
  try {
    const out = decodeGif(await fetchRetry(url), maxAtlas);
    out.ok = true; out.url = url;
    self.postMessage(out, [out.rgba]);
  } catch (err) {
    self.postMessage({ ok: false, url, error: String((err && err.message) || err) });
  }
};

/** Tải có thử lại: GitHub đôi khi từ chối khi bị gọi dồn dập → chờ rồi thử lại (tối đa 3 lần) */
async function fetchRetry(url) {
  let last;
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { mode: 'cors' });
      if (res.status === 404) throw Object.assign(new Error('HTTP 404'), { fatal: true });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.arrayBuffer();
    } catch (e) {
      last = e;
      if (e.fatal) break;
      await new Promise(r => setTimeout(r, 500 + i * 1200 + Math.random() * 400));
    }
  }
  throw last;
}
