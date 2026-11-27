/**
 * 真实战场环境构建器
 * ------------------------------------------------------------------
 * 按主题生成完整战场：地面 + 十字公路 + 外围建筑群 + 掩体（沙袋/拒马/
 * 废弃车辆/集装箱）+ 天空穹顶 + 雾 + 太阳阴影 + 天气粒子（沙暴/降雪/
 * 降雨/阴天）。同一套布局用带种子的随机数生成，保证每关一致。
 *
 * 返回：
 *   colliders — 圆形碰撞体 [{x,z,r}]（用于移动阻挡）
 *   solids    — 参与射线检测的网格（子弹 / 相机避墙）
 *   weather   — 天气粒子系统（update(dt)）
 *   sun       — 平行光引用（BOSS 关可调暗）
 */

import * as THREE from "three";
import {
  asphaltTexture, sandTexture, concreteTexture, brickTexture, metalTexture, skyTexture
} from "./textures.js";
import { createCar, createMotorcycle, createTruck } from "./vehicles.js";

/* ------------------------------ 带种子随机 ------------------------------ */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------ 天气系统 ------------------------------ */
class Weather {
  constructor(type, theme, arenaRadius) {
    this.type = type;
    this.radius = arenaRadius + 14;
    this.group = new THREE.Group();
    if (type === "none" || !type) return;

    const count = type === "rain" ? 900 : type === "sandstorm" ? 700 : 800;
    const pos = new Float32Array(count * 3);
    const vel = new Float32Array(count * 3);
    const rnd = Math.random;

    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const r = Math.sqrt(rnd()) * this.radius;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = rnd() * 24;
      pos[i * 3 + 2] = Math.sin(a) * r;
      if (type === "rain") {
        vel[i * 3] = 2; vel[i * 3 + 1] = -34; vel[i * 3 + 2] = 1;
      } else if (type === "snow") {
        vel[i * 3] = (rnd() - 0.5) * 1.2; vel[i * 3 + 1] = -1.6 - rnd(); vel[i * 3 + 2] = (rnd() - 0.5) * 1.2;
      } else {
        // sandstorm：横向高速漂移
        vel[i * 3] = 14 + rnd() * 8; vel[i * 3 + 1] = -0.4; vel[i * 3 + 2] = (rnd() - 0.5) * 3;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.vel = vel;
    this.points = new THREE.Points(geo, this._material(type));
    this.points.frustumCulled = false;
    this.group.add(this.points);
  }

  _material(type) {
    if (type === "rain") {
      return new THREE.PointsMaterial({
        color: "#9db4c8", size: 0.06, transparent: true, opacity: 0.55, depthWrite: false
      });
    }
    if (type === "snow") {
      return new THREE.PointsMaterial({
        color: "#ffffff", size: 0.14, transparent: true, opacity: 0.8, depthWrite: false
      });
    }
    return new THREE.PointsMaterial({
      color: "#cbb584", size: 0.22, transparent: true, opacity: 0.4, depthWrite: false
    });
  }

  update(dt) {
    if (!this.points) return;
    const attr = this.points.geometry.attributes.position;
    const arr = attr.array;
    const R = this.radius;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += this.vel[i] * dt;
      arr[i + 1] += this.vel[i + 1] * dt;
      arr[i + 2] += this.vel[i + 2] * dt;
      // 出界回收：回到上空随机位置
      if (arr[i + 1] < 0 || Math.abs(arr[i]) > R || Math.abs(arr[i + 2]) > R) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * R;
        arr[i] = Math.cos(a) * r;
        arr[i + 1] = 18 + Math.random() * 8;
        arr[i + 2] = Math.sin(a) * r;
      }
    }
    attr.needsUpdate = true;
  }
}

