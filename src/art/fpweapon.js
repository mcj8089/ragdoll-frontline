import * as THREE from "three";

/**
 * 第一人称武器视图模型（Viewmodel）
 * ------------------------------------------------------------------
 * 程序化低多边形枪械，挂在相机下；只显示枪身 + 枪口，不显示我方人物。
 * 不依赖任何外部贴图，符合本项目「程序合成原创资产」约定。
 *
 * 坐标约定（相机本地空间，相机看向 -Z）：
 *   右 +X / 下 -Y / 前 -Z。枪握在右下方，枪管朝 -Z，枪口在最前端。
 */

// 每种武器的尺寸/配色（id 与 GAME_CONFIG.weapons 对应）
const SPECS = {
  rifle:   { barrel: 0.95, barrelR: 0.026, body: 0.50, h: 0.12, w: 0.09, barrels: 1, color: 0x2c3036, accent: 0xb9892f, stock: 0.22 },
  shotgun: { barrel: 0.62, barrelR: 0.038, body: 0.46, h: 0.13, w: 0.11, barrels: 1, color: 0x33302c, accent: 0x8a8f98, stock: 0.18 },
  minigun: { barrel: 1.15, barrelR: 0.028, body: 0.60, h: 0.16, w: 0.17, barrels: 6, color: 0x2b2e33, accent: 0xc24a3a, stock: 0.16 },
  launcher:{ barrel: 0.90, barrelR: 0.066, body: 0.50, h: 0.18, w: 0.14, barrels: 1, color: 0x2f3430, accent: 0xd0a23a, stock: 0.14 },
  flamer:  { barrel: 0.50, barrelR: 0.050, body: 0.50, h: 0.20, w: 0.18, barrels: 1, color: 0x303330, accent: 0xe07a2a, tank: true, stock: 0.12 }
};

// 持枪基准位：腰射（hip）与开镜（ADS）
const HIP = new THREE.Vector3(0.34, -0.30, -0.55);
const ADS = new THREE.Vector3(0.0,  -0.17, -0.44);

