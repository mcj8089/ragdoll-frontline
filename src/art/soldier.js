/**
 * 写实士兵工厂
 * ------------------------------------------------------------------
 * 程序化建模的真人比例士兵：作战服（迷彩贴图）+ 战术背心 + 头盔/军帽 +
 * 战术靴 + 手中武器。所有肢体挂在「关节组」上，走路由 animWalk 驱动，
 * 死亡后关节组可被 ragdoll.js 逐段接管做布娃娃物理。
 *
 * 身体比例（总高 ≈ 1.8m）：
 *   脚底 0 → 髋 0.95 → 膝 0.50 → 颈 1.48 → 头顶 1.78
 *   肩高 1.42，肩宽 ±0.24
 */

import * as THREE from "three";
import { camoTexture } from "./textures.js";

const UP = new THREE.Vector3(0, 1, 0);

/* ------------------------------ 材质缓存 ------------------------------ */
const matCache = new Map();
function cachedMat(key, maker) {
  if (!matCache.has(key)) matCache.set(key, maker());
  return matCache.get(key);
}

export function camoMat(color) {
  return cachedMat("camo:" + color, () =>
    new THREE.MeshStandardMaterial({ map: camoTexture(color), roughness: 0.92, metalness: 0.04 })
  );
}
function skinMat() {
  return cachedMat("skin", () =>
    new THREE.MeshStandardMaterial({ color: "#c99168", roughness: 0.75 })
  );
}
function vestMat(color) {
  return cachedMat("vest:" + color, () =>
    new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05 })
  );
}
function gearMat() {
  return cachedMat("gear", () =>
    new THREE.MeshStandardMaterial({ color: "#26241f", roughness: 0.9 })
  );
}
function bootMat() {
  return cachedMat("boot", () =>
    new THREE.MeshStandardMaterial({ color: "#1c1a16", roughness: 0.85 })
  );
}
function gunMat() {
  return cachedMat("gun", () =>
    new THREE.MeshStandardMaterial({ color: "#2e2c28", roughness: 0.55, metalness: 0.5 })
  );
}
function gunWoodMat() {
  return cachedMat("gunwood", () =>
    new THREE.MeshStandardMaterial({ color: "#5a4630", roughness: 0.8 })
  );
}

/* ------------------------------ 武器模型 ------------------------------ */
/** type: rifle | shotgun | minigun | launcher | flamer */
export function createWeapon(type = "rifle") {
  const g = new THREE.Group();
  const dark = gunMat();
  const wood = gunWoodMat();

  const add = (geo, mat, x, y, z, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    m.rotation.z = rz;
    m.castShadow = true;
    g.add(m);
    return m;
  };

  if (type === "rifle") {
    // 枪身
    add(new THREE.BoxGeometry(0.055, 0.09, 0.62), dark, 0, 0, 0.18);
    // 枪管
    add(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 8), dark, 0, 0.012, 0.62, Math.PI / 2);
    // 准星 / 提把
    add(new THREE.BoxGeometry(0.03, 0.045, 0.2), dark, 0, 0.065, 0.16);
    // 弹匣
    add(new THREE.BoxGeometry(0.045, 0.16, 0.07), dark, 0, -0.11, 0.12, 0.35);
    // 枪托
    add(new THREE.BoxGeometry(0.045, 0.1, 0.2), wood, 0, -0.015, -0.16);
    // 握把
    add(new THREE.BoxGeometry(0.04, 0.09, 0.05), dark, 0, -0.08, -0.04, 0.3);
  } else if (type === "shotgun") {
    add(new THREE.BoxGeometry(0.06, 0.08, 0.5), dark, 0, 0, 0.14);
    add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8), dark, 0, 0.02, 0.5, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.018, 0.018, 0.4, 8), dark, 0, -0.028, 0.46, Math.PI / 2);
    add(new THREE.BoxGeometry(0.05, 0.1, 0.22), wood, 0, -0.02, -0.14);
    add(new THREE.BoxGeometry(0.045, 0.06, 0.16), wood, 0, -0.04, 0.34);
  } else if (type === "minigun") {
    // 六管转管
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 8), dark, 0, 0, 0.2, Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(
        new THREE.CylinderGeometry(0.013, 0.013, 0.42, 6),
        dark,
        Math.cos(a) * 0.032, Math.sin(a) * 0.032, 0.55, Math.PI / 2
      );
    }
    // 弹药箱
    add(new THREE.BoxGeometry(0.12, 0.14, 0.16), gearMat(), -0.1, -0.1, 0.02);
    add(new THREE.BoxGeometry(0.09, 0.1, 0.18), dark, 0, -0.02, -0.1);
  } else if (type === "launcher") {
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.66, 10), gearMat(), 0, 0.01, 0.2, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.055, 0.05, 0.14, 10), dark, 0, 0.01, 0.55, Math.PI / 2);
    add(new THREE.BoxGeometry(0.05, 0.08, 0.16), dark, 0, -0.06, -0.06);
    add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), dark, 0, 0.01, -0.12, Math.PI / 2);
  } else if (type === "flamer") {
    add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8), dark, 0, 0.01, 0.22, Math.PI / 2);
    add(new THREE.CylinderGeometry(0.05, 0.02, 0.1, 8), gunMat(), 0, 0.01, 0.5, Math.PI / 2);
    // 燃料罐
    add(new THREE.CylinderGeometry(0.055, 0.055, 0.3, 10), gearMat(), 0, 0.02, -0.14, Math.PI / 2);
    add(new THREE.BoxGeometry(0.04, 0.08, 0.05), dark, 0, -0.07, 0.02, 0.3);
  }

  // 枪口参考点（特效挂点）
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.01, type === "minigun" ? 0.78 : 0.66);
  g.add(muzzle);
  g.userData.muzzle = muzzle;

  g.traverse((m) => {
    if (m.isMesh) m.castShadow = true;
  });
  return g;
}

