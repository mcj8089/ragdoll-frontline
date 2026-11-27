// 自动生成：tools/gen_frames_manifest.py（勿手改；要改常量请改该脚本）
// 逐帧动画清单：角色 -> 动作 -> 帧文件数组（按序播放）
export const FRAMES_MANIFEST = {
  "player_rifle": {
    "death": [
      "death_03.png",
      "death_04.png"
    ],
    "hit": [
      "hit_01.png",
      "hit_02.png",
      "hit_03.png"
    ],
    "idle": [
      "idle_01.png",
      "idle_02.png",
      "idle_03.png",
      "idle_04.png"
    ],
    "reload": [
      "reload_01.png",
      "reload_02.png",
      "reload_03.png",
      "reload_04.png"
    ],
    "run": [
      "run_01.png",
      "run_02.png",
      "run_03.png",
      "run_04.png",
      "run_05.png",
      "run_06.png",
      "run_07.png",
      "run_08.png"
    ],
    "shoot": [
      "shoot_01.png",
      "shoot_02.png",
      "shoot_03.png",
      "shoot_04.png",
      "shoot_05.png",
      "shoot_06.png"
    ]
  },
  "player_shotgun": {
    "death": [
      "death_03.png",
      "death_04.png",
      "death_05.png",
      "death_06.png"
    ],
    "hit": [
      "hit_01.png",
      "hit_02.png",
      "hit_03.png"
    ],
    "idle": [
      "idle_01.png",
      "idle_02.png",
      "idle_03.png",
      "idle_04.png"
    ],
    "reload": [
      "reload_01.png",
      "reload_02.png",
      "reload_03.png",
      "reload_04.png"
    ],
    "run": [
      "run_01.png",
      "run_02.png",
      "run_03.png",
      "run_04.png",
      "run_05.png",
      "run_06.png",
      "run_07.png",
      "run_08.png"
    ],
    "shoot": [
      "shoot_01.png",
      "shoot_02.png",
      "shoot_03.png",
      "shoot_04.png",
      "shoot_05.png",
      "shoot_06.png"
    ]
  }
};

// 未制作立绘的目录 -> 已有素材目录（含资源路径，防 404）
export const FRAME_ALIASES = {
  "rifleman": "player_rifle",
  "rusher": "player_rifle",
  "heavy": "player_rifle",
  "grenadier": "player_rifle",
  "player_minigun": "player_rifle",
  "player_launcher": "player_rifle",
  "player_flamer": "player_rifle"
};

// 各套素材的脚底行 / 站立头顶行（画布 512x640，从顶部数）
export const FRAME_PROFILES = {
  "player_rifle": {
    "footY": 600,
    "contentTop": 146
  },
  "player_shotgun": {
    "footY": 633,
    "contentTop": 3
  }
};
export const DEFAULT_FRAME_PROFILE = {"footY": 600, "contentTop": 146};
export const FALLBACK_FRAME_WHO = "player_rifle";
