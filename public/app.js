// xiaomiev-cf 前端（独立实现，数据来自 /api/views 与 /api/records）
import { createMap } from './map.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v, d = 1) => v == null || v === '' ? '—' : Number(v).toFixed(d);
const pad2 = n => String(n).padStart(2, '0');
// 页面时间一律按北京时间（Asia/Shanghai）展示，与浏览器所在时区无关
const TZ = 'Asia/Shanghai';
const TZ_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ, hourCycle: 'h23',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const cst = t => {
  const o = {};
  for (const p of TZ_FMT.formatToParts(new Date(t))) if (p.type !== 'literal') o[p.type] = p.value;
  return o;
};
// 小米时间字段有两种形态：trip/list 为毫秒时间戳，trip/detail 为 "YYYY-MM-DD HH:mm:ss" 字符串（北京时间）
function parseTime(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  const s = String(v).trim();
  if (/^\d{10,}$/.test(s)) return Number(s);
  // 带时区的 ISO 串（如 2026-12-24T12:17:05.085Z）按绝对时刻解析
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) {
    const t = Date.parse(s.replace(' ', 'T'));
    if (!Number.isNaN(t)) return t;
  }
  // 不带时区的本地时间串按北京时间（UTC+8）解析
  const m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) - 8 * 3600000;
  const t = Date.parse(s.replace(' ', 'T'));
  return Number.isNaN(t) ? null : t;
}
const dt = v => { const t = parseTime(v); if (t == null) return '—'; const p = cst(t); return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}:${p.second}`; };
const dayKeyOf = v => {
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  const t = parseTime(v);
  if (t == null) return '';
  const p = cst(t);
  return `${p.year}-${p.month}-${p.day}`;
};
const hm = v => {
  if (typeof v === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/i.test(v.trim())) {
    const m = v.match(/(\d{1,2}):(\d{2})/);
    if (m) return `${pad2(m[1])}:${m[2]}`;
  }
  const t = parseTime(v);
  if (t == null) return '—';
  const p = cst(t);
  return `${p.hour}:${p.minute}`;
};
const hms = v => {
  const t = parseTime(v);
  if (t == null) return '—';
  const p = cst(t);
  return `${p.hour}:${p.minute}:${p.second}`;
};
const WD = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const fmtDay = day => {
  if (!day) return '—';
  const d = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  const [y, m, dd] = day.split('-');
  return `${y}年${m}月${dd}日 ${WD[d.getUTCDay()]}`;
};
const mdWd = day => {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return { md: '—', mdDash: '—', wd: '' };
  const d = new Date(`${day}T00:00:00Z`);
  return { md: `${day.slice(5, 7)}/${day.slice(8, 10)}`, mdDash: day.slice(5, 10), wd: WD[d.getUTCDay()] || '' };
};
const fmtDurCN = sec => {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  if (!s) return '0分钟';
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h > 0 && m > 0) return `${h}小时${m}分钟`;
  if (h > 0) return `${h}小时`;
  return `${Math.max(1, m)}分钟`;
};
const fmtMinCN = min => fmtDurCN((Number(min) || 0) * 60);
const extractCity = loc => {
  const s = String(loc || '').trim();
  if (!s) return '';
  const m = s.match(/(?:北京市|上海市|天津市|重庆市|[^\s省区县自治州]{2,6}市)/);
  if (m) return m[0];
  const d = s.match(/^(北京|上海|天津|重庆)/);
  return d ? d[1] + '市' : '';
};
const ICO = {
  cal: '<svg viewBox="0 0 20 20" fill="none"><rect x="3" y="4.5" width="14" height="12.5" rx="2.5" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 2.5v3M13.5 2.5v3M3 8.5h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  speed: '<svg viewBox="0 0 20 20" fill="none"><path d="M3.5 14a7 7 0 1 1 13 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M10 11.5l3-3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="10" cy="12" r="1.4" fill="currentColor"/></svg>',
  clock: '<svg viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.6"/><path d="M10 6.2V10l2.6 1.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bolt: '<svg viewBox="0 0 20 20" fill="none"><path d="M11 2.5L4.8 11h4.7l-.5 6.5 6.2-8.5h-4.7l.5-6.5z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  flame: '<svg viewBox="0 0 20 20" fill="none"><path d="M10.4 2.6c.4 2.7-1.6 4.1-2.5 5.4-1 1.4-1.4 2.5-1.4 3.8a3.8 3.8 0 0 0 7.6 0c0-2.5-1.6-4.5-3.7-9.2z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  car: '<svg viewBox="0 0 20 20" fill="none"><path d="M4 12.5l1.2-4.2A2 2 0 0 1 7.1 7h5.8a2 2 0 0 1 1.9 1.3l1.2 4.2M3.5 12.5h13a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-.5h-9v.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="6.2" cy="11" r=".9" fill="currentColor"/><circle cx="13.8" cy="11" r=".9" fill="currentColor"/></svg>',
  pin: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 14s4.5-3.8 4.5-7.5a4.5 4.5 0 1 0-9 0C3.5 10.2 8 14 8 14z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6.5" r="1.6" fill="currentColor"/></svg>',
  search: '<svg viewBox="0 0 16 16" fill="none"><circle cx="7.2" cy="7.2" r="4.6" stroke="currentColor" stroke-width="1.5"/><path d="M10.7 10.7L14 14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  refresh: '<svg viewBox="0 0 16 16" fill="none"><path d="M13.5 8a5.5 5.5 0 1 1-1.4-3.7M13.5 2.8v2.7h-2.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  route: '<svg viewBox="0 0 16 16" fill="none"><circle cx="4" cy="4" r="1.8" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="1.8" stroke="currentColor" stroke-width="1.4"/><path d="M4 5.8v2.4a2 2 0 0 0 2 2h4a2 2 0 0 1 2 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  fire: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 2.5L2.5 13h11L8 2.5z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M8 6.5v3M8 11.2v.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  target: '<svg viewBox="0 0 16 16" fill="none"><circle cx="8" cy="8" r="4.5" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="8" r="1.4" fill="currentColor"/><path d="M8 1.8v1.7M8 12.5v1.7M1.8 8h1.7M12.5 8h1.7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
  globe: '<svg viewBox="0 0 16 16" fill="none"><path d="M8 14s4.5-3.8 4.5-7.5a4.5 4.5 0 1 0-9 0C3.5 10.2 8 14 8 14z" stroke="currentColor" stroke-width="1.4"/><circle cx="8" cy="6.5" r="1.5" stroke="currentColor" stroke-width="1.3"/></svg>',
  chevron: '<svg viewBox="0 0 16 16" fill="none"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg viewBox="0 0 16 16" fill="none"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  eye: '<svg viewBox="0 0 16 16" fill="none"><path d="M1.6 8s2.4-4.2 6.4-4.2S14.4 8 14.4 8s-2.4 4.2-6.4 4.2S1.6 8 1.6 8z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><circle cx="8" cy="8" r="2" stroke="currentColor" stroke-width="1.4"/></svg>',
  eyeOff: '<svg viewBox="0 0 16 16" fill="none"><path d="M2.2 2.2l11.6 11.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M6.6 4.0A6.4 6.4 0 0 1 8 3.8c4 0 6.4 4.2 6.4 4.2a11.4 11.4 0 0 1-2.2 2.6M9.9 11.9A6.6 6.6 0 0 1 8 12.2C4 12.2 1.6 8 1.6 8a11.5 11.5 0 0 1 2.7-3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function miniTrackSvg(pts) {
  const W = 112, H = 52, P = 9;
  const clean = (pts || []).filter(p => p && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])));
  if (clean.length < 2) {
    return `<svg class="trip-mini-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M18 36 Q56 16 94 28" fill="none" stroke="var(--border-strong)" stroke-width="2" stroke-dasharray="3 3" stroke-linecap="round"/><circle cx="18" cy="36" r="3.2" fill="var(--ok)"/><circle cx="94" cy="28" r="3.2" fill="var(--accent)"/></svg>`;
  }
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of clean) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const dx = Math.max(maxX - minX, 1e-5), dy = Math.max(maxY - minY, 1e-5);
  const scale = Math.min((W - P * 2) / dx, (H - P * 2) / dy);
  const ox = (W - dx * scale) / 2, oy = (H - dy * scale) / 2;
  const step = Math.max(1, Math.floor(clean.length / 48));
  const sampled = [];
  for (let i = 0; i < clean.length; i += step) sampled.push(clean[i]);
  if (sampled[sampled.length - 1] !== clean[clean.length - 1]) sampled.push(clean[clean.length - 1]);
  const proj = ([x, y]) => [+(ox + (x - minX) * scale).toFixed(1), +(H - oy - (y - minY) * scale).toFixed(1)];
  const coords = sampled.map(proj);
  const d = coords.map((p, i) => `${i ? 'L' : 'M'}${p[0]},${p[1]}`).join(' ');
  const s = coords[0], e = coords[coords.length - 1];
  return `<svg class="trip-mini-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${s[0]}" cy="${s[1]}" r="3.5" fill="var(--ok)" stroke="var(--surface)" stroke-width="1.4"/><circle cx="${e[0]}" cy="${e[1]}" r="3.5" fill="var(--accent)" stroke="var(--surface)" stroke-width="1.4"/></svg>`;
}
function ringGaugeSvg(pct, tone = 'ok') {
  const p = pct == null || !Number.isFinite(pct) ? null : Math.max(0, Math.min(100, Math.round(pct)));
  const r = 20, circ = 2 * Math.PI * r;
  const dash = p == null ? 0 : (p / 100) * circ;
  const strokeVar = tone === 'accent' ? 'var(--accent)' : 'var(--ok)';
  return `<div class="chg-ring"><svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><circle cx="24" cy="24" r="${r}" fill="none" stroke="var(--surface-3)" stroke-width="4"/><circle cx="24" cy="24" r="${r}" fill="none" stroke="${strokeVar}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${dash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 24 24)"/></svg><span>${p == null ? '—' : p + '%'}</span></div>`;
}
const fmtSync = v => {
  const t = parseTime(v);
  if (t == null) return '—';
  const p = cst(t);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};
const STAGES = {
  cars: '检查车辆', months: '检查月份', month_stats: '补拉月度统计', data_page: '补拉总览',
  charge_months: '检查充电月份', charges: '补拉充电记录', status: '刷新实时车况',
  trip_days: '补拉行程列表', details: '补拉行程详情与轨迹', done: '已完成',
};
const stageLabel = p => STAGES[p] || p || '未开始';
const mm = 'YYYY-MM';
let state = { view: 'dashboard', views: null, records: [], source: '', cursor: null, bound: false,
  config: { mapEnabled: true, mapProvider: 'tiles', replayEnabled: false, amapKeyConfigured: false }, geo: null,
  map: null, selectedTripId: '', tripFilter: 'all', tripRange: { from: '', to: '' }, tripCity: 'all', tripQuery: '', tripSort: 'time_desc', tripLimit: 20, tripDrawerOpen: false,
  chargeFilter: 'all', chargeRange: { from: '', to: '' }, chargeQuery: '', chargeSort: 'time_desc', chargeLimit: 20,
  fpRange: { from: '', to: '' }, fpMode: 'all',
  effYear: 'all', effTab: 'monthly', effSort: 'month_desc',
  statusTab: 'all', settingsTab: 'account',
  showSensitive: false,
  tripSyncing: false, tripSyncStop: false, tripSyncProgress: '',
  trackCache: new Map(), extremes: null };
let renderSeq = 0;
const okCoord = v => v != null && v !== '' && String(v) !== 'null' && Number.isFinite(Number(v));

async function api(path, opts = {}) {
  const r = await fetch(path, {
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || `HTTP ${r.status}`);
  return d;
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), 2600);
}
function showLogin() { $('#loginView').classList.remove('hidden'); $('#appView').classList.add('hidden'); }
function showApp() { $('#loginView').classList.add('hidden'); $('#appView').classList.remove('hidden'); }

// 主题：跟随系统变量 + 同步地图引擎样式
const currentTheme = () => document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
function applyTheme(theme, persist = true) {
  document.documentElement.dataset.theme = theme;
  if (persist) localStorage.setItem('evv_theme', theme);
  if (state.map && state.map.setTheme) state.map.setTheme(theme);
  const lbl = $('#menuThemeLabel');
  if (lbl) lbl.textContent = theme === 'dark' ? '深色' : '浅色';
  const btn = $('#menuBtn');
  if (btn) btn.title = `xiaomiev-cf · 菜单（当前${theme === 'dark' ? '深色' : '浅色'}主题）`;
}
function setMenu(open) {
  const menu = $('#appMenu'), btn = $('#menuBtn');
  if (!menu || !btn) return;
  menu.classList.toggle('hidden', !open);
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

const TITLES = { dashboard: '车辆总览', trips: '行程记录', footprint: '行车足迹', charging: '充电台账', efficiency: '能效分析', status: '实时车况', settings: '系统设置' };
const VIEW_INDEX = { dashboard: '01 / 06', trips: '02 / 06', footprint: '03 / 06', charging: '04 / 06', efficiency: '05 / 06', status: '06 / 06', settings: 'SYS' };
const SU7_BLUEPRINT_SVG = `<svg class="hero-car-svg" viewBox="0 0 560 128" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Xiaomi SU7 极简流线手绘侧视图">
  <!-- 1. 主车顶溜背流线（流畅越过车顶，尾部平顺渐细收尖） -->
  <path d="M144 72 C192 36 244 20 308 19.5 C376 19 442 40 510 66 C521 70 530 72.2 538 73.2 L537.6 74.2 C529 73.6 520 72 508 68.2 C440 44.5 375 24.8 308 24.5 C246 25 195 40 146 72.6 Z" fill="currentColor" fill-opacity="0.95"/>
  <!-- 2. 饱满后肩线（自车身中段上扬，自然汇入尾部尖端） -->
  <path d="M272 95 C334 68 418 63.5 537.6 73.5 L537.2 74.4 C418 67.6 336 71.8 273 95.6 Z" fill="currentColor" fill-opacity="0.88"/>
  <!-- 3. 低趴前机盖与俯冲车头线 -->
  <path d="M22 96 C54 78 108 71 174 71.5 L174 72.4 C109 74.6 56 81.4 23 97.2 Z" fill="currentColor" fill-opacity="0.9"/>
  <!-- 4. 无框车窗极简腰线 -->
  <path d="M180 71.5 C266 68.5 362 65 434 57.5 L434 58.1 C362 66.8 266 70.2 180 72 Z" fill="currentColor" fill-opacity="0.34"/>
  <!-- 车顶瞭望塔激光雷达微轮廓 -->
  <path d="M237 28.8 C241 24.4 250 23.6 258 25.4 L256.5 27.6 C249.5 26.2 242.5 26.6 237 28.8 Z" fill="currentColor" fill-opacity="0.86"/>
  <!-- 小米橙极简灯语：前日行灯 + 尾灯光环 -->
  <path d="M28 97.5 Q46 92.5 64 90.5" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M504 82 Q520 79.5 534 81.5" stroke="var(--accent)" stroke-width="2.2" stroke-linecap="round"/>
