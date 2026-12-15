(() => {
  const map = document.querySelector('.assembly');
  const car = map.querySelector('.vehicle');
  const mobile = matchMedia('(max-width: 767px)');
  const menu = document.querySelector('.menu-button');
  const header = document.querySelector('.masthead');

  function setMenu(open) {
    menu.setAttribute('aria-expanded', String(open));
  }

  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menu.focus();
    }
  });
  header.addEventListener('focusout', event => {
    if (!header.contains(event.relatedTarget)) setMenu(false);
  });
  mobile.addEventListener('change', () => setMenu(false));

  const firstMask = car.querySelector('[data-mask]');
  const zones = [...map.querySelectorAll('button')].map(button => {
    const id = button.dataset.zone;
    const [x, y] = button.dataset.point.split(' ').map(Number);
    const overlay = car.querySelector('[data-mask="' + id + '"]');

    // Угол области касания может заходить на соседнюю деталь.
    // Точные контуры поверх прямоугольников получают приоритет.
    const hitArea = document.createElementNS(car.namespaceURI, 'rect');
    hitArea.setAttribute('fill', 'transparent');
    hitArea.setAttribute('class', 'pin-target');
    car.insertBefore(hitArea, firstMask);

    button.insertAdjacentHTML('beforeend', `
      <svg class="leader" aria-hidden="true">
        <path pathLength="1"></path><path pathLength="1"></path>
      </svg>
      <i class="pin" aria-hidden="true"></i>`);
    return {
      button, overlay, hitArea, id, x, y,
      right: id === 'interior' || id === 'wheels',
      bottom: id === 'lights' || id === 'wheels',
      pin: button.querySelector('.pin'),
      lines: button.querySelectorAll('path')
    };
  });

  // Все три точки линии в локальных координатах кнопки. Масштаб
  // вступления общий для фото и кнопок, его исключаем из измерений.
  function positionLeaders() {
    const frame = car.getBoundingClientRect();
    const scale = frame.width / parseFloat(getComputedStyle(car).width);
    const side = 44 * car.viewBox.baseVal.width * scale / frame.width;
    const bounds = zones.map(zone => zone.button.getBoundingClientRect());
    zones.forEach(({x, y, right, bottom, pin, hitArea, lines}, i) => {
      const box = bounds[i];
      const px = (frame.left + frame.width * x / 1774 - box.left) / scale;
      const py = (frame.top + frame.width * y / 1774 - box.top) / scale;
      let endX = right ? -14 : box.width / scale + 14;
      let endY = box.height / scale / 2;
      if (mobile.matches) {
        endX = right ? (frame.right - box.left) / scale - 20 : 0;
        endY += bottom ? -18 : 16;
      } else if (!right) {
        endX = Math.max(endX, Math.min(112, map.clientWidth * .1));
      }
      const elbow = px + (right ? 1 : -1) * Math.abs(py - endY);
      pin.style.left = px + 'px';
      pin.style.top = py + 'px';
      hitArea.setAttribute('x', x - side / 2);
      hitArea.setAttribute('y', y - side / 2);
      hitArea.setAttribute('width', side);
      hitArea.setAttribute('height', side);
      lines.forEach(line => line.setAttribute('d', `M${px} ${py} L${elbow} ${endY} H${endX}`));
    });
  }

  const observer = new ResizeObserver(positionLeaders);
  observer.observe(map);
  let visible = false;
  function syncMotion() {
    car.classList.toggle('in-view', visible && !document.hidden);
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  });
  visibility.observe(car);
  document.addEventListener('visibilitychange', syncMotion);

  let selected = null;
  let hovered = null;
  function highlight(id) {
    for (const zone of zones) {
      zone.button.classList.toggle('active', zone.id === id);
      zone.overlay.classList.toggle('active', zone.id === id);
    }
  }
  for (const {button, overlay, hitArea, id} of zones) {
    observer.observe(button);
    const targets = [button, overlay, hitArea];
    for (const target of targets) {
      target.addEventListener('pointerenter', event => {
        if (event.pointerType === 'touch') return;
        hovered = id;
        highlight(id);
      });
      target.addEventListener('pointerleave', event => {
        if (event.pointerType === 'touch') return;
        if (targets.some(node => node.contains(event.relatedTarget))) return;
        hovered = null;
        highlight(map.querySelector(':focus-visible')?.dataset.zone || selected);
      });
      target.addEventListener('click', () => {
        map.dispatchEvent(new CustomEvent('refine:select', {detail: {id}, bubbles: true}));
      });
    }
    button.addEventListener('focus', () => highlight(id));
    button.addEventListener('blur', () => highlight(hovered || selected));
  }
  document.addEventListener('refine:zone', event => {
    selected = event.detail.id;
    highlight(selected);
    zones.forEach(({button, id}) => button.setAttribute('aria-pressed', String(id === selected)));
  });
  positionLeaders();
})();
