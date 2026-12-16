// Тести форми «Повідомити про наявність» і обмежувалки запитів (запускає npm test).
import notify, { parseContact } from '../netlify/functions/notify.mjs';
import { tooMany } from '../netlify/lib/ratelimit.mjs';
let passed = 0, failed = 0;
const ok = (c, m) => { c ? passed++ : (failed++, console.error('✗ ' + m)); };
ok(parseContact('Name@Example.com') === 'name@example.com', 'email у нижньому регістрі');
ok(parseContact('0501234567') === '+380501234567', 'телефон нормалізується');
ok(parseContact('+38 (050) 123-45-67') === '+380501234567', 'телефон із дужками');
ok(parseContact('abc') === null && parseContact('') === null && parseContact('12345') === null, 'сміття відхиляється');
ok(parseContact('a'.repeat(130) + '@x.com') === null, 'надто довгий email відхиляється');

const realFetch = globalThis.fetch;
let sent = [];
globalThis.fetch = async (u, o) => { sent.push({ u, body: JSON.parse(o.body) }); return new Response('ok', { status: 200 }); };
process.env.SHEET_URL = 'https://script.example/exec';
const call = (body, ctx) => notify(new Request('https://x.test/api/notify', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body) }), ctx);
let r = await call({ contact: '0501234567', what: 'Помада (Відтінок 01)' });
ok(r.status === 200 && sent.length === 1 && sent[0].body.contact.phone === '+380501234567' && /^NOTIFY-/.test(sent[0].body.number), 'заявка потрапляє в таблицю');
r = await call({ contact: 'bad', what: 'x' }); ok(r.status === 422, 'поганий контакт → 422');
r = await call({ contact: '0501234567', what: '' }); ok(r.status === 422, 'без товару → 422');
r = await call('{oops'); ok(r.status === 400, 'поламаний JSON → 400');
sent = []; r = await call({ contact: '0501234567', what: 'x', website: 'spam' }); ok(r.status === 200 && sent.length === 0, 'пастка для ботів нічого не пише');
r = await notify(new Request('https://x.test/api/notify')); ok(r.status === 405, 'GET не дозволено');
globalThis.fetch = async () => new Response('err', { status: 500 });
r = await call({ contact: '0501234567', what: 'x' }); ok(r.status === 502, 'збій таблиці → 502');
delete process.env.SHEET_URL; r = await call({ contact: '0501234567', what: 'x' }); ok(r.status === 502, 'без SHEET_URL → 502');
globalThis.fetch = realFetch;

const t0 = 1_000_000;
ok([1, 2, 3].every((i) => !tooMany('1.1.1.1', 'k', 3, 60000, t0 + i)), 'до ліміту запити проходять');
ok(tooMany('1.1.1.1', 'k', 3, 60000, t0 + 10), 'понад ліміт блокуються');
ok(!tooMany('2.2.2.2', 'k', 3, 60000, t0 + 10), 'інша IP не зачеплена');
ok(!tooMany('1.1.1.1', 'k', 3, 60000, t0 + 70000), 'після вікна знову можна');
ok(!tooMany(undefined, 'k', 0), 'без IP ліміт не застосовується');
console.log(`notify.test: ${passed} пройдено, ${failed} провалено`);
process.exit(failed ? 1 : 0);
