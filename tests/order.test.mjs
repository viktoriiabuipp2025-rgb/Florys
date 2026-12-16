// Тести серверної логіки замовлення (запускає npm test). Без залежностей.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { priceCart, validateOrderFields, promoDiscount, buildClientMessage } from '../netlify/lib/pricing.mjs';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
const P = data.products;
let passed = 0, failed = 0;
const ok = (c, m) => { c ? passed++ : (failed++, console.error('✗ ' + m)); };
const inStock = P.filter((p) => p.inStock !== false && (p.shades || []).some((s) => s.inStock !== false));
const a = inStock[0], b = inStock[1];
const sh = (p) => p.shades.find((s) => s.inStock !== false);

// ціна з каталогу, а не з браузера
let r = priceCart([{ id: a.id, shade: sh(a).id, qty: 2, price: 1, total: 1 }], P, '');
ok(r.ok && r.subtotal === a.price * 2, 'ціна береться з каталогу, підроблене price ігнорується');
// невідомі/відсутні/кількість
ok(priceCart([{ id: 'zzz', qty: 1 }], P, '').code === 'UNKNOWN_PRODUCT', 'невідомий товар відхилено');
ok(priceCart([{ id: a.id, shade: 'zzz', qty: 1 }], P, '').code === 'UNKNOWN_SHADE', 'невідомий відтінок відхилено');
for (const q of [0, -1, 1.5, 21, '2', null, NaN]) ok(priceCart([{ id: a.id, shade: sh(a).id, qty: q }], P, '').code === 'BAD_QTY', 'кількість ' + String(q) + ' відхилено');
ok(priceCart([], P, '').code === 'EMPTY_CART' && priceCart(null, P, '').code === 'EMPTY_CART', 'порожній кошик відхилено');
const out = P.find((p) => p.inStock === false);
if (out) ok(priceCart([{ id: out.id, qty: 1 }], P, '').code === 'OUT_OF_STOCK', 'товар не в наявності відхилено');
// знижка набору: підробка
ok(priceCart([{ id: a.id, shade: sh(a).id, qty: 1, disc: 50 }], P, '').code === 'BAD_DISCOUNT', 'знижка без набору відхилена');
ok(priceCart([{ id: a.id, shade: sh(a).id, qty: 1, disc: 50, set: 's1' }, { id: b.id, shade: sh(b).id, qty: 1, disc: 50, set: 's1' }], P, '').code === 'BAD_DISCOUNT', 'завищена знижка набору (50%) відхилена');
ok(priceCart([{ id: a.id, shade: sh(a).id, qty: 1, disc: -5, set: 's1' }], P, '').code === 'BAD_DISCOUNT', 'мінусова знижка відхилена');
r = priceCart([{ id: a.id, shade: sh(a).id, qty: 1, disc: 3, set: 's1' }, { id: b.id, shade: sh(b).id, qty: 1, disc: 3, set: 's1' }], P, '');
ok(r.ok && r.subtotal === Math.round(a.price * 0.97) + Math.round(b.price * 0.97), 'законна знижка набору з двох товарів (3%) приймається');
// промокоди
r = priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, ' florys10 ');
ok(r.ok && r.promo === 'FLORYS10' && r.disc === Math.round(a.price * 0.1) && r.total === a.price - r.disc, 'FLORYS10: −10% рахує сервер (регістр і пробіли не важливі)');
r = priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, 'WELCOME100');
ok(r.ok && r.disc === Math.min(100, a.price), 'WELCOME100: −100 ₴');
ok(promoDiscount(50, 'WELCOME100') === 50, 'знижка не більша за суму');
ok(priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, 'HACK99').code === 'INVALID_PROMO', 'вигаданий промокод відхилено');
ok(priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, '__proto__').code === 'INVALID_PROMO' && priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, 'constructor').code === 'INVALID_PROMO', 'службові назви не проходять як промокод');
// доставка
const big = priceCart([{ id: a.id, shade: sh(a).id, qty: 20 }], P, '');
ok(big.ok && big.freeShipping === (big.subtotal >= 2000), 'безкоштовна доставка від 2000 ₴ рахується сервером');
// контакти
const good = { contact: { name: 'Іваненко Марія', phone: '+380931234567', nick: 'maria.ivan', city: 'Львів', branch: '12' }, delivery: 'Нова Пошта', payment: 'cod', consent: true };
ok(validateOrderFields(good).ok, 'коректні контакти приймаються');
ok(!validateOrderFields({ ...good, consent: false }).ok, 'без згоди відхилено');
ok(!validateOrderFields({ ...good, payment: 'free' }).ok, 'невідомий спосіб оплати відхилено');
ok(!validateOrderFields({ ...good, delivery: 'DHL' }).ok, 'невідома служба доставки відхилена');
ok(!validateOrderFields({ ...good, contact: { ...good.contact, phone: '123' } }).ok, 'поганий телефон відхилено');
ok(!validateOrderFields({ ...good, contact: { ...good.contact, name: '<script>alert(1)</script>' } }).ok, 'розмітка в імені відхилена');
ok(!validateOrderFields({ ...good, contact: { ...good.contact, name: { toString: 1 } } }).ok, 'не рядок у полі відхилено');

