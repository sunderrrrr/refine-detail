(() => {
  const services = document.getElementById('services');
  const controls = [...services.querySelectorAll('[data-zone]')];
  const panels = services.querySelectorAll('[data-detail]');
  const photo = services.querySelector('.detail img');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let activeZone = services.querySelector('[aria-pressed="true"]').dataset.zone;
  let frame;

  function showDetail(control, fromMap) {
    if (reduced.matches) return;
    const panel = services.querySelector('[data-detail]:not([hidden])');
    const style = getComputedStyle(services);
    const timing = {
      duration: parseFloat(style.getPropertyValue('--change')),
      easing: style.getPropertyValue('--ease').trim(),
      delay: fromMap ? 150 : 0,
      fill: 'backwards'
    };
    const marker = document.querySelector('.assembly [data-zone="' + control.dataset.zone + '"]');
    const [x, y] = marker.dataset.point.split(' ').map(Number);
    photo.style.transformOrigin = (x / 1774 * 100) + '% ' + (y / 887 * 100) + '%';
    for (const element of [photo, panel]) {
      element.getAnimations().forEach(animation => animation.cancel());
    }
    photo.animate([
      {transform: fromMap ? 'scale(1.13)' : 'scale(1.055)', opacity: .68},
      {transform: 'scale(1)', opacity: 1}
    ], timing);
    panel.animate([{opacity: .6, transform: 'translateX(8px)'}, {opacity: 1, transform: 'none'}], timing);
  }

  function selectZone(id, fromMap = false) {
    const control = controls.find(button => button.dataset.zone === id);
    if (!control) return;
    const changed = activeZone !== id;
    if (changed) {
      activeZone = id;
      controls.forEach(button => button.setAttribute('aria-pressed', String(button === control)));
      panels.forEach(panel => { panel.hidden = panel.dataset.detail !== id; });
      photo.src = 'assets/images/zones/zone-' + id + '.webp';
    }
    if (changed || fromMap) showDetail(control, fromMap);
    document.dispatchEvent(new CustomEvent('refine:zone', {detail: {id}}));
    return control;
  }

  function cancelScroll() {
    cancelAnimationFrame(frame);
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
    window.addEventListener(type, cancelScroll, {passive: true});
  }
  function enterServices(control) {
    cancelScroll();
    const from = window.scrollY;
    const target = services.querySelector('.zone-switch');
    const top = target.getBoundingClientRect().top + from - 24;
    control.focus({preventScroll: true});
    if (reduced.matches) {
      window.scrollTo(0, top);
      return;
    }
    const start = performance.now();
    function step(time) {
      const t = Math.min(1, Math.max(0, (time - start) / 700));
      const progress = 1 - (1 - t) ** 4;
      window.scrollTo(0, from + (top - from) * progress);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
  }

  controls.forEach(button => button.addEventListener('click', () => selectZone(button.dataset.zone)));
  document.addEventListener('refine:select', event => {
    const control = selectZone(event.detail.id, true);
    if (control) enterServices(control);
  });
  document.querySelector('.hero-action a').addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    enterServices(selectZone(activeZone, true));
  });

  const bookingItems = document.getElementById('booking-items');
  const bookingEmpty = document.getElementById('booking-empty');
  const bookingBack = document.getElementById('booking-back');
  const bookingTotal = document.getElementById('booking-total');
  const orderStatus = document.getElementById('order-status');
  const selectionStatus = document.getElementById('selection-status');
  const form = document.getElementById('request-form');
  const car = document.getElementById('car-model');
  const comment = document.getElementById('request-comment');
  const requestResult = document.getElementById('request-result');
  const requestText = document.getElementById('request-text');
  const requestStatus = document.getElementById('request-status');
  const comparisonAdd = document.getElementById('comparison-add');
  const technologyAdd = document.getElementById('technology-add');
  const byId = new Map(refineServices.map(service => [service.id, service]));
  const money = new Intl.NumberFormat('ru-RU');
  const storageKey = 'refine.selected-services';
  const selectedIds = new Set();

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      saved.filter(id => byId.has(id)).forEach(id => selectedIds.add(id));
    }
  } catch {
    // Подбор доступен в памяти страницы, если хранилище недоступно.
  }

  function startPrice(price) {
    return 'от ' + money.format(price) + ' ₽';
  }

  function order() {
    return refineServices.filter(service => selectedIds.has(service.id));
  }

  function sum(items) {
    return items.reduce((total, service) => total + service.price, 0);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function listProcedures() {
    for (const panel of panels) {
      const list = element('ul', '', 'procedures lines');
      for (const service of refineServices.filter(item => item.zone === panel.dataset.detail)) {
        const name = element('span', service.name, 'procedure-name');
        const price = element('span', startPrice(service.price), 'price');
        const label = element('label', '', 'procedure');
        const toggle = element('input');
        toggle.type = 'checkbox';
        toggle.dataset.service = service.id;
        toggle.setAttribute('aria-describedby', 'description-' + service.id);
        const copy = element('span', '', 'procedure-copy');
        const description = element('span', service.description, 'procedure-description');
        description.id = 'description-' + service.id;
        name.id = 'service-' + service.id;
        price.id = 'price-' + service.id;
        toggle.setAttribute('aria-labelledby', name.id + ' ' + price.id);
        copy.append(name, price, description);
        label.append(toggle, copy);
        const row = element('li');
        row.append(label);
        list.append(row);
      }
      panel.append(list);
    }
  }

  function refreshOffer(button, id, label) {
    button.dataset.service = id;
    const added = selectedIds.has(id);
    button.textContent = added ? 'В комплексе' : label;
    button.setAttribute('aria-disabled', String(added));
    button.nextElementSibling.hidden = !added;
  }

  function clearRequest() {
    if (requestResult.contains(document.activeElement)) {
      form.querySelector('button').focus();
    }
    requestResult.hidden = true;
    requestText.value = '';
    requestStatus.textContent = '';
  }

  function renderOrder() {
    for (const toggle of services.querySelectorAll('input[data-service]')) {
      toggle.checked = selectedIds.has(toggle.dataset.service);
    }
    refreshOffer(comparisonAdd, comparisonAdd.dataset.service, 'Добавить услугу');
    refreshOffer(technologyAdd, technologyAdd.dataset.service, 'Добавить в комплекс');

    const items = order();
    for (const control of controls) {
      control.classList.toggle('has-selection', items.some(item => item.zone === control.dataset.zone));
    }
    const empty = items.length === 0;
    const total = startPrice(sum(items));
    bookingItems.replaceChildren(...items.map(service => {
      const row = element('li');
      const remove = element('button', 'Удалить', 'remove');
      remove.type = 'button';
      remove.dataset.remove = service.id;
      remove.setAttribute('aria-label', 'Удалить из комплекса: ' + service.name);
      row.append(element('span', service.name), element('span', startPrice(service.price), 'price'), remove);
      return row;
    }));
    bookingItems.hidden = bookingTotal.hidden = bookingBack.hidden = form.hidden = empty;
    bookingEmpty.hidden = !empty;
    bookingTotal.textContent = 'Предварительно ' + total;
    orderStatus.textContent = empty ? 'Выберите процедуры' : 'Позиций: ' + items.length + ' · ' + total;
  }

  function setSelected(id, added) {
    if (!byId.has(id) || selectedIds.has(id) === added) return;
    if (added) selectedIds.add(id);
    else selectedIds.delete(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...selectedIds]));
    } catch {
      // Состав сохраняется при переходах между сценами в этой странице.
    }
    clearRequest();
    renderOrder();
    selectionStatus.textContent = byId.get(id).name + (added ? ' · добавлено в комплекс' : ' · удалено из комплекса');
  }

  services.addEventListener('change', event => {
    const {service} = event.target.dataset;
    if (service) setSelected(service, event.target.checked);
  });

  bookingItems.addEventListener('click', event => {
    const button = event.target.closest('[data-remove]');
    if (!button) return;
    const index = [...bookingItems.querySelectorAll('button')].indexOf(button);
    setSelected(button.dataset.remove, false);
    const buttons = bookingItems.querySelectorAll('button');
    const next = buttons[Math.min(index, buttons.length - 1)] || bookingEmpty.querySelector('a');
    next.focus();
  });

  for (const button of [comparisonAdd, technologyAdd]) {
    button.addEventListener('click', () => setSelected(button.dataset.service, true));
  }

  car.addEventListener('input', () => car.setCustomValidity(''));
  form.addEventListener('input', clearRequest);
  form.addEventListener('submit', event => {
    event.preventDefault();
    const model = car.value.trim();
    const items = order();
    if (!items.length) return;
    if (!model) {
      car.setCustomValidity('Укажите марку и модель автомобиля.');
      car.reportValidity();
      return;
    }
    requestText.value = [
      'REFINE. Демонстрационная заявка',
      'Автомобиль: ' + model,
      '',
      ...items.map(service => '• ' + service.name + ' · ' + startPrice(service.price)),
      '',
      'Предварительная стоимость: ' + startPrice(sum(items)),
      ...(comment.value.trim() ? ['', 'Комментарий: ' + comment.value.trim()] : [])
    ].join('\n');
    requestResult.hidden = false;
    requestText.focus();
  });

  document.getElementById('copy-request').addEventListener('click', async () => {
    const value = requestText.value;
    try {
      await navigator.clipboard.writeText(value);
      if (requestText.value === value) requestStatus.textContent = 'Текст заявки скопирован.';
    } catch {
      if (requestText.value !== value) return;
      requestText.focus();
      requestText.select();
      let copied = false;
      try {
        copied = document.execCommand('copy');
      } catch {
        // Выделение оставляет доступным ручное копирование.
      }
      requestStatus.textContent = copied ? 'Текст заявки скопирован.' : 'Текст выделен. Скопируйте его вручную.';
    }
  });

  const split = document.querySelector('.split');
  const handle = split.querySelector('.split-handle');
  const comparisonService = document.getElementById('comparison-service');
  const comparisonIds = {body: 'body-polish', interior: 'interior-clean', lights: 'lights-polish'};
  let boundary = 50;
  let dragPointer = null;

  function moveBoundary(value) {
    boundary = Math.max(0, Math.min(100, value));
    split.style.setProperty('--split', boundary + '%');
    const percent = Math.round(boundary);
    handle.setAttribute('aria-valuenow', String(percent));
    handle.setAttribute('aria-valuetext', 'До ' + percent + '%, после ' + (100 - percent) + '%');
  }

  function trackPointer(event) {
    const bounds = split.getBoundingClientRect();
    moveBoundary(100 * (event.clientX - bounds.left) / bounds.width);
  }

  split.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragPointer = event.pointerId;
    split.classList.add('dragging');
    split.setPointerCapture(dragPointer);
    handle.focus({preventScroll: true});
    trackPointer(event);
  });
  split.addEventListener('pointermove', event => {
    if (event.pointerId === dragPointer) trackPointer(event);
  });
  split.addEventListener('lostpointercapture', event => {
    if (event.pointerId !== dragPointer) return;
    dragPointer = null;
    split.classList.remove('dragging');
  });
  handle.addEventListener('keydown', event => {
    const values = {
      ArrowLeft: boundary - 1, ArrowDown: boundary - 1, ArrowRight: boundary + 1, ArrowUp: boundary + 1,
      PageDown: boundary - 10, PageUp: boundary + 10, Home: 0, End: 100
    };
    if (!Object.hasOwn(values, event.key)) return;
    event.preventDefault();
    moveBoundary(values[event.key]);
  });

  function bindModes(selector, attribute, onSelect) {
    const buttons = [...document.querySelectorAll(selector)];
    function select(active) {
      for (const button of buttons) button.setAttribute('aria-pressed', String(button === active));
      onSelect(active.dataset[attribute], active.textContent);
    }
    buttons.forEach(button => button.addEventListener('click', () => select(button)));
    select(buttons[0]);
  }

  bindModes('[data-compare]', 'compare', (zone, title) => {
    const [before, after] = split.querySelectorAll('img');
    before.src = 'assets/images/comparison/' + zone + '-before.webp';
    after.src = 'assets/images/comparison/' + zone + '-after.webp';
    before.alt = title + ' до обработки';
    after.alt = title + ' после обработки';
    const id = comparisonIds[zone];
    comparisonService.textContent = byId.get(id).name + ' · ' + startPrice(byId.get(id).price);
    refreshOffer(comparisonAdd, id, 'Добавить услугу');
  });

  const protection = document.getElementById('protection');
  const media = protection.querySelector('.technology-media');
  let revealFrame = null;
  let ceramicStart = null;

  function updateReveal(time) {
    revealFrame = null;
    const {top, height} = media.getBoundingClientRect();
    const start = window.innerHeight * .85;
    const range = Math.min(window.innerHeight * .55, height * .8);
    const progress = reduced.matches ? 1 : Math.max(0, Math.min(1, (start - top) / range));
    media.style.setProperty('--reveal', String(progress));
    let water = Math.max(0, Math.min(1, (progress - .38) / .62));
    // При выборе керамики уже в центре экрана сначала виден аппликатор.
    if (ceramicStart !== null && !reduced.matches) {
      const phase = Math.max(0, Math.min(1, (time - ceramicStart - 520) / 720));
      water = Math.min(water, phase * phase * (3 - 2 * phase));
      if (phase < 1 && water < 1) scheduleReveal();
      else ceramicStart = null;
    }
    media.style.setProperty('--water', String(water));
    media.toggleAttribute('data-water-visible', water >= .5);
  }

  function scheduleReveal() {
    if (revealFrame === null) revealFrame = requestAnimationFrame(updateReveal);
  }

  bindModes('[data-tech]', 'tech', id => {
    if (technologyAdd.dataset.service === id) return;
    const switching = Boolean(technologyAdd.dataset.service);
    ceramicStart = id === 'ceramic' && !reduced.matches ? performance.now() : null;
    for (const copy of protection.querySelectorAll('[data-tech-copy]')) {
      copy.hidden = copy.dataset.techCopy !== id;
    }
    for (const macro of media.querySelectorAll('[data-tech-media]')) {
      macro.hidden = macro.dataset.techMedia !== id;
    }
    refreshOffer(technologyAdd, id, 'Добавить в комплекс');
    if (switching && !reduced.matches) {
      media.getAnimations().forEach(animation => animation.cancel());
      media.animate([{opacity: .55, transform: 'translateX(-12px)'}, {opacity: 1, transform: 'none'}], {
        duration: 440, easing: 'cubic-bezier(.2,.8,.2,1)'
      });
    }
    scheduleReveal();
  });

  window.addEventListener('scroll', scheduleReveal, {passive: true});
  window.addEventListener('resize', scheduleReveal);
  reduced.addEventListener('change', scheduleReveal);
  listProcedures();
  renderOrder();
})();
