/**
 * 写实战场载具工厂
 * ------------------------------------------------------------------
 * 场景 dressing：轿车 / 摩托 / 卡车（含烧毁残骸版，战场经典要素）
 * BOSS 载具：装甲车 / 武装直升机 / 重型坦克 / 指挥官战车
 * 全部程序化建模 + 金属/烧毁贴图，带阴影。
 */

import * as THREE from "three";
import { metalTexture, burntTexture } from "./textures.js";

const matCache = new Map();
function vehicleMat(color, opts = {}) {
  const key = "veh:" + color + (opts.burnt ? ":burnt" : "");
  if (!matCache.has(key)) {
    matCache.set(
      key,
      new THREE.MeshStandardMaterial({
        map: opts.burnt ? burntTexture() : metalTexture(color),
        roughness: opts.burnt ? 0.95 : 0.6,
        metalness: opts.burnt ? 0.1 : 0.45
      })
    );
  }
  return matCache.get(key);
}
function tireMat() {
  if (!matCache.has("tire")) {
    matCache.set("tire", new THREE.MeshStandardMaterial({ color: "#161514", roughness: 0.95 }));
  }
  return matCache.get("tire");
}
function glassMat() {
  if (!matCache.has("glass")) {
    matCache.set("glass", new THREE.MeshStandardMaterial({
      color: "#1a2a33", roughness: 0.15, metalness: 0.6, transparent: true, opacity: 0.85
    }));
  }
  return matCache.get("glass");
}
function darkMetal() {
  if (!matCache.has("dmetal")) {
    matCache.set("dmetal", new THREE.MeshStandardMaterial({ color: "#33342e", roughness: 0.7, metalness: 0.4 }));
  }
  return matCache.get("dmetal");
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function wheel(r = 0.32, w = 0.22) {
  const m = mesh(new THREE.CylinderGeometry(r, r, w, 14), tireMat());
  m.rotation.z = Math.PI / 2;
  // 轮毂
  const hub = mesh(new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.02, 10), darkMetal());
  m.add(hub);
  return m;
}

/* ============================ 民用轿车 ============================ */
export function createCar(opts = {}) {
  const bodyMat = vehicleMat(opts.color || "#6e7a72", { burnt: opts.burnt });
  const g = new THREE.Group();

  // 底盘车身
  g.add(mesh(new THREE.BoxGeometry(1.78, 0.5, 4.1), bodyMat, 0, 0.55, 0));
  // 座舱
  const cabin = mesh(new THREE.BoxGeometry(1.62, 0.5, 2.0), bodyMat, 0, 1.02, -0.15);
  g.add(cabin);
  // 车窗
  g.add(mesh(new THREE.BoxGeometry(1.66, 0.36, 1.86), glassMat(), 0, 1.06, -0.15));
  // 引擎盖 / 尾箱盖斜面
  const hood = mesh(new THREE.BoxGeometry(1.7, 0.16, 0.9), bodyMat, 0, 0.86, 1.5);
  hood.rotation.x = -0.09;
  g.add(hood);
  const trunk = mesh(new THREE.BoxGeometry(1.7, 0.16, 0.7), bodyMat, 0, 0.86, -1.7);
  trunk.rotation.x = 0.1;
  g.add(trunk);
  // 车灯
  const lampMat = new THREE.MeshStandardMaterial({
    color: opts.burnt ? "#222" : "#e8e4c8", emissive: opts.burnt ? 0x000000 : 0x555040, roughness: 0.4
  });
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), lampMat, -0.6, 0.62, 2.06));
  g.add(mesh(new THREE.BoxGeometry(0.34, 0.12, 0.06), lampMat, 0.6, 0.62, 2.06));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.1, 0.06), lampMat, -0.62, 0.62, -2.06));
  g.add(mesh(new THREE.BoxGeometry(0.3, 0.1, 0.06), lampMat, 0.62, 0.62, -2.06));
  // 车轮
  const wy = 0.34, wx = 0.86;
  for (const [x, z] of [[-wx, 1.32], [wx, 1.32], [-wx, -1.32], [wx, -1.32]]) {
    const w = wheel(0.34, 0.24);
    w.position.set(x, wy, z);
    g.add(w);
  }
  return g;
}

