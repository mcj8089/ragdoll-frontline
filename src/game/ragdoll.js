/**
 * Verlet 布娃娃物理
 * ------------------------------------------------------------------
 * 士兵死亡的瞬间，把身体的关节位置采样成质点系（14 个质点 + 距离约束），
 * 用 Verlet 积分模拟翻滚、落地、摩擦滑行；同时把每个关节组「拍平」挂到
 * 布娃娃容器上，由质点对（骨骼两端）直接驱动位置与朝向。
 *
 * 效果：被步枪击中 → 顺着弹道仰倒；被霰弹/爆炸命中 → 整个人飞出去翻滚。
 */

import * as THREE from "three";

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);

const GRAVITY = -21;
const DAMPING = 0.985;
const GROUND_Y = 0.05;

/* 骨骼映射：segName → { group, a, b, axis }  axis: +1 网格朝 +Y / -1 朝 -Y */
const BONES = [
  { seg: "torso", a: "hips", b: "neck", axis: 1 },
  { seg: "head", a: "neck", b: "head", axis: 1 },
  { seg: "armR", a: "shoulderR", b: "elbowR", axis: -1 },
  { seg: "foreR", a: "elbowR", b: "handR", axis: -1 },
  { seg: "armL", a: "shoulderL", b: "elbowL", axis: -1 },
  { seg: "foreL", a: "elbowL", b: "handL", axis: -1 },
  { seg: "legR", a: "hips", b: "kneeR", axis: -1 },
  { seg: "shinR", a: "kneeR", b: "footR", axis: -1 },
  { seg: "legL", a: "hips", b: "kneeL", axis: -1 },
  { seg: "shinL", a: "kneeL", b: "footL", axis: -1 }
];

const CONSTRAINTS = [
  ["hips", "chest"], ["chest", "neck"], ["neck", "head"],
  ["hips", "neck"], // 防脊柱对折
  ["chest", "shoulderR"], ["shoulderR", "elbowR"], ["elbowR", "handR"],
  ["chest", "shoulderL"], ["shoulderL", "elbowL"], ["elbowL", "handL"],
  ["shoulderR", "shoulderL"], // 肩宽撑住
  ["hips", "kneeR"], ["kneeR", "footR"],
  ["hips", "kneeL"], ["kneeL", "footL"],
  ["kneeR", "kneeL"] // 双腿不叠
];

class Particle {
  constructor(x, y, z) {
    this.pos = new THREE.Vector3(x, y, z);
    this.prev = this.pos.clone();
  }
}

export class Ragdoll {
  constructor(rig, impact) {
    const J = {}; // 关节世界坐标
    const w = (o) => o.getWorldPosition(new THREE.Vector3());
    const elbowR = rig.segments.armR.group.children.find((c) => c.type === "Group");
    const elbowL = rig.segments.armL.group.children.find((c) => c.type === "Group");
    const kneeR = rig.segments.legR.group.children.find((c) => c.type === "Group");
    const kneeL = rig.segments.legL.group.children.find((c) => c.type === "Group");

    J.hips = w(rig.hips);
    J.chest = J.hips.clone().addScaledVector(UP, 0.35);
    J.neck = w(rig.head);
    J.head = J.neck.clone().addScaledVector(UP, 0.2);
    J.shoulderR = w(rig.segments.armR.group);
    J.shoulderL = w(rig.segments.armL.group);
    J.elbowR = w(elbowR);
    J.elbowL = w(elbowL);
    J.handR = elbowR.localToWorld(new THREE.Vector3(0, -0.27, 0));
    J.handL = elbowL.localToWorld(new THREE.Vector3(0, -0.27, 0));
    J.kneeR = w(kneeR);
    J.kneeL = w(kneeL);
    J.footR = kneeR.localToWorld(new THREE.Vector3(0, -0.4, 0));
    J.footL = kneeL.localToWorld(new THREE.Vector3(0, -0.4, 0));

    // 质点
    this.parts = {};
    for (const k of Object.keys(J)) this.parts[k] = new Particle(J[k].x, J[k].y, J[k].z);

    // 约束（rest = 生成时距离）
    this.cons = CONSTRAINTS.map(([a, b]) => ({
      a, b, rest: J[a].distanceTo(J[b])
    }));

    // 关节组拍平：容器在原点（恒等变换），局部坐标 = 世界坐标
    this.container = new THREE.Group();
    this.container.updateMatrixWorld(true);
    const segs = {
      torso: rig.torso, head: rig.head,
      armR: rig.segments.armR.group, foreR: elbowR,
      armL: rig.segments.armL.group, foreL: elbowL,
      legR: rig.segments.legR.group, shinR: kneeR,
      legL: rig.segments.legL.group, shinL: kneeL
    };
    this.bones = [];
    for (const b of BONES) {
      const g = segs[b.seg];
      if (!g) continue;
      this.container.attach(g); // 保留世界变换
      this.bones.push({ group: g, a: b.a, b: b.b, axis: b.axis });
    }

    // 冲击力：命中方向打在躯干上，上肢体随机翻滚
    const dir = impact.dir || new THREE.Vector3(0, 0.4, 1);
    const force = impact.force || 6;
    for (const k of Object.keys(this.parts)) {
      const p = this.parts[k];
      const boost = (k === "chest" || k === "neck" || k === "head") ? 1.25 : 0.7;
      p.prev.copy(p.pos).addScaledVector(dir, -force * 0.016 * boost);
      p.prev.y += (Math.random() - 0.4) * force * 0.012 * boost;
      p.prev.x += (Math.random() - 0.5) * force * 0.01;
      p.prev.z += (Math.random() - 0.5) * force * 0.01;
    }

    this.age = 0;
    this.sinking = false;
  }

