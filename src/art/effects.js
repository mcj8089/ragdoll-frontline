/**
 * 战场特效（对象池，零 GC 抖动）
 * ------------------------------------------------------------------
 *   muzzleFlash  枪口焰（加色十字光片）
 *   tracer       曳光弹（细长圆柱，帧内飞到目标）
 *   explosion    爆炸（闪光球 + 火球 + 烟团 + 冲击环）
 *   blood        血雾 + 地面血迹贴花
 *   impact       弹着点尘土 / 火花
 *   shell        弹壳抛出
 */

import * as THREE from "three";
import { bloodTexture } from "./textures.js";

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();

class Pool {
  constructor(n, maker) {
    this.items = [];
    for (let i = 0; i < n; i++) {
      const it = maker();
      it.visible = false;
      this.items.push({ obj: it, life: 0, ttl: 1 });
    }
    this.cursor = 0;
  }
  get() {
    // 优先取空闲，否则抢占最旧的
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[(this.cursor + i) % this.items.length];
      if (it.life <= 0) {
        this.cursor = (this.cursor + i + 1) % this.items.length;
        return it;
      }
    }
    const it = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.items.length;
    return it;
  }
  update(dt) {
    for (const it of this.items) {
      if (it.life > 0) {
        it.life -= dt;
        if (it.onUpdate) it.onUpdate(it, dt);
        if (it.life <= 0) it.obj.visible = false;
      }
    }
  }
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.root = new THREE.Group();
    scene.add(this.root);

    /* ---------- 枪口焰 ---------- */
    const flashGeo = new THREE.PlaneGeometry(1, 1);
    const flashMat = new THREE.MeshBasicMaterial({
      color: "#ffd27a", transparent: true, opacity: 0.95,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
    });
    this.flashes = new Pool(28, () => {
      const m = new THREE.Mesh(flashGeo, flashMat.clone());
      this.root.add(m);
      return m;
    });

    /* ---------- 曳光弹 ---------- */
    const tracerGeo = new THREE.CylinderGeometry(0.022, 0.022, 1, 5);
    tracerGeo.rotateX(Math.PI / 2); // 沿 +Z
    const tracerMat = new THREE.MeshBasicMaterial({
      color: "#ffe9a8", transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    this.tracers = new Pool(64, () => {
      const m = new THREE.Mesh(tracerGeo, tracerMat.clone());
      this.root.add(m);
      return m;
    });

    /* ---------- 爆炸 ---------- */
    const fireMat = new THREE.MeshBasicMaterial({
      color: "#ff9a3c", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
    });
    const smokeMat = new THREE.MeshBasicMaterial({
      color: "#3c3835", transparent: true, opacity: 0.5, depthWrite: false
    });
    this.booms = new Pool(18, () => {
      const g = new THREE.Group();
      const core = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), fireMat.clone());
      g.add(core);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 1, 24), new THREE.MeshBasicMaterial({
        color: "#ffd9a0", transparent: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.25;
      g.add(ring);
      this.root.add(g);
      g.userData = { core, ring };
      return g;
    });
    this.smokes = new Pool(36, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), smokeMat.clone());
      this.root.add(m);
      return m;
    });

    /* ---------- 血雾 ---------- */
    const bloodMat = new THREE.MeshBasicMaterial({
      color: "#a01212", transparent: true, opacity: 0.85, depthWrite: false
    });
    this.bloods = new Pool(48, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), bloodMat.clone());
      this.root.add(m);
      return m;
    });

    /* ---------- 弹着尘土 ---------- */
    const dustMat = new THREE.MeshBasicMaterial({
      color: "#a89c84", transparent: true, opacity: 0.55, depthWrite: false
    });
    this.dusts = new Pool(60, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 5), dustMat.clone());
      this.root.add(m);
      return m;
    });

    /* ---------- 血迹贴花 ---------- */
    const bTex = bloodTexture();
    const decalMat = new THREE.MeshBasicMaterial({
      map: bTex, transparent: true, opacity: 0.85, depthWrite: false
    });
    this.decals = new Pool(30, () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), decalMat);
      m.rotation.x = -Math.PI / 2;
      this.root.add(m);
      return m;
    });
  }

  /* ------------------------------ 枪口焰 ------------------------------ */
  muzzleFlash(pos, dir, scale = 1) {
    const it = this.flashes.get();
    const m = it.obj;
    m.visible = true;
    m.position.copy(pos);
    m.scale.setScalar(0.34 * scale);
    m.material.opacity = 0.95;
    // 面向随机方向
    m.rotation.set(Math.random() * 3.14, Math.random() * 3.14, Math.random() * 3.14);
    it.life = 0.05;
    it.ttl = 0.05;
    it.onUpdate = (it2) => {
      it2.obj.material.opacity = Math.max(0, it2.life / it2.ttl) * 0.95;
    };
    // 光点
    const it2 = this.flashes.get();
    const m2 = it2.obj;
    m2.visible = true;
    m2.position.copy(pos).addScaledVector(dir, 0.12);
    m2.scale.setScalar(0.5 * scale);
    it2.life = 0.04;
    it2.ttl = 0.04;
  }

  /* ------------------------------ 曳光弹 ------------------------------ */
  tracer(from, to, color = "#ffe9a8") {
    const it = this.tracers.get();
    const m = it.obj;
    m.visible = true;
    _v1.copy(to).sub(from);
    const len = _v1.length();
    if (len < 0.01) return;
    m.position.copy(from).addScaledVector(_v1, 0.5);
    m.quaternion.setFromUnitVectors(_v2.set(0, 0, 1), _v1.normalize());
    m.scale.set(1, 1, len);
    if (color) m.material.color.set(color);
    m.material.opacity = 0.9;
    it.life = 0.07;
    it.ttl = 0.07;
    it.onUpdate = (it2) => {
      it2.obj.material.opacity = Math.max(0, it2.life / it2.ttl) * 0.9;
    };
  }

  /* ------------------------------ 爆炸 ------------------------------ */
  explosion(pos, size = 1) {
    const it = this.booms.get();
    const g = it.obj;
    g.visible = true;
    g.position.copy(pos);
    g.userData.core.scale.setScalar(0.2);
    g.userData.core.material.opacity = 1;
    g.userData.core.material.color.set("#ffe9a0");
    g.userData.ring.scale.setScalar(0.3);
    g.userData.ring.material.opacity = 0.9;
    it.life = 0.55;
    it.ttl = 0.55;
    it.onUpdate = (it2, dt) => {
      const k = 1 - it2.life / it2.ttl;
      const core = it2.obj.userData.core;
      core.scale.setScalar(0.2 + k * 2.6 * size);
      core.material.opacity = Math.max(0, 1 - k * 1.6);
      if (k > 0.25) core.material.color.set("#ff8a3c");
      if (k > 0.5) core.material.color.set("#5c4638");
      const ring = it2.obj.userData.ring;
      ring.scale.setScalar(0.3 + k * 5.5 * size);
      ring.material.opacity = Math.max(0, 0.9 - k * 1.8);
    };
    // 烟团
    for (let i = 0; i < 5; i++) {
      const s = this.smokes.get();
      const m = s.obj;
      m.visible = true;
      m.position.copy(pos).add(_v1.set(
        (Math.random() - 0.5) * 2.4 * size,
        Math.random() * 1.6 * size,
        (Math.random() - 0.5) * 2.4 * size
      ));
      m.scale.setScalar(0.6 * size);
      m.material.opacity = 0.5;
      s.life = 1.4 + Math.random();
      s.ttl = s.life;
      s.onUpdate = (it3, dt2) => {
        it3.obj.position.y += dt2 * 1.1;
        it3.obj.scale.addScalar(dt2 * 1.4 * size);
        it3.obj.material.opacity = Math.max(0, (it3.life / it3.ttl) * 0.5);
      };
    }
  }

  /* ------------------------------ 血雾 + 血迹 ------------------------------ */
  blood(pos, dir, amount = 1) {
    const n = Math.min(9, 3 + Math.floor(amount * 4));
    for (let i = 0; i < n; i++) {
      const it = this.bloods.get();
      const m = it.obj;
      m.visible = true;
      m.position.copy(pos);
      m.scale.setScalar(0.6 + Math.random() * 0.9);
      m.material.opacity = 0.85;
      it.life = 0.3 + Math.random() * 0.2;
      it.ttl = it.life;
      it.vel = new THREE.Vector3(
        dir.x * 3 + (Math.random() - 0.5) * 3,
        1.5 + Math.random() * 2.5,
        dir.z * 3 + (Math.random() - 0.5) * 3
      );
      it.onUpdate = (it2, dt2) => {
        it2.vel.y -= 14 * dt2;
        it2.obj.position.addScaledVector(it2.vel, dt2);
        it2.obj.material.opacity = Math.max(0, (it2.life / it2.ttl) * 0.85);
      };
    }
    // 落地血迹
    if (Math.random() < 0.6) {
      const d = this.decals.get();
      const m = d.obj;
      m.visible = true;
      m.position.set(pos.x + (Math.random() - 0.5) * 0.8, 0.03, pos.z + (Math.random() - 0.5) * 0.8);
      m.rotation.z = Math.random() * 6.28;
      m.scale.setScalar(0.7 + Math.random() * 0.8);
      m.material.opacity = 0.85;
      d.life = 20;
      d.ttl = 20;
    }
  }

  /* ------------------------------ 弹着点 ------------------------------ */
  impact(pos, color) {
    const it = this.dusts.get();
    const m = it.obj;
    m.visible = true;
    m.position.copy(pos);
    m.scale.setScalar(0.7);
    if (color) m.material.color.set(color);
    m.material.opacity = 0.55;
    it.life = 0.3;
    it.ttl = 0.3;
    it.onUpdate = (it2, dt2) => {
      it2.obj.position.y += dt2 * 0.8;
      it2.obj.scale.addScalar(dt2 * 2.2);
      it2.obj.material.opacity = Math.max(0, (it2.life / it2.ttl) * 0.55);
    };
  }

  update(dt) {
    this.flashes.update(dt);
    this.tracers.update(dt);
    this.booms.update(dt);
    this.smokes.update(dt);
    this.bloods.update(dt);
    this.dusts.update(dt);
    this.decals.update(dt);
  }
}
