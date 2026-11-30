/**
 * 3d-aura.js — Hào quang VIP cho Pokémon 4★ và 5★ đang đi cùng chủ (chốt 29/11).
 *  - 4★: quầng vàng mềm dưới chân + vài đốm sáng vàng bay quanh.
 *  - 5★: quầng cầu vồng đổi màu + nhiều đốm lấp lánh bay vòng lên.
 *  Gắn thẳng vào nhóm của PkmSprite nên đi theo con đó; tự chạy mỗi khung hình (onBeforeRender).
 *  Bạn bè online cũng thấy (3d-online.js gắn cho Pokémon của người khác).
 */
import * as THREE from 'three';
import { Core } from './3d-core.js';
import { species } from './3d-data-species.js';

let tex = null;
function glowTex() {
  if (tex) return tex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  tex = new THREE.CanvasTexture(c);
  return tex;
}
// trộn thường (không cộng sáng) để màu vẫn rõ trên nền cát/tuyết sáng
const mat = (color, op) => new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, depthWrite: false });

/** Gắn hào quang nếu loài này 4★/5★. Trả về true nếu có gắn. */
export function addAura(pkm, id) {
  const s = species(id);
  if (!pkm || !s || s.stars < 4) return false;
  if (pkm.group.userData.aura) return true;
  const five = s.stars >= 5;
  const g = new THREE.Group(); g.name = 'vip-aura';
  // quầng dưới chân (nằm phẳng trên đất)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex(), color: five ? '#ff3fc8' : '#ffb000', transparent: true, opacity: 0.7, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.04; floor.renderOrder = 2;
  g.add(floor);
  // hào quang mờ sau lưng
  const back = new THREE.Sprite(mat(five ? '#ff5fd6' : '#ffc400', 0.3)); back.renderOrder = 1; g.add(back);
  // đốm sáng bay quanh
  const n = five ? 10 : 6, sparks = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Sprite(mat(five ? '#ffffff' : '#ffd23a', 0.95)); m.renderOrder = 3; g.add(m); sparks.push({ m, a: (i / n) * Math.PI * 2, h: Math.random(), sp: 0.6 + Math.random() * 0.6 }); }
  const col = new THREE.Color();
  floor.onBeforeRender = () => {
    const t = Core.time || performance.now() / 1000;
    const H = Math.max(0.8, pkm.height || 1), W = Math.max(0.8, pkm.width || 1);
    const R = W * 0.75 + 0.35;
    floor.scale.setScalar(R * 2.6 * (1 + Math.sin(t * 3) * 0.05));
    back.position.set(0, H * 0.5, -0.05); back.scale.setScalar(Math.max(H, W) * 1.6 * (1 + Math.sin(t * 2.2) * 0.06));
    if (five) { col.setHSL((t * 0.15) % 1, 1, 0.55); floor.material.color.copy(col); back.material.color.copy(col); }
    sparks.forEach((p, i) => {
      const a = p.a + t * p.sp * 1.6, hh = ((p.h + t * 0.25 * p.sp) % 1);
      p.m.position.set(Math.cos(a) * R, 0.1 + hh * H * 1.15, Math.sin(a) * R * 0.6);
      const k = Math.sin(hh * Math.PI);
      p.m.scale.setScalar((five ? 0.3 : 0.26) * (0.6 + k));
      p.m.material.opacity = 0.9 * k;
      if (five) p.m.material.color.setHSL((t * 0.3 + i / n) % 1, 1, 0.6);
    });
  };
  pkm.group.add(g);
  pkm.group.userData.aura = g;
  return true;
}
