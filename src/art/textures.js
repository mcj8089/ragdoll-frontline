/**
 * 程序化贴图工厂（Canvas 生成，零外部资源）
 * ------------------------------------------------------------------
 * 写实感的来源之一：迷彩 / 柏油 / 沙地 / 混凝土 / 砖墙 / 金属划痕 / 沙袋布面。
 * 全部 256px、RepeatWrapping，game 内按 repeat 密度使用。
 */

import * as THREE from "three";

function makeCanvas(size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return c;
}

function finish(canvas, repeat = 1) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 4;
  return tex;
}

function rnd(a, b) {
  return a + Math.random() * (b - a);
}

/* ------------------------------ 迷彩 ------------------------------ */
export function camoTexture(base = "#5a6248", size = 256) {
  const c = makeCanvas(size);
  const g = c.getContext("2d");
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  // 基色的 3 档明暗变化
  const col = new THREE.Color(base);
  const tones = [
    col.clone().multiplyScalar(0.62),
    col.clone().multiplyScalar(1.28),
    col.clone().offsetHSL(0, 0.02, -0.09)
  ];
  // 不规则斑块
  for (let i = 0; i < 60; i++) {
    g.fillStyle = "#" + tones[i % 3].getHexString();
    const x = rnd(0, size), y = rnd(0, size), r = rnd(10, 34);
    g.beginPath();
    const pts = 7;
    for (let p = 0; p <= pts; p++) {
      const a = (p / pts) * Math.PI * 2;
      const rr = r * rnd(0.6, 1.3);
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (p === 0) g.moveTo(px, py); else g.lineTo(px, py);
    }
    g.closePath();
    g.fill();
  }
  // 细噪声
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.08)})`;
    g.fillRect(rnd(0, size), rnd(0, size), 2, 2);
  }
  return finish(c);
}

/* ------------------------------ 柏油路 ------------------------------ */
export function asphaltTexture(tint = "#55524c") {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  g.fillStyle = tint;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    const v = rnd(0, 1);
    g.fillStyle = v > 0.5 ? `rgba(255,255,255,${rnd(0.015, 0.05)})` : `rgba(0,0,0,${rnd(0.03, 0.1)})`;
    g.fillRect(rnd(0, s), rnd(0, s), rnd(1, 3), rnd(1, 3));
  }
  // 裂缝
  g.strokeStyle = "rgba(0,0,0,0.35)";
  for (let i = 0; i < 5; i++) {
    g.lineWidth = rnd(0.6, 1.6);
    g.beginPath();
    let x = rnd(0, s), y = rnd(0, s);
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      x += rnd(-26, 26); y += rnd(-26, 26);
      g.lineTo(x, y);
    }
    g.stroke();
  }
  return finish(c);
}

/* ------------------------------ 沙地 / 泥地 ------------------------------ */
export function sandTexture(tint = "#c2a878") {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  g.fillStyle = tint;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 3200; i++) {
    const v = Math.random();
    g.fillStyle = v > 0.5 ? `rgba(255,244,214,${rnd(0.03, 0.09)})` : `rgba(60,44,20,${rnd(0.02, 0.08)})`;
    g.fillRect(rnd(0, s), rnd(0, s), rnd(1, 3), rnd(1, 3));
  }
  // 车辙 / 波纹
  g.strokeStyle = "rgba(80,60,30,0.14)";
  g.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    g.beginPath();
    const y = rnd(0, s);
    g.moveTo(0, y);
    for (let x = 0; x <= s; x += 32) g.lineTo(x, y + Math.sin(x * 0.06 + i) * 6);
    g.stroke();
  }
  return finish(c);
}

/* ------------------------------ 混凝土 ------------------------------ */
export function concreteTexture(tint = "#9a948a") {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  g.fillStyle = tint;
  g.fillRect(0, 0, s, s);
  // 大块污渍
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd(0.02, 0.07)})`;
    g.beginPath();
    g.ellipse(rnd(0, s), rnd(0, s), rnd(12, 50), rnd(12, 50), rnd(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${rnd(0.02, 0.06)})` : `rgba(0,0,0,${rnd(0.02, 0.07)})`;
    g.fillRect(rnd(0, s), rnd(0, s), 2, 2);
  }
  // 模板缝
  g.strokeStyle = "rgba(0,0,0,0.2)";
  g.lineWidth = 1.4;
  g.strokeRect(8, 8, s - 16, s - 16);
  return finish(c);
}

/* ------------------------------ 砖墙 ------------------------------ */
export function brickTexture(tint = "#9a6a52") {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  const col = new THREE.Color(tint);
  g.fillStyle = "#6e6157";
  g.fillRect(0, 0, s, s);
  const bh = 22, bw = 54;
  for (let row = 0; row * bh < s; row++) {
    for (let cx = -1; cx * bw < s + bw; cx++) {
      const off = row % 2 ? bw / 2 : 0;
      const v = rnd(0.82, 1.18);
      const bc = col.clone().multiplyScalar(v);
      g.fillStyle = "#" + bc.getHexString();
      g.fillRect(cx * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd(0.03, 0.1)})`;
    g.fillRect(rnd(0, s), rnd(0, s), rnd(1, 4), rnd(1, 3));
  }
  return finish(c);
}

