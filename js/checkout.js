/* Оформлення замовлення Florys. Суму й промокод рахує СЕРВЕР (netlify/functions/order.mjs), браузер лише показує результат. */
const FREE_FROM = 2000;
// Підсумки: знижка за промокодом, кешбек, безкоштовна доставка
function calc(subtotal, promo, cashback) {
  const disc = !promo
    ? 0
    : promo.type === "percent"
      ? Math.round((subtotal * promo.value) / 100)
      : Math.min(promo.value, subtotal);
  const cb = Math.max(0, Math.min(cashback || 0, subtotal - disc));
  return {
    disc,
    cb,
    total: subtotal - disc - cb,
    freeShipping: subtotal >= FREE_FROM,
  };
}
// Допустимі символи: ПІБ і місто (літери будь-якою мовою, дефіс, апостроф), нік (англійські літери, цифри, крапка, дефіс)
const WORD = /^[\p{L}\p{M}]+(?:['’ʼ-][\p{L}\p{M}]+)*$/u; // дефіс і апостроф лише між літерами
const LETTERS_MSG =
  "Лише літери, дефіс (-) і апостроф (’). Цифри та інші символи заборонені";
const NICK_MSG = "Лише англійські літери, цифри, крапка (.) і дефіс (-)";
const clean = {
  name: (v) => v.replace(/[^\p{L}\p{M}'’ʼ\- ]/gu, ""),
  city: (v) => v.replace(/[^\p{L}\p{M}'’ʼ\- ]/gu, ""),
  nick: (v) => v.replace(/[^A-Za-z0-9.@-]/g, "").replace(/(?!^)@/g, ""),
};
const words = (v) => v.trim().split(/\s+/).filter(Boolean);
const CHAR_MSG = { name: LETTERS_MSG, city: LETTERS_MSG, nick: NICK_MSG };
const SHORT_MSG = "Кожне слово має містити щонайменше 2 літери";
const letterCount = (w) => (w.match(/[\p{L}\p{M}]/gu) || []).length;
const validateName = (v) => {
  const ws = words(v);
  if (!ws.every((w) => WORD.test(w))) return LETTERS_MSG;
  if (ws.some((w) => letterCount(w) < 2)) return SHORT_MSG; // слово з однієї літери не допускається
  return ws.length >= 2 || "Вкажіть прізвище та ім’я";
};
const validatePhone = (v) =>
  /^\+380\d{9}$/.test(v.replace(/[\s()-]/g, "")) ||
  "Введіть номер у форматі +380XXXXXXXXX";
const validateNick = (v) => {
  const n = v.trim().replace(/^@/, "");
  return /^[A-Za-z0-9.-]+$/.test(n)
    ? /^(?=.*[A-Za-z0-9])[A-Za-z0-9.-]{3,}$/.test(n) ||
        "Нік має містити щонайменше 3 символи, серед яких літера або цифра"
    : NICK_MSG;
};
const CITY_MIN = 4,
  CITY_MAX = 25;
const validateCity = (v) => {
  if (!words(v).every((w) => WORD.test(w))) return LETTERS_MSG;
  const n = (v.match(/[\p{L}\p{M}]/gu) || []).length;
  if (n === 0) return "Вкажіть місто";
  return (
    (n >= CITY_MIN && n <= CITY_MAX) ||
    `Назва міста: від ${CITY_MIN} до ${CITY_MAX} літер`
  );
};
const validateBranch = (v) =>
  /^\d{1,4}$/.test(v.trim()) || "Вкажіть номер відділення цифрами";
const CONSENT_MSG = "Підтвердіть, що ознайомлені з умовами";
const validateAgreement = (checked) => checked || CONSENT_MSG;
// 0501234567 → +380501234567, 380501234567 → +380501234567, прибирає пробіли, дужки, дефіси
const normalizePhone = (v) => {
  const c = v.replace(/[\s()-]/g, "");
  if (/^0\d{9}$/.test(c)) return "+38" + c;
  if (/^380\d{9}$/.test(c)) return "+" + c;
  return /^\+380\d{9}$/.test(c) ? c : v;
};
const rules = {
  name: validateName,
  phone: validatePhone,
  nick: validateNick,
  city: validateCity,
  branch: validateBranch,
};
if (typeof module !== "undefined") module.exports = { calc, rules, clean, normalizePhone, validateAgreement };

(function () {
  if (typeof document === "undefined") return;
  const D = window.FLORYS,
    $ = (s) => document.querySelector(s),
    fmt = (n) => `${n} ₴`;
  const API = "/api/order"; // серверна функція Netlify
  // Реквізити для оплати за реквізитами: показуються лише на екрані підтвердження після оформлення. Якщо null, клієнту кажуть, що реквізити надішле менеджер.
  const REQUISITES = { card: "4874 0700 2055 1501", holder: "Боднар Валентина Федорівна", bank: "monobank" };
  const form = $("#checkout-form");
  if (!form) return;
  const CART = "florys-cart";
  const read = (k) => {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  };
  const byId = (id) => D.products.find((p) => p.id === id);
  const user = read("florys-user");
  let promo = null,
    promoDisc = 0, // сума знижки, яку повернув сервер
    cashback = 0;
  const cart = () => (read(CART) || []).filter((i) => byId(i.id));
  // Ціна одиниці з урахуванням знижки набору (i.disc, %)
  const unit = (i, p) => (i.disc ? Math.round((p.price * (100 - i.disc)) / 100) : p.price);
  const subtotal = () =>
    cart().reduce((s, i) => s + unit(i, byId(i.id)) * i.qty, 0);
  const OUT =
    "inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-dark px-4 text-base font-semibold text-dark transition-colors hover:bg-tint active:bg-line motion-reduce:transition-none";

  function render() {
    const items = cart(),
      sub = subtotal(),
      r = calc(sub, promo, cashback);
    $("#checkout-empty").classList.toggle("hidden", items.length > 0);
    $("#checkout-layout").classList.toggle("hidden", items.length === 0);
    $("#sum-items").innerHTML = items
      .map((i) => {
        const p = byId(i.id),
          sh = (p.shades || []).find((s) => s.id === i.shade);
        return `<li class="flex items-center gap-3">
      <span class="relative shrink-0"><img src="${sh ? sh.img : p.img}" alt="" width="64" height="80" class="h-20 w-16 rounded-lg bg-tint object-cover" /><span class="absolute -right-2 -top-2 inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-dark px-1 text-sm text-white" aria-label="Кількість: ${i.qty}">${i.qty}</span></span>
      <span class="flex-1">${p.name}${sh ? `<span class="block text-sm text-muted">${sh.name}</span>` : ""}${i.set ? `<span class="block text-sm text-muted">${i.setName} · −${i.disc}%</span>` : ""}</span><span class="font-medium">${fmt(unit(i, p) * i.qty)}</span></li>`;
      })
      .join("");
    $("#sum-subtotal").textContent = fmt(sub);
    $("#sum-promo-row").classList.toggle("hidden", !r.disc);
    $("#sum-promo").textContent = `−${fmt(r.disc)}`;
    $("#sum-cb-row").classList.toggle("hidden", !r.cb);
    $("#sum-cb").textContent = `−${fmt(r.cb)}`;
    $("#sum-ship").textContent = r.freeShipping
      ? "Безкоштовна"
      : "За тарифом служби доставки";
    $("#sum-total").textContent = fmt(r.total);
    const inCart = items.map((i) => i.id),
      rec = D.products
        .filter((p) => p.inStock && !inCart.includes(p.id))
        .slice(0, 2);
    $("#recs").innerHTML = rec
      .map(
        (
          p,
        ) => `<li class="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
      <img src="${p.img}" alt="" width="56" height="70" loading="lazy" class="h-[70px] w-14 rounded-lg bg-tint object-cover" />
      <span class="flex-1"><span class="block">${p.name}</span><span class="font-semibold">${fmt(p.price)}</span></span>
      <button type="button" data-rec="${p.id}" aria-label="Додати в кошик: ${p.name}" class="${OUT}">Додати</button></li>`,
      )
      .join("");
    $("#recs-box").classList.toggle("hidden", rec.length === 0);
  }

  // Промокод: видається персонально, діє лише в акаунті, кожен код — один раз на акаунт, у замовленні — лише один код.
  // MOCK: облік використаних кодів у localStorage; у справжньому магазині це перевіряє сервер.
  const USED = "florys-promos-used";
  const acct = () => (user && user.email ? String(user.email).trim().toLowerCase() : "");
  const usedCodes = () => { const m = read(USED) || {}; return Array.isArray(m[acct()]) ? m[acct()] : []; };
  const markUsed = (code) => {
    try { const m = read(USED) || {}; m[acct()] = [...new Set([...(m[acct()] || []), code])]; localStorage.setItem(USED, JSON.stringify(m)); } catch {}
  };
  let promoCode = "";
  const promoMsg = (text, ok) => {
    const msg = $("#promo-msg");
    msg.textContent = text;
    msg.className = `mt-2 text-sm font-medium ${ok ? "text-primary" : "text-danger"}`;
  };
  // Позиції кошика для сервера: лише id, відтінок, кількість і дані набору. Цін і сум браузер не передає
  const payloadItems = () => cart().map((i) => ({ id: i.id, shade: i.shade || "", qty: i.qty, disc: i.disc || 0, set: i.set || "" }));
  async function callApi(body) {
    try {
      const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return await r.json();
    } catch {
      return null;
    }
  }
  $("#promo-apply").addEventListener("click", async () => {
    if (promoCode) {                                   // уже застосовано: кнопка знімає код
      promo = null; promoCode = ""; promoDisc = 0; $("#promo").value = ""; $("#promo").disabled = false;
      $("#promo-apply").textContent = "Застосувати"; promoMsg("Промокод скасовано", true); render(); return;
    }
    const code = $("#promo").value.trim().toUpperCase();
    if (!code) return promoMsg("Введіть промокод", false);
    if (!user) return promoMsg("Промокод діє лише в акаунті: увійдіть, щоб його застосувати", false);
    if (usedCodes().includes(code)) return promoMsg("Ви вже використали цей промокод", false);
    const btn = $("#promo-apply");
    btn.disabled = true;
    const j = await callApi({ mode: "quote", items: payloadItems(), promo: code });
    btn.disabled = false;
    if (!j) return promoMsg("Не вдалося перевірити промокод. Спробуйте ще раз", false);
    if (!j.ok) return promoMsg(j.message || "Такого промокоду немає або він недійсний", false);
    promoCode = j.promo; promoDisc = j.disc; promo = { type: "fixed", value: j.disc };
    $("#promo").disabled = true; btn.textContent = "Скасувати";
    promoMsg("Промокод застосовано. У замовленні діє лише один промокод", true);
    render();
  });
  // Кешбек не списується на сайті (баланс у браузері можна підробити): нараховує й списує менеджер у месенджері
  $("#cb-box").innerHTML = '<p class="text-sm text-muted">Кешбек 5% для зареєстрованих клієнтів нараховуємо після отримання замовлення. Списання кешбеку узгодьте з менеджером у месенджері.</p>';
  // Рекомендації
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-rec]");
    if (!b) return;
    const c = read(CART) || [],
      it = c.find((i) => i.id === b.dataset.rec);
    it ? it.qty++ : c.push({ id: b.dataset.rec, qty: 1 });
    localStorage.setItem(CART, JSON.stringify(c));
    render();
    if (promoCode) callApi({ mode: "quote", items: payloadItems(), promo: promoCode }).then((j) => { if (j && j.ok) { promoDisc = j.disc; promo = { type: "fixed", value: j.disc }; render(); } });
  });

  // Валідація й відправка
  const BORDER = {
    error: "border-red-500",
    success: "border-green-500",
    normal: "border-input-border",
  };
  const setState = (n, k) => {
    const el = form.elements[n];
    if (!el || el.type === "checkbox") return;
    Object.values(BORDER).forEach((c) => el.classList.remove(c));
    el.classList.add(BORDER[k]);
  };
  const show = (n, m) => {
    const e = $(`#err-${n}`);
    if (!e) return;
    e.classList.toggle("hidden", !m);
    e.classList.toggle("flex", Boolean(m));
    e.querySelector("span").textContent = m || "";
    form.elements[n]?.setAttribute?.("aria-invalid", String(Boolean(m)));
    setState(n, m ? "error" : "normal");
  };
  const showSuccess = (n) => {
    show(n, "");
    setState(n, "success");
  };
  const say = (t) => {
    const l = $("#live");
    if (l) l.textContent = t;
  };
  // Перевірка одного поля з показом стану (error / success)
  const check = (n) => {
    const v = rules[n](form.elements[n].value);
    v === true ? showSuccess(n) : show(n, v);
    return v === true;
  };
  const msgOf = (n) => $(`#err-${n} span`)?.textContent || "";
  const touched = new Set();
  Object.keys(rules).forEach((n) => {
    const el = form.elements[n];
    // input: оновлює стан під час введення (помилку показуємо лише після першого blur)
    el.addEventListener("input", () => {
      if (clean[n]) {
        // недозволені символи видаляються одразу (також при вставленні)
        const before = el.value,
          after = clean[n](before);
        if (after !== before) {
          const pos = Math.max(
            0,
            (el.selectionStart ?? after.length) - (before.length - after.length),
          );
          el.value = after;
          el.setSelectionRange?.(pos, pos);
          show(n, CHAR_MSG[n]);
          say(CHAR_MSG[n]);
          return;
        }
        if (msgOf(n) === CHAR_MSG[n]) return; // повідомлення лишається до виходу з поля
      }
      const v = rules[n](el.value);
      if (v === true) showSuccess(n);
      else if (touched.has(n)) show(n, v);
      else show(n, "");
    });
    // blur: фінальна перевірка поля
    el.addEventListener("blur", () => {
      touched.add(n);
      if (n === "phone" && el.value.trim()) {
        const norm = normalizePhone(el.value);
        if (norm !== el.value) {
          el.value = norm;
          say(`Номер записано у форматі ${norm}`);
        }
      }
      check(n);
    });
  });
  form.elements.consent.addEventListener("change", (e) => {
    const v = validateAgreement(e.target.checked);
    show("consent", v === true ? "" : v);
  });

  // Модальне вікно успіху: затемнений фон, Esc, кнопка «Закрити», фокус не виходить за межі вікна
  function openModal(order, total) {
    const prev = document.activeElement;
    const wrap = document.createElement("div");
    wrap.className =
      "fixed inset-0 z-50 flex items-center justify-center bg-dark/60 p-4";
    wrap.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="modal-title" aria-describedby="modal-text" class="w-full max-w-md rounded-2xl bg-white p-6 text-center md:p-8">
      <h2 id="modal-title" class="font-display text-2xl font-semibold md:text-3xl">Замовлення прийнято</h2>
      <p id="modal-text" class="mt-3">Номер: <strong>${order}</strong>. До сплати: <strong>${fmt(total)}</strong>.</p>
      <p class="mt-3 text-sm text-muted">Менеджер зв’яжеться з вами в месенджері для підтвердження.</p>
      <button type="button" data-close class="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-6 text-base font-semibold text-white hover:bg-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dark">Закрити</button></div>`;
    document.body.appendChild(wrap);
    const btn = wrap.querySelector("[data-close]");
    const close = () => {
      document.removeEventListener("keydown", onKey);
      wrap.remove();
      (prev && document.contains(prev) ? prev : $("#done-title"))?.focus?.();
    };
    const onKey = (e) => {
      if (e.key === "Escape") close();
      else if (e.key === "Tab") {
        e.preventDefault(); // у вікні одна кнопка: фокус залишається на ній
        btn.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    btn.addEventListener("click", close);
    wrap.addEventListener("click", (e) => {
      if (e.target === wrap) close(); // клік по фону закриває, клік у картці ні
    });
    btn.focus();
  }
  let submitting = false;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (submitting) return; // захист від швидкого повторного натискання
    let first = null;
    form.elements.phone.value = normalizePhone(form.elements.phone.value);
    ["phone", "nick", "name", "city", "branch"].forEach((n) => {
      touched.add(n);
      if (!check(n) && !first) first = form.elements[n];
    });
    const consent = form.elements.consent.checked;
    show("consent", consent ? "" : CONSENT_MSG);
    if (!consent && !first) first = form.elements.consent;
    if (first) {
      first.focus();
      return;
    }
    submitting = true;
    const f = new FormData(form),
      btn = form.querySelector('[type="submit"]'),
      label = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Надсилаємо…";
    const old = $("#submit-error");
    if (old) old.remove();
    const payload = {
      items: payloadItems(),
      promo: promoCode,
      contact: { name: f.get("name"), phone: f.get("phone"), nick: f.get("nick"), city: f.get("city"), branch: f.get("branch") },
      delivery: f.get("carrier"),
      payment: f.get("payment"),
      consent: true,
      website: f.get("website") || "", // пастка для ботів
    };
    // Замовлення вважається прийнятим лише після відповіді сервера. Якщо сервер не відповів, кошик НЕ очищується
    const res = await callApi(payload);
    btn.disabled = false;
    btn.textContent = label;
    submitting = false;
    if (!res || !res.ok) {
      const err = document.createElement("p");
      err.id = "submit-error";
      err.setAttribute("role", "alert");
      err.className = "text-sm font-medium text-danger";
      err.textContent = res && res.message ? res.message : "Не вдалося надіслати замовлення. Перевірте з’єднання й спробуйте ще раз або напишіть нам у Telegram.";
      btn.insertAdjacentElement("beforebegin", err);
      if (res && res.code === "INVALID_PROMO") { promo = null; promoCode = ""; promoDisc = 0; $("#promo").disabled = false; $("#promo").value = ""; $("#promo-apply").textContent = "Застосувати"; render(); }
      return;
    }
    const num = res.number, total = res.total;
    const order = { number: num, total, delivery: payload.delivery, payment: payload.payment, items: cart(), contact: payload.contact };
    if (promoCode && res.disc > 0) markUsed(promoCode);   // код «згорає» для цього акаунта в браузері; сервер лише рахує
    try {
      localStorage.setItem("florys-last-order", JSON.stringify(order));
      localStorage.removeItem(CART);
    } catch {}
    const cnt = $("#cart-count");
    if (cnt) cnt.classList.add("hidden");
    form.reset(); // очищення полів після успішної відправки
    const cod = payload.payment === "cod";
    const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const rows = order.items
      .map((i) => {
        const p = byId(i.id), sh = (p.shades || []).find((x) => x.id === i.shade);
        return `<li class="flex justify-between gap-4 py-2"><span>${esc(p.name)}${sh ? `<span class="block text-sm text-muted">${esc(sh.name)}</span>` : ""}${i.set ? `<span class="block text-sm text-muted">${esc(i.setName)} · −${i.disc}%</span>` : ""}<span class="block text-sm text-muted">${i.qty} шт. × ${fmt(unit(i, p))}</span></span><span class="shrink-0 font-semibold">${fmt(unit(i, p) * i.qty)}</span></li>`;
      })
      .join("");
    const discRow = res.disc > 0 ? `<div class="flex justify-between"><dt>Знижка за промокодом</dt><dd>−${fmt(res.disc)}</dd></div>` : "";
    const shipTxt = res.freeShipping ? "безкоштовна" : "за тарифом служби доставки";
    const c = order.contact;
    const pay = cod
      ? '<p class="mt-2">Оплата при отриманні на відділенні.</p>'
      : REQUISITES
        ? `<p class="mt-2">Оплатіть <strong>${fmt(total)}</strong> переказом на картку:</p>
        <div class="mt-3 rounded-xl bg-tint p-4">
          <p class="text-sm text-muted">Номер картки (${esc(REQUISITES.bank)})</p>
          <p class="mt-1 flex flex-wrap items-center gap-3"><strong id="card-num" class="text-xl tracking-wide">${esc(REQUISITES.card)}</strong><button type="button" id="copy-card" class="inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-dark px-4 text-sm font-semibold text-dark hover:bg-tint">Скопіювати</button></p>
          <p class="mt-2 text-sm text-muted">Отримувач</p><p><strong>${esc(REQUISITES.holder)}</strong></p>
          <p class="mt-2 text-sm text-muted">Призначення платежу</p><p><strong>Замовлення ${esc(num)}</strong></p>
        </div>
        <p class="mt-3">Після оплати надішліть скриншот у Telegram або Instagram із номером замовлення: ми перевіримо його вручну й підтвердимо відправку.</p>`
        : '<p class="mt-2">Реквізити для оплати ми надішлемо вам у месенджері. Після оплати надішліть скриншот із номером замовлення, ми перевіримо його вручну.</p>';
    $("#checkout-layout").innerHTML =
      `<section aria-labelledby="done-title" class="mx-auto max-w-2xl rounded-2xl border border-line bg-white p-6 md:p-8 lg:col-span-2">
      <h2 id="done-title" tabindex="-1" class="font-display text-2xl font-semibold md:text-3xl">Дякуємо за замовлення!</h2>
      <p class="mt-2">Номер замовлення: <strong>${esc(num)}</strong></p>
      <h3 class="mt-6 text-lg font-semibold">Склад замовлення</h3>
      <ul role="list" class="mt-2 divide-y divide-line">${rows}</ul>
      <dl class="mt-3 flex flex-col gap-1 border-t border-line pt-3">
        <div class="flex justify-between"><dt>Сума товарів</dt><dd>${fmt(res.subtotal)}</dd></div>${discRow}
        <div class="flex justify-between"><dt>Доставка (${esc(payload.delivery)})</dt><dd>${shipTxt}</dd></div>
        <div class="mt-1 flex justify-between text-xl font-semibold"><dt>До сплати</dt><dd>${fmt(total)}</dd></div>
      </dl>
      <p class="mt-3 text-sm text-muted">Адреса: ${esc(c.city)}, відділення ${esc(c.branch)}. Отримувач: ${esc(c.name)}, ${esc(c.phone)}.</p>
      <h3 class="mt-6 text-lg font-semibold">Оплата</h3>
      ${pay}
      <p class="mt-4 text-muted">Про статус замовлення повідомимо в месенджері: ${esc(c.nick)}.</p>
      ${user ? "" : '<p class="mt-4">Створіть акаунт, щоб отримувати 5% кешбеку з кожного замовлення. <a href="account.html" class="text-primary underline underline-offset-4">Створити акаунт</a></p>'}
      <a href="index.html" class="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl border-[1.5px] border-dark px-6 font-semibold text-dark hover:bg-tint">На головну</a></section>`;
    $("#copy-card")?.addEventListener("click", async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(REQUISITES.card.replace(/\s/g, "")); b.textContent = "Скопійовано"; }
      catch { const r = document.createRange(); r.selectNodeContents($("#card-num")); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); b.textContent = "Виділено: Ctrl+C"; }
    });
    $("#done-title").focus();
    openModal(num, total);
  });
  render();
})();