/* ============================ 摩托车 ============================ */
export function createMotorcycle(opts = {}) {
  const bodyMat = vehicleMat(opts.color || "#7a3b30", { burnt: opts.burnt });
  const g = new THREE.Group();
  const dark = darkMetal();

  // 车架
  g.add(mesh(new THREE.BoxGeometry(0.22, 0.18, 1.2), bodyMat, 0, 0.62, 0));
  // 油箱
  const tank = mesh(new THREE.SphereGeometry(0.24, 10, 8), bodyMat, 0, 0.78, 0.12);
  tank.scale.set(0.9, 0.6, 1.5);
  g.add(tank);
  // 座椅
  g.add(mesh(new THREE.BoxGeometry(0.26, 0.1, 0.5), tireMat(), 0, 0.8, -0.35));
  // 前叉 + 把手
  const fork = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8), dark, 0, 0.72, 0.62);
  fork.rotation.x = 0.42;
  g.add(fork);
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 8), dark, 0, 1.02, 0.46));
  g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), dark, 0, 1.0, 0.44, 0, Math.PI / 2));
  // 排气管
  const pipe = mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.8, 8), dark, 0.16, 0.4, -0.5);
  pipe.rotation.x = Math.PI / 2 - 0.12;
  g.add(pipe);
  // 车轮
  const fw = wheel(0.36, 0.12); fw.position.set(0, 0.36, 0.78); g.add(fw);
  const bw = wheel(0.36, 0.14); bw.position.set(0, 0.36, -0.72); g.add(bw);
  return g;
}

/* ============================ 军用卡车 ============================ */
export function createTruck(opts = {}) {
  const bodyMat = vehicleMat(opts.color || "#4d5640", { burnt: opts.burnt });
  const g = new THREE.Group();
  // 驾驶室
  g.add(mesh(new THREE.BoxGeometry(2.0, 1.15, 1.5), bodyMat, 0, 1.3, 1.9));
  g.add(mesh(new THREE.BoxGeometry(1.8, 0.5, 0.1), glassMat(), 0, 1.62, 2.66));
  // 货厢
  g.add(mesh(new THREE.BoxGeometry(2.1, 1.3, 3.4), bodyMat, 0, 1.35, -0.6));
  g.add(mesh(new THREE.BoxGeometry(2.2, 0.9, 3.5), tireMat(), 0, 2.1, -0.6));
  // 底盘
  g.add(mesh(new THREE.BoxGeometry(1.7, 0.3, 5.6), darkMetal(), 0, 0.72, 0.4));
  // 车轮（6 轮）
  const wx = 0.95;
  for (const z of [2.0, -0.7, -1.8]) {
    for (const x of [-wx, wx]) {
      const w = wheel(0.42, 0.3);
      w.position.set(x, 0.42, z);
      g.add(w);
    }
  }
  return g;
}

/* ============================ BOSS：装甲车 ============================ */
export function createAPC() {
  const bodyMat = vehicleMat("#57604a");
  const g = new THREE.Group();
  // 楔形车体
  const hull = mesh(new THREE.BoxGeometry(2.3, 1.0, 4.6), bodyMat, 0, 1.05, 0);
  g.add(hull);
  const nose = mesh(new THREE.BoxGeometry(2.3, 0.55, 1.2), bodyMat, 0, 0.78, 2.5);
  nose.rotation.x = 0.32;
  g.add(nose);
  // 侧裙
  for (const x of [-1.22, 1.22]) {
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.5, 4.0), darkMetal(), x, 0.62, 0));
  }
  // 8 轮
  for (const z of [1.55, 0.5, -0.55, -1.6]) {
    for (const x of [-1.05, 1.05]) {
      const w = wheel(0.4, 0.28);
      w.position.set(x, 0.4, z);
      g.add(w);
    }
  }
  // 炮塔（可旋转）
  const turret = new THREE.Group();
  turret.position.set(0, 1.62, -0.4);
  turret.add(mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.5, 10), bodyMat, 0, 0.25, 0));
  const barrel = mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.5, 8), darkMetal(), 0, 0.28, 1.1);
  barrel.rotation.x = Math.PI / 2;
  turret.add(barrel);
  const mg = mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), darkMetal(), 0.22, 0.34, 0.8);
  mg.rotation.x = Math.PI / 2;
  turret.add(mg);
  g.add(turret);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.28, 1.9);
  turret.add(muzzle);
  g.userData = { turret, muzzle, mg };
  return g;
}