/* ------------------------------ 金属（载具涂装） ------------------------------ */
export function metalTexture(tint = "#5a6348") {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  g.fillStyle = tint;
  g.fillRect(0, 0, s, s);
  // 划痕
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(255,255,255,${rnd(0.02, 0.08)})`;
    g.lineWidth = rnd(0.5, 1.4);
    g.beginPath();
    const x = rnd(0, s), y = rnd(0, s);
    g.moveTo(x, y);
    g.lineTo(x + rnd(-40, 40), y + rnd(-8, 8));
    g.stroke();
  }
  // 锈斑
  for (let i = 0; i < 20; i++) {
    g.fillStyle = `rgba(122, 66, 28, ${rnd(0.06, 0.2)})`;
    g.beginPath();
    g.ellipse(rnd(0, s), rnd(0, s), rnd(3, 16), rnd(3, 16), 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 1200; i++) {
    g.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,0.03)` : `rgba(0,0,0,0.05)`;
    g.fillRect(rnd(0, s), rnd(0, s), 2, 2);
  }
  return finish(c);
}

/* ------------------------------ 烧毁涂装（战场残骸车） ------------------------------ */
export function burntTexture() {
  const s = 256, c = makeCanvas(s), g = c.getContext("2d");
  g.fillStyle = "#37342e";
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(0,0,0,${rnd(0.1, 0.3)})`;
    g.beginPath();
    g.ellipse(rnd(0, s), rnd(0, s), rnd(8, 40), rnd(8, 40), 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = `rgba(122, 66, 28, ${rnd(0.1, 0.28)})`;
    g.beginPath();
    g.ellipse(rnd(0, s), rnd(0, s), rnd(4, 20), rnd(4, 20), 0, 0, Math.PI * 2);
    g.fill();
  }
  return finish(c);
}

/* ------------------------------ 血迹贴花 ------------------------------ */
export function bloodTexture() {
  const s = 128, c = makeCanvas(s), g = c.getContext("2d");
  g.clearRect(0, 0, s, s);
  g.fillStyle = "rgba(96, 10, 10, 0.85)";
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.ellipse(s / 2 + rnd(-22, 22), s / 2 + rnd(-22, 22), rnd(6, 24), rnd(4, 18), rnd(0, 3), 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(96, 10, 10, ${rnd(0.4, 0.9)})`;
    g.beginPath();
    g.arc(rnd(10, s - 10), rnd(10, s - 10), rnd(1, 4), 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

/* ------------------------------ 天空渐变 ------------------------------ */
export function skyTexture(topColor, bottomColor) {
  const c = makeCanvas(4);
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 4);
  grad.addColorStop(0, topColor);
  grad.addColorStop(1, bottomColor);
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
