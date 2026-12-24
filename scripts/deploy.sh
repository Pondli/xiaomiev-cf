#!/usr/bin/env bash
# xiaomiev-cf · Cloudflare Workers 免费档部署脚本
# 用法：CLOUDFLARE_API_TOKEN=xxx ADMIN_PASSWORD=xxx AUTH_SECRET=xxx bash scripts/deploy.sh <account_id>
# 令牌与密码仅通过环境变量传入，绝不写入任何文件、git 或日志。
set -euo pipefail
cd "$(dirname "$0")/.."

: "${CLOUDFLARE_API_TOKEN:?请设置环境变量 CLOUDFLARE_API_TOKEN}"
: "${ADMIN_PASSWORD:?请设置环境变量 ADMIN_PASSWORD}"
: "${AUTH_SECRET:?请设置环境变量 AUTH_SECRET（openssl rand -hex 32）}"
ACCOUNT_ID="${1:-${CLOUDFLARE_ACCOUNT_ID:-}}"
: "${ACCOUNT_ID:?请传入 account_id 或设置 CLOUDFLARE_ACCOUNT_ID}"

[ -d /root/.nvm/versions/node/v22.22.3/bin ] && export PATH="/root/.nvm/versions/node/v22.22.3/bin:$PATH"
export npm_config_registry="https://registry.npmjs.org"
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID="$ACCOUNT_ID"
WR="npx --yes wrangler@latest"

# 1) 创建 / 获取 D1（免费档 5GB，逐条原格式数据全部存 D1，无需 R2）
DB_ID=$($WR d1 list --json | python3 -c 'import sys,json;d=json.load(sys.stdin);print(next((x["uuid"] for x in d if x["name"]=="xiaomiev-cf-db"),""))')
if [ -z "$DB_ID" ]; then
  DB_ID=$($WR d1 create xiaomiev-cf-db | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}')
fi
echo "D1: xiaomiev-cf-db ($DB_ID)"

# 2) 临时注入 database_id（使用普通文件名，且已由 .gitignore 排除）
cp wrangler.toml wrangler.local.toml
python3 - "$DB_ID" << 'PY'
import sys
p = 'wrangler.local.toml'
s = open(p).read().replace('REPLACE_WITH_YOUR_D1_ID', sys.argv[1])
open(p, 'w').write(s)
PY
trap 'rm -f wrangler.local.toml' EXIT

# 3) 执行 D1 建表（幂等，IF NOT EXISTS）
$WR d1 execute xiaomiev-cf-db --remote --file=schema/001_init.sql --config wrangler.local.toml

# 4) 写入 Secrets（从环境变量经 stdin 传入，不落盘）
printf '%s' "$ADMIN_PASSWORD" | $WR secret put ADMIN_PASSWORD --config wrangler.local.toml
printf '%s' "$AUTH_SECRET" | $WR secret put AUTH_SECRET --config wrangler.local.toml
printf '%s' "${ADMIN_USERNAME:-admin}" | $WR secret put ADMIN_USERNAME --config wrangler.local.toml
# 高德地图 Key 可选：不传则前端使用免 Key 高德瓦片；传入则可用高德官方 JS API
if [ -n "${AMAP_KEY:-}" ]; then
  printf '%s' "$AMAP_KEY" | $WR secret put AMAP_KEY --config wrangler.local.toml
  printf '%s' "${AMAP_SECURITY_CODE:-}" | $WR secret put AMAP_SECURITY_CODE --config wrangler.local.toml
fi

# 5) 部署（含 Static Assets 与 Cron）
$WR deploy --config wrangler.local.toml

SUB=$(curl -s --max-time 15 -H "Authorization: Bearer $CLOUDFLARE_API_TOKEN" \
  "https://api.cloudflare.com/client/v4/accounts/$ACCOUNT_ID/workers/subdomain" \
  | python3 -c 'import sys,json;print(json.load(sys.stdin).get("result",{}).get("subdomain",""))')
echo "部署完成：${SUB:+https://xiaomiev-cf.$SUB.workers.dev}"
echo "自定义域名：可在 Cloudflare 控制台 Workers & Pages → 该 Worker → Settings → Domains & Routes 绑定"
echo "忘记管理密码：CLOUDFLARE_API_TOKEN=... bash scripts/reset-password.sh $ACCOUNT_ID"