/* ------------------------------ 士兵 ------------------------------ */
/**
 * opts:
 *   camo     迷彩基色（作战服）
 *   vest     背心色
 *   helmet   "helmet" | "cap" | "heavy" | "none"
 *   scale    整体缩放
 *   weapon   武器类型（createWeapon）
 */
export function createSoldier(opts = {}) {
  const camo = opts.camo || "#4a5240";
  const vest = opts.vest || "#3a4030";
  const headgear = opts.helmet || "helmet";
  const scale = opts.scale || 1;

  const cloth = camoMat(camo);
  const skin = skinMat();
  const vmat = vestMat(vest);
  const gmat = gearMat();
  const bmat = bootMat();

  const group = new THREE.Group();
  const rig = { segments: {} };

  /* ---------- 髋（根） ---------- */
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  group.add(hips);
  rig.hips = hips;
  // 骨盆
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.2), cloth);
  pelvis.position.y = 0.0;
  pelvis.castShadow = true;
  hips.add(pelvis);

  /* ---------- 躯干（含背心） ---------- */
  const torso = new THREE.Group(); // pivot 在髋部
  hips.add(torso);
  rig.torso = torso;
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.24, 4, 8), cloth);
  chest.scale.set(1.15, 1, 0.78);
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);
  // 战术背心
  const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.26), vmat);
  vestMesh.position.y = 0.32;
  vestMesh.castShadow = true;
  torso.add(vestMesh);
  // 背心弹匣包
  for (let i = 0; i < 3; i++) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.1, 0.05), gmat);
    pouch.position.set(-0.1 + i * 0.1, 0.26, 0.14);
    torso.add(pouch);
  }
  // 腰带
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.22), gmat);
  belt.position.y = 0.1;
  torso.add(belt);

  /* ---------- 头 ---------- */
  const neck = new THREE.Group();
  neck.position.y = 0.52; // 髋上 0.52 → 世界 1.47
  torso.add(neck);
  rig.head = neck;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), skin);
  skull.position.y = 0.1;
  skull.scale.set(0.92, 1.08, 1);
  skull.castShadow = true;
  neck.add(skull);
  if (headgear === "helmet" || headgear === "heavy") {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.132, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), vmat);
    helmet.position.y = 0.12;
    helmet.scale.set(1.05, 0.95, 1.08);
    helmet.castShadow = true;
    neck.add(helmet);
    if (headgear === "heavy") {
      // 重装兵：面罩 + 肩甲
      const mask = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.06), gmat);
      mask.position.set(0, 0.07, 0.1);
      neck.add(mask);
    }
  } else if (headgear === "cap") {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.125, 0.07, 10), vmat);
    cap.position.y = 0.17;
    neck.add(cap);
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.015, 0.1), vmat);
    brim.position.set(0, 0.14, 0.11);
    neck.add(brim);
  }

  /* ---------- 手臂（持枪姿势） ---------- */
  function makeArm(side) {
    // side: 1 右 / -1 左
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.22, 0.44, 0);
    torso.add(shoulder);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.18, 3, 6), cloth);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    shoulder.add(elbow);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.16, 3, 6), cloth);
    fore.position.y = -0.13;
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), gearMat());
    hand.position.y = -0.27;
    elbow.add(hand);

    // 默认持枪姿势：上臂贴身，前臂前伸
    shoulder.rotation.x = side > 0 ? -0.5 : -0.62;
    shoulder.rotation.z = side > 0 ? 0.18 : -0.32;
    elbow.rotation.x = side > 0 ? -1.35 : -1.15;

    rig.segments["arm" + (side > 0 ? "R" : "L")] = { group: shoulder, len: 0.55, isLimb: true, side };
    return { shoulder, elbow };
  }
  const armR = makeArm(1);
  const armL = makeArm(-1);

  /* ---------- 腿 ---------- */
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.11, -0.06, 0);
    hips.add(hip);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.26, 3, 6), cloth);
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 3, 6), cloth);
    shin.position.y = -0.18;
    shin.castShadow = true;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.24), bmat);
    boot.position.set(0, -0.4, 0.045);
    boot.castShadow = true;
    knee.add(boot);

    rig.segments["leg" + (side > 0 ? "R" : "L")] = { group: hip, len: 0.9, isLimb: true, side };
    return hip;
  }
  makeLeg(1);
  makeLeg(-1);

  /* ---------- 武器挂到右手 ---------- */
  const weapon = createWeapon(opts.weapon || "rifle");
  weapon.position.set(0.16, 0.32, 0.3);
  weapon.rotation.y = 0.06;
  torso.add(weapon);
  rig.weapon = weapon;

  /* ---------- 职业配件 ---------- */
  if (opts.pack) {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.14), vmat);
    pack.position.set(0, 0.34, -0.2);
    pack.castShadow = true;
    torso.add(pack);
  }
  if (opts.shoulderPlates) {
    for (const side of [-1, 1]) {
      const plate = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), gmat);
      plate.position.set(side * 0.23, 0.45, 0);
      torso.add(plate);
    }
  }

  group.scale.setScalar(scale);
  group.traverse((m) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = false;
    }
  });

  rig.group = group;
  rig.headY = 1.55 * scale;
  return rig;
}

