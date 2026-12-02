/* Перемикач світлої/темної теми.
 * 1) Підключається в <head> БЕЗ defer: тема ставиться ще до малювання сторінки (без «блимання»).
 * 2) Вибір користувача зберігається в localStorage ("florys-theme"); якщо його немає — завжди світла (початкова) тема; темна вмикається лише кнопкою.
 * 3) Кнопка додається в шапку перед посиланням на кошик (#cart-link). Fail-Safe: якщо localStorage недоступний, тема працює до кінця сесії. */
(function () {
  "use strict";
  var KEY = "florys-theme", root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function stored() { try { var v = localStorage.getItem(KEY); return v === "dark" || v === "light" ? v : null; } catch (e) { return null; } }
  function system() { return mq && mq.matches ? "dark" : "light"; }
  function current() { return root.getAttribute("data-theme") === "dark" ? "dark" : "light"; }

  function apply(theme) {
    root.setAttribute("data-theme", theme);
    var btn = document.getElementById("theme-toggle");
    if (btn) {
      var dark = theme === "dark";
      btn.setAttribute("aria-pressed", String(dark));
      btn.setAttribute("aria-label", dark ? "Увімкнути світлу тему" : "Увімкнути темну тему");
      btn.title = dark ? "Світла тема" : "Темна тема";
    }
  }

  apply(stored() || "light");                       // до першого малювання: за замовчуванням початкова світла

  function mount() {
    if (document.getElementById("theme-toggle")) return;
    var anchor = document.getElementById("cart-link");
    if (!anchor || !anchor.parentNode) return;
    var btn = document.createElement("button");
    btn.type = "button"; btn.id = "theme-toggle";
    btn.className = "theme-toggle hover:bg-tint inline-flex h-11 w-11 items-center justify-center rounded-lg transition-colors";
    btn.innerHTML =
      '<svg class="icon-moon h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>' +
      '<svg class="icon-sun h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
    btn.addEventListener("click", function () {
      var next = current() === "dark" ? "light" : "dark";
      apply(next);
      try { localStorage.setItem(KEY, next); } catch (e) { /* без збереження */ }
    });
    anchor.parentNode.insertBefore(btn, anchor);
    apply(current());                                // оновити aria-стан кнопки
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();