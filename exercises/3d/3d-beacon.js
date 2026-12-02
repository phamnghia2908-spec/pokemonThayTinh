/**
 * 3d-beacon.js — Cột sáng + biểu tượng nổi trên đầu NPC đặc biệt (Hội quán, Đội Hoả Tiễn) cho dễ thấy từ xa.
 *  makeBeacon({ color, icon, height, dim }) → THREE.Group (gắn vào group của NPC). Gọi beacon.userData.tick(dt) mỗi khung hình.
 */
import { THREE } from './3d-core.js';

let RAMP = null;
function rampTex() {
  if (RAMP) return RAMP;
  const c = document.createElement('canvas'); c.width = 4; c.height = 128;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 128, 0, 0);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  RAMP = new THREE.CanvasTexture(c);
  return RAMP;
}
function iconTex(icon, color) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill();
  g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke();
  g.font = '70px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(icon, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeBeacon({ color = '#ffcb05', icon = '🏅', height = 26, dim = false } = {}) {
  const grp = new THREE.Group();
  const col = new THREE.Color(color);
  const op = dim ? 0.28 : 0.6;
  const mat = new THREE.MeshBasicMaterial({ color: col, map: rampTex(), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const r = dim ? 0.35 : 0.6;
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r, height, 14, 1, true), mat);
  beam.position.y = height / 2; beam.renderOrder = 5;
  grp.add(beam);
  // vòng sáng dưới chân
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: dim ? 0.3 : 0.55, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
  grp.add(ring);
  // biểu tượng nổi trên đầu (luôn quay về camera)
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconTex(icon, color), transparent: true, depthWrite: false, fog: false }));
  const s0 = dim ? 0.8 : 1.15;
  sp.scale.set(s0, s0, 1); sp.position.y = 3.6; sp.renderOrder = 26;
  grp.add(sp);
  let t = Math.random() * 6;
  grp.userData.tick = dt => {
    t += dt;
    sp.position.y = 3.6 + Math.sin(t * 2.2) * 0.12;
    if (!dim) { mat.opacity = op * (0.8 + 0.2 * Math.sin(t * 3)); ring.scale.setScalar(1 + (t * 0.8 % 1) * 0.35); ring.material.opacity = 0.55 * (1 - (t * 0.8 % 1)); }
  };
  grp.userData.dispose = () => {
    beam.geometry.dispose(); mat.dispose(); ring.geometry.dispose(); ring.material.dispose();
    sp.material.map?.dispose(); sp.material.dispose();
  };
  return grp;
}