/* ------------------------------ 动画 ------------------------------ */
/**
 * 行走摆动：t 秒计，speed 0~1（0 = 站立）
 * 双腿剪刀 + 同侧臂反摆（持枪姿势下摆动幅度小）
 */
export function animWalk(rig, t, speed) {
  const s = Math.min(1, speed);
  const w = t * 8.5;
  const swing = 0.62 * s;
  const legR = rig.segments.legR.group;
  const legL = rig.segments.legL.group;
  const armR = rig.segments.armR.group;
  const armL = rig.segments.armL.group;

  legR.rotation.x = Math.sin(w) * swing;
  legL.rotation.x = -Math.sin(w) * swing;
  // 膝盖弯曲：摆动腿后摆时弯膝（简化：常量微弯 + 正弦）
  const kneeR = legR.children.find((c) => c.type === "Group");
  const kneeL = legL.children.find((c) => c.type === "Group");
  if (kneeR) kneeR.rotation.x = Math.max(0, -Math.sin(w)) * 0.9 * s + 0.08;
  if (kneeL) kneeL.rotation.x = Math.max(0, Math.sin(w)) * 0.9 * s + 0.08;

  // 身体起伏
  rig.hips.position.y = 0.95 + Math.abs(Math.sin(w)) * 0.035 * s;
  // 持枪手不摆（保持射击姿势），左臂轻微反摆
  armR.rotation.x = -0.5 + Math.sin(w) * 0.06 * s;
  armL.rotation.x = -0.62 - Math.sin(w) * 0.12 * s;
  // 躯干轻微前倾 + 扭转
  rig.torso.rotation.x = 0.06 * s;
  rig.torso.rotation.y = Math.sin(w) * 0.05 * s;
}

/** 死亡前的受击僵直（可选） */
export function animHit(rig, k) {
  // k: 0~1 受击强度
  rig.torso.rotation.x = 0.06 + k * 0.5;
  rig.head.rotation.x = k * 0.4;
}

/**
 * ragdoll 接管时需要的分段清单
 * 每项：{ name, len, a, b } — a/b 是粒子索引名
 */
export const RAGDOLL_PARTICLES = ["head", "neck", "chest", "hips", "handR", "handL", "footR", "footL", "kneeR", "kneeL"];
export const RAGDOLL_BONES = [
  { seg: "torso", a: "hips", b: "neck" },
  { seg: "head", a: "neck", b: "head" },
  { seg: "armR", a: "chest", b: "handR" },
  { seg: "armL", a: "chest", b: "handL" },
  { seg: "legR", a: "hips", b: "footR" },
  { seg: "legL", a: "hips", b: "footL" }
];