export function createFPWeapon() {
  const group = new THREE.Group();
  group.frustumCulled = false;

  const bodyMat   = new THREE.MeshLambertMaterial({ color: 0x2c3036, emissive: 0x0e1013, fog: false });
  const darkMat   = new THREE.MeshLambertMaterial({ color: 0x1a1c20, emissive: 0x0a0b0d, fog: false });
  const accentMat = new THREE.MeshLambertMaterial({ color: 0xb9892f, emissive: 0x3a2c0f, fog: false });
  const tankMat   = new THREE.MeshLambertMaterial({ color: 0xe07a2a, emissive: 0x3a1e08, fog: false });

  const muzzle = new THREE.Object3D(); // 枪口锚点：曳光/枪口焰从此发出
  group.add(muzzle);

  let current = null;
  let reloadT = 0, reloadActive = false;
  let kickAmt = 0;
  let walkPhase = 0;
  let t = 0;
  const curPos = HIP.clone();

  function disposeMesh(m) {
    if (m.geometry) m.geometry.dispose();
  }
  function clear() {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const c = group.children[i];
      if (c === muzzle) continue;
      group.remove(c);
      disposeMesh(c);
    }
    current = null;
  }
  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }
  function cyl(r, len, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 14), mat);
    m.rotation.x = Math.PI / 2; // 轴沿 Z
    m.position.set(x, y, z);
    group.add(m);
    return m;
  }

  function build(id) {
    clear();
    const s = SPECS[id] || SPECS.rifle;
    current = id;

    const bodyZ = -s.body / 2 - 0.04;
    const bodyFront = bodyZ - s.body / 2;
    // 机匣 / 护木
    box(s.w, s.h, s.body, bodyMat, 0, 0, bodyZ);
    // 顶部导轨
    box(s.w * 1.02, 0.03, s.body * 0.9, darkMat, 0, s.h * 0.55, bodyZ);
    // 枪托（朝相机 +Z，略向下斜）
    const stock = box(s.w * 0.62, s.h * 0.7, s.stock, darkMat, 0, -0.02, 0.05 + s.stock / 2);
    stock.rotation.x = 0.12;
    // 握把
    const grip = box(s.w * 0.6, s.h * 0.9, 0.16, darkMat, 0, -s.h * 0.9, 0.0);
    grip.rotation.x = -0.18;
    // 弹匣（向前下倾斜）
    const mag = box(s.w * 0.7, 0.30, 0.10, darkMat, 0, -s.h * 1.05, bodyZ + s.body * 0.18);
    mag.rotation.x = 0.32;
    // 护木 accent 条
    box(s.w * 1.05, 0.022, 0.06, accentMat, 0, s.h * 0.42, bodyFront + 0.03);

    // 瞄具（小镜身 + 镜片）
    const sight = cyl(0.035, 0.18, darkMat, 0, s.h * 0.78, bodyZ + 0.02);
    sight.rotation.z = Math.PI / 2;
    box(0.05, 0.05, 0.05, accentMat, 0, s.h * 0.78, bodyFront - 0.02);

    const barrelZ = bodyFront - s.barrel / 2 + 0.02;
    if (s.barrels > 1) {
      for (let i = 0; i < s.barrels; i++) {
        const a = (i / s.barrels) * Math.PI * 2;
        cyl(s.barrelR, s.barrel, darkMat, Math.cos(a) * 0.05, Math.sin(a) * 0.05, barrelZ);
      }
      cyl(s.barrelR * 1.5, s.barrel, bodyMat, 0, 0, barrelZ); // 中心轴
      // 多管转管外环
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 18), darkMat);
      ring.position.z = barrelZ + s.barrel / 2 - 0.02;
      group.add(ring);
    } else {
      const barrel = cyl(s.barrelR, s.barrel, bodyMat, 0, 0, barrelZ);
      // 枪口收口（更细一圈，强化“枪口”观感）
      const tip = cyl(s.barrelR * 0.8, 0.06, darkMat, 0, 0, barrelZ - s.barrel / 2 - 0.01);
    }

    if (s.tank) {
      // 火焰兵：背罐 + 喷口
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.34, 14), tankMat);
      tank.position.set(0, -0.02, 0.20);
      group.add(tank);
    }

    muzzle.position.set(0, 0, bodyFront - s.barrel - 0.02);
  }

  build("rifle");

  return {
    group,
    muzzle,
    setWeapon(id) { if (id !== current) build(id || "rifle"); },
    kick(amount = 1) { kickAmt = Math.min(1.4, kickAmt + 0.45 + (amount || 0) * 0.55); },
    reload() { reloadActive = true; reloadT = 0; },
    update(dt, opts = {}) {
      t += dt;
      const aiming = !!opts.aiming;
      const target = aiming ? ADS : HIP;
      curPos.lerp(target, Math.min(1, dt * (aiming ? 14 : 10)));

      const speedNorm = opts.speedNorm || 0;
      const moving = !!opts.moving && speedNorm > 0.05;
      walkPhase += dt * (moving ? 7 + speedNorm * 5 : 2.5);
      const bobY = (moving ? Math.sin(walkPhase * 2) * 0.014 * speedNorm : 0) + Math.sin(t * 1.4) * 0.004;
      const bobX = moving ? Math.sin(walkPhase) * 0.012 * speedNorm : 0;
      const bobZ = Math.sin(t * 1.1) * 0.006;

      kickAmt = Math.max(0, kickAmt - dt * 7);

      // 换弹：把枪向侧下方翻出再翻回
      let reloadPitch = 0, reloadYaw = 0;
      if (reloadActive) {
        reloadT += dt;
        const k = Math.min(1, reloadT / 0.9);
        const e = k < 0.5 ? (k / 0.5) : (1 - (k - 0.5) / 0.5);
        reloadPitch = e * 0.95;
        reloadYaw = e * 0.5;
        if (k >= 1) reloadActive = false;
      }

      group.position.set(
        curPos.x + bobX,
        curPos.y + bobY,
        curPos.z + bobZ + kickAmt * 0.10
      );
      group.rotation.set(
        -kickAmt * 0.22 + reloadPitch,
        bobX * 0.4 + reloadYaw,
        0
      );
    }
  };
}
