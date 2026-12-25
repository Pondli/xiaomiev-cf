// 增量同步引擎：按小米真实 ICCC 协议逐条原格式保存，自动补拉缺失历史
// 单次执行受 Workers Free 限制（10ms CPU / 50 子请求），靠游标分步推进
import { api, decodeVid } from './xiaomi.js';
import { saveRaw, saveRawBatch, exists, getState, setState, loadAuth, saveAuth, saveVehicle } from './store.js';
import { refreshAuth } from './xiaomi.js';
import { SYNC_BATCH } from './constants.js';

const CURSOR_KEY = 'sync_cursor';
const emptyCursor = () => ({
  phase: 'cars', vid: '', months: [], monthIdx: 0,
  chargeMonths: [], chargeIdx: 0, doneChargeMonths: [],
  activeDays: [], dayIdx: 0, pendingTrips: [],
  emptyDays: [],
  lastRun: null, lastOk: null, lastError: null, records: 0,
});

// 行程明细（trip/list、trip/detail、trip/track）小米服务端仅保留近 365 天，更早日期返回空
const TRIP_DETAIL_RETENTION_DAYS = 365;

async function validAuth(env, skipRefresh = false) {
  let auth = await loadAuth(env.DB, env.AUTH_SECRET);
  if (!auth) throw new Error('未绑定小米账号，请先在设置页扫码登录');
  if (!auth.mobileId || !auth.deviceId) {
    auth = {
      ...auth,
      deviceId: auth.deviceId || ('an_' + crypto.randomUUID().replace(/-/g, '')),
      mobileId: auth.mobileId || crypto.randomUUID(),
    };
    await saveAuth(env.DB, env.AUTH_SECRET, auth);
  }
  if (skipRefresh) return auth;
  // 优先静默续期；passToken 因其他端登录被顶掉时，保留现有 serviceToken 继续尝试
  try {
    auth = await refreshAuth(auth);
    await saveAuth(env.DB, env.AUTH_SECRET, auth);
  } catch { /* 业务接口若 401 会明确提示重新扫码 */ }
  // 每次同步周期开始时向 ICCC 注册固定设备会话，避免业务接口报 401/1003
  await api.loginDevice(auth);
  return auth;
}

function pad2(n) { return String(n).padStart(2, '0'); }

function expandTripMonths(list) {
  const out = [];
  for (const y of Array.isArray(list) ? list : []) {
    if (!y || !y.year) continue;
    for (const m of Array.isArray(y.months) ? y.months : []) {
      out.push(`${y.year}${pad2(m)}`);
    }
  }
  return [...new Set(out)].sort();
}

function expandChargeMonths(d) {
  if (!d?.beginYear || !d?.endYear) return [];
  const begin = Number(d.beginYear) * 12 + Number(d.beginMonth || 1);
  const end = Number(d.endYear) * 12 + Number(d.endMonth || 12);
  const out = [];
  for (let v = Math.min(begin, end); v <= Math.max(begin, end); v++) {
    const y = Math.floor((v - 1) / 12);
    const m = ((v - 1) % 12) + 1;
    out.push(`${y}${pad2(m)}`);
  }
  return out.reverse(); // 最新月份优先
}

// 北京时间的 YYYYMMDD（offsetDays 可为负），与服务端窗口按自然日对齐
function cstDay(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000 + 8 * 3600000);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}

function recentDays(count = 7) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(cstDay(-i));
  return out;
}

// 补齐末个月报日期之后至今天的全部自然日，避免月初至 7 天前出现同步盲区
function daysAfter(lastYmd, maxDays = 62) {
  if (!/^\d{8}$/.test(String(lastYmd || ''))) return [];
  const today = cstDay(0);
  if (lastYmd >= today) return [];
  const startMs = Date.UTC(+lastYmd.slice(0, 4), +lastYmd.slice(4, 6) - 1, +lastYmd.slice(6, 8)) + 86400000;
  const endMs = Date.UTC(+today.slice(0, 4), +today.slice(4, 6) - 1, +today.slice(6, 8));
  const out = [];
  for (let t = endMs; t >= startMs && out.length < maxDays; t -= 86400000) {
    const d = new Date(t);
    out.push(`${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`);
  }
  return out;
}

function prevMonthOf(ym) {
  const y = Number(ym.slice(0, 4)), m = Number(ym.slice(4, 6));
  return m === 1 ? `${y - 1}12` : `${y}${pad2(m - 1)}`;
}

