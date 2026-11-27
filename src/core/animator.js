/* ================================================================
 * animator.js —— 逐帧动画播放器（无骨骼、无插值补间）
 *
 * 职责（按逐帧开发约定）：
 *  - 管理动作帧数组表 { idle, run, shoot, reload, hit, death, ... }
 *  - 基础循环（idle/run）按 fps 连续循环播放
 *  - 触发式动作（shoot/reload/hit/melee/throw/death）触发后完整播放
 *    整条帧序列，播放结束自动切回基础循环；death 播完定格最后一帧
 *  - 动作切换输出"切换"信号，由渲染层做短过渡淡入淡出（非骨骼混合）
 * ================================================================ */

/** 全部动画参数集中于此（可配置项不散落在业务代码） */
export const ANIM_CONFIG = {
  fps: {
    idle: 6,     // 待机呼吸循环
    run: 12,     // 跑步循环
    shoot: 14,   // 射击序列（预备瞄准→开火冲击→回弹复位）
    reload: 8,   // 换弹
    hit: 12,     // 受击
    death: 10,   // 死亡倒地
    melee: 12,   // 近战挥砍
    throw: 10,   // 投掷
  },
  transition: 0.12,  // 动作切换淡入淡出时长（秒），符合 0.08~0.15 短过渡
  runSpeedThreshold: 0.12, // speedNorm 高于此值判定为跑
  // 跑步帧率跟随实际移动速度：慢走不滑步，冲刺不拖帧。
  // 固定 12fps + 匀速位移 = 脚在地面上打滑，看起来像「整张图被拖着平移」。
  runFpsMin: 7,
  runFpsMax: 18,
};

/** 触发式动作（oneshot） */
const ONESHOT = new Set(["shoot", "reload", "hit", "death", "melee", "throw"]);
/** 触发优先级：高级别打断低级别；death 一旦播放不可打断 */
const PRIORITY = { death: 5, shoot: 4, melee: 4, throw: 4, reload: 2, hit: 1 };

export function createFrameAnimator(frames) {
  const cfg = ANIM_CONFIG;
  const anim = {
    dead: false,
    /** 当前显示帧纹理；switched=true 表示本帧纹理与上一帧不同（跨动作切换） */
    texture: null,
    switched: false,
    /** 基础循环连续相位 0~1（供渲染层做起伏 / 脚步扬尘，不是插值补间） */
    phase: 0,
    /** 每半个跑步循环触发一次，签名 (stepIndex, speedNorm) */
    onStep: null,
    _frames: frames,
    _base: "idle",
    _baseT: 0,
    _overlay: null,
    _overlayT: 0,
    _hold: false,
    _lastStep: -1,
  };

  function pick(action) {
    const arr = anim._frames[action];
    if (arr && arr.length) return arr;
    // 缺动作帧 → 回退 idle（逐帧清单缺失时的兜底）
    return anim._frames.idle || null;
  }

  function setTexture(t) {
    anim.switched = t !== anim.texture;
    anim.texture = t;
  }

  /* ---------- 触发一次动作（oneshot） ---------- */
  anim.play = function (action) {
    if (!ONESHOT.has(action)) return false;
    if (anim.dead && action !== "death") return false;
    if (anim._overlay === "death") return false; // 死亡定格不可打断
    // 同级别运行中：重新从头播放（如连续射击）
    const p = PRIORITY[action] || 0;
    const cur = anim._overlay ? (PRIORITY[anim._overlay] || 0) : -1;
    if (cur > p) return false; // 低优先不抢占
    anim._overlay = action;
    anim._overlayT = 0;
    anim._hold = action === "death";
    if (action === "death") anim.dead = true;
    return true;
  };

  /* ---------- 每帧推进 ---------- */
  anim.update = function (dt, speedNorm = 0) {
    anim.switched = false;
    // 1) 触发式动作优先
    if (anim._overlay) {
      const arr = pick(anim._overlay);
      if (arr) {
        anim._overlayT += dt;
        const fps = cfg.fps[anim._overlay] || 10;
        let idx = Math.floor(anim._overlayT * fps);
        if (idx >= arr.length) {
          if (anim._hold) {
            idx = arr.length - 1; // 死亡定格
          } else {
            anim._overlay = null; // 播完切回基础循环
            idx = -1;
          }
        }
        if (idx >= 0) {
          setTexture(arr[idx]);
          return;
        }
      } else {
        anim._overlay = null;
      }
    }
    // 2) 基础循环（idle / run 由移动速度驱动，禁止硬切 —— 渲染层做淡入淡出）
    anim._base = speedNorm > cfg.runSpeedThreshold ? "run" : "idle";
    const arr = pick(anim._base);
    if (!arr) return;
    anim._baseT += dt;
    const running = anim._base === "run";
    const fps = running
      ? cfg.runFpsMin + (cfg.runFpsMax - cfg.runFpsMin) * Math.min(1, Math.max(0, speedNorm))
      : (cfg.fps[anim._base] || 8);
    const cycles = anim._baseT * fps / arr.length;  // 已播完整循环数
    anim.phase = cycles % 1;
    const idx = Math.floor(anim._baseT * fps) % arr.length;
    setTexture(arr[idx]);
    // 8 帧循环 = 左右脚各一步；每半个循环报一次落脚步点
    if (running) {
      const step = Math.floor(cycles * 2);
      if (step !== anim._lastStep) {
        anim._lastStep = step;
        if (anim.onStep) anim.onStep(step, Math.min(1, Math.max(0, speedNorm)));
      }
    } else {
      anim._lastStep = -1;
    }
  };

  /** 当前是否在播触发式动作（供外部查询，如枪口特效时机） */
  anim.isOverlay = function (action) {
    return anim._overlay === action;
  };

  /** 当前是否处于跑步基础循环（供渲染层做起伏 / 扬尘） */
  anim.isRunning = function () {
    return !anim._overlay && anim._base === "run";
  };

  return anim;
}
