import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseDebtSheetCsv, SHEET_CSV_URL, SHEET_EDIT_URL } from './src/services/googleSheets';
import type { SheetStatsResponse } from './src/types/temple';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const SHEET_TTL_MS = 120_000;
let sheetCache: { at: number; payload: SheetStatsResponse | null } = { at: 0, payload: null };

interface OnlinePlayer {
  id: string;
  name: string;
  unit: string;
  avatar: string;
  robe: string;
  x: number;
  z: number;
  pose: string;
  chat: string;
  _chatAt: number;
  _seen: number;
}

interface WorldEvent {
  id: string;
  kind: string;
  text: string;
  _t: number;
}

const onlinePlayers = new Map<string, OnlinePlayer>();
const worldEvents: WorldEvent[] = [];
const lanterns = [
  {
    id: 'seed-1',
    name: 'FPT Vũng Tàu',
    unit: 'Phương Nam',
    wish: 'Cầu chúc anh em FPT luôn mạnh khỏe, bình an, vạn sự hanh thông!',
    color: 'gold',
    at: new Date().toISOString(),
  },
  {
    id: 'seed-2',
    name: 'Đội DVKH VTU',
    unit: 'FPT Telecom',
    wish: 'Chúc cả nhà thu sạch bill tồn, cùng nhau tiến thẳng vào Chính Điện!',
    color: 'pink',
    at: new Date().toISOString(),
  },
];
const leaders = new Map<string, { id: string; name: string; unit: string; rank: string; merit: number; updated_at: string }>();
const stats = { visits: 108, bells: 68, incense: 88, fortunes: 54, lanterns: lanterns.length };

const cleanText = (v: unknown, maxLen: number) =>
  String(v ?? '')
    .replace(/[<>\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);

const clampNum = (v: unknown, lo: number, hi: number, def = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? Math.max(lo, Math.min(hi, Math.round(x * 100) / 100)) : def;
};

function prunePlayers(now: number) {
  for (const [id, p] of onlinePlayers.entries()) {
    if (now - p._seen > 28_000) onlinePlayers.delete(id);
  }
  return Array.from(onlinePlayers.values())
    .slice(0, 60)
    .map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      avatar: p.avatar,
      robe: p.robe,
      x: p.x,
      z: p.z,
      pose: p.pose,
      chat: now - p._chatAt < 10_000 ? p.chat : '',
    }));
}

