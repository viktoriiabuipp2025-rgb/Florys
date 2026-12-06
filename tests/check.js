/* Автоперевірки проєкту Florys (запускаються в GitHub Actions: npm test).
   Без залежностей: лише Node.js. Перевіряють дані, сторінки та чисті функції віджетів. */
'use strict';
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
let failed = 0, passed = 0;
function ok(cond, msg) { if (cond) { passed++; } else { failed++; console.error('✗ ' + msg); } }

// 1. data.json
const data = JSON.parse(fs.readFileSync(path.join(root, 'data.json'), 'utf8'));
ok(Array.isArray(data.products) && data.products.length > 0, 'data.json: є масив products');
const ids = new Set();
data.products.forEach((p) => {
  ok(p.id && !ids.has(p.id), 'data.json: унікальний id товару ' + p.id); ids.add(p.id);
  ok(typeof p.name === 'string' && p.name.length > 2, 'data.json: назва товару ' + p.id);
  ok(Number.isFinite(p.price) && p.price > 0, 'data.json: ціна > 0 у товару ' + p.id);
  ok(p.category, 'data.json: категорія у товару ' + p.id);
  const sids = new Set();
  (p.shades || []).forEach((s) => {
    ok(s.id && !sids.has(s.id), 'data.json: унікальний id відтінку ' + p.id + '/' + s.id); sids.add(s.id);
    ok(/^#[0-9a-fA-F]{6}$/.test(s.hex || ''), 'data.json: HEX відтінку ' + p.id + '/' + s.id);
  });
});

// 2. Сторінки
const pages = fs.readdirSync(root).filter((f) => f.endsWith('.html') && !/backup|build/.test(f));
ok(pages.length >= 4, 'є щонайменше 4 сторінки');
pages.forEach((f) => {
  const h = fs.readFileSync(path.join(root, f), 'utf8');
  ok(/<html[^>]*lang="uk"/.test(h), f + ': lang="uk"');
  ok(/<title>[^<]{3,}<\/title>/.test(h), f + ': <title>');
  ok(/<meta\s+name="description"\s+content="[^"]{20,}"/.test(h), f + ': meta description');
  ok(/property="og:title"/.test(h) && /property="og:image"/.test(h), f + ': Open Graph');
  ok(!/cdn\.tailwindcss\.com/.test(h), f + ': без Tailwind CDN (використовується зібраний CSS)');
  ok(/js\/analytics\.js/.test(h), f + ': підключена аналітика (js/analytics.js)');
});

// 2b. Аналітика
const an = fs.readFileSync(path.join(root, 'js', 'analytics.js'), 'utf8');
ok(/G-[A-Z0-9]{8,}/.test(an), 'analytics.js: Measurement ID формату G-XXXXXXXXXX');
ok(/florys-consent/.test(an), 'analytics.js: є вибір згоди (cookie-банер)');

// 3. Чисті функції віджетів
const w = require(path.join(root, 'js', 'widgets.js'));
const s2 = w.computeSet([1000, 1000], 'none', false);
ok(s2.pct === 3 && s2.sub === 2000 && s2.setDisc === 60, 'computeSet: знижка 3% за 2 товари');
const s3 = w.computeSet([1000, 1000, 1000], 'FLORYS10', true);
ok(s3.pct === 5 && s3.promoDisc === 285 && s3.cashback > 0, 'computeSet: промокод 10% і кешбек');
ok(w.computeSet([500, 600], 'none', false).ship === 70, 'computeSet: доставка 70 ₴ до порогу');
const g = w.computeGift(3000, 1, 0, [{ price: 1400 }, { price: 1280 }, { price: 5000 }]);
ok(g.per === 3000 && g.fits.length === 2, 'computeGift: лише товари в межах бюджету');
ok(w.parseNum({ value: '' }, { what: 'бюджет', min: 1, max: 10, example: '5' }).ok === false, 'parseNum: порожнє поле — помилка');
ok(w.parseNum({ value: '-5' }, { what: 'бюджет', min: 1, max: 10, Min: 'мало', example: '5' }).ok === false, 'parseNum: від’ємне значення — помилка');
ok(w.parseNum({ value: '5,5' }, { what: 'бюджет', min: 1, max: 10, example: '5' }).value === 5.5, 'parseNum: кома як десятковий роздільник');
ok(w.familyOf('#F4B3C8') === 'pink', 'familyOf: рожевий відтінок');

console.log('Пройдено: ' + passed + ', помилок: ' + failed);
process.exit(failed ? 1 : 0);