/* ============================ BOSS：武装直升机 ============================ */
export function createHelicopter() {
  const bodyMat = vehicleMat("#3e4a3a");
  const g = new THREE.Group();
  // 机身
  const fus = mesh(new THREE.CapsuleGeometry(0.85, 2.6, 6, 10), bodyMat, 0, 0, 0);
  fus.rotation.x = Math.PI / 2;
  fus.scale.set(1, 1, 0.78);
  g.add(fus);
  // 机鼻玻璃
  const nose = mesh(new THREE.SphereGeometry(0.62, 10, 8), glassMat(), 0, -0.05, 1.75);
  nose.scale.set(0.85, 0.8, 1);
  g.add(nose);
  // 尾梁 + 尾翼
  g.add(mesh(new THREE.CylinderGeometry(0.22, 0.34, 3.2, 8), bodyMat, 0, 0.25, -2.9, Math.PI / 2));
  g.add(mesh(new THREE.BoxGeometry(0.08, 1.0, 0.6), bodyMat, 0, 0.75, -4.3));
  // 短翼 + 火箭巢
  for (const x of [-1.45, 1.45]) {
    g.add(mesh(new THREE.BoxGeometry(1.1, 0.1, 0.5), darkMetal(), x, 0.1, 0.3));
    for (const dz of [-0.14, 0.14]) {
      const pod = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 8), darkMetal(), x + (x > 0 ? 0.3 : -0.3), -0.06, 0.3 + dz);
      pod.rotation.x = Math.PI / 2;
      g.add(pod);
    }
  }
  // 起落橇
  for (const x of [-0.85, 0.85]) {
    const skid = mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6), darkMetal(), x, -1.05, 0);
    skid.rotation.x = Math.PI / 2;
    g.add(skid);
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), darkMetal(), x, -0.65, 0.9));
    g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), darkMetal(), x, -0.65, -0.9));
  }
  // 主旋翼
  const rotorMain = new THREE.Group();
  rotorMain.position.set(0, 1.15, 0);
  rotorMain.add(mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.3, 8), darkMetal()));
  for (let i = 0; i < 4; i++) {
    const blade = mesh(new THREE.BoxGeometry(0.24, 0.03, 5.2), darkMetal());
    blade.position.set(0, 0.14, 0);
    blade.rotation.y = (i / 4) * Math.PI * 2;
    rotorMain.add(blade);
  }
  g.add(rotorMain);
  // 尾桨
  const rotorTail = new THREE.Group();
  rotorTail.position.set(0.24, 0.75, -4.3);
  for (let i = 0; i < 2; i++) {
    const blade = mesh(new THREE.BoxGeometry(0.06, 1.1, 0.04), darkMetal());
    blade.rotation.z = (i / 2) * Math.PI;
    rotorTail.add(blade);
  }
  g.add(rotorTail);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, -0.3, 2.1);
  g.add(muzzle);
  g.userData = { rotorMain, rotorTail, muzzle };
  return g;
}

