(function () {
  const D = window.FLORYS;
  const $ = (s, r = document) => r.querySelector(s);
  const fmt = (n) => `${n} ₴`;
  const KEY = 'florys-cart';
  const byId = (id) => D.products.find((p) => p.id === id);
  const FREE_SHIPPING = 2000; // безкоштовна доставка від, ₴

  function updateShipping(total, show) {
    const box = $('#ship-box');
    if (!box) return;
    const left = FREE_SHIPPING - total;
    box.classList.toggle('hidden', !show);
    $('#ship-bar').max = FREE_SHIPPING;
    $('#ship-bar').value = Math.min(total, FREE_SHIPPING);
    $('#ship-text').textContent = left > 0
      ? `Додайте товарів ще на ${fmt(left)}, щоб отримати безкоштовну доставку`
      : 'Вітаємо! Доставка безкоштовна';
  }

  /* ---------- Кошик (localStorage) ---------- */
  const getCart = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
  const setCart = (c) => { try { localStorage.setItem(KEY, JSON.stringify(c)); } catch {} updateCount(); };
  const announce = (msg) => { const l = $('#live'); if (l) { l.textContent = ''; setTimeout(() => (l.textContent = msg), 50); } };
  function updateCount() {
    const n = getCart().reduce((s, i) => s + i.qty, 0), el = $('#cart-count');
    if (el) { el.textContent = n; el.classList.toggle('hidden', n === 0); }
    $('#cart-link')?.setAttribute('aria-label', `Кошик, товарів: ${n}`);
  }
  // Рядок кошика = товар + обраний відтінок
  const same = (i, id, shade, set) => i.id === id && (i.shade || '') === (shade || '') && (i.set || '') === (set || '');
  // Ціна одиниці: у рядку набору діє знижка i.disc (%), звичайний рядок — повна ціна
  const unit = (i, p) => (i.disc ? Math.round((p.price * (100 - i.disc)) / 100) : p.price);
  // Додати готовий набір (з віджетів): lines = [{id, shade}], disc — % знижки, qty — кількість наборів
  function addSet(lines, disc, name, qty) {
    const n = Number.isInteger(qty) && qty > 0 ? qty : 1;
    const pct = Number.isFinite(disc) && disc > 0 && disc < 100 ? disc : 0;
    const ok = (Array.isArray(lines) ? lines : []).filter((l) => l && byId(l.id));
    if (!ok.length) return false;                       // Fail-Safe: порожній або хибний набір не додаємо
    const c = getCart();
    if (!pct) {                                         // без знижки це звичайні рядки кошика (можна змінювати кількість)
      ok.forEach((l) => { const it = c.find((i) => same(i, l.id, l.shade, '')); it ? (it.qty += n) : c.push({ id: l.id, shade: l.shade || '', qty: n }); });
      setCart(c); announce(`Додано в кошик, товарів: ${ok.length}`); return true;
    }
    const set = 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    ok.forEach((l) => c.push({ id: l.id, shade: l.shade || '', qty: n, disc: pct, set, setName: String(name || 'Набір') }));
    setCart(c);
    announce(`Набір додано в кошик, товарів: ${ok.length}`);
    return true;
  }
  window.FLORYS_cart = { addSet, unit };
  const shadeOf = (i) => (byId(i.id)?.shades || []).find((s) => s.id === i.shade) || null;
  function addToCart(id, shade) {
    const c = getCart(), it = c.find((i) => same(i, id, shade));
    it ? it.qty++ : c.push({ id, shade: shade || '', qty: 1 });
    setCart(c);
    const s = (byId(id)?.shades || []).find((x) => x.id === shade);
    announce(s ? `Товар додано в кошик, відтінок ${s.name}` : 'Товар додано в кошик');
  }

  /* ---------- Шапка ---------- */
  function initHeader() {
    const t = $('#menu-toggle'), m = $('#mobile-menu');
    if (t && m) {
      const set = (open) => {
        m.classList.toggle('hidden', !open); m.classList.toggle('block', open);
        $('#icon-open').classList.toggle('hidden', open); $('#icon-close').classList.toggle('hidden', !open);
        t.setAttribute('aria-expanded', String(open));
        t.setAttribute('aria-label', open ? 'Закрити меню' : 'Відкрити меню');
      };
      t.addEventListener('click', () => set(t.getAttribute('aria-expanded') !== 'true'));
      m.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && t.getAttribute('aria-expanded') === 'true') { set(false); t.focus(); }
      });
    }
    // Випадне меню <details>: закриття по кліку поза ним і по Esc
    document.addEventListener('click', (e) => {
      document.querySelectorAll('header details[open]').forEach((d) => { if (!d.contains(e.target)) d.open = false; });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      document.querySelectorAll('header details[open]').forEach((d) => { d.open = false; d.querySelector('summary').focus(); });
    });
  }

  // Підтони товару беруться і з самого товару, і з його відтінків; написання не залежить від регістру
  const TONE_ALIAS = { теплий: 'warm', холодний: 'cool', нейтральний: 'neutral', оливковий: 'olive' };
  const tn = (u) => { const k = String(u).trim().toLowerCase(); return TONE_ALIAS[k] || k; };
  const nz = (s) => String(s || '').trim().toLowerCase();
  const toneList = (p) => [...(p.undertones || []), ...(p.shades || []).flatMap((s) => s.undertones || [])].map(tn);

  /* ---------- Картка товару (для каталогу) ---------- */
  const OUT = 'inline-flex min-h-11 w-full items-center justify-center rounded-xl border-[1.5px] border-dark px-6 text-base font-semibold text-dark transition-colors hover:bg-tint active:bg-line motion-reduce:transition-none';
  const cardHTML = (p) => `
    <li>
      <article class="flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-shadow duration-200 hover:shadow-card focus-within:shadow-card motion-reduce:transition-none">
        <figure class="aspect-[4/3] bg-white"><img src="${p.img}" alt="" width="480" height="360" loading="lazy" class="h-full w-full object-contain" /></figure>
        <div class="flex flex-1 flex-col gap-2 p-4 md:p-6">
          <div data-tones class="flex flex-wrap gap-1">${(p.category === 'accessories' ? [] : [...new Set(toneList(p))]).filter((u) => D.tones[u]).map((u) => `<span class="rounded-md bg-tint px-2 py-1 text-sm font-medium">${D.tones[u]}</span>`).join('')}</div>
          <h3 class="text-xl font-semibold leading-snug md:text-2xl">${p.name}</h3>
          ${p.finish ? `<p class="text-sm text-muted">Фініш: ${p.finish}</p>` : ''}
          <div class="mt-auto flex flex-col gap-3 pt-2">
            <p class="text-lg font-semibold"><span class="sr-only">Ціна: </span>${fmt(p.price)}</p>
            ${p.inStock !== false
              ? `<button type="button" data-add="${p.id}" aria-label="Додати в кошик: ${p.name}" class="${OUT}">Додати в кошик</button>`
              : `<p class="flex items-center gap-2 text-sm font-medium text-warning"><svg class="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" stroke-linecap="round" /></svg>Немає в наявності</p>
                 <button type="button" data-notify="${p.id}" class="${OUT}">Повідомити про наявність</button>`}
          </div>
        </div>
      </article>
    </li>`;

  /* ---------- Каталог: фільтри з параметрів URL ---------- */
  function initCatalog() {
    const grid = $('#catalog-grid');
    if (!grid) return;
    const q = new URLSearchParams(location.search);
    const cat = q.get('category'), col = q.get('collection'), text = (q.get('q') || '').trim().toLowerCase();
    const tones = q.getAll('tone'), fin = q.getAll('finish');
    const min = Number(q.get('min')) || 0, max = Number(q.get('max')) || Infinity;

    let list = D.products.filter((p) =>
      (!cat || p.category === cat) && (!col || p.collection === col) &&
      (!text || p.name.toLowerCase().includes(text)) &&
      (!tones.length || toneList(p).some((u) => tones.includes(u))) &&
      (!fin.length || fin.map(nz).includes(nz(p.finish))) && p.price >= min && p.price <= max);

    // Правило магазину: якщо за підтоном нічого немає, показати весь список із попередженням
    let fallback = false;
    if (tones.length && !list.length) {
      const rest = D.products.filter((p) =>
        (!cat || p.category === cat) && (!col || p.collection === col) &&
        (!text || p.name.toLowerCase().includes(text)) &&
        (!fin.length || fin.map(nz).includes(nz(p.finish))) && p.price >= min && p.price <= max);
      if (rest.length) { list = rest; fallback = true; }
    }
    $('#catalog-notice')?.classList.toggle('hidden', !fallback);

    const title = (col && D.collections.find((c) => c.slug === col)?.name) || D.cats[cat] || 'Каталог';
    $('#catalog-title').textContent = title;
    document.title = `${title} — Florys`;
    $('#catalog-count').textContent = `${fallback ? 'Показано' : 'Знайдено'} товарів: ${list.length}`;
    grid.innerHTML = list.map(cardHTML).join('');
    $('#catalog-empty').classList.toggle('hidden', list.length > 0);

    // Відновити стан форми та зберегти категорію/колекцію/пошук при застосуванні фільтрів
    const form = $('#filters-form');
    form.querySelectorAll('input[type=checkbox]').forEach((i) => { i.checked = q.getAll(i.name).includes(i.value); });
    form.elements.min.value = q.get('min') || ''; form.elements.max.value = q.get('max') || '';
    [['category', cat], ['collection', col], ['q', q.get('q')]].forEach(([n, v]) => {
      if (!v) return;
      const h = document.createElement('input'); h.type = 'hidden'; h.name = n; h.value = v; form.append(h);
    });
    // Активний пункт бічної панелі
    document.querySelectorAll('aside a[href^="catalog.html"]').forEach((a) => {
      const u = new URL(a.href), same = u.searchParams.get('category') === cat && u.searchParams.get('collection') === col;
      if (same) a.setAttribute('aria-current', 'page');
    });
  }

  /* ---------- Кошик: сторінка ---------- */
  function initCartPage() {
    const list = $('#cart-items');
    if (!list) return;
    const render = () => {
      const items = getCart().filter((i) => byId(i.id));
      $('#cart-empty').classList.toggle('hidden', items.length > 0);
      $('#cart-content').classList.toggle('hidden', items.length === 0);
      $('#cart-content').classList.toggle('lg:grid', items.length > 0);
      list.innerHTML = items.map((i) => {
        const p = byId(i.id), sh = shadeOf(i), key = `${i.id}|${i.shade || ''}|${i.set || ''}`, u = unit(i, p), B = 'inline-flex h-11 w-11 items-center justify-center rounded-lg border border-input-border text-xl transition-colors hover:bg-tint';
        return `<li class="flex gap-4 rounded-2xl border border-line bg-white p-4 md:p-6">
          <img src="${sh ? sh.img : p.img}" alt="" width="96" height="120" class="h-28 w-24 rounded-lg bg-tint object-cover" />
          <div class="flex flex-1 flex-col gap-2">
            <h2 class="text-lg font-semibold">${p.name}</h2>
            ${sh ? `<p class="text-sm text-muted">Відтінок: ${sh.name}</p>` : ''}
            ${i.set ? `<p class="text-sm"><span class="rounded-full bg-tint px-2 py-0.5 font-medium">${i.setName} · −${i.disc}%</span></p>` : ''}
            <p class="text-muted">${i.disc ? `<s>${fmt(p.price)}</s> ${fmt(u)}` : fmt(p.price)}</p>
            <div class="mt-auto flex flex-wrap items-center gap-3">
              ${i.set ? `<span>Кількість: ${i.qty}</span>
              <button type="button" data-remove-set="${i.set}" class="min-h-11 rounded px-2 text-primary underline underline-offset-4">Видалити весь набір</button>` : `<div class="flex items-center gap-2">
                <button type="button" data-dec="${key}" aria-label="Зменшити кількість: ${p.name}${sh ? `, ${sh.name}` : ''}" class="${B}">−</button>
                <span class="min-w-8 text-center" aria-label="Кількість">${i.qty}</span>
                <button type="button" data-inc="${key}" aria-label="Збільшити кількість: ${p.name}${sh ? `, ${sh.name}` : ''}" class="${B}">+</button>
              </div>
              <button type="button" data-remove="${key}" class="min-h-11 rounded px-2 text-primary underline underline-offset-4">Видалити</button>`}
              <p class="ml-auto text-lg font-semibold">${fmt(u * i.qty)}</p>
            </div>
          </div>
        </li>`;
      }).join('');
      const total = items.reduce((s, i) => s + unit(i, byId(i.id)) * i.qty, 0);
      $('#cart-total').textContent = fmt(total);
      updateShipping(total, items.length > 0);
    };
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-inc],[data-dec],[data-remove],[data-remove-set]');
      if (!b) return;
      if (b.dataset.removeSet) {                          // набір видаляється цілком, щоб знижка не «осиротіла»
        setCart(getCart().filter((i) => i.set !== b.dataset.removeSet)); announce('Набір видалено з кошика'); render(); return;
      }
      const [id, shade = '', set = ''] = (b.dataset.inc || b.dataset.dec || b.dataset.remove).split('|');
      let c = getCart();
      const it = c.find((i) => same(i, id, shade, set));
      if (!it) return;
      if (b.dataset.inc) it.qty++;
      if (b.dataset.dec) it.qty = Math.max(1, it.qty - 1);
      if (b.dataset.remove) { c = c.filter((i) => !same(i, id, shade, set)); announce('Товар видалено з кошика'); }
      setCart(c); render();
    });
    render();
  }

  /* ---------- Fancybox для альбомів відтінків ---------- */
  // На головній Fancybox підключений у index.html і ініціалізується в js/main.js.
  // На інших сторінках (каталог) бібліотека підвантажується з CDN, коли на картці є альбом.
  const FANCYBOX_OPTS = {
    Carousel: { transition: 'slide' },
    Images: { zoom: true, Panzoom: { maxScale: 3 } },
    Thumbs: { type: 'classic' },
    Hash: false,
  };
  window.FLORYS_FANCYBOX_OPTS = FANCYBOX_OPTS;
  function ensureFancybox() {
    if (window.Fancybox || document.querySelector('script[data-fancybox-cdn]')) return;
    const base = 'https://cdn.jsdelivr.net/npm/@fancyapps/ui@5.0.36/dist/fancybox/';
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = base + 'fancybox.css';
    const js = document.createElement('script');
    js.src = base + 'fancybox.umd.js';
    js.setAttribute('data-fancybox-cdn', '');
    js.onload = () => window.Fancybox.bind("[data-fancybox^='album-']", FANCYBOX_OPTS);
    document.head.append(css, js);
  }

  /* ---------- Відтінки на картках товарів ---------- */
  // Наведення або клік на кружечок змінює фото й назву відтінку; вибір лишається,
  // доки курсор не переведено на інший відтінок. У кошик іде останній обраний відтінок.
  function initShades() {
    document.querySelectorAll('[data-add],[data-notify]').forEach((btn) => {
      const p = byId(btn.dataset.add || btn.dataset.notify);
      const card = btn.closest('article');
      if (!p || !p.shades || p.shades.length < 2 || !card || card.dataset.shades) return;
      card.dataset.shades = '1';
      const baseOut = btn.dataset.notify !== undefined;   // картка спочатку «немає в наявності»
      const img = card.querySelector('img'), title = card.querySelector('h3, h4');
      // Контейнер тегів підтону: якщо в розмітці картки немає data-tones (статична картка на головній), знайти його за класами
      let tags = card.querySelector('[data-tones]');
      if (!tags) { tags = card.querySelector('div.flex-wrap.gap-1'); if (tags) tags.setAttribute('data-tones', ''); }
      if (!img || !title) return;
      // Фотоальбом відтінку (Fancybox): головне фото + свочі; група data-fancybox залежить від обраного відтінку
      const fig = img.closest('figure');
      let albumLink = null, counter = null;
      if (fig && p.shades.some((s) => s.swatch)) {
        albumLink = document.createElement('a');
        albumLink.className = 'block h-full w-full cursor-zoom-in';
        img.replaceWith(albumLink);
        albumLink.append(img);
        // Лічильник фото в куті картки: підказує, що в альбомі є ще фото
        fig.classList.add('relative');
        counter = document.createElement('span');
        counter.setAttribute('aria-hidden', 'true');
        counter.className = 'pointer-events-none absolute bottom-2 right-2 rounded-md px-2 py-1 text-sm font-medium text-white';
        counter.style.backgroundColor = 'rgba(24, 18, 20, 0.88)';   // контраст білого тексту ≥ 4,5:1 на будь-якому фото
        fig.append(counter);
        ensureFancybox();
      }
      const name = document.createElement('span');
      name.className = 'ml-1 text-base font-normal text-muted';
      title.append(name);
      img.classList.add('transition-opacity', 'duration-200', 'motion-reduce:transition-none');
      const row = document.createElement('div');
      row.setAttribute('role', 'radiogroup');
      row.setAttribute('aria-label', `Відтінок: ${p.name}`);
      row.className = 'grid max-w-[240px] grid-cols-5 items-center justify-items-center'; // рівно 5 кружечків у ряд
      const SEL = ['scale-125', 'ring-2', 'ring-dark', 'ring-offset-2'];
      const dots = p.shades.map((s, i) => {
        new Image().src = s.img; // завантажити заздалегідь, щоб заміна була миттєвою
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'radio');
        b.setAttribute('aria-label', s.name);
        b.className = 'inline-flex h-11 w-full items-center justify-center rounded-full';
        const dot = document.createElement('span');
        dot.className = 'h-6 w-6 rounded-full border border-input-border transition-transform duration-150 motion-reduce:transition-none';
        dot.style.backgroundColor = s.hex;
        b.append(dot);
        b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') select(i); });
        b.addEventListener('click', () => select(i));
        row.append(b);
        return b;
      });
      function select(i) {
        const s = p.shades[i];
        if (new URL(s.img, location.href).href !== img.src) {
          img.onload = img.onerror = () => img.classList.remove('opacity-0');
          img.classList.add('opacity-0');
          img.src = s.img;
        }
        name.textContent = `– ${s.name}`;
        if (albumLink) {
          const group = `album-${p.id}-${s.id}`; // окремий альбом для кожного відтінку
          fig.querySelectorAll('a[data-extra]').forEach((x) => x.remove());
          albumLink.href = s.img;
          albumLink.dataset.fancybox = group;
          albumLink.dataset.caption = s.name;
          albumLink.setAttribute('aria-label', `Відкрити фотоальбом: ${s.name}`);
          const total = s.swatch ? 2 : 1;
          counter.textContent = `1/${total}`;
          counter.classList.toggle('hidden', total < 2);
          if (s.swatch) {
            const x = document.createElement('a');
            x.href = s.swatch;
            x.dataset.extra = '';
            x.dataset.fancybox = group;
            x.dataset.caption = `${s.name}: свочі`;
            x.className = 'hidden';
            x.tabIndex = -1;
            x.setAttribute('aria-hidden', 'true');
            fig.append(x);
          }
        }
        if (tags && p.category !== 'accessories') {
          const list = (s.undertones && s.undertones.length ? s.undertones : p.undertones || []).map(tn);
          tags.innerHTML = [...new Set(list)].filter((u) => D.tones[u]).map((u) => `<span class="rounded-md bg-tint px-2 py-1 text-sm font-medium">${D.tones[u]}</span>`).join('');
        }
        dots.forEach((d, k) => {
          d.setAttribute('aria-checked', String(k === i));
          SEL.forEach((c) => d.firstChild.classList.toggle(c, k === i));
        });
        btn.dataset.shade = s.id;
        if (btn.dataset.add !== undefined || btn.dataset.notify !== undefined) {
          const out = baseOut || s.inStock === false; // товар або відтінок немає: кнопка стає «Повідомити про наявність»
          if (out) { delete btn.dataset.add; btn.dataset.notify = p.id; } else { delete btn.dataset.notify; btn.dataset.add = p.id; }
          btn.textContent = out ? 'Повідомити про наявність' : 'Додати в кошик';
          btn.setAttribute('aria-label', `${out ? 'Повідомити про наявність' : 'Додати в кошик'}: ${p.name}, ${s.name}`);
        }
      }
      btn.parentElement.parentElement.insertBefore(row, btn.parentElement);
      const want = new URLSearchParams(location.search).getAll('tone').map(tn); // при фільтрі за підтоном показати відповідний відтінок
      const first = p.shades.findIndex((s) => (s.undertones || []).map(tn).some((u) => want.includes(u)));
      select(first >= 0 ? first : 0);
    });
  }

  /* Картки товарів: фото 4:3 (менше), 4 картки в ряд на широкому екрані */
  function fitCardImages() {
    document.querySelectorAll('article > figure').forEach((fig) => {
      if (!fig.querySelector('img') || !/bg-tint|bg-white|aspect-\[4\/5\]|aspect-square/.test(fig.className)) return;
      fig.className = fig.className.replace(/aspect-\[[^\]]+\]|aspect-square/g, '').replace(/bg-tint/g, '').trim() + ' aspect-[3/2] bg-white';
      // Область фото 3:2 (коротша); фото трохи збільшене, тож зайвий білий край зверху і знизу обрізається
      fig.style.aspectRatio = '3 / 2'; fig.style.overflow = 'hidden';
      const main = fig.querySelector(':scope > a:not(.hidden), :scope > img');
      if (main) main.style.transform = 'scale(1.12)';
      const ul = fig.closest('ul');
      if (ul && !ul.dataset.cols4) {
        ul.dataset.cols4 = '1';
        ul.className = ul.className.replace(/\b(lg|xl):grid-cols-\d\b/g, '').trim() + (ul.id === 'catalog-grid' ? ' lg:grid-cols-3 xl:grid-cols-4' : ' lg:grid-cols-4');
      }
    });
  }

  /* ---------- Повідомити про наявність ---------- */
  // MOCK без сервера: заявка зберігається в localStorage і надсилається в Google Таблицю (рядок із номером NOTIFY-…).
  // Лист чи SMS автоматично не надсилаються: про появу товару повідомляє менеджер за таблицею.
  const NOTIFY_KEY = 'florys-notify';
  const SHEET_URL = 'https://script.google.com/macros/s/AKfycbzpqErMJMcMYMY4IZN1FBa0cJ6Udc5nD19Km-WIJqGwDUBu60lFXkp4wFaOLemBCT0y/exec';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const readLS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  // Повертає { ok, value } або { ok:false, msg }: email або український телефон
  function parseContact(raw) {
    const v = String(raw || '').trim();
    if (!v) return { ok: false, msg: 'Вкажіть email або номер телефону' };
    if (v.includes('@')) return EMAIL_RE.test(v) && v.length <= 120 ? { ok: true, value: v.toLowerCase(), kind: 'email' } : { ok: false, msg: 'Перевірте email, наприклад name@example.com' };
    if (/[^\d+()\s-]/.test(v)) return { ok: false, msg: 'У номері телефону лише цифри, +, дужки та дефіс' };
    const d = v.replace(/\D/g, '');
    if (!/^(380\d{9}|0\d{9})$/.test(d)) return { ok: false, msg: 'Введіть номер у форматі +380501234567 або 0501234567' };
    return { ok: true, value: '+' + (d.length === 10 ? '38' + d : d), kind: 'phone' };
  }
  let notifyDlg = null;
  function openNotify(id, shadeId) {
    const p = byId(id);
    if (!p) { announce('Не вдалося знайти товар'); return; }
    const sh = (p.shades || []).find((x) => x.id === shadeId);
    const what = p.name + (sh ? ` (${sh.name})` : '');
    if (!notifyDlg) {
      notifyDlg = document.createElement('dialog');
      notifyDlg.className = 'w-[calc(100%-2rem)] max-w-md rounded-2xl border border-line bg-white p-6 text-dark backdrop:bg-black/40';
      notifyDlg.setAttribute('aria-labelledby', 'notify-title');
      notifyDlg.innerHTML = `<form method="dialog" novalidate id="notify-form" class="flex flex-col gap-4">
        <h2 id="notify-title" class="text-xl font-semibold">Повідомити про наявність</h2>
        <p id="notify-what" class="text-muted"></p>
        <div class="flex flex-col gap-1">
          <label for="notify-contact" class="font-medium">Email або телефон</label>
          <input id="notify-contact" type="text" inputmode="email" autocomplete="email" maxlength="120" placeholder="name@example.com або +380501234567" aria-describedby="notify-error" class="min-h-11 w-full rounded-lg border border-input-border bg-white px-3 text-base" />
          <p id="notify-error" role="alert" class="hidden text-sm text-danger"></p>
        </div>
        <p id="notify-done" role="status" class="hidden font-medium text-primary"></p>
        <div class="flex flex-wrap gap-3">
          <button type="submit" id="notify-send" class="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-primary px-4 font-semibold text-white transition-colors hover:bg-primary-hover">Повідомити мене</button>
          <button type="button" id="notify-close" class="${OUT} !w-auto flex-1">Закрити</button>
        </div></form>`;
      document.body.append(notifyDlg);
      const f = notifyDlg.querySelector('#notify-form'), inp = notifyDlg.querySelector('#notify-contact');
      const err = notifyDlg.querySelector('#notify-error'), done = notifyDlg.querySelector('#notify-done');
      notifyDlg.querySelector('#notify-close').addEventListener('click', () => notifyDlg.close());
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const r = parseContact(inp.value), d = notifyDlg.dataset;
        err.textContent = r.ok ? '' : r.msg; err.classList.toggle('hidden', r.ok);
        inp.toggleAttribute('aria-invalid', !r.ok);
        if (!r.ok) { inp.focus(); return; }
        const list = Array.isArray(readLS(NOTIFY_KEY)) ? readLS(NOTIFY_KEY) : [];
        if (list.some((x) => x.id === d.id && x.shade === d.shade && x.contact === r.value)) {
          done.textContent = 'Ви вже підписані на цей товар. Ми повідомимо, щойно він з’явиться.';
        } else {
          list.push({ id: d.id, shade: d.shade, contact: r.value, date: new Date().toISOString() });
          try { localStorage.setItem(NOTIFY_KEY, JSON.stringify(list)); } catch {}
          if (SHEET_URL.startsWith('https://')) {
            fetch(SHEET_URL, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
              body: JSON.stringify({ number: 'NOTIFY-' + Date.now().toString(36).toUpperCase(), total: 0, itemsText: 'ПОВІДОМИТИ ПРО НАЯВНІСТЬ: ' + d.what,
                contact: { name: 'Сповіщення про наявність', phone: r.value, nick: '', city: '', branch: '' }, delivery: '', payment: '' }) })
              .catch((x) => console.warn('Не вдалося надіслати заявку:', x));
          }
          done.textContent = 'Дякуємо! Ми повідомимо на ' + r.value + ', щойно товар з’явиться.';
        }
        done.classList.remove('hidden');
        announce(done.textContent);
        notifyDlg.querySelector('#notify-send').hidden = true;
        notifyDlg.querySelector('#notify-close').focus();
      });
    }
    const u = readLS('florys-user'), inp = notifyDlg.querySelector('#notify-contact');
    Object.assign(notifyDlg.dataset, { id, shade: shadeId || '', what });
    notifyDlg.querySelector('#notify-what').textContent = what;
    inp.value = u && u.email ? u.email : '';
    notifyDlg.querySelector('#notify-error').classList.add('hidden');
    notifyDlg.querySelector('#notify-done').classList.add('hidden');
    notifyDlg.querySelector('#notify-send').hidden = false;
    inp.removeAttribute('aria-invalid');
    if (typeof notifyDlg.showModal === 'function') notifyDlg.showModal(); else notifyDlg.setAttribute('open', '');
    inp.focus();
  }

  window.FLORYS_initShades = initShades;
  (function (fn) { document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn(); })(() => {
    initHeader(); updateCount(); initCatalog(); initCartPage(); initShades();
    fitCardImages();
    document.addEventListener('click', (e) => {
      const a = e.target.closest('[data-add]');
      if (a && !a.disabled) addToCart(a.dataset.add, a.dataset.shade || '');
      const n = e.target.closest('[data-notify]');
      if (n) openNotify(n.dataset.notify, n.dataset.shade || '');
    });
  });
})();