  update(dt) {
    this.age += dt;
    // 布娃娃存活 10s 后开始下沉回收
    if (this.age > 10 && !this.sinking) this.sinking = true;
    if (this.sinking) this.container.position.y -= dt * 0.9;

    const steps = 2;
    const h = Math.min(dt, 0.033) / steps;
    for (let s = 0; s < steps; s++) {
      // 积分
      for (const k of Object.keys(this.parts)) {
        const p = this.parts[k];
        const vx = (p.pos.x - p.prev.x) * DAMPING;
        const vy = (p.pos.y - p.prev.y) * DAMPING;
        const vz = (p.pos.z - p.prev.z) * DAMPING;
        p.prev.copy(p.pos);
        p.pos.x += vx;
        p.pos.y += vy + GRAVITY * h * h;
        p.pos.z += vz;
      }
      // 约束
      for (let it = 0; it < 3; it++) {
        for (const c of this.cons) {
          const pa = this.parts[c.a], pb = this.parts[c.b];
          _v1.subVectors(pb.pos, pa.pos);
          const d = _v1.length() || 0.0001;
          const diff = (d - c.rest) / d * 0.5;
          pa.pos.addScaledVector(_v1, diff);
          pb.pos.addScaledVector(_v1, -diff);
        }
        // 地面碰撞
        for (const k of Object.keys(this.parts)) {
          const p = this.parts[k];
          if (p.pos.y < GROUND_Y) {
            p.pos.y = GROUND_Y;
            // 摩擦：把水平速度压掉 60%
            p.prev.x += (p.pos.x - p.prev.x) * 0.6;
            p.prev.z += (p.pos.z - p.prev.z) * 0.6;
            p.prev.y = p.pos.y + (p.pos.y - p.prev.y) * 0.4; // 轻微反弹
          }
        }
      }
    }

    // 驱动骨骼
    for (const b of this.bones) {
      const pa = this.parts[b.a].pos, pb = this.parts[b.b].pos;
      _v1.subVectors(pb, pa);
      if (_v1.lengthSq() < 1e-6) continue;
      _v1.normalize();
      b.group.position.copy(pa);
      b.group.quaternion.setFromUnitVectors(b.axis > 0 ? UP : DOWN, _v1);
    }
  }

  dispose(scene) {
    scene.remove(this.container);
    this.container.traverse((m) => {
      if (m.isMesh) m.geometry && m.geometry.dispose && m.geometry.dispose();
    });
  }
}

export class RagdollManager {
  constructor(scene, max = 24) {
    this.scene = scene;
    this.max = max;
    this.list = [];
  }

  /** impact: { dir, force } */
  spawn(rig, impact) {
    const r = new Ragdoll(rig, impact);
    this.scene.add(r.container);
    this.list.push(r);
    // 超上限回收最早的
    while (this.list.length > this.max) {
      const old = this.list.shift();
      old.dispose(this.scene);
    }
    return r;
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const r = this.list[i];
      r.update(dt);
      // 下沉 2.5s 后彻底移除
      if (r.sinking && r.age > 13) {
        r.dispose(this.scene);
        this.list.splice(i, 1);
      }
    }
  }

  clear() {
    for (const r of this.list) r.dispose(this.scene);
    this.list.length = 0;
  }
}
