/* Google Analytics 4 зі згодою відвідувача (cookie-банер).
   До натискання «Прийняти» жодних запитів до Google не робиться, cookie не ставляться.
   Вибір зберігається в localStorage (ключ florys-consent: granted | denied). */
(function () {
  'use strict';
  var ID = 'G-JHH1XP8ZFF', KEY = 'florys-consent';

  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* приватний режим — просто не запам'ятовуємо */ } }

  function loadGA() {
    if (window.__floryAnalytics) return;
    window.__floryAnalytics = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', ID, { anonymize_ip: true });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }

  function showBanner() {
    var css = document.createElement('style');
    css.textContent =
      '#consent{position:fixed;left:12px;right:12px;bottom:12px;z-index:70;max-width:720px;margin:0 auto;padding:16px;border-radius:16px;' +
      'background:rgb(var(--c-surface,255 255 255));color:rgb(var(--c-dark,92 58 66));border:1px solid rgb(var(--c-line,232 213 208));' +
      'box-shadow:0 8px 30px rgba(0,0,0,.18);font:400 14px/1.5 Inter,system-ui,sans-serif}' +
      '#consent p{margin:0 0 12px}#consent a{color:rgb(var(--c-primary,156 78 98));text-decoration:underline}' +
      '#consent .row{display:flex;gap:8px;flex-wrap:wrap}' +
      '#consent button{min-height:44px;padding:0 20px;border-radius:999px;font:600 14px Inter,system-ui,sans-serif;cursor:pointer;flex:1 1 140px;border:1.5px solid rgb(var(--c-primary,156 78 98))}' +
      '#consent .ok{background:rgb(var(--c-primary,156 78 98));color:rgb(var(--c-on-primary,255 255 255))}' +
      '#consent .no{background:transparent;color:rgb(var(--c-dark,92 58 66))}';
    document.head.appendChild(css);

    var box = document.createElement('div');
    box.id = 'consent'; box.setAttribute('role', 'region'); box.setAttribute('aria-label', 'Згода на аналітику');
    var p = document.createElement('p');
    p.appendChild(document.createTextNode('Ми використовуємо Google Analytics, щоб зрозуміти, як відвідувачі користуються сайтом. Дані анонімні. Докладніше — у '));
    var a = document.createElement('a'); a.href = 'privacy-policy.html'; a.textContent = 'політиці конфіденційності'; p.appendChild(a);
    p.appendChild(document.createTextNode('.'));
    var row = document.createElement('div'); row.className = 'row';
    var ok = document.createElement('button'); ok.type = 'button'; ok.className = 'ok'; ok.textContent = 'Прийняти';
    var no = document.createElement('button'); no.type = 'button'; no.className = 'no'; no.textContent = 'Відхилити';
    row.appendChild(ok); row.appendChild(no); box.appendChild(p); box.appendChild(row);
    document.body.appendChild(box);

    function close(v) { save(v); if (v === 'granted') loadGA(); box.remove(); css.remove(); }
    ok.addEventListener('click', function () { close('granted'); });
    no.addEventListener('click', function () { close('denied'); });
  }

  function start() {
    var c = read();
    if (c === 'granted') loadGA();
    else if (c === null) showBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
