// lip jam — вся интерактивность сайта. Без библиотек.

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const money = (n) => n.toLocaleString('ru-RU') + ' ₸';

// Память браузера: корзина и избранное не пропадают после перезагрузки
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* память недоступна — не страшно */ }
  }
};

/* ---------- Шапка, меню ---------- */
const header = $('#header');
window.addEventListener('scroll', () => header.classList.toggle('is-scrolled', window.scrollY > 60), { passive: true });

const burger = $('#burger');
const nav = $('#nav');
function setMenu(open) {
  nav.classList.toggle('is-open', open);
  burger.setAttribute('aria-expanded', open);
}
burger.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });

/* ---------- Слайды главного экрана ---------- */
const hero = $('#hero');
const slides = $$('.hero__slide', hero);
const dots = $$('.hero__dots button', hero);
let slide = 0;
let timer;

function showSlide(index) {
  slide = index % slides.length;
  slides.forEach((el, i) => {
    el.classList.toggle('is-active', i === slide);
    el.setAttribute('aria-hidden', i !== slide);
  });
  dots.forEach((el, i) => {
    el.classList.toggle('is-active', i === slide);
    el.setAttribute('aria-current', i === slide);
  });
}
function play() {
  stop();
  if (!reducedMotion) timer = setInterval(() => showSlide(slide + 1), 7000);
}
function stop() { clearInterval(timer); }

dots.forEach((dot, i) => dot.addEventListener('click', () => { showSlide(i); play(); }));
hero.addEventListener('mouseenter', stop);
hero.addEventListener('mouseleave', play);
play();

/* ---------- Карточки товаров ---------- */
const cards = $$('.card');
const list = $('#cards');
let favorites = store.get('lipjam-fav', []);
let onlyFavorites = false;

function renderFavorites() {
  cards.forEach((card) => $('.card__fav', card).setAttribute('aria-pressed', favorites.includes(card.dataset.id)));
  const count = $('#favCount');
  count.textContent = favorites.length;
  count.hidden = favorites.length === 0;
}

// Что показывать: поиск + «только избранное»
function filterCards() {
  const query = $('#searchInput').value.trim().toLowerCase().replaceAll('ё', 'е');
  let visible = 0;
  cards.forEach((card) => {
    const swatches = $$('.swatches button', card).map((b) => b.dataset.shade).join(' ');
    const text = `${card.dataset.name} ${$('.card__desc', card).textContent} ${swatches}`.toLowerCase().replaceAll('ё', 'е');
    const show = text.includes(query) && (!onlyFavorites || favorites.includes(card.dataset.id));
    card.hidden = !show;
    if (show) visible += 1;
  });
  const empty = $('#emptyState');
  empty.hidden = visible > 0;
  empty.textContent = onlyFavorites && favorites.length === 0
    ? 'В избранном пока пусто. Нажмите на сердечко на карточке товара.'
    : 'Ничего не нашлось. Попробуйте другое слово, например «блеск».';
  list.scrollLeft = 0;
  updateProgress();
}

cards.forEach((card) => {
  // Смена оттенка: меняем переменную --shade, и тюбик перекрашивается
  $$('.swatches button', card).forEach((button) => {
    button.addEventListener('click', () => {
      $$('.swatches button', card).forEach((b) => b.setAttribute('aria-pressed', b === button));
      card.style.setProperty('--shade', button.style.getPropertyValue('--c'));
      $('.card__shade', card).textContent = button.dataset.shade;
    });
  });

  $('.card__fav', card).addEventListener('click', () => {
    const id = card.dataset.id;
    favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
    store.set('lipjam-fav', favorites);
    renderFavorites();
    if (onlyFavorites) filterCards();
  });

  $('.card__add', card).addEventListener('click', (e) => {
    const button = e.currentTarget;
    addToCart(card, button);
    button.textContent = 'Добавлено';
    button.classList.add('is-added');
    clearTimeout(button.reset);
    button.reset = setTimeout(() => {
      button.textContent = 'В корзину';
      button.classList.remove('is-added');
    }, 1400);
  });
});

$('#favToggle').addEventListener('click', (e) => {
  onlyFavorites = !onlyFavorites;
  e.currentTarget.setAttribute('aria-pressed', onlyFavorites);
  filterCards();
  $('#catalog').scrollIntoView();
});

/* ---------- Поиск ---------- */
const search = $('#search');
const searchToggle = $('#searchToggle');
function setSearch(open) {
  search.hidden = !open;
  searchToggle.setAttribute('aria-expanded', open);
  if (open) {
    setMenu(false);
    $('#searchInput').focus();
  } else {
    $('#searchInput').value = '';
    filterCards();
  }
}
searchToggle.addEventListener('click', () => setSearch(search.hidden));
$('#searchInput').addEventListener('input', () => {
  filterCards();
  $('#catalog').scrollIntoView();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  setMenu(false);
  setHotspot(false);
  if (!search.hidden) setSearch(false);
});

