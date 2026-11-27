/**
 * 美术资源加载层
 * ------------------------------------------------------------------
 * 所有视觉资产都是绘制好的透明 PNG（或背景 JPG），本文件只负责：
 *   - 取资源 URL（单文件版走 window.__RFL_ART__ 内联 data URI）
 *   - 从图集切出单帧并缓存成 CanvasTexture
 *   - 取整张贴图并缓存
 * 不创建任何几何体，不参与玩法数值。
 */

import * as THREE from "three";
import { ASSET_METRICS } from "./asset_metrics.js";

const BASE = "assets/images/";
const DATA = (typeof window !== "undefined" && window.__RFL_ART__) || {};
const images = new Map();
const textures = new Map();
const cells = new Map();

/* 图集规格：帧数 -> 列数，行数向上取整；单元格尺寸由图集实际像素推导 */
const FRAME_COUNT = {
  idle: 8, walk: 8, sprint: 8, aim: 4, fire: 4, reload: 8, hit: 4,
  gear: 6, ragdoll: 4, down: 2, victory: 6, attack: 6, damaged: 8,
  rage: 8, destroy: 8
};
const FIXED = {
  "fx_muzzle_seq.png": [3, 6],
  "fx_explosion_seq.png": [4, 12],
  "fx_smoke_seq.png": [5, 10],
  "fx_impact_seq.png": [3, 6],
  "ui_loading.png": [24, 24],
  "ui_keycaps.png": [6, 12],
  "boss_apc.png": [4, 8], "boss_helicopter.png": [4, 8],
  "boss_tank.png": [4, 8], "boss_fortress.png": [4, 8]
};

/** 开火时间戳：动画层据此切到开火帧（不改玩法判定） */
export const FIRE = { at: -1e9 };

export function artUrl(name) {
  return Object.prototype.hasOwnProperty.call(DATA, name) ? DATA[name] : BASE + name;
}

export function getImage(name) {
  if (images.has(name)) return images.get(name);
  const im = new Image();
  im.decoding = "async";
  im.src = artUrl(name);
  images.set(name, im);
  return im;
}

function tune(t, srgb = true) {
  if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}

export function fullTexture(name, opts = {}) {
  const key = name + (opts.repeat ? "#r" : "") + (opts.srgb === false ? "#l" : "");
  if (textures.has(key)) return textures.get(key);
  const im = getImage(name);
  const t = new THREE.Texture(im);
  if (opts.repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(opts.repeat[0] || 1, opts.repeat[1] || 1);
  }
  tune(t, opts.srgb !== false);
  im.addEventListener("load", () => { t.needsUpdate = true; }, { once: true });
  textures.set(key, t);
  return t;
}

function spec(name) {
  if (FIXED[name]) {
    const [cols, frames] = FIXED[name];
    return { cols, frames, rows: Math.ceil(frames / cols) };
  }
  const m = /^char_[^_]+_(.+)\.png$/.exec(name);
  if (m) {
    const frames = FRAME_COUNT[m[1]] || 8;
    const cols = Math.min(4, frames);
    return { cols, frames, rows: Math.ceil(frames / cols) };
  }
  return { cols: 1, frames: 1, rows: 1 };
}

export function frameTexture(name, frame) {
  const s = spec(name);
  const i = ((frame % s.frames) + s.frames) % s.frames;
  const key = name + "#" + i;
  if (cells.has(key)) return cells.get(key);

  const im = getImage(name);
  const c = document.createElement("canvas");
  // 先用规格里的比例占位，图片加载后按真实像素重算
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext("2d");
  const t = new THREE.CanvasTexture(c);
  tune(t);
  const draw = () => {
    if (!im.naturalWidth) return;
    const cw = Math.floor(im.naturalWidth / s.cols);
    const ch = Math.floor(im.naturalHeight / s.rows);
    if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(im, (i % s.cols) * cw, Math.floor(i / s.cols) * ch, cw, ch, 0, 0, cw, ch);
    t.needsUpdate = true;
  };
  if (im.complete && im.naturalWidth) draw();
  else im.addEventListener("load", draw, { once: true });
  cells.set(key, t);
  return t;
}

export function sheetFrames(name) { return spec(name).frames; }

let _radialAlphaMap = null;
/**
 * 圆形径向 alpha 遮罩（特效专用兜底，补充红线 17）。
 * Sprite / MeshBasic 材质的 alphaMap 会把 diffuseColor.a 乘以这张图的 green 通道：
 * 任何带矩形底、脏边、水印的贴图，四角与四边都会被强制淡出，
 * 撞击放大时不会再出现「正方形虚影」。只给特效用，场景精灵需要完整矩形区域。
 */
export function radialAlphaMap() {
  if (_radialAlphaMap) return _radialAlphaMap;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.55, "#ffffff");
  g.addColorStop(0.86, "#8a8a8a");
  g.addColorStop(1, "#000000");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.minFilter = THREE.LinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  _radialAlphaMap = t;
  return t;
}

export function spriteMaterial(name, opts = {}) {
  return new THREE.SpriteMaterial({
    map: fullTexture(name),
    transparent: true,
    depthWrite: false,
    depthTest: opts.depthTest !== false,
    opacity: opts.opacity === undefined ? 1 : opts.opacity,
    color: opts.color || 0xffffff,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    sizeAttenuation: true,
    fog: false
  });
}

export function makeSprite(name, w, h, opts = {}) {
  const s = new THREE.Sprite(spriteMaterial(name, opts));
  s.scale.set(w, h, 1);
  return s;
}

/**
 * 内容底边落地的精灵（建筑 / 掩体 / 残骸通用，解决「图片带透明边距导致悬空」）：
 * 按内容包围盒高度归一到 contentH，内容底边中点 = 世界 y 0（地面）。
 * 返回 { sprite, contentW, k } —— contentW 为内容实际世界宽度。
 */
export function groundSprite(file, contentH) {
  const m = ASSET_METRICS[file] || { iw: 256, ih: 256, bx0: 0, by0: 0, bx1: 255, by1: 255 };
  const cw = m.bx1 - m.bx0 + 1, ch = m.by1 - m.by0 + 1;
  const k = contentH / ch;
  const s = makeSprite(file, m.iw * k, m.ih * k);
  s.position.y = k * (m.by1 + 0.5 - m.ih / 2);   // 内容底行世界 y = 0
  return { sprite: s, contentW: cw * k, k };
}