/* ============================ BOSS：重型坦克 ============================ */
export function createTank() {
  const bodyMat = vehicleMat("#4c5240");
  const g = new THREE.Group();
  // 车体
  g.add(mesh(new THREE.BoxGeometry(2.5, 0.75, 5.2), bodyMat, 0, 0.95, 0));
  const glacis = mesh(new THREE.BoxGeometry(2.5, 0.5, 1.4), bodyMat, 0, 0.85, 2.6);
  glacis.rotation.x = 0.5;
  g.add(glacis);
  // 履带
  for (const x of [-1.28, 1.28]) {
    const track = mesh(new THREE.BoxGeometry(0.55, 0.72, 5.4), tireMat(), x, 0.42, 0);
    g.add(track);
    // 负重轮
    for (let i = 0; i < 5; i++) {
      const rw = wheel(0.3, 0.2);
      rw.position.set(x + (x > 0 ? -0.06 : 0.06) * -1, 0.32, -2.0 + i * 1.0);
      rw.scale.setScalar(0.85);
      g.add(rw);
    }
  }
  // 炮塔（可旋转）
  const turret = new THREE.Group();
  turret.position.set(0, 1.55, -0.2);
  turret.add(mesh(new THREE.CylinderGeometry(1.0, 1.15, 0.55, 12), bodyMat, 0, 0.27, 0));
  // 炮管
  const barrel = new THREE.Group();
  barrel.position.set(0, 0.3, 0);
  barrel.add(mesh(new THREE.CylinderGeometry(0.085, 0.1, 3.0, 10), darkMetal(), 0, 0, 1.8, Math.PI / 2));
  barrel.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 10), darkMetal(), 0, 0, 3.1, Math.PI / 2));
  turret.add(barrel);
  // 同轴机枪 + 高射机枪
  const mg = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.0, 6), darkMetal(), 0.4, 0.3, 1.0);
  mg.rotation.x = Math.PI / 2;
  turret.add(mg);
  turret.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.9, 6), darkMetal(), -0.5, 0.62, 0.2));
  g.add(turret);

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.3, 3.3);
  barrel.add(muzzle);
  g.userData = { turret, barrel, muzzle, mg };
  return g;
}

/* ============================ BOSS：指挥官战车（终局） ============================ */
export function createFortress() {
  const bodyMat = vehicleMat("#3c4436");
  const g = new THREE.Group();
  // 双层车体
  g.add(mesh(new THREE.BoxGeometry(3.0, 1.1, 5.8), bodyMat, 0, 1.1, 0));
  g.add(mesh(new THREE.BoxGeometry(2.6, 0.9, 4.2), bodyMat, 0, 2.0, -0.3));
  // 装甲裙板
  for (const x of [-1.56, 1.56]) {
    g.add(mesh(new THREE.BoxGeometry(0.18, 0.6, 5.0), darkMetal(), x, 0.68, 0));
  }
  // 10 轮
  for (const z of [2.0, 0.9, -0.4, -1.7, -2.8]) {
    for (const x of [-1.2, 1.2]) {
      const w = wheel(0.42, 0.3);
      w.position.set(x, 0.42, z);
      g.add(w);
    }
  }
  // 主炮塔
  const turret = new THREE.Group();
  turret.position.set(0, 2.5, 0.4);
  turret.add(mesh(new THREE.CylinderGeometry(0.8, 0.95, 0.55, 10), bodyMat, 0, 0.26, 0));
  const barrel = mesh(new THREE.CylinderGeometry(0.075, 0.09, 2.6, 10), darkMetal(), 0, 0.28, 1.6);
  barrel.rotation.x = Math.PI / 2;
  turret.add(barrel);
  g.add(turret);
  // 副炮塔 x2
  const turrets = [];
  for (const x of [-1.0, 1.0]) {
    const sub = new THREE.Group();
    sub.position.set(x, 2.6, -1.5);
    sub.add(mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.42, 8), bodyMat, 0, 0.2, 0));
    const sb = mesh(new THREE.CylinderGeometry(0.04, 0.045, 1.3, 8), darkMetal(), 0, 0.24, 0.8);
    sb.rotation.x = Math.PI / 2;
    sub.add(sb);
    g.add(sub);
    turrets.push(sub);
  }
  // 雷达 + 天线
  const dish = mesh(new THREE.SphereGeometry(0.5, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), darkMetal(), 0, 3.1, -2.0);
  dish.rotation.x = -0.7;
  g.add(dish);
  g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 5), darkMetal(), 0.9, 3.2, -2.2));

  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.28, 3.0);
  turret.add(muzzle);
  g.userData = { turret, turrets, muzzle };
  return g;
}