// Текст клієнту
const pr = priceCart([{ id: a.id, shade: sh(a).id, qty: 1 }], P, 'FLORYS10');
const msg = buildClientMessage({ number: 'FL-X1', priced: pr, contact: good.contact, delivery: 'Нова Пошта', payment: 'requisites' });
ok(msg.includes('FL-X1') && msg.includes(a.name) && msg.includes('До сплати: ' + pr.total) && msg.includes('Львів') && /Чи все вказано вірно/.test(msg) && /реквізити для оплати/.test(msg) && !/\d{4}\s?\d{4}\s?\d{4}\s?\d{4}/.test(msg), 'текст клієнту: склад, сума, адреса, питання «чи все вірно», без номера картки');
ok(/відправлю ваше замовлення/.test(buildClientMessage({ number: 'N', priced: pr, contact: good.contact, delivery: 'Укрпошта', payment: 'cod' })), 'для накладеного платежу текст без реквізитів');

// Обробник: мережа підмінена
process.env.TELEGRAM_TOKEN = 't'; process.env.TELEGRAM_CHAT_ID = '1'; process.env.SHEET_URL = 'https://sheet.test/exec';
const calls = [];
let tgOk = true, sheetOk = true;
globalThis.fetch = async (url, init) => {
  const u = String(url); calls.push(u);
  if (u.endsWith('/data.json')) return new Response(JSON.stringify(data), { status: 200 });
  if (u.includes('api.telegram.org')) return new Response('{}', { status: tgOk ? 200 : 500 });
  if (u.startsWith('https://sheet.test')) return new Response('{}', { status: sheetOk ? 200 : 500 });
  return new Response('', { status: 404 });
};
const { default: handler } = await import('../netlify/functions/order.mjs');
const call = (body, method = 'POST') => handler(new Request('https://florys-co.netlify.app/api/order', { method, body: method === 'POST' ? JSON.stringify(body) : undefined }));
const full = { items: [{ id: a.id, shade: sh(a).id, qty: 1 }], promo: 'FLORYS10', ...good };
let res = await call(full); let j = await res.json();
ok(res.status === 200 && j.ok && /^FL-/.test(j.number) && j.total === a.price - Math.round(a.price * 0.1), 'замовлення приймається, сума від сервера');
ok(calls.filter((u) => u.includes('api.telegram.org')).length === 2, 'у Telegram іде 2 повідомлення: зведення й готовий текст клієнту');
ok(calls.some((u) => u.includes('api.telegram.org')) && calls.some((u) => u.startsWith('https://sheet.test')), 'і Telegram, і таблиця отримали замовлення');
res = await call({ ...full, total: 1, price: 1 }); j = await res.json();
ok(j.total === a.price - Math.round(a.price * 0.1), 'підроблена сума від клієнта ігнорується');
tgOk = false; res = await call(full); ok(res.status === 200, 'якщо впав лише Telegram, замовлення збережене в таблиці');
sheetOk = false; res = await call(full); j = await res.json(); ok(res.status === 502 && j.code === 'DELIVERY_FAILED', 'якщо не збереглось нікуди, клієнт бачить помилку (не «Дякуємо»)');
tgOk = true; sheetOk = true;
res = await call({ ...full, mode: 'quote' }); j = await res.json(); ok(j.ok && j.total === a.price - Math.round(a.price * 0.1) && !j.number, 'quote повертає суму без створення замовлення');
res = await call({ ...full, promo: 'NOPE' }); ok(res.status === 422, 'невідомий промокод → 422');
res = await call({ ...full, website: 'http://spam' }); j = await res.json(); ok(j.number === 'FL-0', 'бот із заповненою пасткою отримує фейкову відповідь');
res = await call(null, 'GET'); ok(res.status === 405, 'GET не дозволено');
ok((await handler(new Request('https://x.test/api/order', { method: 'POST', body: '{not json' }))).status === 400, 'поламаний JSON → 400');
console.log(`order.test: ${passed} пройдено, ${failed} провалено`);
process.exit(failed ? 1 : 0);
