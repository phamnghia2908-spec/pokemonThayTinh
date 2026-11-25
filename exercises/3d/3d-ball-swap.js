/**
 * 3d-ball-swap.js — ĐỔI POKÉMON như thật:
 *   1) tia đỏ từ bóng trong tay hút con cũ vào (con cũ co lại, đỏ rực)
 *   2) người huấn luyện vung tay ném bóng mới
 *   3) bóng nảy xuống đất, bật nắp, lóe sáng → Pokémon mới hiện ra
 * Dùng chung cho bản đồ và (sau này) trong trận. fast = máy yếu: rút gọn còn ~0,6 giây.
 */
import { THREE, Core } from './3d-core.js';
import { Sfx } from './3d-sound.js';
import { tween, wait, glow, sparkBurst, dust, FXU } from './3d-skill.js';
import { makeBall, disposeBall } from './3d-capture.js';

const { ease } = FXU;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tone = o => Sfx.synth && Sfx.synth.tone(o);
const noise = o => Sfx.synth && Sfx.synth.noise(o);

function beamMesh() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: '#ff3b2b', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 23; Core.scene.add(m);
  m.set = (a, b, rad) => {
    const d = V().subVectors(b, a), len = d.length();
    m.position.lerpVectors(a, b, 0.5); m.scale.set(rad, Math.max(0.01, len), rad);
    if (len > 1e-4) m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  };
  m.kill = () => { Core.scene.remove(m); m.geometry.dispose(); m.material.dispose(); };
  return m;
}

/**
 * opts = {
 *   char      : Chibi (người huấn luyện) — để vung tay + lấy vị trí bàn tay
 *   oldP      : PkmSprite đang ở ngoài (có thể null)
 *   newP      : PkmSprite mới (đã thêm vào scene, CHƯA hiện)
 *   at        : Vector3 chỗ Pokémon mới xuất hiện (trên mặt đất)
 *   fast      : bool
 * }
 */
export async function ballSwap({ char, oldP, newP, at, fast = false }) {
  const k = fast ? 0.45 : 1;
  const r = 0.16;
  const col = char.ballColor ? char.ballColor.color : undefined;   // màu bóng theo ô Bóng đang mặc
  const hand = () => char.handWorld(V());
  newP.group.visible = false;

  // ── 1) thu con cũ ──
  if (oldP && oldP.group.visible) {
    const B = makeBall(r, col);
    B.g.position.copy(hand());
    B.g.lookAt(oldP.group.position.x, B.g.position.y, oldP.group.position.z);
    char.hold({ mesh: B.g });                 // bóng trong tay (di chuyển theo tay)
    B.g.position.set(0, 0, 0.05); B.g.rotation.set(0, 0, 0);
    tone({ type: 'sine', f0: 500, f1: 1400, dur: 0.45 * k, vol: 0.07 });
    await tween(0.14 * k, q => { B.lid.rotation.x = -1.0 * ease.out(q); B.core.material.opacity = 0.9 * q; });
    const beam = beamMesh();
    const home = oldP.body.position.clone();
    oldP.flash([3, 0.7, 0.6], 0.5 * k);
    glow(oldP.worldCenter(V()), new THREE.Color('#ff4a3a'), 1.8, 0.4 * k, { grow: 1.3 });
    await tween(0.5 * k, q => {
      const e = ease.in(q), h = hand(), c = oldP.worldCenter(V());
      beam.set(h, c, 0.04 + 0.22 * Math.sin(q * Math.PI) * Math.max(0.6, oldP.width * 0.4));
      beam.material.opacity = 0.8 * Math.sin(q * Math.PI);
      oldP.body.scale.setScalar(Math.max(0.001, 1 - e));
      const local = V().subVectors(h, oldP.group.position);
      oldP.body.position.lerpVectors(home, local, e * 0.85);
    });
    beam.kill();
    oldP.group.visible = false;
    oldP.body.scale.setScalar(1); oldP.body.position.copy(home);
    noise({ dur: 0.06, vol: 0.08, f0: 3000, f1: 1500, q: 1 });
    await tween(0.1 * k, q => { B.lid.rotation.x = -1.0 * (1 - q); B.core.material.opacity = 0.9 * (1 - q); });
    await tween(0.18 * k, q => B.g.scale.setScalar(1 - q * 0.99));
    char.hold(null); disposeBall(B);
  }

  // ── 2) ném bóng mới ──
  const B = makeBall(r, col);
  char.hold({ mesh: B.g }); B.g.position.set(0, 0, 0.05);
  const dur = char.play('throw') || 0.9;
  await wait(0.42 * Math.min(1, k * 1.3));                     // tới lúc vung tay qua đầu
  const from = hand();
  char.hold(null); Core.scene.add(B.g); B.g.position.copy(from);
  Sfx.whoosh && Sfx.whoosh(1, 0.4);
  const yG = at.y + r;
  const ctrl = V().lerpVectors(from, at, 0.5).add(V(0, fast ? 1.2 : 2.0, 0));
  const pt = V();
  await tween(0.5 * k + 0.12, (q, dt) => {
    const u = 1 - q;
    pt.set(from.x * u * u + 2 * ctrl.x * u * q + at.x * q * q, from.y * u * u + 2 * ctrl.y * u * q + yG * q * q, from.z * u * u + 2 * ctrl.z * u * q + at.z * q * q);
    B.g.position.copy(pt); B.spin.rotation.x -= dt * 18;
  });
  tone({ type: 'sine', f0: 230, f1: 120, dur: 0.08, vol: 0.12 }); dust(V(at.x, at.y, at.z), fast ? 3 : 6);
  if (!fast) await tween(0.22, q => { B.g.position.y = yG + Math.sin(q * Math.PI) * 0.3; });
  B.spin.rotation.set(0, 0, 0);
  B.g.lookAt(Core.camera.position.x, B.g.position.y, Core.camera.position.z);

  // ── 3) bật nắp, lóe sáng, Pokémon mới hiện ra ──
  noise({ dur: 0.2, vol: 0.12, f0: 2500, f1: 700, q: 0.8 });
  [784, 1046, 1318].forEach((f, i) => tone({ type: 'sine', f0: f, f1: f, dur: 0.16, vol: 0.05, delay: i * 0.07 }));
  await tween(0.12 * k + 0.04, q => { B.lid.rotation.x = -1.6 * ease.out(q); B.core.material.opacity = q; });
  const c0 = V(at.x, at.y + 0.6, at.z);
  glow(c0, new THREE.Color('#ffffff'), fast ? 1.6 : 2.4, 0.45 * k, { grow: 1.8 });
  if (!fast) sparkBurst(c0, [new THREE.Color('#ffffff'), new THREE.Color('#9ad8ff'), new THREE.Color('#ffe066')], 26, 0.7);
  newP.group.position.copy(at);
  newP.group.visible = true;
  newP.body.scale.setScalar(0.001);
  newP.flash('white', 0.4 * k);
  const fade = tween(0.3 * k, q => { B.g.scale.setScalar(1 - q); B.core.material.opacity = 1 - q; }).then(() => disposeBall(B));
  await tween(0.35 * k + 0.05, q => { const e = ease.out(q); newP.body.scale.set(e * (1 + Math.sin(q * Math.PI) * 0.15), e, 1); });
  newP.body.scale.setScalar(1);
  newP.squash && newP.squash.set(1.15, 0.85);
  await fade;
  void dur;
}
