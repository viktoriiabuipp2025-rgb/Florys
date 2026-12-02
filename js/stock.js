/* Склад: кількість товарів у Google Таблиці (аркуш "Склад") через Apps Script (apps_script.gs).
 *  - сторінки одразу беруть збережені дані з localStorage, а свіжі завантажують у фоні;
 *  - кошик і оформлення замовлення завжди просять свіжі дані: window.FLORYS_stock.refresh();
 *  - списання зі складу робить сервер під час оформлення замовлення (див. checkout.js), а не браузер;
 *  - якщо сервер недоступний — лишаються значення з data.js (Fail-Safe).
 * Підключати ПІСЛЯ js/data.js і ПЕРЕД js/app.js. */
(function () {
  "use strict";
  var API = "https://script.google.com/macros/s/AKfycbzpqErMJMcMYMY4IZN1FBa0cJ6Udc5nD19Km-WIJqGwDUBu60lFXkp4wFaOLemBCT0y/exec";
  var KEY = "florys-stock", MAX_AGE = 60 * 1000;
  var map = null;                                   // { id: кількість }; null — склад ще невідомий

  function read() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } }
  // Ключ складу: id відтінку (p25-1) або id товару, якщо відтінків немає
  function stockId(item) { return String((item && (item.shade || item.id)) || ""); }

  // Лише невід'ємні цілі числа; усе інше пропускаємо, щоб сміття з таблиці не ламало сайт
  function clean(raw) {
    var out = {};
    if (raw && typeof raw === "object") Object.keys(raw).forEach(function (k) {
      var n = Number(raw[k]);
      if (Number.isInteger(n) && n >= 0) out[k] = n;
    });
    return out;
  }

  function apply(m) {
    var D = window.FLORYS;
    if (!D || !Array.isArray(D.products) || !m) return;
    D.products.forEach(function (p) {
      if (Array.isArray(p.shades) && p.shades.length) {
        p.shades.forEach(function (s) {
          if (Object.prototype.hasOwnProperty.call(m, s.id)) { s.stock = m[s.id]; s.inStock = m[s.id] > 0; }
        });
        p.inStock = p.shades.some(function (s) { return s.inStock !== false; });
      } else if (Object.prototype.hasOwnProperty.call(m, p.id)) {
        p.stock = m[p.id]; p.inStock = m[p.id] > 0;
      }
    });
  }

  function refresh() {                              // свіжі дані зі складу; завжди повертає проміс, який не падає
    if (!/^https:\/\//.test(API)) return Promise.resolve(map);
    return fetch(API + "?action=stock", { cache: "no-store" })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (j) {
        var m = clean(j && j.stock);
        if (!Object.keys(m).length) throw new Error("порожня відповідь");
        map = m; apply(m);
        try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), map: m })); } catch (e) { /* без кешу */ }
        return map;
      })
      .catch(function (e) { console.warn("[stock] не вдалося оновити склад:", e.message); return map; });
  }

  // Скільки одиниць є: число або null, якщо склад невідомий (тоді сайт нічого не блокує)
  function available(id) { return map && Object.prototype.hasOwnProperty.call(map, id) ? map[id] : null; }

  var saved = read();
  if (saved && saved.map) { map = clean(saved.map); apply(map); }
  if (!saved || Date.now() - saved.at > MAX_AGE) refresh();

  window.FLORYS_stock = { available: available, refresh: refresh, stockId: stockId };
})();