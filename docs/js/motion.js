/* Shared motion layer (js/motion.js). Load after GSAP and its plugins.
   Everything is opt-in through data attributes, so each style only differs in CSS and markup.
   Content is fully visible without JS. Motion is skipped under prefers-reduced-motion and the
   accessibility panel's "Calm layout" (html[data-a11y-calm]).
   window.PJMotion.start() / .stop() let the page switch motion on and off live. */
{
  const plugins = [window.ScrollTrigger, window.SplitText, window.DrawSVGPlugin, window.Draggable,
                   window.InertiaPlugin, window.Flip, window.ScrollToPlugin, window.Observer].filter(Boolean);
  if (!window.gsap) { document.documentElement.classList.add('no-gsap'); }
  else {
    gsap.registerPlugin(...plugins);
    // Mobile address bars resize the viewport as you scroll; don't recalculate every trigger for that.
    ScrollTrigger.config({ ignoreMobileResize: true });
    const root = document.documentElement;
    // One debounced refresh for anything that changes layout (fold-outs, filters, media loading).
    const refreshCall = gsap.delayedCall(0.12, () => ScrollTrigger.refresh()).pause();
    const queueRefresh = () => refreshCall.restart(true);
    // Fixed header height + breathing room, so anchors never land under the nav.
    const navOffset = () => ((document.querySelector('.site-header') || {}).offsetHeight || 62) + 30;
    const $ = (s, r = document) => gsap.utils.toArray(s, r);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const flat = () => reduce.matches || root.hasAttribute('data-a11y-calm');
    // A page can ask for quieter motion with data-calm (DWP): slower, smaller moves, no overshoot.
    const calm = !!document.querySelector('[data-calm]');
    let mm = null, builds = 0;
    // On the first build at the top of the page every entrance plays. When motion is switched back
    // on mid-page, only things still below the fold get an entrance, so nothing above stays hidden.
    let fresh = () => true;

    /* ---------- Always on (work with or without motion) ---------- */

    // Smooth in-page anchors with ScrollToPlugin; instant when motion is off.
    document.addEventListener('click', e => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      // Nav links: mark the destination straight away and hold the section tracker still until the
      // scroll lands, so the highlight doesn't flicker through the sections in between.
      const nav = a.closest('.site-nav');
      if (nav) {
        nav.querySelectorAll('a').forEach(x => { if (x === a) x.setAttribute('aria-current', 'location'); else x.removeAttribute('aria-current'); });
        root.setAttribute('data-scrolling', '');
      }
      const done = () => root.removeAttribute('data-scrolling');
      gsap.to(window, { duration: flat() ? 0 : 0.9, ease: 'power3.inOut', overwrite: true,
        scrollTo: { y: t, offsetY: navOffset(), autoKill: true }, onComplete: done, onInterrupt: done });
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
      if (history.replaceState) history.replaceState(null, '', id);
    });

    // Copy-email buttons (mailto fails in some viewers, so the address is also shown as text).
    $('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const status = b.parentElement.querySelector('[data-copy-status]');
      try { await navigator.clipboard.writeText(b.dataset.copy); if (status) status.textContent = 'Copied to clipboard'; }
      catch (err) { if (status) status.textContent = 'Copy blocked here. The address is ' + b.dataset.copy; }
      if (!flat()) gsap.fromTo(b, { scale: 0.96 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
    }));

    // Filter chips. Leaving cards fade out, the rest slide to their new places with Flip, and the
    // list's height eases between the two layouts so nothing below jumps or gets covered.
    // A click during a change finishes the previous one first, so every click lands.
    let filterAnim = null;
    const desktopGrid = () => window.matchMedia('(min-width: 600px)').matches;
    const filterTo = (group, f) => {
      const list = document.querySelector(group.dataset.filterGroup);
      const live = document.querySelector(group.dataset.filterLive);
      if (!list) return;
      if (filterAnim) { const prev = filterAnim; filterAnim = null; prev.progress(1); prev.kill(); }
      $('button[data-filter]', group).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === f)));
      const items = Array.from(list.children);
      const match = it => f === 'all' || (it.dataset.tags || '').split(' ').includes(f);
      // Cards may still be waiting for their scroll entrance; show them now and drop those triggers.
      ScrollTrigger.getAll().forEach(st => { if (items.includes(st.trigger)) st.kill(); });
      gsap.set(items, { opacity: 1, y: 0, clearProps: 'transform' });
      const leaving = items.filter(it => !it.hidden && !match(it));
      const entering = items.filter(it => it.hidden && match(it));
      const apply = () => {
        let shown = 0;
        items.forEach(it => { it.hidden = !match(it); if (!it.hidden) shown++; });
        list.dataset.filtered = f; list.dataset.count = String(shown);
        if (live) live.textContent = shown + (shown === 1 ? ' project' : ' projects') + ' shown';
      };
      if (flat() || !window.Flip || !desktopGrid()) {
        apply();
        if (!flat() && entering.length) gsap.fromTo(entering, { opacity: 0 }, { opacity: 1, duration: 0.3 });
        queueRefresh();
        return;
      }
      const tl = filterAnim = gsap.timeline({ onComplete: () => { filterAnim = null; queueRefresh(); } });
      if (leaving.length) tl.to(leaving, { opacity: 0, y: -8, duration: 0.15, ease: 'power1.in' });
      tl.add(() => {
        const staying = items.filter(it => !it.hidden && match(it));
        const h0 = list.offsetHeight;
        const state = Flip.getState(staying);
        apply();
        gsap.set(leaving, { opacity: 1, y: 0 });
        const h1 = list.offsetHeight;
        const sub = gsap.timeline();
        sub.add(Flip.from(state, { duration: 0.5, ease: 'power3.inOut', scale: false, simple: true }), 0);
        if (h0 !== h1) sub.fromTo(list, { height: h0 }, { height: h1, duration: 0.5, ease: 'power3.inOut', clearProps: 'height' }, 0);
        if (entering.length) sub.fromTo(entering, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.05, ease: 'power2.out' }, 0);
        tl.add(sub);
      });
    };
    $('[data-filter-group]').forEach(group => {
      group.addEventListener('click', e => { const btn = e.target.closest('button[data-filter]'); if (btn) filterTo(group, btn.dataset.filter); });
    });
    // Links elsewhere on the page can drive a filter: <a href="#work" data-filter-link="research">
    document.addEventListener('click', e => {
      const a = e.target.closest('[data-filter-link]');
      if (!a) return;
      const group = document.querySelector('[data-filter-group]');
      if (group) setTimeout(() => filterTo(group, a.dataset.filterLink), flat() ? 0 : 500);
    });

    /* ---------- Motion ---------- */
    function build() {
      mm = gsap.matchMedia();
      const first = builds++ === 0 && window.scrollY < 40;
      fresh = el => first || el.getBoundingClientRect().top > window.innerHeight * 0.95;
      const $f = s => $(s).filter(el => fresh(el));

      mm.add('(prefers-reduced-motion: no-preference)', () => {
        const cleanups = [];
        // Reading progress bar.
        $('[data-progress]').forEach(bar => gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } }));

        // Headline line reveal (masked), or chars for a punchier hero.
        $f('[data-split]').forEach(el => {
          const chars = el.dataset.split === 'chars' && !calm;
          SplitText.create(el, {
            type: chars ? 'words,chars' : 'lines', mask: chars ? undefined : 'lines', autoSplit: true,
            onSplit(self) {
              const targets = chars ? self.chars : self.lines;
              const fromVars = chars ? { yPercent: 70, opacity: 0, rotation: 6 } : { yPercent: 105 };
              const vars = { ...fromVars, duration: chars ? 0.6 : calm ? 1.1 : 0.9, ease: chars ? 'back.out(2)' : calm ? 'power2.out' : 'power4.out',
                stagger: chars ? 0.025 : calm ? 0.12 : 0.09, delay: parseFloat(el.dataset.delay || 0) };
              if (!el.hasAttribute('data-now')) vars.scrollTrigger = { trigger: el, start: 'top 88%', once: true };
              return gsap.from(targets, vars);
            }
          });
        });

        // Words light up as you scroll past a statement.
        $f('[data-scrub-words]').forEach(el => {
          SplitText.create(el, { type: 'words', autoSplit: true, onSplit(self) {
            return gsap.fromTo(self.words, { opacity: 0.35 }, { opacity: 1, stagger: 0.1, ease: 'none',
              scrollTrigger: { trigger: el, start: 'top 82%', end: 'bottom 50%', scrub: true } });
          } });
        });

        // Staggered reveals, batched so items entering together cascade.
        const reveals = $f('[data-reveal]');
        if (reveals.length) gsap.set(reveals, { opacity: 0, y: calm ? 14 : 28 });
        if (reveals.length) ScrollTrigger.batch(reveals, { start: 'top 90%', once: true,
          onEnter: batch => gsap.to(batch, { opacity: 1, y: 0, duration: calm ? 1 : 0.7, ease: calm ? 'power2.out' : 'power3.out', stagger: calm ? 0.12 : 0.09, overwrite: true }) });

        // Highlighter swipe behind text.
        $f('[data-hl]').forEach(el => gsap.fromTo(el, { backgroundSize: '0% 42%' }, { backgroundSize: '100% 42%',
          duration: 0.9, ease: 'power2.inOut', delay: parseFloat(el.dataset.delay || 0.1),
          scrollTrigger: el.hasAttribute('data-now') ? undefined : { trigger: el, start: 'top 86%', once: true } }));

        // Hand-drawn SVG strokes (arrows, circles, underlines, ticks).
        $f('svg[data-draw]').forEach(svg => {
          const paths = $('path, line, polyline, ellipse, circle, rect', svg);
          gsap.from(paths, { drawSVG: 0, duration: parseFloat(svg.dataset.dur || 0.9), ease: 'power1.inOut',
            stagger: 0.22, delay: parseFloat(svg.dataset.delay || 0),
            scrollTrigger: svg.hasAttribute('data-now') ? undefined : { trigger: svg, start: 'top 88%', once: true } });
        });

        // Numbers count up to the value already written in the HTML.
        $f('[data-count]').forEach(el => {
          const end = parseFloat(el.dataset.count), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '';
          const dec = (el.dataset.count.split('.')[1] || '').length, o = { v: 0 };
          const fmt = v => pre + v.toLocaleString('en-GB', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
          gsap.to(o, { v: end, duration: 1.4, ease: 'power2.out',
            scrollTrigger: { trigger: el, start: 'top 90%', once: true },
            onUpdate: () => { el.textContent = fmt(o.v); }, onComplete: () => { el.textContent = fmt(end); } });
          cleanups.push(() => { el.textContent = fmt(end); });
        });

        // Data bars fill once when they come into view (data shouldn't un-fill on scroll back).
        $f('[data-fill]').forEach(el => gsap.from(el, { scaleX: 0, transformOrigin: 'left center', duration: 1, ease: 'power2.out',
          scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));

        // Bars grow (scaleX) and columns rise (scaleY).
        $('[data-bar]').forEach(el => gsap.from(el, { scaleX: 0, transformOrigin: 'left center', ease: 'none',
          scrollTrigger: { trigger: el, start: 'top 92%', end: 'top 60%', scrub: 0.6 } }));
        $f('[data-rise]').forEach((el, i) => gsap.from(el, { scaleY: 0.08, transformOrigin: 'bottom center', ease: 'power2.out',
          duration: 0.9, delay: i * 0.08, scrollTrigger: { trigger: el.parentElement, start: 'top 80%', once: true } }));

        // "Print": a stepped clip reveal, then any flagged lines light up in turn.
        $f('[data-print]').forEach(el => {
          const tl = gsap.timeline({ scrollTrigger: el.hasAttribute('data-now') ? undefined : { trigger: el, start: 'top 85%', once: true }, delay: 0.2 });
          tl.from(el, { clipPath: 'inset(0 0 100% 0)', duration: 1.2, ease: 'steps(14)', clearProps: 'clipPath' });
          // Read each flag's real colour first: inline var() values can't be tweened directly.
          $('[data-flag]', el).forEach((f, i) => {
            const end = getComputedStyle(f).backgroundColor;
            tl.fromTo(f, { backgroundColor: 'rgba(255,255,255,0)' }, { backgroundColor: end, duration: 0.35 }, i ? '>-0.05' : '-=0.2');
          });
        });

        // Dashed connectors grow along their length.
        $f('[data-grow]').forEach(el => gsap.from(el, { scaleY: 0, transformOrigin: 'top center', duration: 0.9, ease: 'power2.out',
          delay: parseFloat(el.dataset.delay || 0), scrollTrigger: el.hasAttribute('data-now') ? undefined : { trigger: el, start: 'top 88%', once: true } }));

        // Rubber stamps thump down (on a calm page they just fade in).
        $f('[data-stamp]').forEach(el => gsap.from(el, calm ? { opacity: 0, duration: 0.9, ease: 'power1.out', scrollTrigger: { trigger: el, start: 'top 85%', once: true } }
          : { scale: 1.15, y: -18, opacity: 0, duration: 0.45, ease: 'back.out(2.2)', scrollTrigger: { trigger: el, start: 'top 85%', once: true } }));

        // Timeline: the ink line draws down with the scroll, and each moment lights up as the line reaches it.
        // With motion off the line is simply drawn in full.
        $('[data-timeline]').forEach(wrap => {
          const line = wrap.querySelector('.tl-line'); if (!line) return;
          wrap.classList.add('tl-live');
          gsap.fromTo(line, { scaleY: 0 }, { scaleY: 1, ease: 'none',
            scrollTrigger: { trigger: wrap, start: 'top 62%', end: 'bottom 62%', scrub: 0.5 } });
          $('.tl-step', wrap).forEach(step => ScrollTrigger.create({ trigger: step, start: 'top 62%', toggleClass: 'is-on' }));
          cleanups.push(() => { wrap.classList.remove('tl-live'); $('.tl-step', wrap).forEach(s => s.classList.remove('is-on')); });
        });

        // Marquee (hazard tape, tickers).
        $('[data-marquee]').forEach(el => {
          const inner = el.firstElementChild; if (!inner) return;
          const clones = Array.from(inner.children).map(ch => { const c = ch.cloneNode(true); c.setAttribute('aria-hidden', 'true'); inner.appendChild(c); return c; });
          gsap.to(inner, { xPercent: -50, ease: 'none', repeat: -1, duration: parseFloat(el.dataset.marquee || 24) });
          cleanups.push(() => clones.forEach(c => c.remove()));
        });

        // Gentle parallax on decorative items.
        $('[data-parallax]').forEach(el => gsap.to(el, { yPercent: parseFloat(el.dataset.parallax), ease: 'none',
          scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }));
        return () => cleanups.forEach(fn => fn());
      });

      // Pinned sideways scroll for wide screens only; falls back to a plain stacked grid.
      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => {
        $('[data-hscroll]').forEach(sec => {
          const track = sec.querySelector('[data-track]');
          const view = sec.querySelector('[data-viewport]');
          if (!track || !view) return;
          sec.classList.add('is-h');
          const dist = () => Math.max(0, track.scrollWidth - view.clientWidth);
          const tween = gsap.to(track, { x: () => -dist(), ease: 'none',
            scrollTrigger: { trigger: sec, start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true } });
          $('[data-track] > *', sec).forEach(card => gsap.from(card.querySelector('[data-pop]') || card, { y: 40, opacity: 0.2,
            scrollTrigger: { containerAnimation: tween, trigger: card, start: 'left 85%', end: 'left 45%', scrub: true } }));
        });
        return () => $('[data-hscroll]').forEach(sec => sec.classList.remove('is-h'));
      });

      // Autodesk: the funnel narrows stage by stage as you scroll, and the two analysis boxes slide
      // together until the link between them appears. With motion off both are shown finished.
      mm.add('(prefers-reduced-motion: no-preference)', () => {
        $('[data-funnel]').forEach(f => {
          const rows = $('li', f);
          const tl = gsap.timeline({ scrollTrigger: { trigger: f, start: 'top 80%', end: 'bottom 55%', scrub: 0.6 } });
          rows.forEach((li, k) => { if (k) tl.fromTo(li, { width: '100%', opacity: 0.25 }, { width: li.style.getPropertyValue('--w'), opacity: 1, ease: 'power1.inOut', duration: 1 }, (k - 1) * 0.7); });
        });
        $('[data-join]').forEach(j => {
          const [a, mid, b] = j.children, line = mid.querySelector('.j-line'), tag = mid.querySelector('.j-tag');
          const narrow = window.matchMedia('(max-width: 599.98px)').matches;
          const tl = gsap.timeline({ scrollTrigger: { trigger: j, start: 'top 85%', end: 'center 50%', scrub: 0.6 } });
          tl.from(a, narrow ? { y: -40 } : { xPercent: -28, ease: 'power2.out', duration: 1 }, 0)
            .from(b, narrow ? { y: 40 } : { xPercent: 28, ease: 'power2.out', duration: 1 }, 0)
            .from(line, narrow ? { scaleY: 0 } : { scaleX: 0, duration: 0.6 }, 0.7)
            .from(tag, { opacity: 0, scale: 0.9, duration: 0.3 }, 1.1);
        });
      });

      // Dark Patterns checkout, redrawn from the real Deliveroo screens. One sticky phone follows the four
      // steps: the first price (£5.10), the choices (£5.70), the basket total (£8.69), then a scroll down to
      // the fees. Elsewhere each step shows its own still screen.
      mm.add('(prefers-reduced-motion: no-preference) and (min-width: 1024px)', () => {
        const co = document.querySelector('[data-checkout]'); if (!co) return;
        const m = k => co.querySelector('[data-mk="' + k + '"]');
        const steps = $('.co-step', co), add = m('add'), req = m('req');
        const dot = k => m(k).querySelector('.mk-radio');
        co.classList.add('is-live');
        const o = { v: 5.10 };
        const money = () => { add.textContent = '£' + o.v.toFixed(2); };
        const scroll = m('scroll'), inner = () => Math.max(0, scroll.scrollHeight - scroll.clientHeight);
        gsap.set(m('up'), { opacity: 0, scale: 1.3 });
        const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: co.querySelector('.co-steps'), start: 'top 52%', end: 'bottom 72%', scrub: 0.6, invalidateOnRefresh: true } });
        tl.call(() => { const f = tl.scrollTrigger.direction > 0; dot('tall').classList.toggle('on', !f); dot('grande').classList.toggle('on', f); }, null, 1)
          .to(o, { v: 5.50, duration: 0.4, onUpdate: money }, 1)
          .call(() => { const f = tl.scrollTrigger.direction > 0; dot('sig').classList.toggle('on', f); req.textContent = f ? 'Required' : '! Required'; }, null, 1.6)
          .to(o, { v: 5.70, duration: 0.3, onUpdate: money }, 1.6)
          .to(m('item'), { xPercent: -100, duration: 0.6, ease: 'power2.inOut' }, 2.4)
          .to(m('basket'), { xPercent: -100, duration: 0.6, ease: 'power2.inOut' }, 2.4)
          .to(m('total'), { backgroundColor: '#FFE45C', duration: 0.3 }, 3.1)
          .to(scroll.children, { y: () => -inner() - 8, duration: 0.9, ease: 'power1.inOut' }, 3.9)
          .to(m('fees'), { backgroundColor: '#FFE45C', duration: 0.3 }, 4.4)
          .to(m('up'), { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, 4.5)
          .to({}, { duration: 0.5 });
        steps.forEach(st => ScrollTrigger.create({ trigger: st, start: 'top 52%', end: 'bottom 52%', toggleClass: 'is-active' }));
        return () => { co.classList.remove('is-live'); o.v = 5.10; money(); req.textContent = '! Required';
          dot('tall').classList.add('on'); dot('grande').classList.remove('on'); dot('sig').classList.remove('on'); steps.forEach(st => st.classList.remove('is-active')); };
      });

      // Draggable stickers and notes: mouse users only, so touch scrolling is never hijacked.
      mm.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
        const drags = $('[data-drag]').map(el => Draggable.create(el, {
          type: 'x,y', inertia: !!window.InertiaPlugin, edgeResistance: 0.8,
          bounds: el.dataset.bounds ? el.closest(el.dataset.bounds) : el.closest('section'),
          onPress() { gsap.to(this.target, { scale: 1.05, duration: 0.2 }); this.target.classList.add('is-dragging'); },
          onRelease() { gsap.to(this.target, { scale: 1, duration: 0.3 }); this.target.classList.remove('is-dragging'); }
        })[0]);
        root.classList.add('can-drag');
        return () => { drags.forEach(d => d && d.kill()); root.classList.remove('can-drag'); gsap.set('[data-drag]', { clearProps: 'transform' }); };
      });

      // Refresh in page order (top to bottom), so pinned sections push the triggers below them correctly.
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }

    const PJMotion = {
      get on() { return !!mm; },
      start() { if (mm || flat()) return; build(); document.dispatchEvent(new CustomEvent('pj:motion', { detail: { on: true } })); },
      stop() { if (!mm) return; mm.revert(); mm = null; ScrollTrigger.refresh(); document.dispatchEvent(new CustomEvent('pj:motion', { detail: { on: false } })); },
      flat,
      refresh: queueRefresh
    };
    window.PJMotion = PJMotion;
    PJMotion.start();
    reduce.addEventListener('change', () => { flat() ? PJMotion.stop() : PJMotion.start(); });
    // After images and fonts settle: one refresh, then, if the page was opened at #section (for
    // example "work" from a case study), land there with the header offset and pins accounted for.
    const settle = () => {
      ScrollTrigger.refresh();
      const t = location.hash.length > 1 && document.querySelector(location.hash);
      if (t && window.ScrollToPlugin) gsap.set(window, { scrollTo: { y: t, offsetY: navOffset() } });
    };
    window.addEventListener('load', () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(settle));
  }
}