</svg>`;
const kpi = (label, value, sub = '', unit = '') => `<div class="card kpi"><div class="label">${esc(label)}</div><div class="value">${esc(value)}${unit && value !== '—' ? `<small>${esc(unit)}</small>` : ''}</div><div class="sub">${esc(sub)}</div></div>`;
const infoGrid = items => `<div class="info-grid">${items.map(([k, v]) => `<div class="info-card"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>`;
const infoCard = (label, value, { unit = '', stat = false, tone = '' } = {}) => `<div class="info-card${stat ? ' stat' : ''}${tone ? ' tone-' + tone : ''}"><span>${esc(label)}</span><b>${esc(value == null || value === '' ? '—' : value)}${unit && value != null && value !== '' ? `<small>${esc(unit)}</small>` : ''}</b></div>`;
const nowCST = () => { const p = cst(Date.now()); return `${p.year}-${p.month}-${p.day}`; };
const empty = msg => `<div class="card empty"><div class="big">◌</div>${esc(msg)}</div>`;
const table = (head, rows) => `<div class="card"><table><thead><tr>${head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;

function bars(items, labelFn, valueFn, max = 12, unit = '') {
  const list = items.slice(-max);
  if (!list.length) return '<p class="muted">暂无趋势数据</p>';
  const peak = Math.max(...list.map(valueFn), 1);
  return `<div class="bars">${list.map((x, idx) => {
    const v = valueFn(x);
    const label = labelFn(x);
    const txt = `${esc(num(v, v >= 100 ? 0 : 1))}${unit}`;
    const latest = idx === list.length - 1 ? ' is-latest' : '';
    return `<button type="button" class="bar-item${latest}" data-bar="${idx}" data-tip="${esc(label)} · ${txt}"><span class="bar-val">${txt}</span><div class="bar-track"><i style="height:${Math.max(2, v / peak * 100)}%"></i></div><div class="bar-label">${esc(label)}</div></button>`;
  }).join('')}</div><div class="bar-baseline" aria-hidden="true"></div>`;
}
function bindBars(root) {
  $$('.bar-item', root).forEach(b => b.onclick = () => {
    const group = b.closest('.bars') || root;
    const on = b.classList.contains('sel');
    $$('.bar-item.sel', group).forEach(x => x.classList.remove('sel'));
    if (!on) { b.classList.add('sel'); toast(b.dataset.tip || ''); }
  });
}

// 累计里程曲线：纯 SVG 自绘，随容器宽度重绘，支持悬停/点击查看某日累计与当日里程
function drawMileageChart(data) {
  const wrap = $('#mileageChart');
  if (!wrap || !wrap.clientWidth) return;
  const points = (data?.points || []).map(([d, v]) => [String(d), Number(v)])
    .filter(([d, v]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(v));
  if (points.length < 2) { wrap.innerHTML = '<p class="muted empty-inline">暂无里程数据</p>'; return; }
  const tail = data?.tail && Number(data.tail[1]) > points[points.length - 1][1] ? [String(data.tail[0]), Number(data.tail[1])] : null;
  const all = tail ? [...points, tail] : points;
  const W = Math.max(300, Math.min(1600, Math.round(wrap.clientWidth || 820)));
  const H = W < 560 ? 200 : 236;
  const pad = { l: 48, r: 14, t: 14, b: 26 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const t0 = Date.parse(all[0][0]), t1 = Date.parse(all[all.length - 1][0]);
  const maxV = Math.max(...all.map(p => p[1]), 1);
  const step = maxV > 30000 ? 10000 : maxV > 15000 ? 5000 : maxV > 8000 ? 2000 : maxV > 3000 ? 1000 : maxV > 800 ? 500 : 200;
  const yMax = Math.max(step, Math.ceil(maxV / step) * step);
  const x = d => pad.l + (Date.parse(d) - t0) / Math.max(1, t1 - t0) * iw;
  const y = v => pad.t + ih - (v / yMax) * ih;
  const line = arr => arr.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(' ');
  const area = `${line(points)}L${x(points[points.length - 1][0]).toFixed(1)},${pad.t + ih}L${x(points[0][0]).toFixed(1)},${pad.t + ih}Z`;
  const yTicks = [];
  for (let v = 0; v <= yMax; v += step) yTicks.push(v);
  const nx = W < 560 ? 4 : 6;
  const xTicks = [];
  for (let i = 0; i < nx; i++) {
    const d = new Date(t0 + (t1 - t0) * (i / (nx - 1)));
    xTicks.push({ x: pad.l + iw * i / (nx - 1), label: `${String(d.getUTCFullYear()).slice(2)}/${pad2(d.getUTCMonth() + 1)}` });
  }
  const fmtKm = v => Number(v).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
  wrap.innerHTML = `<svg class="mileage-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="累计里程增长曲线">
    <defs><linearGradient id="mcGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:.30"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient></defs>
    ${yTicks.map(v => `<line class="lc-grid" x1="${pad.l}" x2="${W - pad.r}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}"/><text class="lc-axis" x="${pad.l - 8}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v.toLocaleString('zh-CN')}</text>`).join('')}
    ${xTicks.map(t => `<text class="lc-axis" x="${t.x.toFixed(1)}" y="${H - 7}" text-anchor="${t.x < pad.l + 24 ? 'start' : t.x > W - pad.r - 24 ? 'end' : 'middle'}">${t.label}</text>`).join('')}
    <path class="lc-area" d="${area}"/>
    <path class="lc-line" d="${line(points)}"/>
    ${tail ? `<path class="lc-tail" d="M${x(points[points.length - 1][0]).toFixed(1)},${y(points[points.length - 1][1]).toFixed(1)}L${x(tail[0]).toFixed(1)},${y(tail[1]).toFixed(1)}"/>` : ''}
    <circle class="lc-dot cur" cx="${x(all[all.length - 1][0]).toFixed(1)}" cy="${y(all[all.length - 1][1]).toFixed(1)}" r="3.8"/>
    <line class="lc-cursor" id="lcCursor" x1="0" x2="0" y1="${pad.t}" y2="${pad.t + ih}" style="display:none"/>
    <circle class="lc-hdot" id="lcHdot" r="4.5" style="display:none"/>
  </svg><div class="chart-tip hidden" id="lcTip"></div>`;
  const svg = $('svg', wrap), tip = $('#lcTip', wrap), cur = $('#lcCursor', wrap), hd = $('#lcHdot', wrap);
  const onMove = ev => {
    const r = svg.getBoundingClientRect();
    if (!r.width) return;
    const px = (ev.clientX - r.left) / r.width * W;
    let best = 0, bd = Infinity;
    for (let i = 0; i < all.length; i++) { const d = Math.abs(x(all[i][0]) - px); if (d < bd) { bd = d; best = i; } }
    const p = all[best], pxp = x(p[0]), pyp = y(p[1]);
    cur.setAttribute('x1', pxp.toFixed(1)); cur.setAttribute('x2', pxp.toFixed(1)); cur.style.display = '';
    hd.setAttribute('cx', pxp.toFixed(1)); hd.setAttribute('cy', pyp.toFixed(1)); hd.style.display = '';
    const isTail = best === all.length - 1 && !!tail;
    const prev = best > 0 ? all[best - 1][1] : (Number(data?.baseOffset) || 0);
    const diff = Math.max(0, Math.round((p[1] - prev) * 10) / 10);
    tip.innerHTML = `<span>${esc(p[0])}</span><b>${fmtKm(p[1])} km</b><em>${isTail ? '当月 +' + fmtKm(diff) + ' km · 当前总里程' : '当日 +' + fmtKm(diff) + ' km'}</em>`;
    tip.classList.remove('hidden');
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const rx = pxp / W * r.width;
    let left = rx + 14;
    if (left + tw > r.width) left = rx - tw - 14;
    left = Math.max(2, Math.min(r.width - tw - 2, left));
    let top = pyp / H * r.height - th - 10;
    if (top < 0) top = pyp / H * r.height + 12;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  };
  svg.addEventListener('pointermove', onMove);
  svg.addEventListener('pointerdown', onMove);
  svg.addEventListener('pointerleave', () => {
    if (window.matchMedia?.('(hover: hover)').matches) { cur.style.display = 'none'; hd.style.display = 'none'; tip.classList.add('hidden'); }
  });
}

function updateVehicleMeta() {
  const v = state.views?.vehicle;
  const parts = v ? [v.carName || v.carModel || '已绑定车辆', state.showSensitive ? v.carPlate : ''].filter(Boolean) : [];
  const vehicleText = parts.length ? parts.join(' · ') : '未绑定车辆';
  const badge = $('#vehicleBadge');
  if (badge) {
    badge.textContent = vehicleText;
    badge.classList.toggle('is-unbound', !v);
  }
  const menuVehicle = $('#menuVehicle');
  if (menuVehicle) menuVehicle.textContent = vehicleText;
}
function applyPrivacyUi() {
  const on = !!state.showSensitive;
  const btn = $('#privacyBtn');
  if (btn) {
    btn.classList.toggle('is-shown', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? '当前显示车牌与定位名称，点击隐藏（分享模式）' : '当前已隐藏车牌与定位名称（分享模式），点击显示';
    const ico = $('.priv-ico', btn);
    const lbl = $('.priv-label', btn);
    if (ico) ico.innerHTML = on ? ICO.eye : ICO.eyeOff;
    if (lbl) lbl.textContent = on ? '隐藏隐私' : '显示隐私';
  }
  const mLbl = $('#menuPrivacyLabel');
  if (mLbl) mLbl.textContent = on ? '已显示' : '已隐藏';
}

async function loadViews() {
  const [views, s, cfg] = await Promise.all([api('/api/views'), api('/api/auth/status'), api('/api/config')]);
  state.views = views; state.cursor = s.cursor; state.bound = s.bound; state.config = cfg; state.extremes = null; state.geo = null;
  updateVehicleMeta();
  const lastSync = fmtSync(s.cursor?.lastOk || s.cursor?.lastRun);
  const meta = $('#syncMeta');
  if (meta) meta.textContent = lastSync === '—' ? '' : `最后同步 ${lastSync.slice(5)}`;
  const menuSyncLabel = $('#menuSyncLabel');
  if (menuSyncLabel) menuSyncLabel.textContent = lastSync === '—' ? '立即同步' : lastSync.slice(5, 16);
  const menuSync = $('#menuSync');
  if (menuSync) menuSync.title = lastSync === '—' ? '立即同步' : `立即同步（最后同步：${lastSync}）`;
}

async function loadGeo() {
  if (state.geo) return state.geo;
  state.geo = await api('/api/geo');
  return state.geo;
}
function destroyMap() {
  if (state.map) { try { state.map.destroy(); } catch {} state.map = null; }
}
async function mountMap(container, cfg = {}) {
  destroyMap();
  if (!state.config.mapEnabled) return null;
  state.map = await createMap(container, { ...state.config, ...cfg });
  return state.map;
}
function geoTracks(geo, { selectedId = '', year = '', days = null } = {}) {
  const details = new Map((geo?.details || []).map(d => [String(d.tripId), d]));
  const tracks = new Map((geo?.tracks || []).map(t => [String(t.tripId), t.points || []]));
  const out = [];
  for (const [id, rawPts] of tracks) {
    const d = details.get(id) || {};
    const day = dayKeyOf(d.tripStartTime);
    if (year && !day.startsWith(year)) continue;
    if (days && !days.has(day)) continue;
    const pts = (rawPts || []).filter(p => p && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1])))
      .map(p => [Number(p[0]), Number(p[1])]);
    if (!pts.length) continue;
    // 起终点直接取轨迹首尾点，确保标记与轨迹完全重合（详情里的经纬度存在数百米偏差）
    const start = pts[0];
    const end = pts[pts.length - 1];
    const active = selectedId && String(selectedId) === id;
    out.push({ tripId: id, points: pts, start, end,
      startLabel: state.showSensitive ? (d.tripStartLocation || '') : '',
      endLabel: state.showSensitive ? (d.tripEndLocation || '') : '',
      selected: !!active,
      color: '#ff6700', weight: active ? 3 : 2, opacity: active ? 1 : 0.75 });
  }
  return out;
}
async function loadFullTrack(tripId) {
  const key = String(tripId);
  if (state.trackCache.has(key)) return state.trackCache.get(key);
  try {
    const full = await api('/api/geo?tripId=' + encodeURIComponent(key));
    const pts = (full.track || []).filter(p => okCoord(p?.longitude) && okCoord(p?.latitude))
      .map(p => [Number(p.longitude), Number(p.latitude)]);
    const res = pts.length >= 2 ? pts : null;
    state.trackCache.set(key, res);
    return res;
  } catch { return null; }
}

// 统一双月日期范围选择器（单次弹窗内完成起止日期选择，外观沿用 .date-range-pill）
const drpState = { pop: null, anchor: null, range: null, onChange: null, leftY: 0, leftM: 0, pickStart: '', hoverDay: '' };
const DRP_WD = ['日', '一', '二', '三', '四', '五', '六'];
const drpShiftMonth = (y, m, delta) => {
  const total = y * 12 + m + delta;
  return [Math.floor(total / 12), ((total % 12) + 12) % 12];
};
function renderDateRangePill(id, range, ariaLabel = '选择日期范围') {
  const from = range?.from || '', to = range?.to || '';
  return `<div class="date-range-pill drp-trigger" id="${esc(id)}" role="button" tabindex="0" aria-haspopup="dialog" aria-expanded="false" aria-label="${esc(ariaLabel)}">
    <span class="drp-ico" aria-hidden="true">${ICO.cal}</span>
    <span class="drp-val${from ? '' : ' is-placeholder'}" data-drp-from>${esc(from || '开始日期')}</span>
    <span class="dr-sep" aria-hidden="true">→</span>
    <span class="drp-val${to ? '' : ' is-placeholder'}" data-drp-to>${esc(to || '结束日期')}</span>
    <button type="button" class="drp-clear${from || to ? '' : ' hidden'}" data-drp-clear aria-label="清空日期" title="清空日期">×</button>
  </div>`;
}
function syncDateRangePill(el, range) {
  if (!el) return;
  const from = range?.from || '', to = range?.to || '';
  const fEl = $('[data-drp-from]', el), tEl = $('[data-drp-to]', el), cEl = $('[data-drp-clear]', el);
  if (fEl) { fEl.textContent = from || '开始日期'; fEl.classList.toggle('is-placeholder', !from); }
  if (tEl) { tEl.textContent = to || '结束日期'; tEl.classList.toggle('is-placeholder', !to); }
  if (cEl) cEl.classList.toggle('hidden', !from && !to);
}
function closeDateRangePopover() {
  if (drpState.anchor) {
    drpState.anchor.classList.remove('is-open');
    drpState.anchor.setAttribute('aria-expanded', 'false');
  }
  if (drpState.pop) drpState.pop.classList.add('hidden');
  drpState.anchor = null;
  drpState.range = null;
  drpState.onChange = null;
  drpState.pickStart = '';
  drpState.hoverDay = '';
}
function drpRangeBounds() {
  if (drpState.pickStart) {
    const a = drpState.pickStart, b = drpState.hoverDay || a;
    return a <= b ? [a, b] : [b, a];
  }
  const f = drpState.range?.from || '', t = drpState.range?.to || '';
  if (f && t) return f <= t ? [f, t] : [t, f];
  if (f) return [f, f];
  if (t) return [t, t];
  return ['', ''];
}
function drpPaintHighlight() {
  if (!drpState.pop) return;
  const [s, e] = drpRangeBounds();
  $$('.drp-cell[data-day]', drpState.pop).forEach(cell => {
    const d = cell.dataset.day;
    const isStart = !!s && d === s;
    const isEnd = !!e && d === e;
    const inRange = !!s && !!e && d > s && d < e;
    cell.classList.toggle('is-range-start', isStart);
    cell.classList.toggle('is-range-end', isEnd);
    cell.classList.toggle('is-in-range', inRange);
  });
  const hint = $('.drp-hint', drpState.pop);
  if (hint) {
    if (drpState.pickStart) hint.textContent = `已选起点 ${drpState.pickStart}，请点击结束日期`;
    else if (s && e) hint.textContent = `${s} 至 ${e}`;
    else hint.textContent = '点击选择开始与结束日期';
  }
}
function drpBuildMonth(y, m, side) {
  const today = nowCST();
  const firstDow = new Date(Date.UTC(y, m, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells = [];
  for (let i = firstDow - 1; i >= 0; i--) {
    cells.push(`<button type="button" class="drp-cell is-other" disabled><span class="drp-day">${prevDays - i}</span></button>`);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${y}-${pad2(m + 1)}-${pad2(d)}`;
    cells.push(`<button type="button" class="drp-cell${iso === today ? ' is-today' : ''}" data-day="${iso}"><span class="drp-day">${d}</span></button>`);
  }
  const rem = 42 - cells.length;
  for (let d = 1; d <= rem; d++) {
    cells.push(`<button type="button" class="drp-cell is-other" disabled><span class="drp-day">${d}</span></button>`);
  }
  const leftNav = side === 'left' || side === 'single'
    ? '<button type="button" class="drp-nav" data-nav="-12" title="上一年">«</button><button type="button" class="drp-nav" data-nav="-1" title="上一月">‹</button>'
    : '';
  const rightNav = side === 'right' || side === 'single'
    ? '<button type="button" class="drp-nav" data-nav="1" title="下一月">›</button><button type="button" class="drp-nav" data-nav="12" title="下一年">»</button>'
    : '';
  return `<div class="drp-month">
    <div class="drp-head">
      <div class="drp-nav-grp">${leftNav}</div>
      <span class="drp-title">${y} 年 ${m + 1} 月</span>
      <div class="drp-nav-grp is-right">${rightNav}</div>
    </div>
    <div class="drp-weekdays">${DRP_WD.map(w => `<span>${w}</span>`).join('')}</div>
    <div class="drp-grid">${cells.join('')}</div>
  </div>`;
}
function drpPosition() {
  const pop = drpState.pop, anchor = drpState.anchor;
  if (!pop || !anchor) return;
  const rect = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth || 554, ph = pop.offsetHeight || 320;
  const vw = window.innerWidth, vh = window.innerHeight;
  let left = rect.left;
  if (left + pw > vw - 12) left = Math.max(12, rect.right - pw);
  if (left < 12) left = 12;
  let top = rect.bottom + 6;
  if (top + ph > vh - 12 && rect.top - ph - 6 >= 12) top = rect.top - ph - 6;
  pop.style.left = `${Math.round(left)}px`;
  pop.style.top = `${Math.round(top)}px`;
}
function drpRender() {
  const pop = drpState.pop;
  if (!pop) return;
  const narrow = window.innerWidth <= 640;
  const [ry, rm] = drpShiftMonth(drpState.leftY, drpState.leftM, 1);
  pop.innerHTML = `<div class="drp-panels">
    ${drpBuildMonth(drpState.leftY, drpState.leftM, narrow ? 'single' : 'left')}
    ${narrow ? '' : drpBuildMonth(ry, rm, 'right')}
  </div>
  <div class="drp-foot">
    <span class="drp-hint"></span>
    <div class="drp-foot-btns">
      <button type="button" class="drp-foot-btn" data-drp-act="clear">清空</button>
      <button type="button" class="drp-foot-btn is-accent" data-drp-act="today">今天</button>
    </div>
  </div>`;
  drpPaintHighlight();
  drpPosition();
}
function ensureDateRangePopover() {
  if (drpState.pop) return drpState.pop;
  const pop = document.createElement('div');
  pop.id = 'drpPopover';
  pop.className = 'drp-pop hidden';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', '选择日期范围');
  document.body.appendChild(pop);
  pop.addEventListener('pointerover', e => {
    if (!drpState.pickStart) return;
    const cell = e.target.closest?.('.drp-cell[data-day]');
    if (!cell) return;
    const d = cell.dataset.day;
    if (d !== drpState.hoverDay) { drpState.hoverDay = d; drpPaintHighlight(); }
  });
  pop.addEventListener('click', e => {
    e.stopPropagation();
    const nav = e.target.closest?.('[data-nav]');
    if (nav) {
      const [ny, nm] = drpShiftMonth(drpState.leftY, drpState.leftM, Number(nav.dataset.nav));
      drpState.leftY = ny; drpState.leftM = nm;
      drpRender();
      return;
    }
    const act = e.target.closest?.('[data-drp-act]');
    if (act) {
      const range = drpState.range, anchor = drpState.anchor, onChange = drpState.onChange;
      if (act.dataset.drpAct === 'clear' && range) {
        range.from = ''; range.to = '';
        syncDateRangePill(anchor, range);
        closeDateRangePopover();
        if (onChange) onChange();
      } else if (act.dataset.drpAct === 'today' && range) {
        const today = nowCST();
        range.from = today; range.to = today;
        syncDateRangePill(anchor, range);
        closeDateRangePopover();
        if (onChange) onChange();
      }
      return;
    }
    const cell = e.target.closest?.('.drp-cell[data-day]');
    if (!cell || !drpState.range) return;
    const day = cell.dataset.day;
    if (!drpState.pickStart) {
      drpState.pickStart = day;
      drpState.hoverDay = day;
      drpPaintHighlight();
    } else {
      const a = drpState.pickStart, b = day;
      const range = drpState.range, anchor = drpState.anchor, onChange = drpState.onChange;
      range.from = a <= b ? a : b;
      range.to = a <= b ? b : a;
      syncDateRangePill(anchor, range);
      closeDateRangePopover();
      if (onChange) onChange();
    }
  });
  document.addEventListener('click', e => {
    if (!drpState.anchor) return;
    if (drpState.pop?.contains(e.target) || drpState.anchor.contains(e.target)) return;
    closeDateRangePopover();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && drpState.anchor) closeDateRangePopover(); });
  window.addEventListener('resize', () => { if (drpState.anchor) drpRender(); });
  drpState.pop = pop;
  return pop;
}
function openDateRangePopover(anchor, range, onChange) {
  if (drpState.anchor === anchor) { closeDateRangePopover(); return; }
  closeDateRangePopover();
  const pop = ensureDateRangePopover();
  drpState.anchor = anchor;
  drpState.range = range;
  drpState.onChange = onChange;
  drpState.pickStart = '';
  drpState.hoverDay = '';
  const narrow = window.innerWidth <= 640;
  const baseIso = range?.from || range?.to || nowCST();
  const by = Number(baseIso.slice(0, 4)), bm = Number(baseIso.slice(5, 7)) - 1;
  if (range?.from || narrow) { drpState.leftY = by; drpState.leftM = bm; }
  else { const [ly, lm] = drpShiftMonth(by, bm, -1); drpState.leftY = ly; drpState.leftM = lm; }
  anchor.classList.add('is-open');
  anchor.setAttribute('aria-expanded', 'true');
  pop.classList.remove('hidden');
  drpRender();
}
function bindDateRangePill(el, range, onChange) {
  if (!el) return;
  const clearBtn = $('[data-drp-clear]', el);
  if (clearBtn) {
    clearBtn.onclick = e => {
      e.stopPropagation();
      range.from = ''; range.to = '';
      syncDateRangePill(el, range);
      if (drpState.anchor === el) closeDateRangePopover();
      if (onChange) onChange();
    };
  }
  el.onclick = e => { e.stopPropagation(); openDateRangePopover(el, range, onChange); };
  el.onkeydown = e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDateRangePopover(el, range, onChange); }
  };
}

