/* Три інтерактивні віджети Florys (лабораторна робота № 11):
   1) «Збери свій набір», 2) «Бюджет подарунка», 3) «Підбір за підтоном».
   Захисне програмування: валідація вводу, Fail-Safe для користувача, Fail-Fast для розробника (console.error),
   безпечний вивід через textContent, ізоляція в IIFE (глобальних змінних немає, кілька екземплярів на сторінці). */
(function () {
  'use strict';

  // ---------- Спільні правила та утиліти ----------
  var FREE_FROM = 2000, SHIP_COST = 70, CASHBACK = 0.05;
  var SET_DISCOUNT = { 2: 3, 3: 5, 4: 7 };               // знижка за кількість товарів у наборі, %
  var PROMOS = { none: { t: 'none', v: 0 }, FLORYS10: { t: 'percent', v: 10 }, WELCOME100: { t: 'fixed', v: 100 } };
  // Промокоди персональні (список користувачу не показується): діють лише в акаунті, кожен — один раз на акаунт.
  function readLS(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function promoState(raw) {
    var code = String(raw == null ? '' : raw).trim().toUpperCase();
    if (!code) return { ok: true, key: 'none' };
    if (code === 'NONE' || !HAS(PROMOS, code)) return { ok: false, msg: 'Такого промокоду немає або він недійсний' };
    var u = readLS('florys-user'), id = u && u.email ? String(u.email).trim().toLowerCase() : '';
    if (!id) return { ok: false, msg: 'Промокод діє лише в акаунті: увійдіть, щоб його застосувати' };
    var used = (readLS('florys-promos-used') || {})[id];
    if (Array.isArray(used) && used.indexOf(code) !== -1) return { ok: false, msg: 'Ви вже використали цей промокод' };
    return { ok: true, key: code };
  }
  var PACK = { 0: 0, 30: 30, 80: 80 };                      // дозволені варіанти упаковки, ₴
  var TONES = { cool: 'Холодний', warm: 'Теплий', neutral: 'Нейтральний', olive: 'Оливковий' };
  var THEME_BONUS = 3;                                       // додаткова знижка, якщо набір відповідає умові (колекція / колір), %
  var FAMILIES = { pink: 'рожева', red: 'червона', nude: 'нюдова', coral: 'коралова', cool: 'холодна', gray: 'нейтральна', brown: 'коричнева', gold: 'золота' };
  var MAX_MONEY = 100000, MAX_GIFTS = 20;
  var BTN = 'bg-primary hover:bg-primary-hover focus-visible:outline-dark inline-flex min-h-11 items-center justify-center rounded-xl px-4 font-semibold text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50';
  var BTN_SM = 'border-dark text-dark hover:bg-tint inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] px-3 text-sm font-semibold transition-colors';
  var HAS = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var nf = new Intl.NumberFormat('uk-UA');
  var money = function (n) { return nf.format(n) + ' ₴'; };

  function catalog() {
    var D = window.FLORYS;
    return (D && Array.isArray(D.products) ? D.products : []).filter(function (p) {
      return p && p.id && p.inStock !== false && Number.isFinite(p.price) && p.price > 0;
    });
  }
  function refs(root, need, name) {          // Fail-Fast: обов’язкові елементи; необов’язкові — заглушки
    var q = function (k) { return root.querySelector('[data-w="' + k + '"]'); };
    var miss = need.filter(function (k) { return !q(k); });
    if (miss.length) { console.error('[' + name + '] немає обов’язкових елементів: ' + miss.join(', ')); return null; }
    return q;
  }
  function soft(q, k) { return q(k) || { textContent: '', href: '', classList: { toggle: function () {} }, appendChild: function () {} }; }
  function setError(q, key, msg) {           // перемикання класів Tailwind + aria
    var input = q(key), box = q(key + '-error');
    if (input && input.classList) {
      ['border-danger', 'ring-1', 'ring-danger'].forEach(function (c) { input.classList.toggle(c, !!msg); });
      input.classList.toggle('border-input-border', !msg);
      if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
    }
    if (box) { box.textContent = msg || ''; box.classList.toggle('hidden', !msg); }
  }
  // Число з поля: повертає { ok, value } або { ok:false, msg }
  function parseNum(input, o) {
    if (input.validity && input.validity.badInput) return { ok: false, msg: 'Введіть число цифрами, наприклад ' + o.example };
    var s = String(input.value == null ? '' : input.value).trim().replace(',', '.');
    if (s === '') return o.optional ? { ok: true, value: null } : { ok: false, msg: 'Вкажіть ' + o.what };
    var n = Number(s);
    if (!Number.isFinite(n)) return { ok: false, msg: 'Введіть число цифрами, наприклад ' + o.example };
    if (o.integer && !Number.isInteger(n)) return { ok: false, msg: o.What + ' має бути цілим числом' };
    if (n < o.min) return { ok: false, msg: o.Min };
    if (n > o.max) return { ok: false, msg: o.Max };
    return { ok: true, value: n };
  }
  function li(ul, text, hex) {
    var e = document.createElement('li');
    if (hex && /^#[0-9a-fA-F]{6}$/.test(hex)) {
      var dot = document.createElement('span'); dot.style.cssText = 'display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:8px;vertical-align:middle;border:1px solid #8A6F78;background:' + hex;
      e.appendChild(dot);
    }
    e.appendChild(document.createTextNode(text)); ul.appendChild(e);
  }
  function wipe(el) { el.textContent = ''; }
  // Тип товару для вибору в подарунку: за назвою (дані каталогу містять лише великі категорії)
  var TYPES = [['concealer', 'Консилери', /консилер/i], ['palette', 'Палетки', /^Палетка/i], ['blush', 'Рум’яна', /^Рум/i], ['highlighter', 'Хайлайтери та ілюмінатори', /хайлайтер|ілюмінатор/i],
    ['powder', 'Пудри', /пудр/i], ['cushion', 'Кушони', /кушон/i],
    ['lipstick', 'Помади', /^Помада/i], ['lipcare', 'Креми та дуети для губ', /^(Крем|Дует) для губ/i], ['lippencil', 'Олівці для губ', /^Олівець/i],
    ['liner', 'Підводки', /підводка/i], ['brush', 'Кісточки', /кісточ|пензл/i], ['mirror', 'Дзеркальця', /дзеркал/i], ['comb', 'Гребінці', /гребін|розчіск/i], ['charm', 'Брелки', /брелок|брелки/i],
    ['accessory', 'Інші аксесуари', /аксесуар/i]];
  function typeOf(p) {
    for (var i = 0; i < TYPES.length; i++) if (TYPES[i][2].test(p.name || '')) return { key: TYPES[i][0], label: TYPES[i][1] };
    return { key: 'other-' + p.category, label: (window.FLORYS && window.FLORYS.cats && window.FLORYS.cats[p.category]) || 'Інше' };
  }
  // Додавання в кошик через app.js (window.FLORYS_cart); Fail-Safe, якщо кошика на сторінці немає
  function toCart(lines, pct, name, qty) {
    try { return !!(window.FLORYS_cart && window.FLORYS_cart.addSet(lines, pct, name, qty)); }
    catch (e) { console.error('[cart] ' + e.message); return false; }
  }
  function mkBtn(text, cls) { var b = document.createElement('button'); b.type = 'button'; b.className = cls; b.textContent = text; return b; }
  function cartLink() { var a = document.createElement('a'); a.href = 'cart.html'; a.className = 'text-primary underline underline-offset-4'; a.textContent = 'Перейти в кошик'; return a; }
  function say(box, ok, text) {              // повідомлення про результат додавання (role=status)
    wipe(box); box.appendChild(document.createTextNode(text + ' '));
    if (ok) box.appendChild(cartLink());
  }

  // ---------- Чисті функції розрахунків (без DOM) ----------
  function computeSet(prices, promoKey, hasAccount) {
    var sub = prices.reduce(function (s, p) { return s + p; }, 0);
    var pct = SET_DISCOUNT[prices.length] || 0;
    var setDisc = Math.round(sub * pct / 100), afterSet = sub - setDisc;
    var promo = PROMOS[promoKey] || PROMOS.none;
    var pd = promo.t === 'percent' ? Math.round(afterSet * promo.v / 100) : promo.t === 'fixed' ? Math.min(promo.v, afterSet) : 0;
    var after = afterSet - pd, ship = afterSet >= FREE_FROM ? 0 : SHIP_COST;   // як у кошику: поріг рахується після знижки набору
    return { sub: sub, pct: pct, setDisc: setDisc, promoDisc: pd, ship: ship, total: after + ship, cashback: hasAccount ? Math.round(after * CASHBACK) : 0 };
  }
  function computeGift(budget, count, pack, items) {
    var per = Math.floor((budget - pack * count) / count);
    var fits = items.filter(function (p) { return p.price <= per; }).sort(function (a, b) { return b.price - a.price; }).slice(0, 3);
    return { per: per, fits: fits, cheapest: items.length ? Math.min.apply(null, items.map(function (p) { return p.price; })) : null };
  }
  // Колірна гама відтінку за HEX (HSL): потрібна для умови «одна колірна гама»
  function familyOf(hex) {
    if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return null;
    var r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    var s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), h = 0;
    if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
    if (s < 0.12) return 'gray';
    if (h >= 200 && h <= 290) return s < 0.25 ? 'gray' : 'cool';
    if (h > 290 && h < 345) return 'pink';
    if (h >= 345 || h < 12) return l > 0.72 ? 'pink' : 'red';
    if (h < 45) return l < 0.4 ? 'brown' : (s >= 0.55 && l < 0.75 ? 'coral' : 'nude');
    if (h < 70) return 'gold';
    return 'cool';
  }
  function inStockShades(p) { return (Array.isArray(p.shades) ? p.shades : []).filter(function (s) { return s && s.inStock !== false; }); }
  // Подарунковий набір: з пулу товарів добирає size різних позицій, що найближче підходять під бюджет одного подарунка.
  // rule: any | collection | colour. Для умови діє додаткова знижка THEME_BONUS.
  function computeGiftSets(per, size, rule, items, collections) {
    var pct = (SET_DISCOUNT[size] || 0) + (rule !== 'any' && size > 1 ? THEME_BONUS : 0);
    var groups = {};
    items.forEach(function (p) {
      var sh = inStockShades(p);
      if (rule === 'any') { (groups.any = groups.any || { label: '', pool: [] }).pool.push({ p: p, shade: sh[0] || null }); return; }
      if (rule === 'collection') {
        if (!p.collection) return;
        var g = groups[p.collection] = groups[p.collection] || { label: 'Колекція ' + ((collections || []).filter(function (c) { return c.slug === p.collection; })[0] || { name: p.collection }).name, pool: [] };
        g.pool.push({ p: p, shade: sh[0] || null }); return;
      }
      var seen = {};
      sh.forEach(function (s) {
        var f = familyOf(s.hex); if (!f || seen[f]) return; seen[f] = 1;
        var g2 = groups[f] = groups[f] || { label: 'Гама: ' + FAMILIES[f], pool: [] };
        g2.pool.push({ p: p, shade: s });
      });
    });
    var out = [];
    Object.keys(groups).forEach(function (k) {
      var pool = groups[k].pool.filter(function (e) { return Math.round(e.p.price * (100 - pct) / 100) <= per; })
        .sort(function (a, b) { return b.p.price - a.p.price; });
      var perType = {};                         // по 3 найдорожчі варіанти кожного типу: добір різноманітний і швидкий
      pool = pool.filter(function (e) { var k = typeOf(e.p).key; perType[k] = (perType[k] || 0) + 1; return perType[k] <= 3; });
      var best = null;
      (function pick(start, chosen, sum) {
        if (chosen.length === size) {
          var t = Math.round(sum * (100 - pct) / 100);
          if (t <= per && (!best || t > best.total)) best = { entries: chosen.slice(), sum: sum, total: t };
          return;
        }
        for (var i = start; i < pool.length; i++) {
          var k = typeOf(pool[i].p).key;        // кожен товар у наборі — іншого типу
          if (chosen.some(function (c) { return typeOf(c.p).key === k; })) continue;
          chosen.push(pool[i]); pick(i + 1, chosen, sum + pool[i].p.price); chosen.pop();
        }
      })(0, [], 0);
      if (best) out.push({ label: groups[k].label, entries: best.entries, sum: best.sum, pct: pct, total: best.total });
    });
    out.sort(function (a, b) { return b.total - a.total; });
    return { pct: pct, sets: out.slice(0, 3) };
  }
  function findShades(items, tone, maxPrice) {
    var out = [], total = 0;
    items.forEach(function (p) {
      if (maxPrice != null && p.price > maxPrice) return;
      var m = (Array.isArray(p.shades) ? p.shades : []).filter(function (s) { return Array.isArray(s.undertones) && s.undertones.indexOf(tone) !== -1; });
      if (m.length) { out.push({ p: p, shades: m }); total += m.length; }
    });
    out.sort(function (a, b) { return b.shades.length - a.shades.length || a.p.price - b.p.price; });
    return { list: out, total: total };
  }

  // ---------- 1. Конструктор набору ----------
  function initSet(root) {
    var q = refs(root, ['palette', 'lips', 'face', 'acc', 'promo', 'out-items', 'out-sub', 'out-set', 'out-promo', 'out-ship', 'out-total'], 'set-builder');
    if (!q) return;
    var el = { account: soft(q, 'account'), cb: soft(q, 'out-cashback'), notice: soft(q, 'notice') };
    var acc = q('account');
    // Що показує кожен список: очі (категорія «очі» + палетки), губи, обличчя (без палеток), аксесуари
    var FACE_TYPES = { blush: 1, highlighter: 1, concealer: 1, powder: 1, cushion: 1 };
    var slots = {
      palette: function (p) { return p.category === 'eyes' || typeOf(p).key === 'palette'; },
      lips: function (p) { return p.category === 'lips'; },
      face: function (p) { return p.category === 'face' && HAS(FACE_TYPES, typeOf(p).key); },
      acc: function (p) { return p.category === 'accessories'; }
    };
    var all = catalog();
    Object.keys(slots).forEach(function (k) {
      var sel = q(k); wipe(sel);
      var o0 = document.createElement('option'); o0.value = ''; o0.textContent = '— не обрано —'; sel.appendChild(o0);
      all.filter(slots[k]).forEach(function (p) {
        var o = document.createElement('option'); o.value = String(p.id); o.textContent = p.name + ' — ' + money(p.price); sel.appendChild(o);
      });
    });
    // Вибір відтінку під кожним товаром (показується, лише якщо в товару є відтінки)
    var shadeSel = {};
    Object.keys(slots).forEach(function (k) {
      var wrap = q(k).parentNode, sel = document.createElement('select');
      sel.className = q(k).className; sel.setAttribute('data-w', k + '-shade'); sel.id = 'set-' + k + '-shade'; sel.name = 'shade-' + k; sel.hidden = true; sel.setAttribute('aria-label', 'Відтінок');
      wrap.insertBefore(sel, q(k + '-error')); shadeSel[k] = sel;
      sel.addEventListener('change', update);
    });
    function syncShade(k, p) {
      var sel = shadeSel[k], list = p ? inStockShades(p) : [], prev = sel.value;
      if (sel.dataset.pid === (p ? p.id : '')) return;   // той самий товар — вибір не скидаємо
      sel.dataset.pid = p ? p.id : ''; wipe(sel);
      list.forEach(function (s) { var o = document.createElement('option'); o.value = String(s.id); o.textContent = s.name; sel.appendChild(o); });
      sel.hidden = !list.length;
      if (prev && list.some(function (s) { return String(s.id) === prev; })) sel.value = prev;
    }
    var current = null;                       // останній коректний набір для кнопки
    var order = mkBtn('Замовити набір', BTN + ' w-full'); order.setAttribute('data-w', 'order'); order.disabled = true;
    var status = document.createElement('p'); status.setAttribute('role', 'status'); status.className = 'text-sm';
    el.notice.parentNode && el.notice.parentNode.appendChild(order); el.notice.parentNode && el.notice.parentNode.appendChild(status);
    order.addEventListener('click', function () {
      if (!current) return;
      var ok = toCart(current.lines, current.pct, 'Набір', 1);
      say(status, ok, ok ? 'Набір додано в кошик зі знижкою ' + current.pct + '%.' + (current.promo ? ' Промокод ' + current.promo + ' введіть на оформленні.' : '') : 'Не вдалося додати набір у кошик. Спробуйте ще раз.');
    });
    function dash() { current = null; order.disabled = true; wipe(status); ['out-sub', 'out-set', 'out-promo', 'out-ship', 'out-total'].forEach(function (k) { q(k).textContent = '—'; }); el.cb.textContent = ''; }
    function update() {
      var errors = 0, prices = [], names = [], lines = [];
      wipe(q('out-items'));
      Object.keys(slots).forEach(function (k) {
        var v = q(k).value; if (!v) return;
        var p = all.find(function (x) { return String(x.id) === v && slots[k](x); });
        if (!p) { errors++; setError(q, k, 'Оберіть товар зі списку'); syncShade(k, null); return; }
        syncShade(k, p);
        var shv = shadeSel[k].hidden ? '' : shadeSel[k].value, sh = inStockShades(p).filter(function (x) { return String(x.id) === shv; })[0];
        if (!shadeSel[k].hidden && !sh) { errors++; setError(q, k, 'Оберіть відтінок зі списку'); return; }
        setError(q, k, ''); prices.push(p.price); names.push(p.name); lines.push({ id: p.id, shade: sh ? sh.id : '' });
        li(q('out-items'), p.name + (sh ? ' (' + sh.name + ')' : '') + ' — ' + money(p.price), sh && sh.hex);
      });
      Object.keys(slots).forEach(function (k) { if (!q(k).value) { setError(q, k, ''); syncShade(k, null); } });
      var ps = promoState(q('promo').value), pk = ps.ok ? ps.key : null;
      setError(q, 'promo', ps.ok ? '' : ps.msg); if (!ps.ok) errors++;
      var needMsg = !errors && prices.length < 2 ? 'Оберіть щонайменше 2 товари, щоб зібрати набір' : '';
      var box = q('set-error'); if (box) { box.textContent = needMsg; box.classList.toggle('hidden', !needMsg); }
      if (errors || needMsg) { dash(); el.notice.textContent = needMsg || 'Виправте поля з помилками.'; return; }
      var r = computeSet(prices, pk, !!(acc && acc.checked));
      q('out-sub').textContent = money(r.sub);
      q('out-set').textContent = r.setDisc ? '−' + money(r.setDisc) + ' (' + r.pct + '%)' : '0 ₴';
      q('out-promo').textContent = r.promoDisc ? '−' + money(r.promoDisc) : '0 ₴';
      q('out-ship').textContent = r.ship ? money(r.ship) : 'Безкоштовно';
      q('out-total').textContent = money(r.total);
      el.cb.textContent = acc && acc.checked ? 'Кешбек за цей набір: ' + money(r.cashback) : '';
      current = { lines: lines, pct: r.pct, promo: pk !== 'none' ? pk : '' }; order.disabled = false; wipe(status);
      el.notice.textContent = 'У наборі ' + prices.length + ' ' + 'товари' + (r.pct ? ': знижка за набір ' + r.pct + '%.' : '.');
    }
    ['palette', 'lips', 'face', 'acc', 'promo'].forEach(function (k) { q(k).addEventListener(k === 'promo' ? 'input' : 'change', update); });
    if (acc) acc.addEventListener('change', update);
    var f = q('form'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); });
    update();
  }

  // ---------- 2. Бюджет подарунка ----------
  function initGift(root) {
    var q = refs(root, ['budget', 'pack', 'types', 'size', 'rule', 'out-per', 'out-list'], 'gift-budget');
    if (!q) return;
    var left = soft(q, 'out-left'), notice = soft(q, 'notice');
    var all = catalog();
    var RULES = { any: 1, collection: 1, colour: 1 }, SIZES = { 1: 1, 2: 1, 3: 1, 4: 1 };
    // Типи товарів, які реально є в магазині: список будується з каталогу; користувач ставить галочки
    var typeList = [];
    all.forEach(function (p) { var t = typeOf(p); if (!typeList.some(function (x) { return x.key === t.key; })) typeList.push(t); });
    var box = q('types'); wipe(box);
    typeList.forEach(function (t) {
      var lab = document.createElement('label'); lab.className = 'flex min-h-11 items-center gap-3';
      var cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'h-5 w-5'; cb.checked = true; cb.value = t.key; cb.name = 'gift-type'; cb.setAttribute('data-w', 'type');
      cb.addEventListener('change', update);
      lab.appendChild(cb); lab.appendChild(document.createTextNode(t.label)); box.appendChild(lab);
    });
    var status = document.createElement('p'); status.setAttribute('role', 'status'); status.className = 'text-sm';
    q('out-list').parentNode.appendChild(status);
    function addRow(text, onClick, label) {   // рядок результату з кнопкою
      var row = document.createElement('li'); row.className = 'flex flex-col gap-2';
      row.appendChild(document.createTextNode(text));
      var b = mkBtn(label, BTN_SM); b.addEventListener('click', onClick); row.appendChild(b);
      q('out-list').appendChild(row);
    }
    function update() {
      var errors = 0;
      var b = parseNum(q('budget'), { what: 'бюджет', Min: 'Мінімальний бюджет — 1 ₴', Max: 'Максимальний бюджет — ' + nf.format(MAX_MONEY) + ' ₴', min: 1, max: MAX_MONEY, example: '1500' });
      setError(q, 'budget', b.ok ? '' : b.msg); if (!b.ok) errors++;
      var okPack = HAS(PACK, q('pack').value);
      setError(q, 'pack', okPack ? '' : 'Оберіть упаковку зі списку'); if (!okPack) errors++;
      var okSize = HAS(SIZES, q('size').value), okRule = HAS(RULES, q('rule').value);
      setError(q, 'size', okSize ? '' : 'Оберіть кількість товарів зі списку'); if (!okSize) errors++;
      setError(q, 'rule', okRule ? '' : 'Оберіть умову зі списку'); if (!okRule) errors++;
      var size = okSize ? Number(q('size').value) : 1, rule = okRule ? q('rule').value : 'any';
      if (okSize && okRule && rule !== 'any' && size < 2) { setError(q, 'size', 'Для умови оберіть щонайменше 2 товари в подарунку'); errors++; }
      var chosen = [].slice.call(box.querySelectorAll('[data-w="type"]:checked')).map(function (c) { return c.value; })
        .filter(function (k) { return typeList.some(function (t) { return t.key === k; }); });
      var terr = q('types-error'); if (terr) { terr.textContent = chosen.length ? '' : 'Оберіть хоча б один тип товарів'; terr.classList.toggle('hidden', !!chosen.length); }
      if (!chosen.length) errors++;
      else if (size > chosen.length) { if (terr) { terr.textContent = 'Для ' + size + ' різних товарів оберіть щонайменше ' + size + ' типи'; terr.classList.remove('hidden'); } errors++; }
      wipe(q('out-list')); wipe(status); left.textContent = '';
      if (errors) { q('out-per').textContent = '—'; notice.textContent = 'Виправте поля з помилками, щоб побачити підбір.'; return; }
      var pack = PACK[q('pack').value];
      var items = all.filter(function (p) { return chosen.indexOf(typeOf(p).key) !== -1; });
      var budget = b.value - pack;                  // на товари залишається бюджет мінус упаковка
      if (budget < 1) { q('out-per').textContent = '0 ₴'; notice.textContent = 'Бюджету замало: тільки на упаковку піде ' + money(pack) + '. Збільште бюджет або оберіть простішу упаковку.'; return; }
      q('out-per').textContent = money(Math.floor(budget));
      if (size === 1) {                             // один товар: до трьох варіантів, що вкладаються в бюджет
        var r = computeGift(budget, 1, 0, items);
        if (!r.fits.length) {
          notice.textContent = r.cheapest == null ? 'Для обраних типів немає товарів у наявності.' : 'Замало: найдешевший товар з обраних коштує ' + money(r.cheapest) + '. Збільште бюджет щонайменше до ' + money(r.cheapest + pack) + '.';
          return;
        }
        r.fits.forEach(function (p) {
          addRow(p.name + ' — ' + money(p.price), function () {
            var sh = inStockShades(p)[0], ok = toCart([{ id: p.id, shade: sh ? sh.id : '' }], 0, 'Подарунок', 1);
            say(status, ok, ok ? 'Додано в кошик: ' + p.name + '.' : 'Не вдалося додати в кошик.');
          }, 'У кошик');
        });
        left.textContent = 'Залишок бюджету при першому варіанті: ' + money(b.value - (r.fits[0].price + pack));
        notice.textContent = pack ? 'Упаковка ' + money(pack) + ' додається окремо.' : '';
        return;
      }
      // подарунок-набір: усі товари різних типів, можлива умова та знижка
      var g = computeGiftSets(Math.floor(budget), size, rule, items, window.FLORYS && window.FLORYS.collections);
      if (!g.sets.length) {
        notice.textContent = rule === 'any' ? 'На ' + size + ' різні товари з обраних типів бюджету замало або товарів не вистачає: збільшіть бюджет, додайте типи чи зменште кількість товарів.'
          : 'Не вдалося зібрати набір з ' + size + ' товарів ' + (rule === 'collection' ? 'однієї колекції' : 'однієї колірної гами') + ' з обраних типів у цей бюджет. Додайте типи, зменште кількість товарів або оберіть «Без умови».';
        return;
      }
      g.sets.forEach(function (st) {
        var names = st.entries.map(function (e) { return e.p.name + (e.shade ? ' (' + e.shade.name + ')' : ''); }).join(' + ');
        addRow((st.label ? st.label + ': ' : '') + names + ' — ' + money(st.total) + ' (знижка ' + st.pct + '%)', function () {
          var ok = toCart(st.entries.map(function (e) { return { id: e.p.id, shade: e.shade ? e.shade.id : '' }; }), st.pct, st.label ? 'Подарунковий набір · ' + st.label : 'Подарунковий набір', 1);
          say(status, ok, ok ? 'Подарунковий набір додано в кошик.' + (pack ? ' Упаковку (' + money(pack) + ') додайте окремо.' : '') : 'Не вдалося додати набір у кошик.');
        }, 'Замовити набір');
      });
      left.textContent = 'Залишок бюджету при першому варіанті: ' + money(b.value - (g.sets[0].total + pack));
      notice.textContent = size + ' різні типи товарів' + (rule !== 'any' ? ', додаткова знижка ' + THEME_BONUS + '% за умову' : '') + '.';
    }
    q('budget').addEventListener('input', update);
    ['pack', 'size', 'rule'].forEach(function (k) { q(k).addEventListener('change', update); });
    var f = q('form'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); });
    update();
  }

  // ---------- 3. Підбір за підтоном ----------
  function initShade(root) {
    var q = refs(root, ['cat', 'max', 'out-count', 'out-list'], 'shade-finder');
    if (!q) return;
    var link = soft(q, 'out-link'), notice = soft(q, 'notice');
    var status = document.createElement('p'); status.setAttribute('role', 'status'); status.className = 'text-sm';
    q('out-list').parentNode.appendChild(status);
    var all = catalog().filter(function (p) { return p.category === 'lips' || p.category === 'eyes' || p.category === 'face'; });
    var CATS = { all: 1, lips: 1, eyes: 1, face: 1 };
    function update() {
      var errors = 0;
      var checked = root.querySelector('[data-w="tone"]:checked');
      var tone = checked && HAS(TONES, checked.value) ? checked.value : null;
      var tbox = q('tone-error'); if (tbox) { tbox.textContent = tone ? '' : 'Оберіть підтон шкіри'; tbox.classList.toggle('hidden', !!tone); }
      if (!tone) errors++;
      var okCat = HAS(CATS, q('cat').value); setError(q, 'cat', okCat ? '' : 'Оберіть категорію зі списку'); if (!okCat) errors++;
      var m = parseNum(q('max'), { optional: true, what: 'ціну', Min: 'Мінімальна ціна — 1 ₴', Max: 'Максимальна ціна — ' + nf.format(MAX_MONEY) + ' ₴', min: 1, max: MAX_MONEY, example: '1000' });
      setError(q, 'max', m.ok ? '' : m.msg); if (!m.ok) errors++;
      wipe(q('out-list')); wipe(status);
      if (errors) { q('out-count').textContent = '—'; link.href = 'catalog.html'; notice.textContent = 'Виправте поля з помилками, щоб побачити підбір.'; return; }
      var cat = q('cat').value, items = all.filter(function (p) { return cat === 'all' || p.category === cat; });
      var r = findShades(items, tone, m.value);
      q('out-count').textContent = r.total ? r.total + ' ' + (r.total % 10 === 1 && r.total % 100 !== 11 ? 'відтінок' : (r.total % 10 >= 2 && r.total % 10 <= 4 && (r.total % 100 < 12 || r.total % 100 > 14) ? 'відтінки' : 'відтінків')) + ' у ' + r.list.length + ' товарах' : '0';
      var params = 'tone=' + encodeURIComponent(tone) + (cat !== 'all' ? '&category=' + encodeURIComponent(cat) : '') + (m.value != null ? '&max=' + encodeURIComponent(String(m.value)) : '');
      link.href = 'catalog.html?' + params;
      if (!r.list.length) {
        notice.textContent = m.value != null ? 'За такою ціною нічого немає: спробуйте збільшити ліміт або прибрати його.' : 'У цій категорії немає відтінків для обраного підтону: спробуйте іншу категорію.';
        return;
      }
      r.list.slice(0, 5).forEach(function (x) {
        li(q('out-list'), x.p.name + ' — ' + x.shades[0].name + (x.shades.length > 1 ? ' (+' + (x.shades.length - 1) + ' ще)' : '') + ', ' + money(x.p.price), x.shades[0].hex);
        var row = q('out-list').lastChild, b = mkBtn('У кошик', BTN_SM + ' ml-2');
        b.setAttribute('aria-label', 'У кошик: ' + x.p.name + ', ' + x.shades[0].name);
        b.addEventListener('click', function () {
          var ok = toCart([{ id: x.p.id, shade: x.shades[0].id }], 0, 'Підбір', 1);
          say(status, ok, ok ? 'Додано в кошик: ' + x.p.name + ', ' + x.shades[0].name + '.' : 'Не вдалося додати в кошик.');
        });
        row.appendChild(b);
      });
      notice.textContent = 'Підтон: ' + TONES[tone] + (m.value != null ? ', до ' + money(m.value) : '') + '.';
    }
    root.querySelectorAll('[data-w="tone"]').forEach(function (r) { r.addEventListener('change', update); });
    q('cat').addEventListener('change', update); q('max').addEventListener('input', update);
    var f = q('form'); if (f) f.addEventListener('submit', function (e) { e.preventDefault(); });
    update();
  }

  function boot() {
    [['set-builder', initSet], ['gift-budget', initGift], ['shade-finder', initShade]].forEach(function (x) {
      document.querySelectorAll('[data-widget="' + x[0] + '"]').forEach(function (root) {
        if (root.dataset.ready) return;
        root.dataset.ready = '1';
        try { x[1](root); } catch (e) { console.error('[' + x[0] + '] ' + e.message); }
      });
    });
  }
  if (typeof module !== 'undefined') module.exports = { computeGiftSets: computeGiftSets, familyOf: familyOf, computeSet: computeSet, computeGift: computeGift, findShades: findShades, parseNum: parseNum };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  }
})();