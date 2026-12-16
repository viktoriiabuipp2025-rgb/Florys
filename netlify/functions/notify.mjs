// POST /api/notify — заявка «Повідомити про наявність». Пише рядок у Google Таблицю.
import { tooMany } from '../lib/ratelimit.mjs';

const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;

export function parseContact(raw) {
  const v = String(raw || '').trim();
  if (!v || v.length > 120) return null;
  if (v.includes('@')) return EMAIL_RE.test(v) ? v.toLowerCase() : null;
  if (/[^\d+()\s-]/.test(v)) return null;
  const d = v.replace(/\D/g, '');
  if (!/^(380\d{9}|0\d{9})$/.test(d)) return null;
  return '+' + (d.length === 10 ? '38' + d : d);
}

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false, message: 'Метод не підтримується' });
  if (tooMany(context && context.ip, 'notify', 5)) return json(429, { ok: false, message: 'Забагато запитів. Спробуйте за хвилину' });
  let raw = '';
  try { raw = await req.text(); } catch { /* порожнє тіло */ }
  if (raw.length > 2000) return json(413, { ok: false, message: 'Запит завеликий' });
  let b;
  try { b = JSON.parse(raw); } catch { return json(400, { ok: false, message: 'Некоректний запит' }); }
  if (!b || typeof b !== 'object') return json(400, { ok: false, message: 'Некоректний запит' });
  if (b.website) return json(200, { ok: true });
  const contact = parseContact(b.contact);
  const what = String(b.what || '').replace(/[\r\n]+/g, ' ').trim().slice(0, 200);
  if (!contact) return json(422, { ok: false, message: 'Перевірте email або номер телефону' });
  if (!what) return json(422, { ok: false, message: 'Не вказано товар' });
  const url = process.env.SHEET_URL;
  if (!url || !url.startsWith('https://')) { console.error('Таблиця: не задано SHEET_URL'); return json(502, { ok: false, message: 'Не вдалося зберегти заявку' }); }
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, redirect: 'follow',
      body: JSON.stringify({ number: 'NOTIFY-' + Date.now().toString(36).toUpperCase(), total: 0, itemsText: 'ПОВІДОМИТИ ПРО НАЯВНІСТЬ: ' + what,
        contact: { name: 'Сповіщення про наявність', phone: contact, nick: '', city: '', branch: '' }, delivery: '', payment: '' }) });
    if (!r.ok) { console.error('Таблиця відхилила заявку:', r.status); return json(502, { ok: false, message: 'Не вдалося зберегти заявку' }); }
  } catch (e) { console.error('Таблиця:', e); return json(502, { ok: false, message: 'Не вдалося зберегти заявку' }); }
  return json(200, { ok: true });
};

export const config = { path: '/api/notify' };
