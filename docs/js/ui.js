/* Marker & Grid page behaviour. Needs GSAP + plugins and js/motion.js loaded first.
   Breakpoints match css/style.css: mobile <= 599px, tablet 600-1023px, desktop >= 1024px.
   Everything works without motion; moving extras are skipped when PJMotion.flat() is true
   (reduced motion or the panel's Calm layout). */
{
  const root = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const has = !!window.gsap;
  const flat = () => !has || !window.PJMotion || PJMotion.flat();
  const dur = d => (flat() ? 0 : d);
  const BP = { mobile: '(max-width: 599.98px)', tablet: '(min-width: 600px) and (max-width: 1023.98px)', desktop: '(min-width: 1024px)' };
  const isMobile = () => matchMedia(BP.mobile).matches;
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
                  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };

  /* ---------- Nav: menu button on mobile, current section marked ---------- */
  {
    const header = $('.site-header'), btn = $('.menu-toggle'), nav = $('.site-nav');
    if (header && btn && nav) {
      const set = open => {
        header.classList.toggle('menu-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      };
      btn.addEventListener('click', () => set(!header.classList.contains('menu-open')));
      nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
      document.addEventListener('click', e => { if (!e.target.closest('.site-header')) set(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && header.classList.contains('menu-open')) { set(false); btn.focus(); } });
      matchMedia(BP.mobile).addEventListener('change', () => set(false));
    }
    // Mark the nav link for the section in the middle of the screen. Every section is watched,
    // so the mark clears when you scroll into a section the nav doesn't list.
    const links = $$('.site-nav a[href^="#"]');
    const targets = $$('main > section[id]');
    if (links.length && targets.length && 'IntersectionObserver' in window) {
      const io = new IntersectionObserver(entries => {
        entries.forEach(en => {
          if (!en.isIntersecting || root.hasAttribute('data-scrolling')) return;
          links.forEach(a => { if (a.getAttribute('href') === '#' + en.target.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      targets.forEach(t => io.observe(t));
    }
  }

  /* ---------- Case studies: side contents on large screens. Built from sections marked data-toc.
     It stays fixed while you read, marks the section you're in, and rides up with the page
     once the "Next steps" block arrives, so it ends where the case study ends. ---------- */
  {
    const secs = $$('main section[data-toc]');
    if (secs.length > 2) {
      const nav = document.createElement('nav');
      nav.className = 'toc'; nav.setAttribute('aria-label', 'Case study sections');
      nav.innerHTML = '<ol>' + secs.map(sec => '<li><a href="#' + sec.id + '"><span class="toc-label">' + sec.dataset.toc + '</span><span class="toc-dot" aria-hidden="true"></span></a></li>').join('') + '</ol><span class="toc-fill" aria-hidden="true"></span>';
      const main = $('main'); main.parentNode.insertBefore(nav, main);
      const items = $$('a', nav), fill = $('.toc-fill', nav), end = $('#contact');
      let queued = false;
      const update = () => {
        queued = false;
        const mid = innerHeight * 0.4;
        let k = 0;
        secs.forEach((sec, i) => { if (sec.getBoundingClientRect().top <= mid) k = i; });
        items.forEach((a, i) => { a.classList.toggle('is-past', i < k); if (i === k) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
        const dot = $('.toc-dot', items[k]), first = $('.toc-dot', items[0]);
        if (dot && first) fill.style.height = (dot.offsetTop + dot.offsetHeight / 2 + items[k].parentNode.offsetTop - (first.offsetTop + first.offsetHeight / 2 + items[0].parentNode.offsetTop)) + 'px';
        if (end) {
          const h = nav.offsetHeight, naturalBottom = innerHeight / 2 + h / 2;
          nav.style.setProperty('--push', Math.min(0, end.getBoundingClientRect().top - 32 - naturalBottom) + 'px');
        }
      };
      const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
      addEventListener('scroll', queue, { passive: true });
      addEventListener('resize', queue);
      update();
    }
  }

  /* ---------- Accessibility panel (same options and storage key as the live site) ---------- */
  {
    const KEY = 'pj-a11y', flags = ['contrast', 'font', 'calm', 'links', 'space'];
    const panel = $('#a11y-panel'), fab = $('#a11y-fab'), preset = $('#a11y-preset');
    let fontLink = null;
    const read = () => { const s = { text: +(root.dataset.a11yText || 0) }; flags.forEach(k => { s[k] = root.hasAttribute('data-a11y-' + k); }); return s; };
    const sync = () => {
      const s = read();
      $$('[data-flag]', panel).forEach(b => b.setAttribute('aria-checked', String(s[b.dataset.flag])));
      $$('[data-text]', panel).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.text === s.text)));
      preset.setAttribute('aria-checked', String(s.text > 0 && flags.every(k => s[k])));
      if (s.font && !fontLink) {
        fontLink = document.createElement('link'); fontLink.rel = 'stylesheet';
        fontLink.href = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap';
        document.head.appendChild(fontLink);
      }
    };
    const apply = s => {
      if (s.text) root.dataset.a11yText = s.text; else delete root.dataset.a11yText;
      flags.forEach(k => root.toggleAttribute('data-a11y-' + k, !!s[k]));
      sync(); store.set(KEY, JSON.stringify(s));
      if (window.PJMotion) { flat() ? PJMotion.stop() : PJMotion.start(); }
      document.dispatchEvent(new CustomEvent('pj:mode'));
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    };
    const toggle = open => {
      panel.hidden = !open; fab.setAttribute('aria-expanded', String(open));
      if (open) { preset.focus(); if (!flat()) gsap.from(panel, { y: 12, opacity: 0, duration: 0.25, ease: 'power2.out' }); }
    };
    if (panel && fab) {
      fab.addEventListener('click', () => toggle(panel.hidden));
      panel.addEventListener('click', e => {
        const b = e.target.closest('button'); if (!b) return;
        const s = read();
        if (b.id === 'a11y-preset') { const on = b.getAttribute('aria-checked') === 'true'; flags.forEach(k => { s[k] = !on; }); s.text = on ? 0 : 1; }
        else if (b.id === 'a11y-reset') { flags.forEach(k => { s[k] = false; }); s.text = 0; }
        else if (b.dataset.flag) s[b.dataset.flag] = !s[b.dataset.flag];
        else if (b.dataset.text) s.text = +b.dataset.text;
        else return;
        apply(s);
      });
      document.addEventListener('click', e => { if (!panel.hidden && !e.target.closest('#a11y-widget')) toggle(false); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { toggle(false); fab.focus(); } });
      sync();
    }
  }

  /* ---------- Skills: accordion on mobile, always open on tablet and desktop ---------- */
  {
    const items = $$('details.skill');
    const fit = () => {
      if (isMobile()) items.forEach((d, i) => { d.open = i === 0; });
      else items.forEach(d => { d.open = true; });
    };
    items.forEach(d => $('summary', d).addEventListener('click', e => { if (!isMobile()) e.preventDefault(); }));
    matchMedia(BP.mobile).addEventListener('change', fit);
    fit();
  }

  /* ---------- Projects: prev/next and position for the mobile swipe row ---------- */
  {
    const list = $('#projects'), bar = $('.swipe-bar');
    if (list && bar) {
      const pos = $('[data-pos]', bar);
      const visible = () => Array.from(list.children).filter(c => !c.hidden);
      const current = () => {
        const v = visible(), mid = list.scrollLeft + list.clientWidth / 2;
        let best = 0, d = Infinity;
        v.forEach((c, i) => { const cd = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid); if (cd < d) { d = cd; best = i; } });
        return best;
      };
      const update = () => { const v = visible(); pos.textContent = (v.length ? current() + 1 : 0) + ' of ' + v.length; };
      const go = step => {
        const v = visible(); const i = gsap.utils.clamp(0, v.length - 1, current() + step);
        v[i].scrollIntoView({ behavior: flat() ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      };
      $('[data-prev]', bar).addEventListener('click', () => go(-1));
      $('[data-next]', bar).addEventListener('click', () => go(1));
      list.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
      list.addEventListener('keydown', e => { if (!isMobile()) return; if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } });
      new MutationObserver(update).observe(list, { attributes: true, subtree: true, attributeFilter: ['hidden'] });
      update();
    }
  }

  /* ---------- Story: the timeline line draws down on tablet and mobile ---------- */
  /* ---------- Things I know: floating pills (tablet/desktop) or scrolling rows (mobile) ---------- */
  /* ---------- Off the clock: scattered table (tablet/desktop), swipe row on mobile ---------- */
  const board = $('[data-skills-board]'), rows = $('.marquee-rows'), pauseBtn = $('[data-pause-skills]'), shuffleSkills = $('[data-shuffle-skills]');
  const table = $('[data-table]'), shufflePhotos = $('[data-shuffle]');
  let paused = false, live = [];
  const setPaused = p => {
    paused = p;
    if (pauseBtn) { pauseBtn.setAttribute('aria-pressed', String(p)); pauseBtn.textContent = p ? 'Play movement' : 'Pause movement'; }
    live.forEach(t => (p ? t.pause() : t.resume()));
  };
  if (pauseBtn) pauseBtn.addEventListener('click', () => setPaused(!paused));

  // Messy but never overlapping: lay items out in rows with random gaps and a little jitter,
  // then spread the rows down the box. The box grows if the items need more room.
  const scatter = (box, items, pad = 14) => {
    const W = box.clientWidth, rnd = gsap.utils.random;
    const rows = [[]]; let x = pad;
    items.forEach(it => {
      const w = it.offsetWidth, gap = rnd(10, 46, 1);
      if (x + w > W - pad && rows[rows.length - 1].length) { rows.push([]); x = pad + rnd(0, 40, 1); }
      rows[rows.length - 1].push({ it, x, w, h: it.offsetHeight });
      x += w + gap;
    });
    const rowH = Math.max(...items.map(it => it.offsetHeight)) + 20;
    const need = rows.length * rowH + pad * 2;
    box.style.height = Math.max(need, parseFloat(getComputedStyle(box).getPropertyValue('--board-h')) || 0) + 'px';
    const H = box.clientHeight, spare = Math.max(0, (H - need) / rows.length);
    rows.forEach((row, r) => {
      const used = row[row.length - 1].x + row[row.length - 1].w - row[0].x;
      const shift = rnd(0, Math.max(0, W - pad * 2 - used), 1);
      row.forEach(c => { c.it._spot = { x: c.x + shift - (row[0].x - pad), y: pad + r * (rowH + spare) + rnd(0, Math.max(0, spare + 6), 1) }; });
    });
  };

  let ui = null;
  const buildUI = () => {
    ui = gsap.matchMedia();
    ui.add({ mobile: BP.mobile, tablet: BP.tablet, desktop: BP.desktop }, ctx => {
      const { mobile } = ctx.conditions;
      const motion = !flat();
      const cleanups = [];
      live = [];

      // Story line.
      const line = $('.flow-line');
      if (line && motion && !ctx.conditions.desktop) {
        gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.flow', start: 'top 75%', end: 'bottom 60%', scrub: 0.5 } });
      }

      // Skills board.
      if (board) {
        const pills = $$('.pill', board);
        if (!mobile && motion && window.Draggable) {
          board.classList.add('is-floating');
          scatter(board, pills);
          pills.forEach(p => gsap.set(p, { x: p._spot.x, y: p._spot.y, rotation: gsap.utils.random(-6, 6, 0.5) }));
          gsap.from(pills, { scale: 0, opacity: 0, duration: 0.6, ease: 'back.out(1.8)', stagger: { each: 0.03, from: 'random' },
            scrollTrigger: { trigger: board, start: 'top 80%', once: true } });
          // Idle drift: each pill bobs a little on its own loop (wrapYoyo keeps it inside a small range).
          pills.forEach(p => {
            const bob = gsap.to(p, { yPercent: gsap.utils.random(-14, 14), xPercent: gsap.utils.random(-4, 4), rotation: '+=' + gsap.utils.random(-2, 2),
              duration: gsap.utils.random(2.4, 4.2), ease: 'sine.inOut', repeat: -1, yoyo: true, delay: gsap.utils.random(0, 2) });
            live.push(bob);
          });
          let z = 10;
          const drags = pills.map(p => Draggable.create(p, { type: 'x,y', bounds: board, inertia: !!window.InertiaPlugin, edgeResistance: 0.8, allowNativeTouchScrolling: true,
            onPress() { p.style.zIndex = ++z; gsap.to(p, { scale: 1.1, duration: 0.2 }); },
            onRelease() { gsap.to(p, { scale: 1, duration: 0.3 }); } })[0]);
          const shuffle = () => {
            scatter(board, gsap.utils.shuffle(pills.slice()));
            pills.forEach((p, i) => gsap.to(p, { x: p._spot.x, y: p._spot.y, rotation: gsap.utils.random(-6, 6, 0.5), duration: 0.8, ease: 'back.out(1.4)', delay: i * 0.015 }));
          };
          if (shuffleSkills) { shuffleSkills.hidden = false; shuffleSkills.onclick = shuffle; }
          if (pauseBtn) pauseBtn.hidden = false;
          let lastW = board.clientWidth;
          const ro = new ResizeObserver(() => { if (board.clientWidth === lastW) return; lastW = board.clientWidth; scatter(board, pills); pills.forEach(p => gsap.set(p, { x: p._spot.x, y: p._spot.y })); });
          ro.observe(board);
          cleanups.push(() => { ro.disconnect(); drags.forEach(d => d.kill()); board.classList.remove('is-floating'); board.style.height = ''; gsap.set(pills, { clearProps: 'all' }); });
        } else if (mobile && rows && motion) {
          // Three rows drifting in opposite directions, built from the same pills.
          rows.classList.remove('no-marquee');
          const rowEls = $$('.m-row', rows);
          rowEls.forEach((r, i) => {
            Array.from(r.children).forEach(ch => { const c = ch.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.dataset.clone = '1'; r.appendChild(c); });
            const loop = gsap.fromTo(r, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, ease: 'none', repeat: -1, duration: 34 + i * 6 });
            live.push(loop);
          });
          if (pauseBtn) pauseBtn.hidden = false;
          if (shuffleSkills) shuffleSkills.hidden = true;
          cleanups.push(() => { $$('[data-clone]', rows).forEach(c => c.remove()); gsap.set(rowEls, { clearProps: 'all' }); });
        } else {
          if (rows) rows.classList.add('no-marquee');
          if (pauseBtn) pauseBtn.hidden = true;
          if (shuffleSkills) shuffleSkills.hidden = true;
        }
        if (paused) live.forEach(t => t.pause());
      }

      // Off-the-clock table.
      if (table) {
        const items = $$('.polaroid', table);
        if (!mobile && motion && window.Draggable) {
          table.classList.add('is-scattered');
          const spots = [[4, 6], [27, 30], [51, 4], [74, 22], [40, 62], [8, 58], [66, 64]];
          const place = (animate, order) => {
            const W = table.clientWidth, H = table.clientHeight;
            (order || items).forEach((it, k) => {
              const [px, py] = spots[k % spots.length];
              gsap.to(it, { left: gsap.utils.clamp(8, W - it.offsetWidth - 8, (px / 100) * W), top: gsap.utils.clamp(8, H - it.offsetHeight - 8, (py / 100) * H),
                x: 0, y: 0, rotation: gsap.utils.random(-9, 9, 0.5), duration: animate ? 0.7 : 0, ease: 'back.out(1.4)', delay: animate ? k * 0.05 : 0 });
            });
          };
          place(false);
          gsap.from(items, { y: -120, opacity: 0, rotation: 'random(-30,30)', duration: 0.8, ease: 'back.out(1.2)', stagger: { each: 0.08, from: 'random' },
            scrollTrigger: { trigger: table, start: 'top 80%', once: true } });
          $$('.doodle path', table).forEach((p, k) => live.push(gsap.fromTo(p, { drawSVG: '0% 0%' }, { drawSVG: '0% 100%', duration: 1.1, ease: 'power1.inOut', repeat: -1, repeatDelay: 2.4, yoyo: true, delay: k * 0.4 })));
          let z = 10;
          const drags = items.map(it => Draggable.create(it, { type: 'x,y', bounds: table, inertia: !!window.InertiaPlugin, edgeResistance: 0.85, allowNativeTouchScrolling: true,
            onPress() { it.style.zIndex = ++z; gsap.to(it, { scale: 1.06, duration: 0.2 }); },
            onRelease() { gsap.to(it, { scale: 1, duration: 0.3 }); } })[0]);
          if (shufflePhotos) { shufflePhotos.hidden = false; shufflePhotos.onclick = () => place(true, gsap.utils.shuffle(items.slice())); }
          let rt; const onResize = () => { clearTimeout(rt); rt = setTimeout(() => place(false), 200); };
          window.addEventListener('resize', onResize);
          cleanups.push(() => { window.removeEventListener('resize', onResize); drags.forEach(d => d.kill()); table.classList.remove('is-scattered'); gsap.set(items, { clearProps: 'all' }); });
        } else if (shufflePhotos) shufflePhotos.hidden = true;
      }

      return () => cleanups.forEach(fn => fn());
    });
  };
  const rebuild = () => { if (!has) return; if (ui) ui.revert(); buildUI(); };
  document.addEventListener('pj:mode', rebuild);
  if (has) buildUI();

  /* ---------- Images and videos: fade in when loaded. A missing file leaves the sketch placeholder. ----------
     A video slot shows its poster image first. The video only loads when someone presses play,
     never autoplays, and is silent, so the visible text next to it is its full equivalent. */
  const initMedia = box => {
    const img = $('img', box); if (!img || box.dataset.ready) return; box.dataset.ready = '1';
    const video = $('video', box), btn = $('.gif-btn', box);
    const setLabel = () => { btn.textContent = video.paused ? 'Play animation' : 'Pause animation'; };
    const done = () => {
      box.classList.add('is-loaded');
      // recordings take their shape from the poster, so new videos of any size fit without changes here
      if (video && img.naturalWidth) box.style.aspectRatio = img.naturalWidth + ' / ' + img.naturalHeight; if (video && img.naturalWidth && window.PJMotion && PJMotion.refresh) PJMotion.refresh();
      if (video && btn) {
        btn.hidden = false;
        btn.onclick = () => {
          if (video.paused) { box.classList.add('has-played'); const p = video.play(); if (p && p.catch) p.catch(() => {}); }
          else video.pause();
        };
        video.addEventListener('play', () => { box.classList.add('is-playing'); setLabel(); });
        video.addEventListener('pause', () => { box.classList.remove('is-playing'); setLabel(); });
        video.addEventListener('error', () => { video.remove(); btn.remove(); }, true);
      }
    };
    const fail = () => { box.classList.add('is-missing'); img.remove(); if (btn) btn.remove(); if (video) video.remove(); };
    if (img.complete && img.getAttribute('src')) { img.naturalWidth ? done() : fail(); }
    else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', fail, { once: true }); }
  };
  $$('.media').forEach(initMedia);

  /* ---------- Culinarr: on desktop one phone stays put and shows the flow you're reading about ---------- */
  $$('.evening').forEach(ev => {
    const steps = $$('.ev-step', ev), stack = $('.ev-stack', ev), dots = $$('.ev-dots li', ev);
    if (!stack || !steps.length || !('IntersectionObserver' in window)) return;
    const slides = steps.map(s => { const m = $('.media', s); if (!m) return null; const c = m.cloneNode(true); delete c.dataset.ready; c.classList.remove('is-loaded', 'is-playing', 'has-played'); stack.appendChild(c); initMedia(c); return c; });
    let current = -1;
    const show = i => {
      if (i === current) return; current = i;
      slides.forEach((s, k) => { if (!s) return; s.classList.toggle('is-active', k === i); const v = $('video', s); if (k !== i && v && !v.paused) v.pause(); });
      dots.forEach((d, k) => d.classList.toggle('is-active', k === i));
      steps.forEach((s, k) => s.classList.toggle('is-active', k === i));
    };
    const desk = matchMedia('(min-width: 1024px)');
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) show(+e.target.dataset.step); }), { rootMargin: '-45% 0px -45% 0px' });
    const fit = () => { ev.classList.toggle('has-phone', desk.matches); if (desk.matches) { steps.forEach(s => io.observe(s)); if (current < 0) show(0); } else { io.disconnect(); $$('video', stack).forEach(v => v.pause()); } };
    desk.addEventListener('change', fit); fit();
  });

  /* ---------- DWP: re-order the themes by size or by what they told me (Flip when motion is on) ---------- */
  $$('[data-sort-controls]').forEach(ctrl => {
    const sec = ctrl.closest('section'), list = $('[data-sort-list]', sec), note = $('[data-sort-note]', sec);
    if (!list) return;
    const original = $$(':scope > li', list);
    ctrl.hidden = false;
    if (note) note.textContent = note.dataset.size;
    ctrl.addEventListener('click', e => {
      const btn = e.target.closest('button[data-sort]'); if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
      const mode = btn.dataset.sort;
      $$('button[data-sort]', ctrl).forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const state = has && window.Flip && !flat() ? Flip.getState(original) : null;
      const key = $('.key', list);
      if (mode === 'meaning') list.prepend(key); else original.forEach(li => list.appendChild(li));
      list.dataset.mode = mode;
      if (note) note.textContent = note.dataset[mode];
      if (state) Flip.from(state, { duration: 0.8, ease: 'power2.inOut', onComplete: () => ScrollTrigger.refresh() });
    });
  });

  /* ---------- Dark Patterns: "which did you spot?" Opening the answers marks what the reader ticked ---------- */
  $$('[data-spot]').forEach(box => {
    const reveal = $('.spot-reveal', box), out = $('[data-spot-result]', box);
    if (!reveal) return;
    const answers = $$('.answers li', box);
    reveal.addEventListener('toggle', () => {
      if (!reveal.open) return;
      const boxes = $$('input[name=spot]', box);
      const real = boxes.filter(b => !b.hasAttribute('data-foil') && !b.hasAttribute('data-absent'));
      const hit = real.filter(b => b.checked).length;
      const extra = boxes.filter(b => b.checked && (b.hasAttribute('data-foil') || b.hasAttribute('data-absent')))
        .map(b => b.hasAttribute('data-foil') ? 'the harmless one' : 'one that wasn’t there');
      boxes.forEach((b, k) => answers[k] && answers[k].classList.toggle('is-ticked', b.checked));
      if (out) out.textContent = 'You ticked ' + hit + ' of the ' + real.length + ' dark patterns on these screens' + (extra.length ? ', plus ' + extra.join(' and ') + '.' : '.');
    });
  });

  /* ---------- Fold-out sections: page height changes, so recalculate scroll triggers ---------- */
  $$('details.more').forEach(d => d.addEventListener('toggle', () => { if (window.PJMotion && PJMotion.refresh) PJMotion.refresh(); else if (window.ScrollTrigger) ScrollTrigger.refresh(); }));

  /* ---------- Testimonials: all cards share one grid cell, so heights always match ---------- */
  $$('[data-carousel]').forEach(car => {
    const stage = $('.c-stage', car), cards = $$(':scope > *', stage), n = cards.length;
    const dots = $$('[data-goto]', car), liveText = $('[data-carousel-live]', car);
    if (!n || !has) { car.classList.add('no-carousel'); return; }
    let i = 0;
    const wrap = gsap.utils.wrap(0, n);
    const layout = animate => {
      const mobile = isMobile(), desktop = matchMedia(BP.desktop).matches;
      cards.forEach((c, k) => {
        let rel = k - i; if (rel > n / 2) rel -= n; if (rel < -n / 2) rel += n;
        const on = rel === 0, a = Math.abs(rel);
        c.toggleAttribute('inert', !on); c.setAttribute('aria-hidden', String(!on));
        const vars = mobile
          ? { xPercent: 0, y: a * 12, scale: 1 - a * 0.05, rotation: rel * 2, opacity: a > 1 ? 0 : 1 - a * 0.15 }
          : { xPercent: rel * (desktop ? 64 : 34), y: 0, scale: on ? 1 : 0.86, rotation: 0, opacity: on ? 1 : (a === 1 ? 0.42 : 0) };
        gsap.to(c, { ...vars, zIndex: on ? 3 : 2 - a, duration: animate ? dur(0.6) : 0, ease: 'power3.out', overwrite: true });
      });
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
      if (liveText && animate) liveText.textContent = (car.dataset.item || 'Quote') + ' ' + (i + 1) + ' of ' + n + ', ' + cards[i].dataset.name;
    };
    const go = k => { i = wrap(k); layout(true); };
    $('[data-prev]', car).addEventListener('click', () => go(i - 1));
    $('[data-next]', car).addEventListener('click', () => go(i + 1));
    dots.forEach(d => d.addEventListener('click', () => go(+d.dataset.goto)));
    car.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); } });
    stage.addEventListener('click', e => { const c = cards.find(x => x.contains(e.target)); if (c && c.hasAttribute('inert')) go(cards.indexOf(c)); });
    if (window.Observer) Observer.create({ target: stage, type: 'touch,pointer', tolerance: 40, dragMinimum: 6, onLeft: () => go(i + 1), onRight: () => go(i - 1) });
    Object.values(BP).forEach(q => matchMedia(q).addEventListener('change', () => layout(false)));
    layout(false);
  });

  /* ---------- Case study: prev/next for the tablet decisions row ---------- */
  $$('[data-dec-controls]').forEach(ctrl => {
    const view = $('.decisions-viewport');
    const step = dir => {
      const card = $('.decision', view); if (!card) return;
      view.scrollBy({ left: dir * (card.offsetWidth + 18), behavior: flat() ? 'auto' : 'smooth' });
    };
    $('[data-prev]', ctrl).addEventListener('click', () => step(-1));
    $('[data-next]', ctrl).addEventListener('click', () => step(1));
  });

  /* ---------- Click to expand: an image box marked data-zoom opens full size in a dialog.
     Esc, the close button or a click outside closes it, and focus goes back to the image. ---------- */
  {
    const boxes = $$('.media[data-zoom]');
    if (boxes.length && window.HTMLDialogElement) {
      const dlg = document.createElement('dialog');
      dlg.className = 'zoom-dlg';
      dlg.setAttribute('aria-labelledby', 'zoom-title');
      dlg.innerHTML = '<div class="zoom-top"><p class="zoom-title" id="zoom-title"></p>' +
        '<span class="zoom-acts"><a class="zoom-full" target="_blank" rel="noopener">Full size <span aria-hidden="true">↗</span><span class="sr"> (opens in new tab)</span></a>' +
        '<button type="button" class="zoom-x" autofocus>Close <span aria-hidden="true">✕</span></button></span></div>' +
        '<div class="zoom-body"><img alt=""></div>';
      document.body.append(dlg);
      const big = $('img', dlg), title = $('.zoom-title', dlg), full = $('.zoom-full', dlg);
      let opener = null;
      boxes.forEach(box => {
        const img = $('img', box); if (!img) return;
        const fig = box.closest('figure'), name = fig && $('figcaption b', fig);
        const label = name ? name.textContent.trim() : (box.dataset.zoom || 'Image');
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'zoom-btn';
        btn.setAttribute('aria-label', 'Expand: ' + label);
        const chip = document.createElement('span');
        chip.className = 'zoom-chip'; chip.setAttribute('aria-hidden', 'true'); chip.textContent = '⤢ Expand';
        btn.append(chip); box.append(btn);
        btn.addEventListener('click', () => {
          big.src = full.href = img.currentSrc || img.src; big.alt = img.alt; title.textContent = label;
          opener = btn; dlg.showModal(); dlg.scrollTop = 0;
        });
      });
      $('.zoom-x', dlg).addEventListener('click', () => dlg.close());
      dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
      dlg.addEventListener('close', () => { big.removeAttribute('src'); if (opener) opener.focus({ preventScroll: true }); });
    }
  }

  /* ---------- Footer: Preston clock and back to top (from the original site) ---------- */
  {
    const clocks = $$('[data-clock]');
    const fmt = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Europe/London' });
    const hr = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Europe/London' });
    const tick = () => {
      const now = new Date();
      let t; try { t = fmt.format(now); } catch (e) { t = now.toLocaleTimeString(); }
      const h = +hr.format(now) % 24;
      const mood = h < 6 ? 'probably asleep' : h < 9 ? 'morning coffee' : h < 12 ? 'probably designing' : h < 14 ? 'lunch break' : h < 18 ? 'probably designing' : h < 22 ? 'winding down' : 'probably asleep';
      clocks.forEach(c => { c.textContent = t.toLowerCase() + ' in Preston · ' + mood; });
    };
    tick(); setInterval(tick, 30000);
    $$('[data-to-top]').forEach(a => a.addEventListener('click', e => {
      e.preventDefault();
      if (has && window.ScrollToPlugin) gsap.to(window, { scrollTo: 0, duration: dur(0.9), ease: 'power3.inOut' });
      else window.scrollTo({ top: 0, behavior: flat() ? 'auto' : 'smooth' });
      const main = $('#main'); if (main) main.focus({ preventScroll: true });
    }));
  }
}