// 从月度统计的每日里程中筛出活跃日，精准补拉行程明细
function activeDaysFromStats(monthRows) {
  const out = [];
  for (const row of monthRows) {
    const list = row?.dayStats?.dayMileages || [];
    for (const d of list) {
      if (Number(d?.mileage || 0) > 0 && /^\d{8}$/.test(String(d.date))) out.push(String(d.date));
    }
  }
  return out;
}

export async function syncStep(env, skipRefresh = false) {
  const db = env.DB;
  const cur = await getState(db, CURSOR_KEY, emptyCursor());
  let steps = 0;
  const budget = () => steps < SYNC_BATCH;
  const commit = async (phase) => {
    const now = new Date().toISOString();
    cur.phase = phase;
    cur.lastError = null;
    cur.lastOk = now; // 最近一次成功同步时间（失败不覆盖）
    cur.lastRun = now;
    await setState(db, CURSOR_KEY, cur);
    return cur;
  };

  try {
    const auth = await validAuth(env, skipRefresh);
    steps++;

    // 阶段 1：车辆列表（vid 由 encodeVin 解码）
    if (cur.phase === 'cars') {
      const resp = await api.getCarList(auth);
      const cars = [...(resp?.data?.ownCarList || []), ...(resp?.data?.authorizedCarList || [])];
      await saveRawBatch(db, 'getUserCarListV3', cars);
      const vids = [];
      for (const c of cars) {
        const vid = await saveVehicle(db, c);
        if (vid) vids.push(vid);
      }
      if (!vids.length) throw new Error('账号下未找到车辆');
      cur.vid = vids[0];
      steps += 2;
      return await commit('months');
    }

    const vid = cur.vid;

    // 阶段 2：有数据的月份目录
    if (cur.phase === 'months') {
      const resp = await api.getTripMonths(auth, vid);
      await saveRaw(db, 'queryTripMonths', resp.data || resp, vid);
      cur.months = expandTripMonths(resp?.data?.list);
      cur.monthIdx = 0;
      steps += 2;
      return await commit('month_stats');
    }

    // 阶段 3：逐月补拉月度统计（每日里程、能耗、智驾）
    if (cur.phase === 'month_stats') {
      while (budget() && cur.monthIdx < cur.months.length) {
        const month = cur.months[cur.monthIdx++];
        if (!(await exists(db, 'queryMonthStats', month))) {
          const resp = await api.getMonthStats(auth, vid, month);
          if (resp?.data) {
            await saveRaw(db, 'queryMonthStats', { month, ...resp.data }, vid);
            cur.records++;
          }
          steps++;
        }
      }
      if (cur.monthIdx >= cur.months.length) {
        const rows = await db.prepare("SELECT raw_json FROM raw_records WHERE source='queryMonthStats'").all();
        const active = activeDaysFromStats((rows.results || []).map(r => JSON.parse(r.raw_json)));
        const lastStatDay = active.length ? [...active].sort().pop() : '';
        cur.activeDays = [...new Set([...active, ...daysAfter(lastStatDay), ...recentDays(7)])].sort().reverse();
        cur.dayIdx = 0;
      }
      return await commit(cur.monthIdx < cur.months.length ? 'month_stats' : 'data_page');
    }

    // 阶段 4：总览统计 + 停车位
    if (cur.phase === 'data_page') {
      const resp = await api.getDataPage(auth, vid);
      if (resp?.data) await saveRaw(db, 'trip/dataPage', resp.data, vid);
      steps++;
      try {
        const spot = await api.getParkingSpot(auth, vid);
        if (spot?.data) await saveRaw(db, 'parking-spot', spot.data, vid);
        steps++;
      } catch { /* 停车位非核心，忽略 */ }
      return await commit('charge_months');
    }

    // 阶段 5：充电月份范围
    if (cur.phase === 'charge_months') {
      const resp = await api.getChargeMonths(auth, vid);
      if (resp?.data) await saveRaw(db, 'queryChargeMonths', resp.data, vid);
      cur.chargeMonths = expandChargeMonths(resp?.data);
      cur.chargeIdx = 0;
      cur.doneChargeMonths = [];
      steps += 2;
      return await commit('charges');
    }

    // 阶段 6：逐月补拉充电记录（当月与上月每次增量刷新，其余月份按主键跳过）
    if (cur.phase === 'charges') {
      const curMonth = cstDay(0).slice(0, 6);
      const prevMonth = prevMonthOf(curMonth);
      while (budget() && cur.chargeIdx < cur.chargeMonths.length) {
        const month = cur.chargeMonths[cur.chargeIdx++];
        const isRecentMonth = month === curMonth || month === prevMonth;
        if (cur.doneChargeMonths.includes(month)) continue;
        if (!isRecentMonth && (await exists(db, 'charge/month', month))) continue;
        const resp = await api.getChargeList(auth, vid, month, 1);
        for (const m of Array.isArray(resp?.data) ? resp.data : []) {
          if (!m?.month) continue;
          await saveRaw(db, 'charge/month', m, vid);
          cur.doneChargeMonths.push(m.month);
          if (Array.isArray(m.list)) {
            await saveRawBatch(db, 'charge/record', m.list, vid);
            cur.records += m.list.length;
          }
        }
        steps++;
      }
      return await commit(cur.chargeIdx < cur.chargeMonths.length ? 'charges' : 'status');
    }

    // 阶段 7：实时车况快照
    if (cur.phase === 'status') {
      const resp = await api.getRefreshResults(auth, vid);
      if (resp?.data) await saveRaw(db, 'refreshResults', resp.data, vid);
      steps++;
      return await commit('trip_days');
    }

    // 阶段 8：按月度统计中的活跃日逐日补拉行程列表（最新日期优先，超 365 天保留期直接跳过）
    if (!Array.isArray(cur.activeDays)) cur.activeDays = recentDays(7);
    if (!Array.isArray(cur.emptyDays)) cur.emptyDays = [];
    if (!Array.isArray(cur.pendingTrips)) cur.pendingTrips = [];
    if (cur.phase === 'trip_days') {
      // 兼容旧游标：若已保存的 activeDays 为升序，反转为最新优先并从头扫描（已入库日期会自动跳过）
      if (cur.activeDays.length > 1 && cur.activeDays[0] < cur.activeDays[cur.activeDays.length - 1]) {
        cur.activeDays = [...cur.activeDays].sort().reverse();
        cur.dayIdx = 0;
      }
      const cutoff = cstDay(-TRIP_DETAIL_RETENTION_DAYS);
      const freshFloor = cstDay(-2); // 近 3 天强制重拉，避免当日/跨午夜新增行程被跳过
      while (budget() && cur.dayIdx < cur.activeDays.length) {
        const day = cur.activeDays[cur.dayIdx++];
        // 小米服务端仅保留近 365 天行程明细，更早日期直接跳过不浪费请求配额
        if (day < cutoff) continue;
        const isFreshDay = day >= freshFloor;
        if (isFreshDay || !(await exists(db, 'trip/list', day))) {
          const resp = await api.getTripList(auth, vid, day, 1);
          const list = Array.isArray(resp?.data) ? resp.data : [];
          for (const d of list) {
            await saveRaw(db, 'trip/list', d, vid);
            for (const t of d?.carTripList || []) {
              if (!t?.tripId) continue;
              const tid = String(t.tripId);
              if (isFreshDay && (await exists(db, 'trip/detail', tid)) && (await exists(db, 'trip/track', tid))) continue;
              cur.pendingTrips.push(tid);
            }
          }
          steps++;
          // 拉到一批待查行程后优先切入 details，让最新行程详情与轨迹尽快入库展示
          if (cur.pendingTrips.length >= 4) break;
        }
      }
      cur.pendingTrips = [...new Set(cur.pendingTrips || [])];
      if (cur.pendingTrips.length) return await commit('details');
      return await commit(cur.dayIdx < cur.activeDays.length ? 'trip_days' : 'done');
    }

    // 阶段 9：逐条补拉缺失的行程详情与轨迹
    if (cur.phase === 'details') {
      while (budget() && cur.pendingTrips.length) {
        const tripId = cur.pendingTrips.shift();
        if (!(await exists(db, 'trip/detail', tripId))) {
          const d = await api.getTripDetail(auth, tripId, vid);
          if (d?.data) await saveRaw(db, 'trip/detail', { tripId, ...d.data }, vid);
          steps++;
        }
        if (!(await exists(db, 'trip/track', tripId))) {
          const t = await api.getTripTrack(auth, tripId, vid);
          if (t?.data) await saveRaw(db, 'trip/track', { tripId, ...t.data }, vid);
          steps++;
        }
      }
      if (cur.pendingTrips.length) return await commit('details');
      return await commit(cur.dayIdx < cur.activeDays.length ? 'trip_days' : 'done');
    }

    // 完成态：下次触发时重回 cars，靠主键去重做增量检查
    const now = new Date().toISOString();
    cur.lastRun = now;
    cur.lastOk = now;
    cur.lastError = null;
    cur.activeDays = [];
    cur.dayIdx = 0;
    cur.phase = 'cars';
    await setState(db, CURSOR_KEY, cur);
    return cur;
  } catch (e) {
    cur.lastError = String(e.message || e);
    cur.lastRun = new Date().toISOString();
    await setState(db, CURSOR_KEY, cur);
    throw e;
  }
}
