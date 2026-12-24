#!/usr/bin/env bash
# xiaomiev-cf · 忘记管理密码时的恢复脚本（无需旧密码，不经过公网登录接口）
#
# 用法：
#   CLOUDFLARE_API_TOKEN=xxx bash scripts/reset-password.sh <account_id> [新密码]
#
#   不传新密码：清除 D1 中的改密记录，恢复到部署时 Secret 的初始账号/密码
#               （用户名 ADMIN_USERNAME，默认 admin；密码 ADMIN_PASSWORD）
#   传新密码：  直接写入新密码摘要；需设置 AUTH_SECRET（会自动读取本地 .dev.vars）
#   可选：      ADMIN_USERNAME=<用户名> 指定要重置的管理用户名（默认 admin）
#
# 令牌与密码只走环境变量，不落盘、不进 git、不打印。
set -euo pipefail
cd "$(dirname "$0")/.."

: "${CLOUDFLARE_API_TOKEN:?请设置环境变量 CLOUDFLARE_API_TOKEN}"
ACCOUNT_ID="${1:-${CLOUDFLARE_ACCOUNT_ID:-}}"
: "${ACCOUNT_ID:?请传入 account_id 或设置 CLOUDFLARE_ACCOUNT_ID}"
NEW_PWD="${2:-}"
USER="${ADMIN_USERNAME:-admin}"

if [ -z "${AUTH_SECRET:-}" ] && [ -f .dev.vars ]; then
  AUTH_SECRET="$(python3 -c '
for line in open(".dev.vars"):
    if line.strip().startswith("AUTH_SECRET="):
        print(line.strip().split("=", 1)[1]); break
')"
fi
export AUTH_SECRET

python3 - "$ACCOUNT_ID" "$NEW_PWD" "$USER" << 'PY'
import os, sys, json, hashlib, datetime, urllib.request

account, new_pwd, user = sys.argv[1], sys.argv[2], sys.argv[3]
H = {'Authorization': 'Bearer ' + os.environ['CLOUDFLARE_API_TOKEN'], 'Content-Type': 'application/json'}

def api(method, path, body=None):
    last = None
    for _ in range(3):
        try:
            req = urllib.request.Request(
                'https://api.cloudflare.com/client/v4' + path,
                data=json.dumps(body).encode() if body is not None else None,
                headers=H, method=method,
            )
            with urllib.request.urlopen(req, timeout=45) as r:
                d = json.load(r)
            if not d.get('success'):
                raise RuntimeError('Cloudflare API 失败: ' + json.dumps(d.get('errors'), ensure_ascii=False))
            return d['result']
        except (TimeoutError, urllib.error.URLError) as e:
            last = e
    raise RuntimeError('Cloudflare API 连接超时，请重试: ' + str(last))

dbs = api('GET', f'/accounts/{account}/d1/database')
db = next((x['uuid'] for x in dbs if x['name'] == 'xiaomiev-cf-db'), None)
if not db:
    raise RuntimeError('未找到 D1 数据库 xiaomiev-cf-db，请先执行 scripts/deploy.sh')

ts = datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z')
if new_pwd:
    secret = os.environ.get('AUTH_SECRET', '')
    if not secret:
        raise RuntimeError('设置新密码需要 AUTH_SECRET 环境变量（或本地 .dev.vars）；不传新密码可直接恢复初始密码')
    digest = hashlib.sha256((secret + ':' + user + ':' + new_pwd).encode()).hexdigest()
    sql = ("INSERT INTO settings (key, value, updated_at) VALUES ('password_hash', ?, ?), ('admin_username', ?, ?) "
           "ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at")
    params = [digest, ts, user, ts]
    msg = f'已重置管理账号 {user} 的密码，请用新密码登录'
else:
    sql = "DELETE FROM settings WHERE key IN ('password_hash', 'admin_username')"
    params = []
    msg = '已清除改密记录，恢复部署时的初始账号与密码（ADMIN_USERNAME / ADMIN_PASSWORD）'

api('POST', f'/accounts/{account}/d1/database/{db}/query', {'sql': sql, 'params': params})
print(msg)
PY