/* ---------- Карусель ---------- */
const prev = $('#prev');
const next = $('#next');
function updateProgress() {
  const { scrollLeft, scrollWidth, clientWidth } = list;
  const bar = $('#progressBar');
  const width = scrollWidth ? Math.min(clientWidth / scrollWidth, 1) : 1;
  bar.style.width = `${width * 100}%`;
  bar.style.left = `${scrollWidth ? (scrollLeft / scrollWidth) * 100 : 0}%`;
  prev.disabled = scrollLeft <= 4;
  next.disabled = scrollLeft + clientWidth >= scrollWidth - 4;
}
function step(direction) {
  const card = cards.find((c) => !c.hidden);
  if (card) list.scrollBy({ left: direction * (card.offsetWidth + 20), behavior: reducedMotion ? 'auto' : 'smooth' });
}
prev.addEventListener('click', () => step(-1));
next.addEventListener('click', () => step(1));
list.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);

/* ---------- Корзина ---------- */
let cart = store.get('lipjam-cart', []);
let discount = 0;
const cartDialog = $('#cart');

function addToCart(card, fromButton) {
  const shade = $('.card__shade', card).textContent;
  const key = `${card.dataset.id}-${shade}`;
  const item = cart.find((x) => x.key === key);
  if (item) {
    item.qty += 1;
  } else {
    cart.push({
      key,
      name: card.dataset.name,
      shade,
      price: Number(card.dataset.price),
      color: card.style.getPropertyValue('--shade'),
      symbol: $('.card__product use', card).getAttribute('href'),
      qty: 1
    });
  }
  $('#checkoutMsg').textContent = '';
  saveCart();
  flyToCart(fromButton, card.style.getPropertyValue('--shade'));
}

function saveCart() {
  store.set('lipjam-cart', cart);
  renderCart();
}

function renderCart() {
  const ul = $('#cartList');
  ul.replaceChildren(...cart.map((item) => {
    const li = document.createElement('li');
    li.className = 'cart__item';
    li.dataset.key = item.key;
    li.innerHTML = `
      <svg class="cart__thumb" viewBox="0 0 120 300"><use></use></svg>
      <div>
        <p class="cart__name"></p>
        <p class="cart__shade"></p>
        <div class="qty">
          <button type="button" data-step="-1" aria-label="Меньше">−</button>
          <span></span>
          <button type="button" data-step="1" aria-label="Больше">+</button>
        </div>
      </div>
      <div class="cart__side">
        <strong></strong>
        <button type="button" class="cart__remove">Удалить</button>
      </div>`;
    // Текст вставляем через textContent — так безопаснее
    $('.cart__thumb', li).style.setProperty('--shade', item.color);
    $('use', li).setAttribute('href', item.symbol);
    $('.cart__name', li).textContent = item.name;
    $('.cart__shade', li).textContent = item.shade;
    $('.qty span', li).textContent = item.qty;
    $('strong', li).textContent = money(item.price * item.qty);
    return li;
  }));

  const total = cart.reduce((sum, x) => sum + x.price * x.qty, 0);
  const amount = cart.reduce((sum, x) => sum + x.qty, 0);
  const totalEl = $('#cartTotal');
  totalEl.textContent = money(Math.round(total * (1 - discount)));
  if (discount) {
    const old = document.createElement('s');
    old.textContent = money(total);
    totalEl.prepend(old);
  }
  $('#cartEmpty').hidden = cart.length > 0;
  $('#cartFoot').hidden = cart.length === 0;

  const count = $('#cartCount');
  count.textContent = amount;
  count.hidden = amount === 0;
  $('#cartToggle').setAttribute('aria-label', `Открыть корзину, товаров: ${amount}`);
}

$('#cartList').addEventListener('click', (e) => {
  const li = e.target.closest('.cart__item');
  if (!li) return;
  const item = cart.find((x) => x.key === li.dataset.key);
  const stepButton = e.target.closest('[data-step]');
  if (stepButton) item.qty += Number(stepButton.dataset.step);
  if (e.target.closest('.cart__remove')) item.qty = 0;
  cart = cart.filter((x) => x.qty > 0);
  saveCart();
});

$('#promoForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = $('#promoInput').value.trim().toUpperCase() === 'JAM10';
  discount = ok ? 0.1 : 0;
  message($('#promoMsg'), ok ? 'Промокод применён: скидка 10%.' : 'Такого промокода нет. Проверьте буквы и цифры.', !ok);
  renderCart();
});

$('#checkout').addEventListener('click', () => {
  message($('#checkoutMsg'), 'Это учебный сайт: заказ не оформляется, платить не нужно.');
});