async function render() {
  closeDateRangePopover();
  const seq = ++renderSeq;
  const v = state.view;
  const V = state.views || {};
  $('#viewTitle').textContent = TITLES[v] || v;
  const idxEl = $('#viewIndex');
  if (idxEl) idxEl.textContent = VIEW_INDEX[v] || '';
  $$('#nav button').forEach(b => b.classList.toggle('active', b.dataset.view === v));
  const menuSettings = $('#menuSettings');
  if (menuSettings) menuSettings.classList.toggle('active', v === 'settings');
  const c = $('#content');
  const st = V.status || {};
  const sum = V.summary || {};
  const months = (V.months || []).slice().sort((a, b) => String(a.month || a.key).localeCompare(String(b.month || b.key)));
  const charges = V.charges || [];
  const trips = V.trips || [];

  if (v === 'dashboard') {
    const totalMileage = st.totalMileage ?? sum.stat?.totalMileage;
    const energy = sum.energyStat || {};
    const noa = sum.noaStat || {};
    const phase = state.cursor?.phase || 'cars';
    const lastSync = fmtSync(state.cursor?.lastOk || state.cursor?.lastRun);
    const mileage = V.mileage || null;
    const gearMap = { 0: 'P', 1: 'R', 2: 'N', 3: 'D' };
    const gearTxt = st.gear == null ? 'P' : (gearMap[st.gear] ?? String(st.gear));
    const soc = st.batteryLevel != null ? Math.max(0, Math.min(100, Math.round(Number(st.batteryLevel)))) : null;
    const socFilled = soc != null ? Math.round(soc / 5) : 0;
    const socBars = Array.from({ length: 20 }, (_, i) => `<span class="${i < socFilled ? 'on' : ''}"></span>`).join('');
    const fmtInt = val => val == null || val === '' ? '—' : Math.round(Number(val)).toLocaleString('en-US');
    const dateRange = mileage?.points?.length
      ? `${mileage.points[0][0]} → ${mileage.tail ? mileage.tail[0] : (mileage.statsThrough || '')}`
      : (mileage?.statsThrough ? `统计至 ${mileage.statsThrough}` : '');
    const tripCount = (V.counts || []).find(x => x.source === 'trip/detail')?.n || trips.length;
    const chargeEnergy = charges.reduce((s, x) => s + Number(x.energy || 0), 0);
    const since30 = Date.now() - 30 * 86400000;
    const t30 = trips.filter(t => Number(t.tripStartTime) > since30);
    const km30 = t30.reduce((s, t) => s + Number(t.drivingMileage || 0) / 1000, 0);
    const recentTripsHtml = trips.length
      ? `<div class="recent-trips">${trips.slice(0, 5).map(t => {
          const km = Number(t.drivingMileage || 0) / 1000;
          const min = Number(t.drivingDuration || 0) / 60000;
          const route = state.showSensitive
            ? ((t.startLocation || t.endLocation) ? `${t.startLocation || '—'} → ${t.endLocation || '—'}` : `行程 #${t.tripId || ''}`)
            : `行程记录 · ${num(min, 0)} 分钟`;
          return `<button type="button" class="recent-trip-row" data-open-trip="${esc(t.tripId || '')}">
            <div class="rt-main">
              <div class="rt-route${state.showSensitive ? '' : ' is-masked'}">${esc(route)}</div>
              <div class="rt-meta">${esc(dt(t.tripStartTime))} · ${esc(num(min, 0))} 分钟</div>
            </div>
            <div class="rt-km">${esc(num(km, 1))}<small>km</small></div>
          </button>`;
        }).join('')}</div>`
      : `<p class="muted empty-inline">暂无已入库的行程明细，继续点击右上角菜单「同步数据」即可补拉。</p>`;
    c.innerHTML = `
      <section class="hero-panel">
        <div class="hero-left">
          <div>
            <div class="hero-eyebrow"><i aria-hidden="true"></i><span>动态续航</span></div>
            <div class="hero-range"><b>${st.remainingRange != null ? esc(num(st.remainingRange, 0)) : '—'}</b><small>km</small></div>
          </div>
          <div>
            <div class="hero-soc-head"><span>剩余电量</span><b>${soc != null ? esc(soc) : '—'}<small>%</small></b></div>
            <div class="soc-segments" aria-label="剩余电量 ${soc ?? 0}%">${socBars}</div>
            <div class="soc-scale"><span>0</span><span>50</span><span>100</span></div>
          </div>
        </div>
        <div class="hero-center">
          <div class="hero-center-top">
            <span class="hero-model">${esc(V.vehicle?.carModel || 'Xiaomi EV')}</span>
            <span class="hero-gear" title="当前档位">${esc(gearTxt)}</span>
          </div>
          <div class="hero-car-wrap">${SU7_BLUEPRINT_SVG}</div>
          <div class="hero-center-bot">
            <span>${esc(V.vehicle?.carName || '未绑定车辆')}</span>
            ${state.showSensitive && V.vehicle?.carPlate ? `<span class="hero-plate">${esc(V.vehicle.carPlate)}</span>` : ''}
          </div>
        </div>
        <div class="hero-right">
          <div class="hero-stat">
            <div class="hero-stat-label">累计里程</div>
            <div class="hero-stat-val">${esc(fmtInt(totalMileage))}</div>
            <div class="hero-stat-unit">km</div>
          </div>
          <div class="hero-stat">
            <div class="hero-stat-label">平均电耗</div>
            <div class="hero-stat-val">${energy.avyEnergyConsumption ? esc(num(energy.avyEnergyConsumption, 1)) : '—'}</div>
            <div class="hero-stat-unit">kWh/100km</div>
          </div>
        </div>
      </section>
      <div class="dash-split">
        <div class="card chart-card">
          <div class="card-head"><h3>累计里程</h3><span class="card-meta">${esc(dateRange)}</span></div>
          <div id="mileageChart" class="mileage-wrap"></div>
          <div class="chart-legend"><span><i></i>月报累计</span>${mileage?.tail ? '<span><i class="dashed"></i>当月未结 · 实时里程</span>' : ''}</div>
        </div>
        <div class="card">
          <div class="card-head"><h3>近 12 个月里程</h3><span class="card-meta">km</span></div>
          ${bars(months, x => String(x.month || x.key).slice(2, 4) + '/' + String(x.month || x.key).slice(4, 6), x => Number(x.commonStats?.monthMileage || 0), 12, ' km')}
        </div>
      </div>
      <div class="dash-split">
        <div class="card">
          <div class="card-head"><h3>最近行程</h3><button type="button" id="dashAllTrips" class="card-link">全部 ${esc(tripCount)} 条 ↗</button></div>
          ${recentTripsHtml}
        </div>
        <div class="card">
          <div class="card-head"><h3>车辆与同步</h3><span class="card-meta">${esc(stageLabel(phase))}</span></div>
          <div class="kv">
            <div><span>最后同步</span><b>${esc(lastSync)}</b></div>
            <div><span>智驾占比</span><b>${noa.adMileagePercent ? `${esc(noa.adMileagePercent)}%（${esc(noa.adMileage ?? '—')} km）` : '—'}</b></div>
            <div><span>座舱温度</span><b>${st.inTemp != null ? `${esc(num(st.inTemp, 0))}°C${st.targetTemp != null ? ' · 设定 ' + esc(num(st.targetTemp, 0)) + '°C' : ''}` : '—'}</b></div>
            <div><span>累计充电</span><b>${esc(charges.length)} 次 · ${esc(num(chargeEnergy, 1))} kWh</b></div>
            <div><span>近 30 天行车</span><b>${esc(t30.length)} 次 · ${esc(num(km30, 1))} km</b></div>
            ${sum.stat?.carBindDays ? `<div><span>绑定天数</span><b>${esc(sum.stat.carBindDays)} 天</b></div>` : ''}
          </div>
          ${state.cursor?.lastError ? `<p class="err note">同步异常：${esc(state.cursor.lastError)}</p>` : ''}
        </div>
      </div>`;
    bindBars(c);
    drawMileageChart(mileage);
    const allTripsBtn = $('#dashAllTrips', c);
    if (allTripsBtn) allTripsBtn.onclick = async () => { state.view = 'trips'; await render(); };
    $$('[data-open-trip]', c).forEach(el => el.onclick = async () => {
      if (el.dataset.openTrip) { state.selectedTripId = el.dataset.openTrip; state.tripDrawerOpen = true; }
      state.view = 'trips';
      await render();
    });
    return;
  }
  if (v === 'trips') {
    destroyMap();
    if (!state.geo) c.innerHTML = '<div class="card empty"><div class="big">◌</div>正在加载行程数据…</div>';
    const geo = await loadGeo();
    if (seq !== renderSeq) return;
    const details = geo.details || [];
    const trackMap = new Map((geo.tracks || []).map(t => [String(t.tripId), t.points || []]));
    const cities = [...new Set(details.flatMap(d => [extractCity(d.tripStartLocation), extractCity(d.tripEndLocation)]).filter(Boolean))].sort();
    const tr = state.tripRange || (state.tripRange = { from: '', to: '' });

    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc" id="tripSyncDesc">${esc(state.tripSyncing && state.tripSyncProgress ? state.tripSyncProgress : '筛选行程记录、查看汇总统计与单次行程详情')}</p>
        <div class="subpage-controls">
          ${renderDateRangePill('tripDateRange', tr, '选择行程日期范围')}
          <select id="tripCity" class="ctrl-select" aria-label="到访城市">
            <option value="all" ${state.tripCity === 'all' ? 'selected' : ''}>全部到访城市</option>
            ${cities.map(city => `<option value="${esc(city)}" ${state.tripCity === city ? 'selected' : ''}>${esc(city)}</option>`).join('')}
          </select>
          <div class="search-pill">
            <input type="search" id="tripSearch" value="${esc(state.tripQuery)}" placeholder="搜索起终点" aria-label="搜索起终点" />
            <span class="sp-ico" aria-hidden="true">${ICO.search}</span>
          </div>
          <button type="button" class="btn ${state.tripSyncing ? '' : 'btn-accent'}" id="tripSyncBtn"><span class="btn-ico">${state.tripSyncing ? ICO.close : ICO.refresh}</span>${state.tripSyncing ? '停止同步' : '同步行程'}</button>
        </div>
      </div>
      <div class="kpi-strip-4" id="tripKpis"></div>
      <div class="card tl-panel">
        <div class="tl-panel-head">
          <h3>行程时间轴</h3>
          <div class="tl-panel-right">
            <span class="tl-count" id="tripLoadedMeta"></span>
            <select id="tripSort" class="ctrl-select ctrl-select-sm" aria-label="排序方式">
              <option value="time_desc" ${state.tripSort === 'time_desc' ? 'selected' : ''}>按时间倒序</option>
              <option value="time_asc" ${state.tripSort === 'time_asc' ? 'selected' : ''}>按时间正序</option>
              <option value="km_desc" ${state.tripSort === 'km_desc' ? 'selected' : ''}>按里程从长到短</option>
              <option value="dur_desc" ${state.tripSort === 'dur_desc' ? 'selected' : ''}>按时长从长到短</option>
            </select>
          </div>
        </div>
        <div class="underline-tabs" role="tablist">
          ${[['all', '全部行程'], ['long', '长途行程'], ['short', '短途行程']].map(([k, label]) => `<button type="button" role="tab" class="u-tab ${state.tripFilter === k ? 'active' : ''}" data-filter="${k}">${label}</button>`).join('')}
        </div>
        <div id="tripTimelineWrap"></div>
      </div>
      <div id="tripDrawerMask" class="drawer-mask hidden" aria-hidden="true">
        <div class="drawer-panel" role="dialog" aria-modal="true" aria-label="行程详情">
          <div class="drawer-head">
            <div><h3 id="drawerTitle">行程详情</h3><span class="muted" id="drawerSub"></span></div>
            <button type="button" id="drawerClose" class="icon-menu-btn" aria-label="关闭详情">${ICO.close}</button>
          </div>
          <div class="drawer-body" id="drawerBody"></div>
        </div>
      </div>`;

    const matchTrip = (d, { ignoreRange = false } = {}) => {
      const day = dayKeyOf(d.tripStartTime);
      if (!ignoreRange) {
        if (tr.from && day && day < tr.from) return false;
        if (tr.to && day && day > tr.to) return false;
      }
      if (state.tripCity !== 'all') {
        const c1 = extractCity(d.tripStartLocation), c2 = extractCity(d.tripEndLocation);
        if (c1 !== state.tripCity && c2 !== state.tripCity) return false;
      }
      if (state.tripQuery) {
        const q = state.tripQuery.toLowerCase();
        const hay = `${d.tripStartLocation || ''} ${d.tripEndLocation || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const km = Number(d.drivingMileage || 0) / 1000;
      if (state.tripFilter === 'long' && km < 10) return false;
      if (state.tripFilter === 'short' && km >= 10) return false;
      return true;
    };

    const calcSummary = list => {
      const count = list.length;
      const km = list.reduce((s, d) => s + Number(d.drivingMileage || 0) / 1000, 0);
      const min = list.reduce((s, d) => s + Number(d.drivingDuration || 0) / 60000, 0);
      const avgSpd = min > 0 ? km / (min / 60) : 0;
      return { count, km, min, avgSpd };
    };

    const closeDrawer = () => {
      state.tripDrawerOpen = false;
      destroyMap();
      const mask = $('#tripDrawerMask');
      if (mask) { mask.classList.add('hidden'); mask.setAttribute('aria-hidden', 'true'); }
    };

    const openDrawer = async tripId => {
      const selected = details.find(d => String(d.tripId) === String(tripId));
      if (!selected) return;
      state.selectedTripId = String(selected.tripId);
      state.tripDrawerOpen = true;
      const mask = $('#tripDrawerMask'), body = $('#drawerBody');
      if (!mask || !body) return;
      $('#drawerTitle').textContent = state.showSensitive
        ? `${selected.tripStartLocation || '起点'} → ${selected.tripEndLocation || '终点'}`
        : '行程详情';
      $('#drawerSub').textContent = `${fmtDay(dayKeyOf(selected.tripStartTime))} · ${hm(selected.tripStartTime)} - ${hm(selected.tripEndTime)}`;
      const perf = selected.drivingPerformance || [];
      const eperf = selected.energyPerformance || [];
      body.innerHTML = `
        ${state.config.mapEnabled ? '<div id="tripMap" class="map-box drawer-map"></div><div class="map-toolbar"><div id="replayBar" class="replay-bar hidden"></div></div>' : '<p class="muted">地图已在设置中关闭。</p>'}
        ${infoGrid([
          ['开始时间', dt(selected.tripStartTime)],
          ['结束时间', dt(selected.tripEndTime)],
          ['起点', state.showSensitive ? (selected.tripStartLocation || '—') : '已隐藏'],
          ['终点', state.showSensitive ? (selected.tripEndLocation || '—') : '已隐藏'],
          ['里程 / 时长', `${num(Number(selected.drivingMileage || 0) / 1000, 2)} km · ${fmtMinCN(Number(selected.drivingDuration || 0) / 60000)}`],
          ['平均 / 最高车速', `${num(selected.avgSpeed, 1)} / ${num(selected.maxSpeed, 0)} km/h`],
          ['能耗 / NOA', `${num(selected.tripEnergyConsumption, 1)} kWh · ${num(Number(selected.noaMileage || 0) / 1000, 1)} km`],
        ])}
        ${perf.length ? `<p class="trip-scores"><span>驾驶评分</span>${perf.map(p => `<em>${esc(p.item)} <b>${esc(p.score)}</b></em>`).join('')}</p>` : ''}
        ${eperf.length ? `<p class="trip-scores"><span>能耗构成</span>${eperf.map(p => `<em>${esc(p.item)} <b>${esc(p.score)}%</b></em>`).join('')}</p>` : ''}`;
      mask.classList.remove('hidden');
      mask.setAttribute('aria-hidden', 'false');
      if (state.config.mapEnabled && $('#tripMap')) {
        const map = await mountMap($('#tripMap'));
        if (seq !== renderSeq || !state.tripDrawerOpen) { destroyMap(); return; }
        if (map) {
          const base = geoTracks(geo, { selectedId: selected.tripId }).find(t => t.selected);
          map.setTracks(base ? [base] : []);
          const pts = await loadFullTrack(selected.tripId);
          if (seq !== renderSeq || !state.map || !state.tripDrawerOpen || String(state.selectedTripId) !== String(selected.tripId)) return;
          const list = pts ? [{ points: pts, start: pts[0], end: pts[pts.length - 1],
            startLabel: base?.startLabel || '', endLabel: base?.endLabel || '',
            color: '#ff6900', weight: 3, opacity: 1 }] : (base ? [base] : []);
          state.map.setTracks(list);
          const bar = $('#replayBar');
          if (bar && state.config.replayEnabled && state.map.replay?.available && pts?.length >= 2) {
            bar.classList.remove('hidden');
            bar.innerHTML = '<span>轨迹回放</span><button class="btn" data-replay="toggle" title="暂停 / 继续">⏸</button><button class="btn" data-replay="restart" title="重播">↻</button><span class="muted" id="replayStatus"></span>';
            const status = $('#replayStatus');
            const labels = { playing: '回放中', paused: '已暂停', ended: '回放结束', idle: '' };
            let st = 'idle';
            state.map.replay.onStatus(s => {
              st = s;
              if (status) status.textContent = labels[s] || '';
              const btn = bar.querySelector('[data-replay=toggle]');
              if (btn) btn.textContent = s === 'playing' ? '⏸' : '▶';
            });
            bar.querySelector('[data-replay=toggle]').onclick = () => {
              if (st === 'playing') state.map.replay.pause();
              else if (st === 'paused') state.map.replay.resume();
              else state.map.replay.start(pts);
            };
            bar.querySelector('[data-replay=restart]').onclick = () => state.map.replay.start(pts);
            state.map.replay.start(pts);
          }
        }
      }
    };

    const paint = () => {
      let filtered = details.filter(d => matchTrip(d));
      filtered = filtered.slice().sort((a, b) => {
        if (state.tripSort === 'time_asc') return (parseTime(a.tripStartTime) || 0) - (parseTime(b.tripStartTime) || 0);
        if (state.tripSort === 'km_desc') return Number(b.drivingMileage || 0) - Number(a.drivingMileage || 0);
        if (state.tripSort === 'dur_desc') return Number(b.drivingDuration || 0) - Number(a.drivingDuration || 0);
        return (parseTime(b.tripStartTime) || 0) - (parseTime(a.tripStartTime) || 0);
      });
      const cur = calcSummary(filtered);
      let prev = null, spanDays = 0;
      if (tr.from && tr.to && tr.to >= tr.from) {
        const t1 = Date.parse(tr.from), t2 = Date.parse(tr.to);
        spanDays = Math.max(1, Math.round((t2 - t1) / 86400000) + 1);
        const pEnd = new Date(t1 - 86400000).toISOString().slice(0, 10);
        const pStart = new Date(t1 - spanDays * 86400000).toISOString().slice(0, 10);
        const prevList = details.filter(d => {
          const day = dayKeyOf(d.tripStartTime);
          return day >= pStart && day <= pEnd && matchTrip(d, { ignoreRange: true });
        });
        if (prevList.length) prev = calcSummary(prevList);
      }
      const deltaHtml = (val, pval) => {
        if (!prev || !pval) return '';
        const pct = ((val - pval) / pval) * 100;
        const up = pct >= 0;
        return `<div class="kpi-delta"><span class="kpi-delta-lbl">较前${spanDays}天</span><b class="${up ? 'is-up' : 'is-down'}">${up ? '↑' : '↓'}${Math.abs(pct).toFixed(1)}%</b></div>`;
      };
      const kpiBox = (icon, label, valHtml, delta) => `<div class="card kpi-ico-card">
        <div class="kpi-ico-badge is-accent">${icon}</div>
        <div class="kpi-ico-main"><div class="kpi-ico-lbl">${esc(label)}</div><div class="kpi-ico-val">${valHtml}</div></div>
        ${delta}
      </div>`;
      $('#tripKpis').innerHTML = [
        kpiBox(ICO.cal, '总次数', `<b>${cur.count}</b><small>次</small>`, deltaHtml(cur.count, prev?.count)),
        kpiBox(ICO.speed, '总里程', `<b>${esc(num(cur.km, 1))}</b><small>km</small>`, deltaHtml(cur.km, prev?.km)),
        kpiBox(ICO.clock, '总时长', `<b>${esc(fmtMinCN(cur.min))}</b>`, deltaHtml(cur.min, prev?.min)),
        kpiBox(ICO.bolt, '平均速度', `<b>${esc(num(cur.avgSpd, 1))}</b><small>km/h</small>`, deltaHtml(cur.avgSpd, prev?.avgSpd)),
      ].join('');

      const visible = filtered.slice(0, state.tripLimit);
      $('#tripLoadedMeta').textContent = `已加载 ${visible.length} / ${filtered.length}`;
      if (!visible.length) {
        $('#tripTimelineWrap').innerHTML = empty(details.length ? '当前筛选范围内暂无行程' : '暂无行程明细，请先同步');
        return;
      }
      $('#tripTimelineWrap').innerHTML = `<div class="tl-list">${visible.map(d => {
        const day = dayKeyOf(d.tripStartTime);
        const dw = mdWd(day);
        const km = Number(d.drivingMileage || 0) / 1000;
        const min = Number(d.drivingDuration || 0) / 60000;
        const spd = d.avgSpeed ?? (min > 0 ? km / (min / 60) : 0);
        const isLong = km >= 10;
        const pts = trackMap.get(String(d.tripId)) || [];
        return `<div class="tl-row">
          <div class="tl-date"><b>${esc(dw.md)}</b><span>${esc(dw.wd)}</span></div>
          <div class="tl-rail" aria-hidden="true"><i class="tl-dot is-start"></i></div>
          <button type="button" class="tl-card trip-tl-card" data-trip="${esc(d.tripId)}">
            <div class="trip-tl-time">
              <b>${esc(hm(d.tripStartTime))} - ${esc(hm(d.tripEndTime))}</b>
              <span class="pill-tag ${isLong ? 'is-accent' : 'is-start'}">${isLong ? '长途行程' : '短途行程'}</span>
            </div>
            <div class="trip-tl-places">
              <div class="tp-line"><i class="tp-ico is-ok">${ICO.pin}</i><span class="${state.showSensitive ? '' : 'is-masked'}">${esc(state.showSensitive ? (d.tripStartLocation || '—') : '起点定位已隐藏')}</span></div>
              <div class="tp-line"><i class="tp-ico is-accent">${ICO.target}</i><span class="${state.showSensitive ? '' : 'is-masked'}">${esc(state.showSensitive ? (d.tripEndLocation || '—') : '终点定位已隐藏')}</span></div>
            </div>
            <div class="trip-tl-metrics">
              <span><i>${ICO.car}</i><b>${esc(num(km, 1))}</b><small>km</small></span>
              <span><i>${ICO.clock}</i><b>${esc(fmtMinCN(min))}</b></span>
              <span><i>${ICO.speed}</i><b>${esc(num(spd, 0))}</b><small>km/h</small></span>
            </div>
            <div class="trip-tl-thumb">${miniTrackSvg(pts)}<span class="tl-chev" aria-hidden="true">${ICO.chevron}</span></div>
          </button>
        </div>`;
      }).join('')}</div>${filtered.length > visible.length ? `<div class="tl-more"><button type="button" class="btn" id="tripMoreBtn">加载更多（剩余 ${filtered.length - visible.length} 条）</button></div>` : ''}`;

      $$('.trip-tl-card', $('#tripTimelineWrap')).forEach(el => el.onclick = () => openDrawer(el.dataset.trip));
      const moreBtn = $('#tripMoreBtn');
      if (moreBtn) moreBtn.onclick = () => { state.tripLimit += 20; paint(); };
    };

    bindDateRangePill($('#tripDateRange'), tr, () => { state.tripLimit = 20; paint(); });
    $('#tripCity').onchange = e => { state.tripCity = e.target.value; state.tripLimit = 20; paint(); };
    $('#tripSearch').oninput = e => { state.tripQuery = e.target.value.trim(); state.tripLimit = 20; paint(); };
    $('#tripSort').onchange = e => { state.tripSort = e.target.value; paint(); };
    $$('[data-filter]', c).forEach(b => b.onclick = () => {
      state.tripFilter = b.dataset.filter;
      state.tripLimit = 20;
      $$('[data-filter]', c).forEach(x => x.classList.toggle('active', x === b));
      paint();
    });
    $('#tripSyncBtn').onclick = () => runContinuousTripSync();
    $('#drawerClose').onclick = closeDrawer;
    $('#tripDrawerMask').onclick = e => { if (e.target.id === 'tripDrawerMask') closeDrawer(); };
    paint();
    if (state.tripDrawerOpen && state.selectedTripId) openDrawer(state.selectedTripId);
    return;
  }

  if (v === 'charging') {
    destroyMap();
    const cr = state.chargeRange || (state.chargeRange = { from: '', to: '' });
    const cf = state.chargeFilter || 'all';
    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc">记录每一次充电过程，掌握电量变化与充电趋势</p>
        <div class="subpage-controls">
          ${renderDateRangePill('chgDateRange', cr, '选择充电日期范围')}
          <div class="search-pill">
            <input type="search" id="chgSearch" value="${esc(state.chargeQuery)}" placeholder="搜索充电地点或类型" aria-label="搜索充电地点" />
            <span class="sp-ico" aria-hidden="true">${ICO.search}</span>
          </div>
          <button type="button" class="btn" id="chgDetectBtn"><span class="btn-ico">${ICO.bolt}</span>检测充电</button>
          <button type="button" class="btn btn-accent" id="chgRefreshBtn"><span class="btn-ico">${ICO.refresh}</span>刷新</button>
        </div>
      </div>
      <div class="kpi-strip-4" id="chgKpis"></div>
      <div class="tl-bar">
        <div class="underline-tabs" role="tablist">
          ${[['all', '全部记录'], ['DC', '快充'], ['AC', '慢充']].map(([k, label]) => `<button type="button" role="tab" class="u-tab ${cf === k ? 'active' : ''}" data-cf="${k}">${label}</button>`).join('')}
        </div>
        <div class="tl-panel-right">
          <span class="tl-count" id="chgLoadedMeta"></span>
          <select id="chgSort" class="ctrl-select ctrl-select-sm" aria-label="排序方式">
            <option value="time_desc" ${state.chargeSort === 'time_desc' ? 'selected' : ''}>按时间倒序</option>
            <option value="time_asc" ${state.chargeSort === 'time_asc' ? 'selected' : ''}>按时间正序</option>
            <option value="energy_desc" ${state.chargeSort === 'energy_desc' ? 'selected' : ''}>按电量从高到低</option>
            <option value="dur_desc" ${state.chargeSort === 'dur_desc' ? 'selected' : ''}>按时长从长到短</option>
          </select>
        </div>
      </div>
      <div id="chgTimelineWrap"></div>`;

    const paint = () => {
      let shown = charges.filter(x => {
        const day = dayKeyOf(x.startTime || x.date);
        if (cr.from && day && day < cr.from) return false;
        if (cr.to && day && day > cr.to) return false;
        if (state.chargeFilter === 'DC' && x.type !== 'DC') return false;
        if (state.chargeFilter === 'AC' && x.type === 'DC') return false;
        if (state.chargeQuery) {
          const q = state.chargeQuery.toLowerCase();
          const typeLabel = x.type === 'DC' ? '快充 直流 dc' : '慢充 交流 ac';
          const hay = `${x.location || x.stationName || ''} ${typeLabel} ${day}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      shown = shown.slice().sort((a, b) => {
        if (state.chargeSort === 'time_asc') return (parseTime(a.startTime) || 0) - (parseTime(b.startTime) || 0);
        if (state.chargeSort === 'energy_desc') return Number(b.energy || 0) - Number(a.energy || 0);
        if (state.chargeSort === 'dur_desc') return Number(b.duration || 0) - Number(a.duration || 0);
        return (parseTime(b.startTime) || 0) - (parseTime(a.startTime) || 0);
      });
      const totalEnergy = shown.reduce((s, x) => s + Number(x.energy || 0), 0);
      const totalDur = shown.reduce((s, x) => s + Number(x.duration || 0), 0);
      const totalBat = shown.reduce((s, x) => s + Number(x.batteryEnergy || 0), 0);
      const hasRange = shown.some(x => x.addedRange != null || (x.startRange != null && x.endRange != null));
      const totalRange = shown.reduce((s, x) => s + Number(x.addedRange ?? ((x.endRange != null && x.startRange != null) ? (x.endRange - x.startRange) : 0)), 0);
      const kpiBox = (icon, tone, label, valHtml) => `<div class="card kpi-ico-card">
        <div class="kpi-ico-badge is-${tone}">${icon}</div>
        <div class="kpi-ico-main"><div class="kpi-ico-lbl">${esc(label)}</div><div class="kpi-ico-val">${valHtml}</div></div>
      </div>`;
      $('#chgKpis').innerHTML = [
        kpiBox(ICO.bolt, 'start', '充电次数', `<b>${shown.length}</b><small>次</small>`),
        kpiBox(ICO.flame, 'accent', '总充电电量', `<b>${esc(num(totalEnergy, 1))}</b><small>kWh</small>`),
        kpiBox(ICO.clock, 'ok', '累计充电时长', `<b>${esc(fmtDurCN(totalDur))}</b>`),
        hasRange
          ? kpiBox(ICO.car, 'muted', '累计增加续航', `<b>${esc(num(totalRange, 1))}</b><small>km</small>`)
          : kpiBox(ICO.car, 'muted', '入电池电量', `<b>${esc(num(totalBat, 1))}</b><small>kWh</small>`),
      ].join('');

      const visible = shown.slice(0, state.chargeLimit);
      $('#chgLoadedMeta').textContent = `已加载 ${visible.length} / ${shown.length}`;
      if (!visible.length) {
        $('#chgTimelineWrap').innerHTML = empty(charges.length ? '当前筛选范围内暂无充电记录' : '暂无充电记录，请先同步');
        return;
      }
      $('#chgTimelineWrap').innerHTML = `<div class="tl-list">${visible.map(x => {
        const start = parseTime(x.startTime);
        const durSec = Number(x.duration || 0);
        const end = start != null ? start + durSec * 1000 : null;
        const day = dayKeyOf(x.startTime || x.date);
        const dw = mdWd(day);
        const isDC = x.type === 'DC';
        const energy = Number(x.energy || 0);
        const bat = Number(x.batteryEnergy || 0);
        const eff = energy > 0 ? Math.min(100, Math.round((bat / energy) * 100)) : null;
        const avgKw = durSec > 0 ? energy / (durSec / 3600) : null;
        const hasSoc = x.startSoc != null && x.endSoc != null;
        const hasRng = x.startRange != null && x.endRange != null;
        const locText = state.showSensitive ? (x.location || x.stationName || (isDC ? '直流快充桩' : '交流慢充桩')) : (isDC ? '直流快充桩' : '交流慢充桩');
        return `<div class="tl-row">
          <div class="tl-date"><b>${esc(dw.mdDash)}</b><span>${esc(dw.wd)}</span></div>
          <div class="tl-rail" aria-hidden="true"><i class="tl-dot"></i></div>
          <div class="tl-card charge-tl-card">
            <div class="chg-time-col">
              <b>${esc(hm(start))}</b>
              <div class="chg-dur">${esc(fmtDurCN(durSec))}</div>
              <div class="chg-span">${esc(hms(start))}${end ? ' - ' + esc(hms(end)) : ''}</div>
            </div>
            <div class="chg-energy-col">
              <div class="chg-kwh"><b>${esc(num(energy, 2))}</b><small>kWh</small></div>
              <div class="chg-sub">充电电量</div>
            </div>
            <div class="chg-ring-col">
              ${ringGaugeSvg(hasSoc ? Number(x.endSoc) : eff, 'ok')}
              <div class="chg-ring-meta">
                <div class="chg-sub">${hasSoc ? '电量变化' : '充电效率'}</div>
                <b>${hasSoc ? `${esc(x.startSoc)}% → ${esc(x.endSoc)}%` : `入电池 ${esc(num(bat, 1))} kWh`}</b>
              </div>
            </div>
            <div class="chg-power-col">
              ${hasRng
                ? `<div class="chg-rng">${esc(x.startRange)}km <span class="muted">→</span> <b class="is-start">${esc(x.endRange)}km</b></div><div class="chg-rng-sub"><span class="chg-sub">续航变化</span><span class="pill-tag is-start">+${esc(Number(x.endRange) - Number(x.startRange))}km</span></div>`
                : `<div class="chg-rng"><b class="is-start">${avgKw != null ? esc(num(avgKw, 1)) : '—'} kW</b></div><div class="chg-rng-sub"><span class="chg-sub">平均功率</span><span class="pill-tag is-start">入电池 ${esc(num(bat, 1))} kWh</span></div>`}
            </div>
            <div class="chg-loc-col">
              <div class="chg-loc-name"><i class="tp-ico is-accent">${ICO.pin}</i><span>${esc(locText)}</span></div>
              <span class="pill-tag ${isDC ? 'is-accent' : 'is-ok'}">${isDC ? '快充' : '慢充'}</span>
            </div>
          </div>
        </div>`;
      }).join('')}</div>${shown.length > visible.length ? `<div class="tl-more"><button type="button" class="btn" id="chgMoreBtn">加载更多（剩余 ${shown.length - visible.length} 条）</button></div>` : ''}`;
      const moreBtn = $('#chgMoreBtn');
      if (moreBtn) moreBtn.onclick = () => { state.chargeLimit += 20; paint(); };
    };

    bindDateRangePill($('#chgDateRange'), cr, () => { state.chargeLimit = 20; paint(); });
    $('#chgSearch').oninput = e => { state.chargeQuery = e.target.value.trim(); state.chargeLimit = 20; paint(); };
    $('#chgSort').onchange = e => { state.chargeSort = e.target.value; paint(); };
    $$('[data-cf]', c).forEach(b => b.onclick = () => {
      state.chargeFilter = b.dataset.cf;
      state.chargeLimit = 20;
      $$('[data-cf]', c).forEach(x => x.classList.toggle('active', x === b));
      paint();
    });
    $('#chgDetectBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await api('/api/sync', { method: 'POST' }); toast('已检测并推进充电数据同步'); await loadViews(); await render(); }
      catch (err) { toast('同步失败：' + err.message); btn.disabled = false; }
    };
    $('#chgRefreshBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await loadViews(); toast('充电记录已刷新'); await render(); }
      catch (err) { toast('刷新失败：' + err.message); btn.disabled = false; }
    };
    paint();
    return;
  }

  if (v === 'footprint') {
    if (!state.geo) c.innerHTML = '<div class="card empty"><div class="big">◌</div>正在加载足迹数据…</div>';
    const geo = await loadGeo();
    if (seq !== renderSeq) return;
    const details = geo.details || [];
    const fr = state.fpRange || (state.fpRange = { from: '', to: '' });
    const mode = state.fpMode || 'all';

    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc">查看车辆路线轨迹、高频路线、起终点分布与全国足迹</p>
        <div class="subpage-controls">
          ${renderDateRangePill('fpDateRange', fr, '选择足迹日期范围')}
        </div>
      </div>
      <div class="card fp-shell">
        <div class="segmented fp-mode-tabs" role="tablist">
          ${[
            ['all', '全部路线', ICO.route],
            ['frequent', '高频路线', ICO.fire],
            ['endpoints', '起终点', ICO.target],
            ['national', '全国足迹', ICO.globe],
          ].map(([k, label, icon]) => `<button type="button" role="tab" class="seg-btn ${mode === k ? 'active' : ''}" data-fpmode="${k}"><span class="seg-ico">${icon}</span>${label}</button>`).join('')}
        </div>
        <div class="fp-split">
          <div class="fp-map-col">
            ${state.config.mapEnabled ? '<div id="footprintMap" class="map-box fp-map-tall"></div><div class="map-toolbar"><span class="muted map-hint" id="fpMapHint"></span></div>' : '<div class="empty">到「设置」开启地图显示。</div>'}
          </div>
          <div class="fp-side-col">
            <div class="fp-kpi-grid" id="fpKpis"></div>
            <div class="fp-overview-card">
              <h4 class="fp-ov-title">行驶概览</h4>
              <div class="kv" id="fpOverviewKv"></div>
              <div id="fpModeExtra" class="fp-mode-extra"></div>
            </div>
          </div>
        </div>
      </div>`;

    const filteredOf = () => details.filter(d => {
      const day = dayKeyOf(d.tripStartTime);
      if (fr.from && day && day < fr.from) return false;
      if (fr.to && day && day > fr.to) return false;
      return true;
    });

    const refresh = () => {
      const list = filteredOf();
      const daySet = new Set(list.map(d => dayKeyOf(d.tripStartTime)).filter(Boolean));
      const km = list.reduce((s, d) => s + Number(d.drivingMileage || 0) / 1000, 0);
      const min = list.reduce((s, d) => s + Number(d.drivingDuration || 0) / 60000, 0);
      const avgSpd = min > 0 ? km / (min / 60) : 0;
      const maxSpd = list.reduce((s, d) => Math.max(s, Number(d.maxSpeed || 0)), 0);
      const maxTripKm = list.reduce((s, d) => Math.max(s, Number(d.drivingMileage || 0) / 1000), 0);
      const totalEnergy = list.reduce((s, d) => s + Number(d.tripEnergyConsumption || 0), 0);
      const avgTripKm = list.length ? km / list.length : 0;

      $('#fpKpis').innerHTML = [
        ['muted', '轨迹里程', `${num(km, 1)} km`],
        ['start', '行驶时长', fmtMinCN(min)],
        ['ok', '平均速度', `${num(avgSpd, 1)} km/h`],
        ['accent', '最高速度', `${num(maxSpd, 1)} km/h`],
      ].map(([tone, label, val]) => `<div class="fp-mini-card">
        <span class="fp-dot-badge is-${tone}"><i></i></span>
        <div class="fp-mini-lbl">${esc(label)}</div>
        <div class="fp-mini-val">${esc(val)}</div>
      </div>`).join('');

      $('#fpOverviewKv').innerHTML = `
        <div><span>轨迹行程</span><b>${list.length} 次</b></div>
        <div><span>平均单程里程</span><b>${esc(num(avgTripKm, 1))} km</b></div>
        <div><span>最长单程里程</span><b>${esc(num(maxTripKm, 1))} km</b></div>
        <div><span>耗电合计</span><b>${esc(num(totalEnergy, 1))} kWh</b></div>`;

      const extra = $('#fpModeExtra');
      const curMode = state.fpMode || 'all';
      const allTracks = geoTracks(geo, { days: list.length ? daySet : new Set(['__none__']) });
      const map = state.map;
      const hint = $('#fpMapHint');

      if (curMode === 'frequent') {
        const pairMap = new Map();
        for (const d of list) {
          const k = `${d.tripStartLocation || '未知起点'} → ${d.tripEndLocation || '未知终点'}`;
          const g = pairMap.get(k) || { k, n: 0, ids: new Set() };
          g.n += 1; g.ids.add(String(d.tripId));
          pairMap.set(k, g);
        }
        const topPairs = [...pairMap.values()].sort((a, b) => b.n - a.n).slice(0, 6);
        const freqIds = new Set(topPairs.filter(x => x.n >= 2).flatMap(x => [...x.ids]));
        const useIds = freqIds.size ? freqIds : new Set(topPairs.slice(0, 3).flatMap(x => [...x.ids]));
        const shownTracks = allTracks.filter(t => useIds.has(String(t.tripId))).map(t => ({ ...t, weight: 3, opacity: 0.92 }));
        if (map && state.config.mapEnabled) map.setTracks(shownTracks);
        if (hint) hint.textContent = `高频路线 · 显示 ${shownTracks.length} 条轨迹`;
        extra.innerHTML = topPairs.length ? `<div class="fp-extra-head">高频路线 Top ${topPairs.length}</div>${topPairs.map((x, i) => `<div class="place-row"><span class="place-idx">${i + 1}</span><span class="place-name${state.showSensitive ? '' : ' is-masked'}">${esc(state.showSensitive ? x.k : `常走路线 #${i + 1}（定位已隐藏）`)}</span><b>${x.n} 次</b></div>`).join('')}` : '';
      } else if (curMode === 'endpoints') {
        const placeCounts = new Map();
        const markers = [];
        for (const t of allTracks) {
          if (t.start) markers.push({ lng: t.start[0], lat: t.start[1], label: t.startLabel ? `起点 · ${t.startLabel}` : '起点' });
          if (t.end) markers.push({ lng: t.end[0], lat: t.end[1], label: t.endLabel ? `终点 · ${t.endLabel}` : '终点' });
        }
        for (const d of list) {
          for (const p of [d.tripStartLocation, d.tripEndLocation]) if (p) placeCounts.set(p, (placeCounts.get(p) || 0) + 1);
        }
        const topPlaces = [...placeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
        if (map && state.config.mapEnabled) { map.setTracks([]); map.setMarkers(markers); }
        if (hint) hint.textContent = `起终点分布 · 共 ${markers.length} 个点位`;
        extra.innerHTML = topPlaces.length ? `<div class="fp-extra-head">常去地点 Top ${topPlaces.length}</div>${topPlaces.map(([p, n], i) => `<div class="place-row"><span class="place-idx">${i + 1}</span><span class="place-name${state.showSensitive ? '' : ' is-masked'}">${esc(state.showSensitive ? p : `常去地点 #${i + 1}（定位已隐藏）`)}</span><b>${n} 次</b></div>`).join('')}` : '';
      } else if (curMode === 'national') {
        const cityMap = new Map();
        for (const d of list) {
          for (const p of [d.tripStartLocation, d.tripEndLocation]) {
            const ct = extractCity(p);
            if (ct) cityMap.set(ct, (cityMap.get(ct) || 0) + 1);
          }
        }
        const cities = [...cityMap.entries()].sort((a, b) => b[1] - a[1]);
        if (map && state.config.mapEnabled) map.setTracks(allTracks);
        if (hint) hint.textContent = `全国足迹 · 覆盖 ${cities.length} 座城市 · ${allTracks.length} 条轨迹`;
        extra.innerHTML = cities.length ? `<div class="fp-extra-head">已点亮城市（${cities.length}）</div><div class="tag-row">${cities.map(([ct, n]) => `<span class="tag"><span>${esc(ct)}</span><b>${n}</b></span>`).join('')}</div>` : '';
      } else {
        if (map && state.config.mapEnabled) map.setTracks(allTracks);
        if (hint) hint.textContent = state.showSensitive ? `全部路线 · ${allTracks.length} 条行程轨迹（点击起终点可看地点）` : `全部路线 · ${allTracks.length} 条行程轨迹（已隐藏定位名称）`;
        extra.innerHTML = '';
      }
    };

    bindDateRangePill($('#fpDateRange'), fr, () => refresh());
    $$('[data-fpmode]', c).forEach(b => b.onclick = () => {
      state.fpMode = b.dataset.fpmode;
      $$('[data-fpmode]', c).forEach(x => x.classList.toggle('active', x === b));
      refresh();
    });
    if (state.config.mapEnabled && $('#footprintMap')) {
      const map = await mountMap($('#footprintMap'));
      if (seq !== renderSeq) { destroyMap(); return; }
    }
    refresh();
    return;
  }

  if (v === 'efficiency') {
    destroyMap();
    if (!state.extremes) {
      c.innerHTML = '<div class="card empty"><div class="big">◌</div>正在计算行程之最…</div>';
      try { state.extremes = await api('/api/extremes'); }
      catch { state.extremes = { items: [] }; }
      if (seq !== renderSeq) return;
    }
    const ex = state.extremes || { items: [] };
    const exItems = ex.items || [];
    const years = [...new Set(months.map(m => String(m.month || m.key || '').slice(0, 4)).filter(Boolean))].sort().reverse();
    if (state.effYear !== 'all' && !years.includes(state.effYear)) state.effYear = 'all';

    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc">查看月度能耗表现、里程耗电趋势与历史行程之最</p>
        <div class="subpage-controls">
          <select id="effYear" class="ctrl-select" aria-label="筛选年份">
            <option value="all" ${state.effYear === 'all' ? 'selected' : ''}>全部年份</option>
            ${years.map(y => `<option value="${esc(y)}" ${state.effYear === y ? 'selected' : ''}>${esc(y)} 年</option>`).join('')}
          </select>
          <select id="effSort" class="ctrl-select" aria-label="排序方式">
            <option value="month_desc" ${state.effSort === 'month_desc' ? 'selected' : ''}>按月份倒序</option>
            <option value="month_asc" ${state.effSort === 'month_asc' ? 'selected' : ''}>按月份正序</option>
            <option value="km_desc" ${state.effSort === 'km_desc' ? 'selected' : ''}>按里程从高到低</option>
            <option value="eff_asc" ${state.effSort === 'eff_asc' ? 'selected' : ''}>按能耗从低到高</option>
          </select>
          <button type="button" class="btn btn-accent" id="effRefreshBtn"><span class="btn-ico">${ICO.refresh}</span>刷新</button>
        </div>
      </div>
      <div class="kpi-strip-4" id="effKpis"></div>
      <div class="card tl-panel">
        <div class="tl-panel-head">
          <h3>能效台账</h3>
          <span class="tl-count" id="effMeta"></span>
        </div>
        <div class="underline-tabs" role="tablist">
          ${[['monthly', '月度明细'], ['trend', '趋势对比'], ['extremes', '行程之最']].map(([k, label]) => `<button type="button" role="tab" class="u-tab ${state.effTab === k ? 'active' : ''}" data-etab="${k}">${label}</button>`).join('')}
        </div>
        <div id="effTabBody"></div>
      </div>`;

    const exCard = it => {
      const val = typeof it.value === 'number' ? num(it.value, it.digits ?? 1) : String(it.value);
      const sub = state.showSensitive ? `${it.date} · ${it.from || '—'} → ${it.to || '—'}` : it.date;
      return `<button type="button" class="extreme-card" data-trip="${esc(it.tripId)}" data-date="${esc(it.date)}" title="点击查看该行程">
        <span class="x-label">${esc(it.label)}</span>
        <b>${esc(val)}${it.unit ? `<small>${esc(it.unit)}</small>` : ''}</b>
        <em class="x-sub">${esc(sub)}</em>
      </button>`;
    };
    const exGroup = (title, keys) => {
      const list = keys.map(k => exItems.find(x => x.key === k)).filter(Boolean);
      if (!list.length) return '';
      return `<div class="extreme-group"><h4>${esc(title)}</h4><div class="extremes-grid">${list.map(exCard).join('')}</div></div>`;
    };

    const paint = () => {
      const scoped = months.filter(m => state.effYear === 'all' || String(m.month || m.key || '').startsWith(state.effYear));
      const totalKm = scoped.reduce((s, m) => s + Number(m.commonStats?.monthMileage || 0), 0);
      const totalKwh = scoped.reduce((s, m) => s + Number(m.energyStats?.totalEnergyConsumption || 0), 0);
      const avgList = scoped.map(m => Number(m.energyStats?.avgEnergyConsumption)).filter(n => Number.isFinite(n) && n > 0);
      const bestList = scoped.map(m => Number(m.energyStats?.bestEnergyConsumption)).filter(n => Number.isFinite(n) && n > 0);
      const avgEff = totalKm > 0 && totalKwh > 0
        ? (totalKwh / totalKm) * 100
        : (avgList.length ? avgList.reduce((a, b) => a + b, 0) / avgList.length : Number(sum.energyStat?.avyEnergyConsumption || 0));
      const bestEff = bestList.length ? Math.min(...bestList) : (avgList.length ? Math.min(...avgList) : null);
      const kpiBox = (icon, tone, label, valHtml) => `<div class="card kpi-ico-card">
        <div class="kpi-ico-badge is-${tone}">${icon}</div>
        <div class="kpi-ico-main"><div class="kpi-ico-lbl">${esc(label)}</div><div class="kpi-ico-val">${valHtml}</div></div>
      </div>`;
      $('#effKpis').innerHTML = [
        kpiBox(ICO.speed, 'accent', '月报总里程', `<b>${esc(num(totalKm, 1))}</b><small>km</small>`),
        kpiBox(ICO.bolt, 'start', '平均能耗', `<b>${avgEff > 0 ? esc(num(avgEff, 1)) : '—'}</b><small>kWh/100km</small>`),
        kpiBox(ICO.flame, 'ok', '最佳月均能耗', `<b>${bestEff != null ? esc(num(bestEff, 1)) : '—'}</b><small>kWh/100km</small>`),
        kpiBox(ICO.cal, 'muted', '月报总耗电', `<b>${esc(num(totalKwh, 1))}</b><small>kWh</small>`),
      ].join('');

      const body = $('#effTabBody');
      if (state.effTab === 'trend') {
        $('#effMeta').textContent = `共 ${scoped.length} 个月度样本`;
        body.innerHTML = scoped.length
          ? `<div class="sub-tab-body grid2">
              <div class="sub-box">
                <div class="card-head"><h4>月度里程趋势</h4><span class="card-meta">km</span></div>
                ${bars(scoped, x => String(x.month || x.key).slice(2, 4) + '/' + String(x.month || x.key).slice(4, 6), x => Number(x.commonStats?.monthMileage || 0), 14, ' km')}
              </div>
              <div class="sub-box">
                <div class="card-head"><h4>月度平均能耗</h4><span class="card-meta">kWh/100km</span></div>
                ${bars(scoped, x => String(x.month || x.key).slice(2, 4) + '/' + String(x.month || x.key).slice(4, 6), x => Number(x.energyStats?.avgEnergyConsumption || 0), 14, ' kWh/100km')}
              </div>
            </div>`
          : empty('暂无月度趋势数据，请先同步');
        bindBars(body);
        return;
      }

      if (state.effTab === 'extremes') {
        $('#effMeta').textContent = exItems.length ? `已统计 ${ex.total ?? exItems.length} 条行程` : '暂无行程极值';
        body.innerHTML = exItems.length
          ? `<div class="sub-tab-body"><div class="sub-box">
              <p class="note">基于已入库 ${esc(ex.total ?? exItems.length)} 条行程详情计算${ex.speedMinKm ? `；最高速度仅统计 ${esc(ex.speedMinKm)} km 以上行程，避免短途 GPS 跳变` : ''}。点击卡片可查看对应行程。</p>
              ${exGroup('里程与时长', ['longest', 'shortest', 'longestTime', 'shortestTime'])}
              ${exGroup('出发与抵达', ['earliestStart', 'latestStart', 'earliestEnd', 'latestEnd'])}
              ${exGroup('速度', ['topSpeed', 'fastestAvg', 'slowestAvg'])}
            </div></div>`
          : empty('暂无行程之最数据，请先同步行程详情');
        $$('.extreme-card', body).forEach(el => el.onclick = async () => {
          const date = el.dataset.date || '';
          state.selectedTripId = el.dataset.trip || '';
          state.tripDrawerOpen = true;
          state.tripFilter = 'all';
          if (/^\d{4}-\d{2}-\d{2}$/.test(date)) state.tripRange = { from: date, to: date };
          state.view = 'trips';
          await render();
        });
        return;
      }

      const sorted = scoped.slice().sort((a, b) => {
        const ya = String(a.month || a.key || ''), yb = String(b.month || b.key || '');
        if (state.effSort === 'month_asc') return ya.localeCompare(yb);
        if (state.effSort === 'km_desc') return Number(b.commonStats?.monthMileage || 0) - Number(a.commonStats?.monthMileage || 0);
        if (state.effSort === 'eff_asc') return (Number(a.energyStats?.avgEnergyConsumption) || 999) - (Number(b.energyStats?.avgEnergyConsumption) || 999);
        return yb.localeCompare(ya);
      });
      $('#effMeta').textContent = `共 ${sorted.length} 个月度记录`;
      if (!sorted.length) {
        body.innerHTML = empty('暂无月度统计，请先同步');
        return;
      }
      body.innerHTML = `<div class="tl-list">${sorted.map((m, idx) => {
        const cs = m.commonStats || {}, es = m.energyStats || {}, ds = m.dayStats || {};
        const ym = String(m.month || m.key || '');
        const yr = ym.slice(0, 4) || '—', mo = ym.slice(4, 6) || '—';
        return `<div class="tl-row">
          <div class="tl-date"><b>${esc(mo)}月</b><span>${esc(yr)}年</span></div>
          <div class="tl-rail" aria-hidden="true"><i class="tl-dot${idx === 0 ? ' is-start' : ''}"></i></div>
          <div class="tl-card eff-tl-card">
            <div class="eff-tl-head">
              <b>${esc(yr)}年${esc(mo)}月</b>
              <span class="pill-tag is-start">活跃 ${esc(cs.availDays ?? '—')} 天</span>
            </div>
            <div class="eff-tl-stat">
              <div class="eff-tl-val is-accent"><b>${esc(num(cs.monthMileage, 1))}</b><small>km</small></div>
              <div class="chg-sub">月度里程</div>
            </div>
            <div class="eff-tl-stat">
              <div class="eff-tl-val"><b>${esc(num(es.avgEnergyConsumption, 1))}</b><small>kWh/100km</small></div>
              <div class="chg-sub">平均能耗</div>
            </div>
            <div class="eff-tl-stat">
              <div class="eff-tl-val"><b>${esc(num(es.bestEnergyConsumption, 1))}</b><small>kWh/100km</small></div>
              <div class="chg-sub">最佳能耗 · 单次最远 ${esc(num(ds.maxTripMileage, 1))} km</div>
            </div>
            <div class="eff-tl-stat">
              <div class="eff-tl-val"><b>${esc(num(es.totalEnergyConsumption, 1))}</b><small>kWh</small></div>
              <div class="chg-sub">月度总耗电</div>
            </div>
          </div>
        </div>`;
      }).join('')}</div>`;
    };

    $('#effYear').onchange = e => { state.effYear = e.target.value; paint(); };
    $('#effSort').onchange = e => { state.effSort = e.target.value; paint(); };
    $$('[data-etab]', c).forEach(b => b.onclick = () => {
      state.effTab = b.dataset.etab;
      $$('[data-etab]', c).forEach(x => x.classList.toggle('active', x === b));
      paint();
    });
    $('#effRefreshBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await loadViews(); toast('能效数据已刷新'); await render(); }
      catch (err) { toast('刷新失败：' + err.message); btn.disabled = false; }
    };
    paint();
    return;
  }

  if (v === 'status') {
    destroyMap();
    const gearMap = { 0: 'P', 1: 'R', 2: 'N', 3: 'D' };
    const gearText = st.gear == null ? '—' : (gearMap[st.gear] ?? String(st.gear));
    const onOff = val => val == null ? '—' : (Number(val) ? '开启' : '关闭');
    const lockText = st.lock == null ? '—' : st.lock === 1 ? '已解锁' : st.lock === 2 ? '已锁定' : `状态 ${st.lock}`;
    const lockTone = st.lock === 2 ? 'ok' : st.lock === 1 ? 'warn' : '';
    const trunkText = st.trunk == null ? '—' : st.trunk === 0 ? '关闭' : st.trunk === 6 ? '开启' : st.trunk === 2 ? '正在关闭' : st.trunk === 5 ? '正在开启' : `状态 ${st.trunk}`;
    const trunkTone = st.trunk === 0 ? '' : st.trunk === 6 ? 'warn' : '';
    const winText = val => val == null ? '—' : Number(val) === 0 ? '关闭' : `开启 ${num(val, 0)}%`;
    const winTone = val => val == null ? '' : (Number(val) === 0 ? '' : 'warn');
    const tire = st.tireKpa || {};
    const tireCard = (label, val) => infoCard(label, val == null ? '—' : num(val, 0), { unit: val == null ? '' : 'kPa', stat: true, tone: val != null && val < 230 ? 'warn' : '' });
    const bootTone = Number(st.remoteStart) ? 'warn' : '';
    const groups = [
      { key: 'power', title: '电量与续航', meta: st.timestamp ? `数据时间 ${dt(st.timestamp)}` : '', items: [
        infoCard('剩余电量', st.batteryLevel != null ? num(st.batteryLevel, 0) : '—', { unit: '%', stat: true, tone: 'data' }),
        infoCard('预估续航', st.remainingRange != null ? num(st.remainingRange, 0) : '—', { unit: 'km', stat: true }),
        infoCard('累计里程', st.totalMileage != null ? num(st.totalMileage, 0) : '—', { unit: 'km', stat: true }),
        infoCard('当前车速', st.speed != null ? num(st.speed, 0) : '—', { unit: 'km/h', stat: true }),
        infoCard('档位', gearText, { stat: true }),
      ] },
      { key: 'cabin', title: '空调与座舱', items: [
        infoCard('车内温度', st.inTemp != null ? num(st.inTemp, 0) : '—', { unit: '°C', stat: true }),
        infoCard('目标温度', st.targetTemp != null ? num(st.targetTemp, 0) : '—', { unit: '°C', stat: true }),
        infoCard('空调', onOff(st.acOn), { tone: Number(st.acOn) ? 'ok' : '' }),
        infoCard('空调除霜', onOff(st.defrost), { tone: Number(st.defrost) ? 'ok' : '' }),
        infoCard('极速制冷', onOff(st.maxCool), { tone: Number(st.maxCool) ? 'ok' : '' }),
        infoCard('极速制热', onOff(st.maxHeat), { tone: Number(st.maxHeat) ? 'ok' : '' }),
      ] },
      { key: 'doors', title: '车门与车窗', items: [
        infoCard('车门锁', lockText, { tone: lockTone }),
        infoCard('电动后备箱', trunkText, { tone: trunkTone }),
        infoCard('主驾车窗', winText(st.windows?.fl), { tone: winTone(st.windows?.fl) }),
        infoCard('副驾车窗', winText(st.windows?.fr), { tone: winTone(st.windows?.fr) }),
        infoCard('左后车窗', winText(st.windows?.rl), { tone: winTone(st.windows?.rl) }),
        infoCard('右后车窗', winText(st.windows?.rr), { tone: winTone(st.windows?.rr) }),
      ] },
      { key: 'tires', title: '四轮胎压', items: [
        tireCard('主驾胎压', tire.fl), tireCard('副驾胎压', tire.fr), tireCard('左后胎压', tire.rl), tireCard('右后胎压', tire.rr),
      ] },
      { key: 'cabin', title: '车辆状态', items: [
        infoCard('远程启动', st.remoteStart == null ? '—' : Number(st.remoteStart) ? '已启动' : '未启动', { tone: bootTone }),
        infoCard('上次远程启动', st.lastRemoteStart ? fmtSync(st.lastRemoteStart) : '—'),
      ] },
    ];
    const kpiBox = (icon, tone, label, valHtml) => `<div class="card kpi-ico-card">
      <div class="kpi-ico-badge is-${tone}">${icon}</div>
      <div class="kpi-ico-main"><div class="kpi-ico-lbl">${esc(label)}</div><div class="kpi-ico-val">${valHtml}</div></div>
    </div>`;

    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc">实时掌握电量续航、座舱空调、门窗锁止与四轮胎压</p>
        <div class="subpage-controls">
          ${st.timestamp ? `<span class="tl-count">数据时间 ${esc(dt(st.timestamp))}</span>` : ''}
          <button type="button" class="btn" id="stSyncBtn"><span class="btn-ico">${ICO.bolt}</span>同步车况</button>
          <button type="button" class="btn btn-accent" id="stRefreshBtn"><span class="btn-ico">${ICO.refresh}</span>刷新</button>
        </div>
      </div>
      <div class="kpi-strip-4">
        ${kpiBox(ICO.bolt, 'accent', '剩余电量', `<b>${st.batteryLevel != null ? esc(num(st.batteryLevel, 0)) : '—'}</b><small>%</small>`)}
        ${kpiBox(ICO.speed, 'start', '预估续航', `<b>${st.remainingRange != null ? esc(num(st.remainingRange, 0)) : '—'}</b><small>km</small>`)}
        ${kpiBox(ICO.flame, 'ok', '车内温度', `<b>${st.inTemp != null ? esc(num(st.inTemp, 0)) : '—'}</b><small>°C${st.targetTemp != null ? ' · 设定 ' + esc(num(st.targetTemp, 0)) + '°C' : ''}</small>`)}
        ${kpiBox(ICO.car, 'muted', '档位与门锁', `<b>${esc(gearText)}</b><small>${esc(lockText)}</small>`)}
      </div>
      <div class="card tl-panel">
        <div class="tl-panel-head">
          <h3>实时状态明细</h3>
          <span class="tl-count">${esc(st.timestamp ? '更新于 ' + dt(st.timestamp) : '等待首次同步')}</span>
        </div>
        <div class="underline-tabs" role="tablist">
          ${[['all', '全部状态'], ['cabin', '空调与座舱'], ['doors', '车门与车窗'], ['tires', '四轮胎压']].map(([k, label]) => `<button type="button" role="tab" class="u-tab ${state.statusTab === k ? 'active' : ''}" data-stab="${k}">${label}</button>`).join('')}
        </div>
        <div id="statusTabBody"></div>
      </div>
      <p class="note page-note">字段来自 refreshResults 的 iids 数组，每次同步刷新一次；仅展示含义已确认且有值的状态。</p>`;

    const paint = () => {
      const shown = state.statusTab === 'all' ? groups : groups.filter(g => g.key === state.statusTab);
      $('#statusTabBody').innerHTML = `<div class="sub-tab-body">${shown.map(g => `<div class="sub-box">
        <div class="card-head"><h4>${esc(g.title)}</h4>${g.meta ? `<span class="card-meta">${esc(g.meta)}</span>` : ''}</div>
        <div class="info-grid">${g.items.join('')}</div>
      </div>`).join('')}</div>`;
    };
    $$('[data-stab]', c).forEach(b => b.onclick = () => {
      state.statusTab = b.dataset.stab;
      $$('[data-stab]', c).forEach(x => x.classList.toggle('active', x === b));
      paint();
    });
    $('#stSyncBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await api('/api/sync', { method: 'POST' }); toast('已同步最新车况'); await loadViews(); await render(); }
      catch (err) { toast('同步失败：' + err.message); btn.disabled = false; }
    };
    $('#stRefreshBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await loadViews(); toast('车况已刷新'); await render(); }
      catch (err) { toast('刷新失败：' + err.message); btn.disabled = false; }
    };
    paint();
    return;
  }

  if (v === 'settings') {
    destroyMap();
    const [, s, a] = await Promise.all([
      loadRecords(state.source || ''),
      api('/api/auth/status'),
      api('/api/account').catch(() => ({})),
    ]);
    if (seq !== renderSeq) return;
    const lastSync = fmtSync(s.cursor?.lastOk || s.cursor?.lastRun);
    const totalRecords = (V.counts || []).reduce((n, x) => n + Number(x.n || 0), 0);
    const countTags = (V.counts || []).map(x => `<span class="tag"><span>${esc(x.source)}</span><b>${esc(x.n)}</b></span>`).join('');
    const sources = [...new Set([
      ...(V.counts || []).map(x => x.source),
      ...state.records.map(r => r.source),
      ...(state.source ? [state.source] : []),
    ].filter(Boolean))].sort();
    const opts = ['', ...sources].map(x => `<option value="${esc(x)}" ${state.source === x ? 'selected' : ''}>${esc(x || '全部接口')}</option>`).join('');
    const engineLabel = state.config.mapEnabled
      ? (state.config.mapProvider === 'amap' && state.config.amapKeyConfigured ? '高德 JS API' : '免 Key 瓦片')
      : '已关闭';
    const kpiBox = (icon, tone, label, valHtml) => `<div class="card kpi-ico-card">
      <div class="kpi-ico-badge is-${tone}">${icon}</div>
      <div class="kpi-ico-main"><div class="kpi-ico-lbl">${esc(label)}</div><div class="kpi-ico-val">${valHtml}</div></div>
    </div>`;

    c.innerHTML = `
      <div class="subpage-head">
        <p class="subpage-desc">管理小米账号绑定、数据同步、原始记录及地图与安全配置</p>
        <div class="subpage-controls">
          <button type="button" class="btn" id="setSyncBtn"><span class="btn-ico">${ICO.refresh}</span>立即同步</button>
          <button type="button" class="btn btn-accent" id="exportBtn">导出全量原格式 JSON</button>
        </div>
      </div>
      <div class="kpi-strip-4">
        ${kpiBox(ICO.car, s.bound ? 'ok' : 'accent', '小米账号', `<b>${s.bound ? '已绑定' : '未绑定'}</b>`)}
        ${kpiBox(ICO.bolt, 'start', '当前同步阶段', `<b>${esc(stageLabel(s.cursor?.phase))}</b>`)}
        ${kpiBox(ICO.cal, 'muted', '原始记录总数', `<b>${esc(totalRecords)}</b><small>条</small>`)}
        ${kpiBox(ICO.globe, 'accent', '地图引擎', `<b>${esc(engineLabel)}</b>`)}
      </div>
      <div class="card tl-panel">
        <div class="tl-panel-head">
          <h3>系统配置与数据管理</h3>
          <span class="tl-count">最后同步：${esc(lastSync)}</span>
        </div>
        <div class="underline-tabs" role="tablist">
          ${[['account', '账号与同步'], ['records', '原始记录'], ['security', '地图与安全']].map(([k, label]) => `<button type="button" role="tab" class="u-tab ${state.settingsTab === k ? 'active' : ''}" data-settab="${k}">${label}</button>`).join('')}
        </div>
        <div id="settingsTabBody"></div>
      </div>`;

    const paint = () => {
      const body = $('#settingsTabBody');
      if (state.settingsTab === 'records') {
        body.innerHTML = `<div class="sub-tab-body"><div class="sub-box">
          <div class="card-head"><h4>原始记录浏览器（小米原格式）</h4><span class="card-meta">当前显示 ${state.records.length} 条</span></div>
          <div class="toolbar"><select id="srcSel">${opts}</select></div>
          <div class="table-wrap table-scroll"><table class="record-table"><colgroup><col style="width:20%"><col style="width:27%"><col style="width:12%"><col style="width:41%"></colgroup><thead><tr><th>接口</th><th>主键</th><th>日期</th><th>原始 JSON</th></tr></thead><tbody>${state.records.slice(0, 60).map(r => `<tr><td>${esc(r.source)}</td><td>${esc(r.biz_key)}</td><td>${esc(r.occurred_on || '-')}</td><td><div class="raw">${esc(r.raw_json.slice(0, 220))}${r.raw_json.length > 220 ? '…' : ''}</div></td></tr>`).join('')}</tbody></table></div>
        </div></div>`;
        $('#srcSel').onchange = async e => { state.source = e.target.value; await render(); };
        return;
      }

      if (state.settingsTab === 'security') {
        body.innerHTML = `<div class="sub-tab-body grid2 settings-grid">
          <div class="sub-box">
            <h4>地图与展示设置</h4>
            <div class="kv">
              <div><span>显示地图</span><button id="mapToggle" type="button" class="switch-btn ${state.config.mapEnabled ? 'is-on' : ''}" role="switch" aria-checked="${state.config.mapEnabled ? 'true' : 'false'}" aria-label="显示地图" title="${state.config.mapEnabled ? '已开启，点击关闭' : '已关闭，点击开启'}"></button></div>
              <div><span>行程轨迹回放</span><button id="replayToggle" type="button" class="switch-btn ${state.config.replayEnabled ? 'is-on' : ''}" role="switch" aria-checked="${state.config.replayEnabled ? 'true' : 'false'}" aria-label="行程轨迹回放" title="${state.config.replayEnabled ? '已开启，点击关闭' : '已关闭，点击开启'}"></button></div>
              <div><span>地图服务</span><b>${state.config.amapKeyConfigured ? '高德 Key 已配置（可选 JS API）' : '免 Key 高德瓦片'}</b></div>
              <div><span>当前引擎</span><b>${esc(state.map?.engine || (state.config.mapProvider === 'amap' && state.config.amapKeyConfigured ? '高德地图 JS API' : '免 Key 高德瓦片'))}</b></div>
            </div>
            <div class="toolbar"><select id="mapProvider">
              <option value="tiles" ${state.config.mapProvider !== 'amap' ? 'selected' : ''}>免 Key 高德瓦片（默认，无需密钥）</option>
              <option value="amap" ${state.config.mapProvider === 'amap' ? 'selected' : ''}>高德官方 JS API（需 Secret Key）</option>
            </select><button id="mapProviderSave" class="btn">保存引擎</button></div>
            <p class="note">高德 Key 与安全密钥仅存 Cloudflare Worker Secret（AMAP_KEY / AMAP_SECURITY_CODE），不入库；关闭地图则行程与足迹页不显示地图。轨迹回放需同时启用高德官方 JS API 引擎。</p>
            <p id="mapMsg" class="err"></p>
          </div>
          <div class="sub-box">
            <h4>修改管理账号</h4>
            <form id="pwdForm" class="form">
              <label>当前用户名<input id="curUser" type="text" required autocomplete="username" value="${esc(a.username || 'admin')}" /></label>
              <label>当前密码<input id="oldPwd" type="password" required autocomplete="current-password" /></label>
              <label>新用户名（可选，留空不改）<input id="newUser" type="text" autocomplete="username" placeholder="3~32 位字母/数字/_.-" /></label>
              <label>新密码（至少 6 位）<input id="newPwd" type="password" required minlength="6" autocomplete="new-password" /></label>
              <label>确认新密码<input id="newPwd2" type="password" required minlength="6" autocomplete="new-password" /></label>
              <button class="btn primary" type="submit">保存并重新登录</button>
            </form>
            <p class="note">忘记密码：用 Cloudflare API Token 运行 <code>scripts/reset-password.sh</code> 重置，无需旧密码。</p>
            <p id="pwdMsg" class="err"></p>
          </div>
        </div>`;
        $('#mapToggle').onclick = async () => {
          try {
            const r = await api('/api/settings', { method: 'POST', body: JSON.stringify({ mapEnabled: !state.config.mapEnabled }) });
            state.config.mapEnabled = r.mapEnabled;
            destroyMap();
            toast(r.mapEnabled ? '地图已开启' : '地图已关闭');
            await render();
          } catch (e) { $('#mapMsg').textContent = e.message; }
        };
        $('#replayToggle').onclick = async () => {
          $('#mapMsg').textContent = '';
          if (!state.config.amapKeyConfigured || state.config.mapProvider !== 'amap') {
            $('#mapMsg').textContent = '需先配置高德 Key 并保存为「高德官方 JS API」引擎'; return;
          }
          try {
            const r = await api('/api/settings', { method: 'POST', body: JSON.stringify({ replayEnabled: !state.config.replayEnabled }) });
            state.config.replayEnabled = r.replayEnabled;
            toast(r.replayEnabled ? '轨迹回放已开启' : '轨迹回放已关闭');
            await render();
          } catch (e) { $('#mapMsg').textContent = e.message; }
        };
        $('#mapProviderSave').onclick = async () => {
          try {
            const provider = $('#mapProvider').value;
            if (provider === 'amap' && !state.config.amapKeyConfigured) { $('#mapMsg').textContent = '未配置 AMAP_KEY Secret，将使用免 Key 瓦片'; }
            await api('/api/settings', { method: 'POST', body: JSON.stringify({ mapProvider: provider }) });
            state.config.mapProvider = provider;
            destroyMap();
            toast('地图引擎已切换');
            await render();
          } catch (e) { $('#mapMsg').textContent = e.message; }
        };
        $('#pwdForm').onsubmit = async e => {
          e.preventDefault();
          const msg = $('#pwdMsg'); msg.textContent = '';
          if ($('#newPwd').value !== $('#newPwd2').value) { msg.textContent = '两次输入的新密码不一致'; return; }
          try {
            await api('/api/password', { method: 'POST', body: JSON.stringify({
              username: $('#curUser').value,
              newUsername: $('#newUser').value.trim() || undefined,
              oldPassword: $('#oldPwd').value,
              newPassword: $('#newPwd').value,
            }) });
            toast('账号已更新，请用新凭据登录');
            $('#user').value = $('#newUser').value.trim() || $('#curUser').value;
            showLogin();
          } catch (err) { msg.textContent = err.message; }
        };
        return;
      }

      body.innerHTML = `<div class="sub-tab-body grid2 settings-grid">
        <div class="sub-box">
          <h4>小米账号绑定</h4>
          <div class="info-grid">
            ${infoCard('绑定状态', s.bound ? '已绑定' : '未绑定', { tone: s.bound ? 'ok' : 'warn' })}
            ${infoCard('账号 userId', s.bound ? s.userId : '—')}
          </div>
          <p class="muted">${s.bound ? '凭据加密存储于 D1，不进 git；其他端重新扫码可能顶替登录态，失效时在此重新绑定。' : '尚未绑定。使用小米手机上的小米汽车 App 扫码，凭据加密存储，不进 git。'}</p>
          <div class="toolbar"><button id="qrBtn" class="btn primary">生成登录二维码</button></div>
          <div id="qrArea"></div>
        </div>
        <div class="sub-box">
          <h4>同步状态</h4>
          <div class="info-grid">
            ${infoCard('最后同步', lastSync)}
            ${infoCard('当前阶段', stageLabel(s.cursor?.phase))}
            ${infoCard('原始记录', totalRecords, { unit: '条' })}
            ${infoCard('自动同步', '每小时')}
          </div>
          <div class="tag-row">${countTags || '<span class="muted">暂无原始记录</span>'}</div>
          <details class="cursor-detail"><summary>同步游标详情</summary><pre class="json">${esc(JSON.stringify(s.cursor || {}, null, 2))}</pre></details>
          <p class="note">Cron 每小时自动推进，按主键去重补拉缺失历史。${s.cursor?.lastError ? '上次异常：' + esc(s.cursor.lastError) : ''}</p>
        </div>
      </div>`;
      $('#qrBtn').onclick = startQrLogin;
    };

    $$('[data-settab]', c).forEach(b => b.onclick = () => {
      state.settingsTab = b.dataset.settab;
      $$('[data-settab]', c).forEach(x => x.classList.toggle('active', x === b));
      paint();
    });
    $('#setSyncBtn').onclick = async e => {
      const btn = e.currentTarget;
      btn.disabled = true;
      try { await api('/api/sync', { method: 'POST' }); toast('已推进一批同步'); await loadViews(); await render(); }
      catch (err) { toast('同步失败：' + err.message); btn.disabled = false; }
    };
    $('#exportBtn').onclick = () => { location.href = '/api/export'; };
    paint();
    return;
  }
}

async function runContinuousTripSync() {
  if (state.tripSyncing) {
    state.tripSyncStop = true;
    state.tripSyncProgress = '正在停止同步…';
    const desc = $('#tripSyncDesc');
    if (desc) desc.textContent = state.tripSyncProgress;
    toast('将在当前批次完成后停止同步');
    return;
  }
  state.tripSyncing = true;
  state.tripSyncStop = false;
  state.tripSyncProgress = '正在启动连续同步…';
  const syncUi = () => {
    const desc = $('#tripSyncDesc');
    if (desc) desc.textContent = state.tripSyncing ? state.tripSyncProgress : '筛选行程记录、查看汇总统计与单次行程详情';
    const btn = $('#tripSyncBtn');
    if (btn) {
      btn.className = state.tripSyncing ? 'btn' : 'btn btn-accent';
      btn.innerHTML = state.tripSyncing
        ? `<span class="btn-ico">${ICO.close}</span>停止同步`
        : `<span class="btn-ico">${ICO.refresh}</span>同步行程`;
    }
  };
  const fmtProgress = (cur, cnt) => {
    const stg = stageLabel(cur?.phase);
    const total = Array.isArray(cur?.activeDays) ? cur.activeDays.length : 0;
    const done = total ? Math.min(total, Number(cur?.dayIdx || 0)) : 0;
    const dayPart = (cur?.phase === 'trip_days' || cur?.phase === 'details') && total ? ` ${done}/${total} 天` : '';
    const cntPart = cnt ? ` · 已入库 ${cnt} 条` : '';
    return `连续同步中 · ${stg}${dayPart}${cntPart}`;
  };
  syncUi();

  let stoppedByUser = false;
  let completed = false;
  let viewsFresh = false;
  let lastCnt = (state.views?.counts || []).find(x => x.source === 'trip/detail')?.n || 0;
  try {
    for (let round = 0; round < 120; round++) {
      if (state.tripSyncStop) { stoppedByUser = true; break; }
      const r = await api('/api/sync', { method: 'POST' });
      const cur = r.cursor || {};
      state.cursor = cur;
      viewsFresh = false;
      const isDone = !!(r.done || cur.phase === 'done');
      const shouldRefresh = isDone || round === 0 || round % 2 === 1;
      if (shouldRefresh) {
        await loadViews();
        viewsFresh = true;
        lastCnt = (state.views?.counts || []).find(x => x.source === 'trip/detail')?.n || lastCnt;
        state.tripSyncProgress = fmtProgress(cur, lastCnt);
        if (state.view === 'trips' && !state.tripDrawerOpen) {
          await loadGeo();
          await render();
        } else {
          syncUi();
        }
      } else {
        state.tripSyncProgress = fmtProgress(cur, lastCnt);
        syncUi();
      }
      if (isDone) { completed = true; break; }
      if (state.tripSyncStop) { stoppedByUser = true; break; }
    }
    if (!viewsFresh) {
      await loadViews();
      lastCnt = (state.views?.counts || []).find(x => x.source === 'trip/detail')?.n || lastCnt;
    }
    if (completed) toast(`全部行程同步完成，共入库 ${lastCnt} 条`);
    else if (stoppedByUser) toast(`已停止同步，当前已入库 ${lastCnt} 条行程`);
    else toast(`已连续同步 120 批（当前 ${lastCnt} 条），可再次点击继续`);
  } catch (err) {
    toast('同步中断：' + err.message);
  } finally {
    state.tripSyncing = false;
    state.tripSyncStop = false;
    state.tripSyncProgress = '';
    if (state.view === 'trips' && !state.tripDrawerOpen) {
      try { await loadGeo(); } catch {}
      await render();
    } else {
      syncUi();
    }
  }
}

async function loadRecords(source = '') {
  const d = await api(`/api/records?source=${encodeURIComponent(source)}&limit=60`);
  state.records = d.rows || []; state.source = source;
}

async function startQrLogin() {
  const area = $('#qrArea');
  area.innerHTML = '<p class="muted">正在获取二维码…</p>';
  try {
    const q = await api('/api/auth/qr-init', { method: 'POST' });
    area.innerHTML = `<div class="qr-box"><img src="${esc(q.qr)}" alt="小米登录二维码" /><p class="muted">用小米汽车 App 扫码 · ${q.timeout}s</p><a class="btn" href="${esc(q.loginUrl)}" target="_blank">无法扫码？打开登录链接</a></div>`;
    const deadline = Date.now() + q.timeout * 1000;
    const poll = async () => {
      if (Date.now() > deadline) { area.innerHTML += '<p class="err">二维码已过期</p>'; return; }
      try {
        const r = await api('/api/auth/qr-poll', { method: 'POST' });
        if (r.scanned) { toast('绑定成功'); await loadViews(); await render(); return; }
      } catch (e) { area.innerHTML += `<p class="err">${esc(e.message)}</p>`; return; }
      setTimeout(poll, 3000);
    };
    setTimeout(poll, 3000);
  } catch (e) { area.innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

async function boot() {
  $('#loginForm').onsubmit = async e => {
    e.preventDefault();
    $('#loginErr').textContent = '';
    try { await api('/api/login', { method: 'POST', body: JSON.stringify({ username: $('#user').value.trim(), password: $('#pwd').value }) }); await enter(); }
    catch (err) { $('#loginErr').textContent = err.message; }
  };
  $('#menuBtn').onclick = e => { e.stopPropagation(); setMenu($('#appMenu').classList.contains('hidden')); };
  document.addEventListener('click', e => { if (!e.target.closest || !e.target.closest('.menu-wrap')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  const togglePrivacy = async () => {
    state.showSensitive = !state.showSensitive;
    applyPrivacyUi();
    updateVehicleMeta();
    toast(state.showSensitive ? '已显示车牌与定位名称' : '已隐藏车牌与定位名称（分享模式）');
    if (state.views) await render();
  };
  const privacyBtn = $('#privacyBtn');
  if (privacyBtn) privacyBtn.onclick = () => togglePrivacy();
  const menuPrivacy = $('#menuPrivacy');
  if (menuPrivacy) menuPrivacy.onclick = () => { setMenu(false); togglePrivacy(); };
  $('#menuTheme').onclick = () => {
    applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
    setMenu(false);
  };
  $('#menuSettings').onclick = async () => { setMenu(false); state.view = 'settings'; await render(); };
  $('#menuLogout').onclick = async () => { setMenu(false); await api('/api/logout', { method: 'POST' }); showLogin(); };
  const doSync = async () => {
    const item = $('#menuSync'), label = $('#menuSyncLabel');
    if (item.disabled) return;
    item.disabled = true;
    const old = label.textContent;
    label.textContent = '同步中…';
    try { await api('/api/sync', { method: 'POST' }); toast('已推进一批同步'); await loadViews(); await render(); }
    catch (e) { toast('同步失败：' + e.message); label.textContent = old; }
    finally { item.disabled = false; }
  };
  $('#menuSync').onclick = async () => { setMenu(false); await doSync(); };
  const brandHome = $('#brandHome');
  if (brandHome) brandHome.onclick = async e => { e.preventDefault(); state.view = 'dashboard'; await render(); };
  $$('#nav button').forEach(b => b.onclick = async () => { state.view = b.dataset.view; await render(); });
  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      if (state.view === 'dashboard' && state.views?.mileage && $('#mileageChart')) drawMileageChart(state.views.mileage);
    }, 140);
  });
  applyTheme(localStorage.getItem('evv_theme') || 'light', false);
  applyPrivacyUi();
  const s = await api('/api/session');
  if (s.ok) await enter(); else showLogin();
}
async function enter() {
  showApp();
  await loadViews();
  await render();
}
boot().catch(e => toast(e.message));