async function fetchSheetStats(force = false): Promise<SheetStatsResponse> {
  const now = Date.now();
  if (!force && sheetCache.payload && now - sheetCache.at < SHEET_TTL_MS) {
    return sheetCache.payload;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 14_000);
    const res = await fetch(SHEET_CSV_URL, {
      headers: { 'User-Agent': 'FPT-Di-Chua-3D-Studio/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const csvText = await res.text();
    if (csvText.trimStart().startsWith('<!DOCTYPE') || csvText.trimStart().startsWith('<html')) {
      throw new Error('Google Sheet chưa bật chia sẻ công khai');
    }
    const parsed = parseDebtSheetCsv(csvText, SHEET_EDIT_URL);
    sheetCache = { at: Date.now(), payload: parsed };
    return parsed;
  } catch (err) {
    if (sheetCache.payload) {
      return { ...sheetCache.payload, stale: true };
    }
    return {
      ok: false,
      syncedAt: new Date().toISOString(),
      period: '',
      sourceUrl: SHEET_EDIT_URL,
      summary: { count: 0, tongBill: 0, daTT: 0, billTon: 0, pct: 0, diffBill: 0, teams: [] },
      pilgrims: [],
      error: err instanceof Error ? err.message : 'Không tải được Google Sheet',
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'FPT Đi Chùa 3D Studio', at: new Date().toISOString() });
  });

  app.get('/api/sheet-stats', async (req, res) => {
    const force = req.query.refresh === '1' || req.query.refresh === 'true';
    const data = await fetchSheetStats(force);
    res.status(data.ok ? 200 : 502).json(data);
  });

  app.get('/api/world', (_req, res) => {
    const now = Date.now();
    const players = prunePlayers(now);
    const events = worldEvents.filter((e) => now - e._t < 25_000).slice(-8).map(({ id, kind, text }) => ({ id, kind, text }));
    res.json({ players, online: players.length, events });
  });

  app.post('/api/world', (req, res) => {
    const now = Date.now();
    const b = req.body || {};
    const id = cleanText(b.id, 40) || Math.random().toString(36).slice(2, 10);
    const name = cleanText(b.name, 28) || 'Hành giả FPT';
    const unit = cleanText(b.unit, 24) || 'FPT';
    const prev = onlinePlayers.get(id);
    const chat = cleanText(b.chat, 80);

    onlinePlayers.set(id, {
      id,
      name,
      unit,
      avatar: ['tieu_nam', 'tieu_nu', 'hanh_gia'].includes(b.avatar) ? b.avatar : 'tieu_nam',
      robe: ['lam', 'nau', 'vang', 'fpt'].includes(b.robe) ? b.robe : 'lam',
      pose: ['idle', 'walk', 'bow', 'meditate', 'incense', 'bell'].includes(b.pose) ? b.pose : 'idle',
      x: clampNum(b.x, -16, 16, 0),
      z: clampNum(b.z, -14, 16, 6.4),
      chat: chat || prev?.chat || '',
      _chatAt: chat ? now : prev?._chatAt || 0,
      _seen: now,
    });

    const verbs: Record<string, string> = {
      bell: 'vừa thỉnh 1 hồi Chuông Đại Hồng Chung 🔔',
      incense: 'vừa dâng 3 nén tâm hương cầu an 🕯️',
      lantern: 'vừa thả 1 Đèn Hoa Đăng lên sông 🏮',
      fortune: 'vừa rút được Quẻ Xăm cát lành 🎋',
    };
    if (b.event_kind && verbs[b.event_kind]) {
      worldEvents.push({
        id: Math.random().toString(36).slice(2, 10),
        kind: b.event_kind,
        text: `${name} (${unit}) ${verbs[b.event_kind]}`,
        _t: now,
      });
      if (worldEvents.length > 20) worldEvents.splice(0, worldEvents.length - 20);
    }

    const players = prunePlayers(now);
    const events = worldEvents.filter((e) => now - e._t < 25_000).slice(-8).map(({ id: eid, kind, text }) => ({ id: eid, kind, text }));
    res.json({ ok: true, players, online: players.length, events });
  });

  app.get('/api/state', (_req, res) => {
    const lb = Array.from(leaders.values())
      .sort((a, b) => b.merit - a.merit)
      .slice(0, 30);
    res.json({ stats, online: prunePlayers(Date.now()).length, lanterns: lanterns.slice(-40), leaderboard: lb });
  });

  app.post('/api/lanterns', (req, res) => {
    const wish = cleanText(req.body?.wish, 140);
    if (wish.length < 3) return res.status(400).json({ ok: false, error: 'Hãy viết lời cầu nguyện ít nhất 3 ký tự.' });
    const item = {
      id: Math.random().toString(36).slice(2, 12),
      name: cleanText(req.body?.name, 32) || 'Hành giả FPT',
      unit: cleanText(req.body?.unit, 28) || 'FPT',
      wish,
      color: ['pink', 'gold', 'jade', 'red'].includes(req.body?.color) ? req.body.color : 'pink',
      at: new Date().toISOString(),
    };
    lanterns.push(item);
    if (lanterns.length > 120) lanterns.shift();
    stats.lanterns += 1;
    res.status(201).json({ ok: true, lantern: item, stats });
  });

  app.post('/api/merit', (req, res) => {
    const b = req.body || {};
    const pid = cleanText(b.player_id, 40) || Math.random().toString(36).slice(2, 12);
    const action = String(b.action || '');
    if (action === 'visit') stats.visits += 1;
    if (action === 'bell') stats.bells += 1;
    if (action === 'incense') stats.incense += 1;
    if (action === 'fortune') stats.fortunes += 1;
    const merit = Math.max(0, Math.min(999_999, Number(b.merit) || 0));
    if (merit > 0) {
      const prev = leaders.get(pid);
      leaders.set(pid, {
        id: pid,
        name: cleanText(b.name, 32) || 'Hành giả FPT',
        unit: cleanText(b.unit, 28) || 'FPT',
        rank: cleanText(b.rank, 36) || 'Hành Giả Mới',
        merit: Math.max(merit, prev?.merit || 0),
        updated_at: new Date().toISOString(),
      });
    }
    const lb = Array.from(leaders.values()).sort((a, b) => b.merit - a.merit).slice(0, 30);
    res.json({ ok: true, stats, leaderboard: lb });
  });

  app.post('/api/bless', (req, res) => {
    const fromName = cleanText(req.body?.from_name, 32) || 'Hành giả FPT';
    const targetName = cleanText(req.body?.target_name, 32);
    const wish = cleanText(req.body?.wish, 90) || 'Chúc bứt phá thu sạch bill tồn, tiến thẳng Chính Điện! 🚀';
    if (!targetName) return res.status(400).json({ ok: false, error: 'Thiếu tên đồng nghiệp.' });
    worldEvents.push({
      id: Math.random().toString(36).slice(2, 10),
      kind: 'bless',
      text: `✨ ${fromName} vừa tiếp công đức cho ${targetName}: “${wish}”`,
      _t: Date.now(),
    });
    if (worldEvents.length > 20) worldEvents.splice(0, worldEvents.length - 20);
    res.json({ ok: true, target: targetName, wish });
  });

  const httpServer = http.createServer(app);
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: { server: httpServer } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`FPT Đi Chùa 3D Studio running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
