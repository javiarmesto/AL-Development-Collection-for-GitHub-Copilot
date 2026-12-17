/* A local, illustrative walkthrough. It never invokes the factory or writes a plan. */
(() => {
  'use strict';
  let dispose;
  function init() {
    dispose?.();
    const root = document.querySelector('[data-factory-demo]');
    if (!root) return;
    const find = selector => root.querySelector(selector);
    const all = selector => [...root.querySelectorAll(selector)];
    const frames = all('[data-scene]');
    const steps = all('[data-jump]');
    const langLink = find('[data-language-link]');
    const next = find('[data-next]');
    const play = find('[data-play]');
    const previous = find('[data-back]');
    const status = find('[data-live]');
    const player = find('.fd-player');
    const params = new URLSearchParams(location.search);
    const start = Number(params.get('frame')) - 1;
    let index = Number.isInteger(start) && frames[start] ? start : 0;
    let person = params.get('user') === 'Leo' ? 'Leo' : 'Ana';
    let timer;
    const tickets = [
      { id: 101, owner: 'Ana', open: true },
      { id: 102, owner: 'Ana', open: false },
      { id: 103, owner: 'Leo', open: true },
      { id: 104, owner: 'Leo', open: false }
    ];

    function showResults() {
      const expected = tickets.filter(t => t.open && t.owner === person);
      const current = frames[index];
      const visible = tickets.filter(t => t.open && (current.hasAttribute('data-bug') || t.owner === person));
      const ids = list => list.map(t => '#' + t.id).join(' · ');
      current.querySelectorAll('[data-expected]').forEach(el => { el.textContent = ids(expected); });
      current.querySelectorAll('[data-result]').forEach(el => { el.textContent = ids(visible); });
      current.querySelectorAll('[data-person]').forEach(el => { el.textContent = person; });
      current.querySelectorAll('[data-ticket]').forEach(el => {
        el.classList.toggle('fd-selected', expected.some(t => t.id === Number(el.dataset.ticket)));
      });
      all('[data-user]').forEach(el => el.setAttribute('aria-pressed', String(el.dataset.user === person)));
    }

    function syncLinks() {
      const here = new URL(location.href);
      const other = new URL(langLink.href);
      for (const url of [here, other]) {
        url.searchParams.set('frame', String(index + 1));
        url.searchParams.set('user', person);
      }
      langLink.href = other.href;
      history.replaceState(history.state, '', here);
    }

    function pause() {
      clearTimeout(timer);
      timer = undefined;
      play.textContent = play.dataset.play;
      play.setAttribute('aria-pressed', 'false');
    }

    function render() {
      const current = frames[index];
      frames.forEach(frame => { frame.hidden = frame !== current; });
      steps.forEach((step, i) => {
        const active = Number(current.dataset.scene) === i + 1;
        if (active) step.setAttribute('aria-current', 'step');
        else step.removeAttribute('aria-current');
        step.classList.toggle('fd-past', i + 1 < Number(current.dataset.scene));
      });
      previous.disabled = index === 0;
      next.textContent = current.dataset.action;
      const wasPlaying = document.activeElement === play;
      play.hidden = current.hasAttribute('data-decision');
      if (wasPlaying && play.hidden) next.focus({ preventScroll: true });
      find('[data-count]').textContent = String(index + 1).padStart(2, '0') + ' / ' + frames.length;
      find('[data-progress]').value = index + 1;
      showResults();
      syncLinks();
      status.textContent = (index + 1) + '. ' + current.querySelector('h2').textContent;
    }

    function advance() {
      index = (index + 1) % frames.length;
      render();
    }

    function keepPlayerVisible() {
      const bounds = player.getBoundingClientRect();
      if (bounds.top < 56 || bounds.bottom > window.innerHeight) {
        player.scrollIntoView({ block: 'start' });
      }
    }

    function autoplay() {
      // A tour stops at the two human decisions. Never approve on a timer.
      if (frames[index].hasAttribute('data-decision') || index === frames.length - 1) {
        pause();
        return;
      }
      play.textContent = play.dataset.pause;
      play.setAttribute('aria-pressed', 'true');
      timer = setTimeout(() => {
        advance();
        autoplay();
      }, 7500);
    }

    function handle(event) {
      const button = event.target.closest('button');
      if (!button || !root.contains(button)) return;
      if (button === play) {
        if (timer) { pause(); return; }
        if (index === frames.length - 1) { index = 0; render(); }
        keepPlayerVisible();
        autoplay();
        return;
      }
      pause();
      if (button === next) advance();
      else if (button === previous) { index = Math.max(0, index - 1); render(); }
      else if (button.hasAttribute('data-jump')) {
        index = Number(button.dataset.jump);
        render();
      } else if (button.dataset.user) {
        person = button.dataset.user;
        showResults();
        syncLinks();
        status.textContent = person + ' · ' + frames[index].querySelector('[data-expected]').textContent;
        return;
      } else if (button.hasAttribute('data-return')) {
        index = frames.findIndex(frame => frame.hasAttribute('data-bug'));
        render();
        next.focus({ preventScroll: true });
      }
      keepPlayerVisible();
    }

    function onVisibilityChange() { if (document.hidden) pause(); }
    const progress = find('[data-progress]');
    progress.max = frames.length;
    root.addEventListener('click', handle);
    document.addEventListener('visibilitychange', onVisibilityChange);
    dispose = () => {
      pause();
      root.removeEventListener('click', handle);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
    pause();
    render();
    root.hidden = false;
  }
  if (typeof document$ !== 'undefined') document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
