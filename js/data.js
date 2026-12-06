/* Дані магазину: товари, колекції, категорії, підтони зберігаються в data.json.
   Тут вони завантажуються через fetch + async/await, після чого підключаються скрипти сторінки
   (їх список — в атрибуті data-after цього тегу <script>), щоб вони стартували вже з готовими даними. */
(async function () {
  'use strict';
  var me = document.currentScript;
  var after = ((me && me.getAttribute('data-after')) || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var url = (me && me.getAttribute('data-src')) || 'data.json';

  function fail(e) {                         // Fail-Safe: порожні дані + повідомлення користувачу, сторінка не падає
    console.error('[data] не вдалося завантажити ' + url + ': ' + e.message);
    window.FLORYS = { tones: {}, cats: {}, collections: [], products: [] };
    var bar = document.createElement('p');
    bar.setAttribute('role', 'alert');
    bar.style.cssText = 'margin:0;padding:12px 16px;text-align:center;background:#fdecea;color:#7a1f1f;font:500 14px/1.4 Inter,system-ui,sans-serif';
    bar.textContent = 'Не вдалося завантажити дані магазину. Оновіть сторінку або спробуйте пізніше.';
    document.body.insertBefore(bar, document.body.firstChild);
  }
  function load(src) {                       // послідовне підключення скриптів зі збереженням порядку
    return new Promise(function (resolve) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = resolve;
      s.onerror = function () { console.error('[data] не вдалося підключити ' + src); resolve(); };
      document.body.appendChild(s);
    });
  }

  try {
    var res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    var data = await res.json();
    if (!data || !Array.isArray(data.products)) throw new Error('неправильний формат даних');
    window.FLORYS = data;
  } catch (e) { fail(e); }

  for (var i = 0; i < after.length; i++) await load(after[i]);
  document.dispatchEvent(new CustomEvent('florys:ready'));
})();