/* ------------------------------ 主构建器 ------------------------------ */
export function buildBattlefield(scene, themeKey, seed = 1, worldCfg = {}) {
  const theme = themeKey; // 传入的是配色对象
  const R = worldCfg.arenaRadius || 42;
  const rnd = mulberry32(seed * 7919 + 13);
  const colliders = [];
  const solids = [];
  const group = new THREE.Group();
  scene.add(group);

  /* ---------- 光照 ---------- */
  const hemi = new THREE.HemisphereLight(
    new THREE.Color(theme.sky[0]).getHex(),
    new THREE.Color(theme.ground).getHex(),
    0.85
  );
  scene.add(hemi);
  const amb = new THREE.AmbientLight(0xffffff, 0.22);
  scene.add(amb);
  const sun = new THREE.DirectionalLight(new THREE.Color(theme.sunColor), theme.sun);
  sun.position.set(26, 38, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -55;
  sun.shadow.camera.right = 55;
  sun.shadow.camera.top = 55;
  sun.shadow.camera.bottom = -55;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  /* ---------- 雾 & 天空 ---------- */
  scene.fog = new THREE.Fog(new THREE.Color(theme.fog), worldCfg.fogNear || 26, worldCfg.fogFar || 130);
  const skyGeo = new THREE.SphereGeometry(240, 20, 14);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTexture(theme.sky[0], theme.sky[1]),
    side: THREE.BackSide,
    fog: false,
    depthWrite: false
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  /* ---------- 地面 ---------- */
  const groundTex = sandTexture(theme.ground);
  groundTex.repeat.set(26, 26);
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(R + 24, 40),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  solids.push(ground);

  /* ---------- 十字公路 ---------- */
  const roadTex = asphaltTexture(theme.road);
  roadTex.repeat.set(3, 24);
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 });
  const roadW = 9;
  for (const rot of [0, Math.PI / 2]) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, (R + 20) * 2), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = rot;
    road.position.y = 0.02;
    road.receiveShadow = true;
    group.add(road);
  }

  /* ---------- 建筑群（外围环 + 内角） ---------- */
  const brickTex = brickTexture(theme.building);
  const concTex = concreteTexture(theme.building);
  const wallMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.92 });
  const wallMat2 = new THREE.MeshStandardMaterial({ map: concTex, roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({ color: "#3a3833", roughness: 0.9 });

  function addBuilding(x, z, w, d, h, mat) {
    const b = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    body.position.y = h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    b.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.25, d + 0.3), roofMat);
    roof.position.y = h + 0.12;
    b.add(roof);
    // 窗（暗面）
    const winMat = new THREE.MeshStandardMaterial({ color: "#12161a", roughness: 0.4, metalness: 0.3 });
    const rows = Math.max(1, Math.floor(h / 2.6));
    for (let r = 0; r < rows; r++) {
      for (const wz of [-d / 4, d / 4]) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(w + 0.06, 0.9, 0.7), winMat);
        win.position.set(0, 1.5 + r * 2.4, wz);
        b.add(win);
      }
    }
    b.position.set(x, 0, z);
    group.add(b);
    solids.push(body);
    colliders.push({ x, z, r: Math.max(w, d) * 0.62 });
    return b;
  }

  // 外围环：留出 4 个路口缺口（±45° 方向）
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2;
    // 跳过路口方向
    const deg = ((ang * 180) / Math.PI + 360) % 360;
    if (Math.abs(deg - 45) < 14 || Math.abs(deg - 135) < 14 || Math.abs(deg - 225) < 14 || Math.abs(deg - 315) < 14) continue;
    const dist = R - 4 + rnd() * 8;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    const w = 5 + rnd() * 7;
    const d = 5 + rnd() * 7;
    const h = 5 + rnd() * 8;
    addBuilding(x, z, w, d, h, rnd() > 0.5 ? wallMat : wallMat2);
  }
  // 内圈四角中型建筑（掩体 & 遮挡）
  for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    if (rnd() > 0.25) {
      const x = sx * (11 + rnd() * 5);
      const z = sz * (11 + rnd() * 5);
      addBuilding(x, z, 4 + rnd() * 4, 4 + rnd() * 4, 3.4 + rnd() * 4, wallMat2);
    }
  }

  /* ---------- 掩体：沙袋堆 ---------- */
  const sandbagMat = new THREE.MeshStandardMaterial({ color: "#8a7c5e", roughness: 0.95 });
  const sandbagMat2 = new THREE.MeshStandardMaterial({ color: "#7a6e54", roughness: 0.95 });
  function addSandbags(x, z, rot) {
    const g = new THREE.Group();
    for (let row = 0; row < 3; row++) {
      const n = 5 - row;
      for (let i = 0; i < n; i++) {
        const bag = new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 5), row % 2 ? sandbagMat : sandbagMat2);
        bag.scale.set(1.5, 0.62, 1);
        bag.position.set((i - (n - 1) / 2) * 0.46, 0.15 + row * 0.26, 0);
        bag.rotation.y = rnd() * 0.3 - 0.15;
        bag.castShadow = true;
        g.add(bag);
      }
    }
    g.position.set(x, 0, z);
    g.rotation.y = rot;
    group.add(g);
    solids.push(g.children[0]);
    colliders.push({ x, z, r: 1.15 });
  }

  /* ---------- 拒马 / 路障 ---------- */
  const hedgehogMat = new THREE.MeshStandardMaterial({ color: "#5c5348", roughness: 0.8, metalness: 0.4 });
  function addHedgehog(x, z) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.7, 0.14), hedgehogMat);
      beam.rotation.set(rnd() * 1.2 - 0.6, (i / 3) * Math.PI * 2, 0.9);
      beam.position.y = 0.55;
      beam.castShadow = true;
      g.add(beam);
    }
    g.position.set(x, 0, z);
    group.add(g);
    colliders.push({ x, z, r: 0.7 });
  }

  /* ---------- 集装箱 ---------- */
  const boxColors = ["#7a4a34", "#3e5a4c", "#5a6272", "#8a7440"];
  function addContainer(x, z, rot) {
    const mat = new THREE.MeshStandardMaterial({ color: boxColors[Math.floor(rnd() * boxColors.length)], roughness: 0.7, metalness: 0.3 });
    const c = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 6), mat);
    c.position.set(x, 1.25, z);
    c.rotation.y = rot;
    c.castShadow = true;
    c.receiveShadow = true;
    group.add(c);
    solids.push(c);
    colliders.push({ x, z, r: 2.4 });
  }

  /* ---------- 废弃车辆（真实汽车 / 摩托 / 卡车，大量烧毁） ---------- */
  const wrecks = [];
  function addWreck(kind, x, z, rot) {
    const burnt = rnd() > 0.35;
    let m;
    if (kind === "car") m = createCar({ burnt, color: ["#6e7a72", "#7a3b30", "#4a5a6e", "#8a8578"][Math.floor(rnd() * 4)] });
    else if (kind === "moto") m = createMotorcycle({ burnt, color: "#7a3b30" });
    else m = createTruck({ burnt });
    m.position.set(x, 0, z);
    m.rotation.y = rot;
    if (burnt && rnd() > 0.55) m.rotation.z = rnd() * 0.14 - 0.07; // 撞歪
    group.add(m);
    wrecks.push(m);
    const r = kind === "car" ? 2.1 : kind === "moto" ? 0.8 : 2.6;
    colliders.push({ x, z, r });
    solids.push(m.children[0]);
  }

  // 布置：路口附近密集，其余散布
  const spots = [];
  for (let i = 0; i < 22; i++) {
    const ang = rnd() * Math.PI * 2;
    const dist = 6 + rnd() * (R - 14);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    // 避开中心出生点
    if (Math.hypot(x, z) < 6) continue;
    spots.push([x, z]);
  }
  spots.forEach(([x, z], i) => {
    const roll = rnd();
    const rot = rnd() * Math.PI * 2;
    if (roll < 0.4) addWreck("car", x, z, rot);
    else if (roll < 0.62) addWreck("moto", x, z, rot);
    else if (roll < 0.74) addWreck("truck", x, z, rot);
    else if (roll < 0.88) addSandbags(x, z, rot);
    else addContainer(x, z, rot);
  });
  // 拒马沿路摆
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + 0.3;
    const d = 14 + rnd() * 18;
    addHedgehog(Math.cos(ang) * d, Math.sin(ang) * d);
  }

  /* ---------- 天气 ---------- */
  const weather = new Weather(theme.weather, theme, R);
  group.add(weather.group);

  /* ---------- 界外高山剪影（战场纵深） ---------- */
  const hillMat = new THREE.MeshStandardMaterial({ color: theme.fog, roughness: 1 });
  for (let i = 0; i < 10; i++) {
    const ang = (i / 10) * Math.PI * 2 + rnd() * 0.4;
    const dist = R + 55 + rnd() * 40;
    const h = 14 + rnd() * 22;
    const hill = new THREE.Mesh(new THREE.ConeGeometry(26 + rnd() * 20, h, 5), hillMat);
    hill.position.set(Math.cos(ang) * dist, h / 2 - 2, Math.sin(ang) * dist);
    group.add(hill);
  }

  return {
    group,
    colliders,
    solids,
    weather,
    sun,
    wrecks,
    update(dt) {
      weather.update(dt);
      skyDome.position.copy(scene.position);
    }
  };
}
