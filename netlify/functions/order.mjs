// Netlify Function: приймає замовлення, САМА рахує суму й промокод, зберігає в таблицю та сповіщає в Telegram.
// Змінні середовища (Netlify → Site configuration → Environment variables):
//   TELEGRAM_TOKEN, TELEGRAM_CHAT_ID  - бот для сповіщень
//   SHEET_URL                         - адреса Google Apps Script (…/exec)
import { priceCart, validateOrderFields, buildClientMessage } from '../lib/pricing.mjs';
import { tooMany } from '../lib/ratelimit.mjs';

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

let cache = { at: 0, products: null };
async function loadProducts(origin) {
  if (cache.products && Date.now() - cache.at < 5 * 60 * 1000) return cache.products;
  const r = await fetch(new URL('/data.json', origin), { headers: { accept: 'application/json' } });
  if (!r.ok) throw new Error('data.json ' + r.status);
  const d = await r.json();
  if (!Array.isArray(d.products)) throw new Error('data.json: немає products');
  cache = { at: Date.now(), products: d.products };
  return cache.products;
}

const newNumber = () => `FL-${Date.now().toString(36).toUpperCase()}${Math.random().toString(36).slice(2, 4).toUpperCase()}`;
const money = (n) => `${n} ₴`;

async function sendTelegram(text) {
  const token = process.env.TELEGRAM_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) { console.error('Telegram: не задано TELEGRAM_TOKEN або TELEGRAM_CHAT_ID'); return false; }
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, disable_web_page_preview: true }),
  });
  if (!r.ok) {
    let d = '';
    try { d = (await r.json()).description || ''; } catch { /* без тіла */ }
    console.error(`Telegram відхилив запит: ${r.status} ${d}`); // без токена; напр. «chat not found», «Unauthorized»
  }
  return r.ok;
}
async function sendSheet(payload) {
  const url = process.env.SHEET_URL;
  if (!url || !url.startsWith('https://')) { console.error('Таблиця: не задано SHEET_URL'); return false; }
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload), redirect: 'follow' });
  if (!r.ok) console.error(`Таблиця відхилила запит: ${r.status}`);
  return r.ok;
}

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false, code: 'METHOD', message: 'Метод не підтримується' });
  if (tooMany(context && context.ip, 'order', 20)) return json(429, { ok: false, code: 'RATE', message: 'Забагато запитів. Спробуйте за хвилину' });
  let raw = '';
  try { raw = await req.text(); } catch { /* порожнє тіло */ }
  if (raw.length > 20000) return json(413, { ok: false, code: 'TOO_BIG', message: 'Запит завеликий' });
  let b;
  try { b = JSON.parse(raw); } catch { return json(400, { ok: false, code: 'BAD_JSON', message: 'Некоректний запит' }); }
  if (!b || typeof b !== 'object') return json(400, { ok: false, code: 'BAD_JSON', message: 'Некоректний запит' });
  // Пастка для ботів: справжня людина це поле не бачить і не заповнює
  if (b.website) return json(200, { ok: true, number: 'FL-0', total: 0 });

  let products;
  try { products = await loadProducts(new URL(req.url).origin); }
  catch (e) { console.error('Каталог недоступний:', e); return json(503, { ok: false, code: 'CATALOG', message: 'Тимчасова помилка. Спробуйте за хвилину' }); }

  const priced = priceCart(b.items, products, b.promo);
  if (!priced.ok) return json(422, priced);
  if (b.mode === 'quote') {
    return json(200, { ok: true, subtotal: priced.subtotal, disc: priced.disc, total: priced.total, freeShipping: priced.freeShipping, promo: priced.promo });
  }

  const f = validateOrderFields(b);
  if (!f.ok) return json(422, f);

  const number = newNumber();
  const itemsText = priced.lines
    .map((l) => `${l.name}${l.shade ? ` (${l.shade})` : ''}${l.set ? ` [набір −${l.disc}%]` : ''} × ${l.qty} шт. (${l.sum} ₴)`)
    .join('; ') + (priced.promo ? `; ПРОМОКОД ${priced.promo} −${priced.disc} ₴` : '');
  const c = f.contact;
  const text = [
    `Нове замовлення ${number}`,
    `Сума до сплати: ${money(priced.total)}${priced.promo ? ` (промокод ${priced.promo}, −${money(priced.disc)})` : ''}`,
    `Оплата: ${f.payment === 'cod' ? 'накладений платіж' : 'за реквізитами'}`,
    `Доставка: ${f.delivery}, ${c.city}, відділення ${c.branch}`,
    `Клієнт: ${c.name}, ${c.phone}, @${c.nick}`,
    '', itemsText.split('; ').join('\n'),
  ].join('\n');

  const clientMsg = buildClientMessage({ number, priced, contact: c, delivery: f.delivery, payment: f.payment });
  const tgTask = (async () => {
    const ok = await sendTelegram(text);                                   // 1) зведення для власниці
    if (ok) await sendTelegram(clientMsg).catch((e) => console.error('Telegram (текст клієнту):', e)); // 2) готовий текст клієнту
    return ok;
  })();
  const [tg, sheet] = await Promise.all([
    tgTask.catch((e) => { console.error('Telegram:', e); return false; }),
    sendSheet({ number, total: priced.total, itemsText, contact: c, delivery: f.delivery, payment: f.payment, promo: priced.promo }).catch((e) => { console.error('Таблиця:', e); return false; }),
  ]);
  if (!tg && !sheet) {
    console.error('Замовлення НЕ збережено', number, text);
    return json(502, { ok: false, code: 'DELIVERY_FAILED', message: 'Не вдалося передати замовлення. Напишіть нам у Telegram або зателефонуйте' });
  }
  return json(200, { ok: true, number, subtotal: priced.subtotal, disc: priced.disc, total: priced.total, freeShipping: priced.freeShipping, payment: f.payment, notified: { telegram: tg, sheet } });
};

export const config = { path: '/api/order' };
