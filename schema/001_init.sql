-- xiaomiev-cf · D1 初始化
-- 设计原则：小米接口返回的每个对象按原格式逐条保存（raw_json 不裁剪字段）

-- 1) 原始记录表（核心）
CREATE TABLE IF NOT EXISTS raw_records (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source      TEXT NOT NULL,        -- 接口来源：trip/list, trip/detail, trip/track, getUserCarListV2, queryMonthStats ...
  biz_key     TEXT NOT NULL,        -- 小米原始主键（tripId / vid / vid:month 等）
  vid         TEXT,                 -- 车辆 vid
  occurred_on TEXT,                 -- 业务日期 YYYY-MM-DD（便于增量与补拉）
  raw_json    TEXT NOT NULL,        -- 该条对象的完整原始 JSON，逐字段保留
  r2_key      TEXT,                 -- 超大响应的 R2 归档键（可选）
  first_seen  TEXT NOT NULL,
  updated_at  TEXT NOT NULL,
  UNIQUE(source, biz_key)
);
CREATE INDEX IF NOT EXISTS idx_raw_source ON raw_records(source);
CREATE INDEX IF NOT EXISTS idx_raw_vid ON raw_records(vid);
CREATE INDEX IF NOT EXISTS idx_raw_date ON raw_records(occurred_on);

-- 2) 同步游标与状态（key-value）
CREATE TABLE IF NOT EXISTS sync_state (
  key        TEXT PRIMARY KEY,
  value      TEXT,
  updated_at TEXT NOT NULL
);

-- 3) 加密后的小米凭据（AES-GCM 密文，密钥来自 Worker Secret，绝不入库）
CREATE TABLE IF NOT EXISTS auth_state (
  id         INTEGER PRIMARY KEY CHECK (id = 1),
  cipher     TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 4) 车辆快照（前端快速展示；原始响应仍在 raw_records）
CREATE TABLE IF NOT EXISTS vehicles (
  vid        TEXT PRIMARY KEY,
  car_model  TEXT,
  car_plate  TEXT,
  vin        TEXT,
  raw_json   TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- 5) 应用设置：改密后的密码摘要（SHA-256(AUTH_SECRET + ':' + 新密码)），明文密码永不入库
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
