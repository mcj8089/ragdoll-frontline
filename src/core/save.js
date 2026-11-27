/**
 * 存档（军需点 / 进度 / 升级 / 装备 / 名字）
 * ------------------------------------------------------------------
 * 全部存 localStorage，并交给公共 SDK 的 shield 做校验和 + 数值上限守护。
 * 没有 SDK（文件缺失）时自动降级为纯 localStorage，不崩。
 */

const KEY = "ragdollfrontline.save.v1";

const DEFAULT_STATE = {
  v: 1,
  coins: 0,
  bestLevel: 1, // 已解锁到第几关
  lastLevel: 1,
  totalKills: 0,
  totalScore: 0,
  upgrades: { damage: 0, fireRate: 0, armor: 0, health: 0 },
  weapons: ["rifle"],
  gear: [], // 已购战术装备 id
  sound: true,
  name: "",
  seenHowto: false
};

const WEAPON_IDS = ["rifle", "shotgun", "minigun", "launcher", "flamer"];
const GEAR_IDS = ["stim", "turret", "mine", "rage"];

function clampInt(v, min, max, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export class SaveStore {
  constructor(config) {
    this.config = config || {};
    this.state = this._clone(DEFAULT_STATE);
    this.sdk = null;
  }

  _clone(o) {
    return JSON.parse(JSON.stringify(o));
  }

  bindSDK(sdk) {
    this.sdk = sdk || null;
  }

  load() {
    let raw = null;
    try {
      raw = localStorage.getItem(KEY);
    } catch (e) {
      raw = null;
    }
    let data = null;
    if (raw) {
      try {
        data = JSON.parse(raw);
      } catch (e) {
        data = null;
      }
    }
    if (data && typeof data === "object") {
      const s = this.state;
      s.coins = clampInt(data.coins, 0, 1e9, 0);
      s.bestLevel = clampInt(data.bestLevel, 1, 16, 1);
      s.lastLevel = clampInt(data.lastLevel, 1, 16, 1);
      s.totalKills = clampInt(data.totalKills, 0, 1e7, 0);
      s.totalScore = clampInt(data.totalScore, 0, 1e9, 0);
      s.sound = data.sound !== false;
      s.seenHowto = !!data.seenHowto;
      s.name = typeof data.name === "string" ? data.name.slice(0, 18) : "";
      if (data.upgrades && typeof data.upgrades === "object") {
        s.upgrades.damage = clampInt(data.upgrades.damage, 0, 5, 0);
        s.upgrades.fireRate = clampInt(data.upgrades.fireRate, 0, 5, 0);
        s.upgrades.armor = clampInt(data.upgrades.armor, 0, 4, 0);
        s.upgrades.health = clampInt(data.upgrades.health, 0, 3, 0);
      }
      if (Array.isArray(data.weapons)) {
        s.weapons = ["rifle"].concat(
          data.weapons.filter((w) => WEAPON_IDS.includes(w) && w !== "rifle")
        );
      }
      if (Array.isArray(data.gear)) {
        s.gear = data.gear.filter((g) => GEAR_IDS.includes(g));
      }
      // SDK 存档校验（被改过会触发 tamper 埋点）
      if (this.sdk && this.sdk.shield) {
        try {
          this.sdk.shield.verify(data, KEY);
        } catch (e) {
          /* ignore */
        }
      }
    }
    return this.state;
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.state));
      if (this.sdk && this.sdk.shield) this.sdk.shield.save(this.state, KEY);
    } catch (e) {
      /* 隐私模式 / file:// 下可能失败，忽略 */
    }
    return this.state;
  }

  reset() {
    this.state = this._clone(DEFAULT_STATE);
    this.save();
    return this.state;
  }

  /** 加军需点（返回新余额） */
  addCoins(n) {
    this.state.coins = Math.max(0, Math.min(1e9, this.state.coins + (n | 0)));
    return this.state.coins;
  }

  spend(n) {
    n = n | 0;
    if (this.state.coins < n) return false;
    this.state.coins -= n;
    return true;
  }

  unlockLevel(level) {
    if (level > this.state.bestLevel) {
      this.state.bestLevel = Math.min(16, level);
      this.save();
      return true;
    }
    return false;
  }

  unlockWeapon(id) {
    if (!this.state.weapons.includes(id)) {
      this.state.weapons.push(id);
      this.save();
    }
  }

  unlockGear(id) {
    if (!this.state.gear.includes(id)) {
      this.state.gear.push(id);
      this.save();
    }
  }
}

export { WEAPON_IDS, GEAR_IDS };
export default SaveStore;
