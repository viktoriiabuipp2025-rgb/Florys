// Серверні розрахунки Florys: ціни беруться з data.json, а не з браузера.
// Чисті функції без мережі: їх перевіряє tests/order.test.mjs.
export const FREE_FROM = 2000;
export const SET_DISCOUNT = { 2: 3, 3: 5, 4: 7 }; // як у js/widgets.js
export const THEME_BONUS = 3;
// Промокоди живуть лише тут. У браузері їх немає.
export const PROMOS = {
  FLORYS10: { type: 'percent', value: 10 },
  WELCOME100: { type: 'fixed', value: 100 },
};
export const MAX_LINES = 30;
export const MAX_QTY = 20;
const fail = (code, message) => ({ ok: false, code, message });

export function familyOf(hex) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  if (s < 0.12) return 'gray';
  if (h >= 200 && h <= 290) return s < 0.25 ? 'gray' : 'cool';
  if (h > 290 && h < 345) return 'pink';
  if (h >= 345 || h < 12) return l > 0.72 ? 'pink' : 'red';
  if (h < 45) return l < 0.4 ? 'brown' : (s >= 0.55 && l < 0.75 ? 'coral' : 'nude');
  if (h < 70) return 'gold';
  return 'cool';
}

export function promoDiscount(subtotal, code) {
  const p = PROMOS[code];
  if (!p) return 0;
  return p.type === 'percent' ? Math.round((subtotal * p.value) / 100) : Math.min(p.value, subtotal);
}

// items: [{id, shade, qty, disc?, set?}] із браузера. Повертає {ok, lines, subtotal, disc, total, freeShipping}
export function priceCart(items, products, promoRaw) {
  if (!Array.isArray(items) || items.length === 0) return fail('EMPTY_CART', 'Кошик порожній');
  if (items.length > MAX_LINES) return fail('TOO_MANY', 'Забагато позицій у кошику');
  const byId = new Map((products || []).map((p) => [p.id, p]));
  const lines = [];
  const groups = new Map(); // набір -> рядки
  for (const raw of items) {
    if (!raw || typeof raw !== 'object') return fail('BAD_ITEM', 'Некоректна позиція в кошику');
    const p = byId.get(String(raw.id));
    if (!p) return fail('UNKNOWN_PRODUCT', 'Одного з товарів більше немає в каталозі. Оновіть кошик');
    if (p.inStock === false) return fail('OUT_OF_STOCK', `Товару «${p.name}» зараз немає в наявності`);
    const qty = raw.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) return fail('BAD_QTY', `Кількість має бути від 1 до ${MAX_QTY}`);
    let shade = null;
    if (raw.shade) {
      shade = (p.shades || []).find((s) => s.id === raw.shade);
      if (!shade) return fail('UNKNOWN_SHADE', `Відтінку для «${p.name}» не існує. Оновіть кошик`);
      if (shade.inStock === false) return fail('OUT_OF_STOCK', `Відтінку «${shade.name}» зараз немає в наявності`);
    }
    const disc = raw.disc === undefined || raw.disc === null ? 0 : raw.disc;
    if (typeof disc !== 'number' || !Number.isFinite(disc) || disc < 0 || disc >= 100) return fail('BAD_DISCOUNT', 'Некоректна знижка набору');
    const set = raw.set ? String(raw.set).slice(0, 40) : '';
    if (disc > 0 && !set) return fail('BAD_DISCOUNT', 'Знижка можлива лише в готовому наборі');
    const line = { p, shade, qty, disc, set };
    lines.push(line);
    if (disc > 0) { if (!groups.has(set)) groups.set(set, []); groups.get(set).push(line); }
  }
  // Знижку набору перевіряємо: вона має відповідати розміру набору (і умові колекції/кольору для бонусу)
  for (const g of groups.values()) {
    const size = g.length, base = SET_DISCOUNT[size] || 0;
    const allowed = new Set([base]);
    if (size > 1) {
      const sameCollection = g.every((l) => l.p.collection && l.p.collection === g[0].p.collection);
      const fam = g.map((l) => (l.shade ? familyOf(l.shade.hex) : null));
      const sameFamily = fam.every((f) => f && f === fam[0]);
      if (sameCollection || sameFamily) allowed.add(base + THEME_BONUS);
    }
    const d0 = g[0].disc;
    if (!g.every((l) => l.disc === d0 && l.qty === g[0].qty) || !allowed.has(d0)) {
      return fail('BAD_DISCOUNT', 'Знижка набору не відповідає його складу. Додайте набір у кошик ще раз');
    }
  }
  let subtotal = 0;
  const out = lines.map((l) => {
    const unit = l.disc ? Math.round((l.p.price * (100 - l.disc)) / 100) : l.p.price;
    const sum = unit * l.qty;
    subtotal += sum;
    return { id: l.p.id, name: l.p.name, shade: l.shade ? l.shade.name : '', qty: l.qty, unit, sum, set: l.set, disc: l.disc };
  });
  const code = String(promoRaw == null ? '' : promoRaw).trim().toUpperCase();
  if (code && !Object.prototype.hasOwnProperty.call(PROMOS, code)) return fail('INVALID_PROMO', 'Такого промокоду немає або він недійсний');
  const disc = code ? promoDiscount(subtotal, code) : 0;
  return { ok: true, lines: out, subtotal, promo: code, disc, total: subtotal - disc, freeShipping: subtotal >= FREE_FROM };
}