// Капля нужного оттенка летит в корзину
function flyToCart(from, color) {
  const count = $('#cartCount');
  const bump = () => {
    count.classList.remove('bump');
    void count.offsetWidth;
    count.classList.add('bump');
  };
  if (reducedMotion || !from) return;
  const a = from.getBoundingClientRect();
  const b = $('#cartToggle').getBoundingClientRect();
  const drop = document.createElement('span');
  drop.className = 'fly';
  drop.style.background = color;
  drop.style.left = `${a.left + a.width / 2 - 9}px`;
  drop.style.top = `${a.top + a.height / 2 - 9}px`;
  document.body.append(drop);
  const x = b.left + b.width / 2 - a.left - a.width / 2;
  const y = b.top + b.height / 2 - a.top - a.height / 2;
  drop.animate([
    { transform: 'translate(0, 0) scale(1)' },
    { transform: `translate(${x * 0.5}px, ${y * 0.5 - 90}px) scale(1.3)`, offset: 0.5 },
    { transform: `translate(${x}px, ${y}px) scale(.4)` }
  ], { duration: 700, easing: 'ease-in-out' }).onfinish = () => { drop.remove(); bump(); };
}

/* ---------- Точка на фото ---------- */
const hotspot = $('#hotspot');
function setHotspot(open) {
  hotspot.classList.toggle('is-open', open);
  $('.hotspot__dot', hotspot).setAttribute('aria-expanded', open);
}
$('.hotspot__dot').addEventListener('click', () => setHotspot(!hotspot.classList.contains('is-open')));
$('#hotspotAdd').addEventListener('click', (e) => {
  addToCart($('.card[data-id="marmalade"]'), e.currentTarget);
  setHotspot(false);
});

/* ---------- Окна ---------- */
const open = (dialog) => { setMenu(false); dialog.showModal(); };

$$('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (e) => {
    // клик по крестику или по затемнённому фону закрывает окно
    const box = dialog.getBoundingClientRect();
    const outside = e.target === dialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
    if (outside || e.target.closest('[data-close]')) dialog.close();
  });
});

$('#cartToggle').addEventListener('click', () => open(cartDialog));
$('#joinOpen').addEventListener('click', () => open($('#join')));
$('#promoOpen').addEventListener('click', () => open($('#promo')));

const info = {
  delivery: ['Доставка и оплата', 'По Казахстану 2–5 дней. От 15 000 ₸ доставка бесплатная. Это пример текста для учебного проекта.'],
  returns: ['Возврат', 'Нераспечатанный товар можно вернуть в течение 14 дней. Это пример текста для учебного проекта.'],
  privacy: ['Конфиденциальность', 'Сайт никуда не отправляет ваши данные. Корзина и избранное хранятся только в вашем браузере.'],
  contacts: ['Контакты', 'hello@lipjam.example. Адрес вымышленный: это учебный проект.'],
  about: ['О lip jam', 'lip jam — вымышленный бренд, придуманный для учебного задания по веб-дизайну: яркие оттенки, простой макияж и рукописная графика.']
};
$$('[data-info]').forEach((button) => {
  button.addEventListener('click', () => {
    const [title, text] = info[button.dataset.info];
    $('#infoTitle').textContent = title;
    $('#infoText').textContent = text;
    open($('#info'));
  });
});

$('#copyCode').addEventListener('click', async (e) => {
  const button = e.currentTarget;
  try {
    await navigator.clipboard.writeText('JAM10');
    button.textContent = 'Скопировано';
  } catch {
    button.textContent = 'Выделите код и скопируйте';
  }
  setTimeout(() => { button.textContent = 'Скопировать код'; }, 1800);
});

// Ярлык со скидкой можно скрыть
const promoTab = $('#promoTab');
promoTab.hidden = store.get('lipjam-tab-hidden', false);
$('#promoClose').addEventListener('click', () => {
  promoTab.hidden = true;
  store.set('lipjam-tab-hidden', true);
});

/* ---------- Формы ---------- */
const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function message(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('is-error', isError);
}
function mark(input, valid) { input.setAttribute('aria-invalid', !valid); }

$('#joinForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const { name, email } = form.elements;
  const nameOk = name.value.trim().length >= 2;
  const emailOk = isEmail(email.value.trim());
  mark(name, nameOk);
  mark(email, emailOk);
  const output = $('.form-msg', form);
  if (!nameOk) return message(output, 'Напишите имя: хотя бы две буквы.', true);
  if (!emailOk) return message(output, 'Проверьте почту, например name@mail.com.', true);
  message(output, `${name.value.trim()}, вы вступили! Это учебный сайт, данные никуда не отправляются.`);
  form.reset();
});

$('#newsForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const { email, agree } = form.elements;
  const emailOk = isEmail(email.value.trim());
  mark(email, emailOk);
  const output = $('.form-msg', form);
  if (!emailOk) return message(output, 'Проверьте почту, например name@mail.com.', true);
  if (!agree.checked) return message(output, 'Отметьте согласие на обработку данных.', true);
  message(output, 'Вы подписались! Это учебный сайт, письма приходить не будут.');
  form.reset();
});

/* ---------- Появление блоков при прокрутке ---------- */
const targets = $$('.reveal, .smear, .board');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { threshold: 0.25 });
  targets.forEach((el) => observer.observe(el));
} else {
  targets.forEach((el) => el.classList.add('is-visible'));
}

/* ---------- Старт ---------- */
renderFavorites();
renderCart();
updateProgress();