// Контакти: ті самі правила, що й у js/checkout.js (браузеру теж не довіряємо)
const WORD = /^[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*$/u;
const letters = (w) => (w.match(/[\p{L}\p{M}]/gu) || []).length;
export const CARRIERS = ['Нова Пошта', 'Укрпошта'];
export const PAYMENTS = ['cod', 'requisites'];
export function validateOrderFields(b) {
  const c = (b && b.contact) || {};
  const str = (v, max) => (typeof v === 'string' && v.length <= max ? v.trim() : null);
  const name = str(c.name, 80), city = str(c.city, 60), nick = str(c.nick, 40), branch = str(c.branch, 6);
  let phone = str(c.phone, 20);
  if (phone) phone = phone.replace(/[\s()-]/g, '');
  if (name === null || city === null || nick === null || branch === null || phone === null) return fail('BAD_CONTACT', 'Перевірте контактні дані');
  const nameWords = name.split(/\s+/).filter(Boolean);
  if (nameWords.length < 2 || !nameWords.every((w) => WORD.test(w) && letters(w) >= 2)) return fail('BAD_CONTACT', 'Вкажіть прізвище та ім’я');
  if (!/^\+380\d{9}$/.test(phone)) return fail('BAD_CONTACT', 'Телефон у форматі +380XXXXXXXXX');
  const n = nick.replace(/^@/, '');
  if (!/^(?=.*[A-Za-z0-9])[A-Za-z0-9.-]{3,}$/.test(n)) return fail('BAD_CONTACT', 'Нік у Telegram або Instagram вказано некоректно');
  const cityOk = city.split(/\s+/).filter(Boolean).every((w) => WORD.test(w)) && letters(city) >= 4 && letters(city) <= 25;
  if (!cityOk) return fail('BAD_CONTACT', 'Некоректна назва міста');
  if (!/^\d{1,4}$/.test(branch)) return fail('BAD_CONTACT', 'Номер відділення вказують цифрами');
  if (!CARRIERS.includes(b.delivery)) return fail('BAD_DELIVERY', 'Оберіть службу доставки');
  if (!PAYMENTS.includes(b.payment)) return fail('BAD_PAYMENT', 'Оберіть спосіб оплати');
  if (b.consent !== true) return fail('NO_CONSENT', 'Підтвердіть, що ознайомлені з умовами');
  return { ok: true, contact: { name, phone, nick: n, city, branch }, delivery: b.delivery, payment: b.payment };
}

// Готовий текст, який власниця надсилає клієнту в месенджері для підтвердження замовлення
export function buildClientMessage({ number, priced, contact, delivery, payment }) {
  const items = priced.lines
    .map((l, i) => `${i + 1}) ${l.name}${l.shade ? ` (${l.shade})` : ''}${l.set ? `, набір −${l.disc}%` : ''} × ${l.qty} шт. — ${l.sum} ₴`)
    .join('\n');
  const promo = priced.promo ? `\nЗнижка (промокод ${priced.promo}): −${priced.disc} ₴` : '';
  const next = payment === 'cod'
    ? 'Якщо все вірно, підтвердьте, будь ласка, і я відправлю ваше замовлення. Оплата при отриманні на відділенні.'
    : 'Якщо все вірно, підтвердьте, будь ласка, і я надішлю реквізити для оплати.';
  return [
    'Доброго дня! Це Florys. Отримала від вас замовлення ' + number + ':',
    '',
    items + promo,
    `До сплати: ${priced.total} ₴`,
    '',
    `Доставка: ${delivery}, м. ${contact.city}, відділення ${contact.branch}`,
    `Отримувач: ${contact.name}, ${contact.phone}`,
    '',
    'Чи все вказано вірно? ' + next,
  ].join('\n');
}
