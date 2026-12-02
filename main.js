(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Loader ---------- */
  // first visit: load every image during the loader so nothing pops in later
  const firstVisit = !sessionStorage.getItem('lc-seen') && !new URLSearchParams(location.search).has('skip');
  if (firstVisit) $$('img').forEach(i => { i.loading = 'eager'; });
  const imgs = firstVisit ? $$('img') : $$('img').filter(i => i.loading !== 'lazy');
  let loaded = 0, shown = 0;
  const target = () => imgs.length ? loaded / imgs.length : 1;
  imgs.forEach(i => (i.complete ? loaded++ : (i.onload = i.onerror = () => loaded++)));
  const count = $('#count'), bar = $('#bar');
  const tickLoader = () => {
    shown = Math.min(target(), shown + Math.max(0.004, (target() - shown) * 0.08));
    count.textContent = String(Math.round(shown * 100)).padStart(3, '0');
    bar.style.width = shown * 100 + '%';
    if (shown < 1) requestAnimationFrame(tickLoader);
    else setTimeout(() => { $('#loader').classList.add('done'); document.body.classList.add('ready'); }, 250);
  };
  const qs = new URLSearchParams(location.search);
  if (sessionStorage.getItem('lc-seen')) { shown = 1; $('#loader').style.display = 'none'; }
  try { sessionStorage.setItem('lc-seen', '1'); } catch (e) {}
  if (qs.has('skip')) { shown = 1; $('#loader').style.display = 'none'; }
  tickLoader();
  setTimeout(() => { loaded = imgs.length; }, 12000); // safety on slow connections

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
    $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const t = $(a.getAttribute('href')); if (!t) return;
      e.preventDefault(); lenis.scrollTo(t, { duration: 1.6 });
    }));
  }

  /* ---------- Cursor ---------- */
  const cur = $('#cursor'), curL = $('#cursorLabel');
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 }, cpos = { ...mouse };
  addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
  $$('[data-cursor]').forEach(el => {
    el.addEventListener('mouseenter', () => { cur.classList.add('big'); curL.textContent = el.dataset.cursor; });
    el.addEventListener('mouseleave', () => cur.classList.remove('big'));
  });

  /* ---------- Background canvas : digital particle field ---------- */
  const cv = $('#bg'), ctx = cv.getContext('2d');
  let W, H, pts = [];
  const resize = () => {
    const d = Math.min(devicePixelRatio, 2);
    W = cv.width = innerWidth * d; H = cv.height = innerHeight * d;
    pts = Array.from({ length: Math.round((innerWidth * innerHeight) / 9000) }, () => ({
      x: Math.random() * W, y: Math.random() * H, z: Math.random(), s: Math.random() * 1.4 + .3
    }));
  };
  resize(); addEventListener('resize', resize);
  let scrollY = 0, lastScroll = 0;
  const drawBg = t => {
    ctx.clearRect(0, 0, W, H);
    const vel = (scrollY - lastScroll); lastScroll = scrollY;
    for (const p of pts) {
      p.y -= (0.15 + p.z * 0.5) + vel * p.z * 0.6;
      if (p.y < 0) p.y += H; if (p.y > H) p.y -= H;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.001 + p.x));
      ctx.fillStyle = p.z > .85 ? `rgba(228,138,155,${0.45 * tw})` : `rgba(29,29,31,${0.18 * p.z * tw})`;
      ctx.fillRect(p.x, p.y, p.s * 2, p.s * 2);
    }
  };

  /* ---------- Hero : 3D tilt + drag spin ---------- */
  const stage = $('#stage'), vid = $('#stageVideo');
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  if (stage) stage.addEventListener('mousemove', e => {
    const r = stage.getBoundingClientRect();
    tilt.tx = ((e.clientX - r.left) / r.width - .5) * 2;
    tilt.ty = ((e.clientY - r.top) / r.height - .5) * 2;
  });
  if (stage) stage.addEventListener('mouseleave', () => { tilt.tx = tilt.ty = 0; });
  const depthEls = stage ? $$('[data-depth]', stage) : [], copy = $('.hero__copy');

  /* clock */

  /* ---------- Word reveal ---------- */
  $$('.reveal-words').forEach(el => {
    const walk = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(w => {
            if (!w.trim()) { frag.append(w); return; }
            const s = document.createElement('span'); s.className = 'w'; s.textContent = w; frag.append(s);
          });
          n.replaceWith(frag);
        } else walk(n);
      });
    };
    walk(el);
  });
  const words = $$('.reveal-words').map(el => ({ el, ws: $$('.w', el) }));

  const setSnd = (btn, muted) => { btn.classList.toggle('is-on', !muted); btn.setAttribute('aria-label', muted ? 'Sound off' : 'Sound on'); const t = btn.querySelector('.snd-txt'); if (t) t.textContent = muted ? 'Sound off' : 'Sound on'; };

  /* ---------- Mobile menu ---------- */
  const burger = $('.topbar__burger'), topbar = $('.topbar');
  if (burger) {
    const setMenu = open => { topbar.classList.toggle('menu-open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
    burger.addEventListener('click', () => setMenu(!topbar.classList.contains('menu-open')));
    $$('.topbar__nav a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  }

  /* ---------- Index hover preview ---------- */
  const prev = $('#indexPreview'), prevImg = prev && $('img', prev);
  const ppos = { x: 0, y: 0 };
  $$('#indexList a').forEach(a => {
    a.addEventListener('mouseenter', () => { if (!a.dataset.img) return; prevImg.src = a.dataset.img; prevImg.style.objectPosition = a.dataset.pos || ''; prev.classList.add('on'); });
    a.addEventListener('mouseleave', () => prev.classList.remove('on'));
  });

  /* ---------- Reveal on view ---------- */
  $$('.project__intro, .cols, .duo, .trio, .stats, .transform, .links, .manifesto .label, .index__head, .manifesto .big, .devices, .facts, .film, .mc-grid img, .lola-hd, .about-grid, .page-head').forEach(el => el.classList.add('rv'));
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.15 });
  $$('.rv').forEach(el => io.observe(el));





  /* ---------- After Lolacrex: scroll-scrubbed motion (Apple style) ---------- */
  (function () {
    const secs = ['#lab', '#yuh', '#pixel', '#glass', '#elios', '#shoots'];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const desk = innerWidth >= 800 && !reduce;
    const items = [];
    const add = (el, kind, extra) => { if (el) items.push({ el, kind, cur: 0, ...extra }); };
    secs.forEach(sel => {
      const sec = $(sel); if (!sec) return;
      $$('.title, .shoots__title', sec).forEach(el => add(el, 'title'));
      $$('.lead, .shoots__lead, .links, .label, .rs > *, .rs__ideas li', sec).filter(el => !el.classList.contains('rs__main')).forEach(el => add(el, 'text'));
      $$('.trio', sec).forEach(g => $$('img', g).forEach((im, i, all) => add(im, 'img', { dir: i - (all.length - 1) / 2, k: [0.05, 0.1, 0.05][i % 3] })));
    });
    if (!desk) { /* simple reveal on touch / reduced motion */
      items.forEach(it => it.el.classList.add(it.kind === 'img' ? 'a-img' : 'a-in'));
      const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); o.unobserve(e.target); } }), { threshold: .15 });
      items.forEach(it => o.observe(it.el));
      return;
    }
    const ease = t => 1 - Math.pow(1 - t, 3);
    let raf = 0;
    const frame = () => {
      raf = 0; const vh = innerHeight; let busy = false;
      items.forEach(it => {
        const r = it.el.getBoundingClientRect();
        if (r.top > vh * 1.2 && it.cur < 0.001) return;
        if (r.bottom < -vh * 0.5 && it.cur > 0.999) return;
        const from = it.kind === 'img' ? 1.0 : 0.96, to = it.kind === 'img' ? 0.5 : 0.72;
        const raw = Math.min(1, Math.max(0, (from * vh - r.top) / ((from - to) * vh)));
        it.cur += (raw - it.cur) * 0.14; if (Math.abs(raw - it.cur) > 0.002) busy = true; else it.cur = raw;
        const p = ease(it.cur), q = 1 - p;
        const st = it.el.style;
        let py = 0;
        if (it.kind === 'img') { py = ((r.top + r.height / 2) - vh / 2) * -it.k;
          st.scale = (0.86 + 0.14 * p).toFixed(4);
          st.translate = ((it.dir || 0) * 70 * q).toFixed(1) + 'px ' + (60 * q + py).toFixed(1) + 'px';
          st.opacity = Math.min(1, p * 1.6).toFixed(3);
          st.filter = q > 0.02 ? 'blur(' + (q * 10).toFixed(1) + 'px)' : 'none';
        } else if (it.kind === 'title') {
          st.scale = (1.06 - 0.06 * p).toFixed(4); st.translate = '0 ' + (50 * q).toFixed(1) + 'px';
          st.opacity = Math.min(1, p * 1.5).toFixed(3); st.filter = q > 0.02 ? 'blur(' + (q * 12).toFixed(1) + 'px)' : 'none';
        } else {
          st.translate = '0 ' + (34 * q).toFixed(1) + 'px'; st.opacity = p.toFixed(3);
        }
      });
      if (busy) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); kick();
  })();


  /* ---------- Shoots bento: staggered reveal + inner parallax ---------- */
  (function () {
    const tiles = $$('.bento__tile'); if (!tiles.length) return;
    tiles.forEach((t, i) => t.style.setProperty('--bd', i * 90 + 'ms'));
    const bio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); bio.unobserve(e.target); } }), { threshold: .12 });
    tiles.forEach(t => bio.observe(t));
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tk = false;
    const upd = () => { tk = false; const vh = innerHeight;
      tiles.forEach(t => { const r = t.getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return;
        const m = t.querySelector('img,video'); if (!m) return;
        m.style.setProperty('--iy', (((r.top + r.height / 2) - vh / 2) * -0.04).toFixed(1) + 'px'); }); };
    addEventListener('scroll', () => { if (!tk) { tk = true; requestAnimationFrame(upd); } }, { passive: true }); upd();
  })();



  /* ---------- Creative research: pinned, scroll-scrubbed words (Apple style) ---------- */
  (function () {
    const main = $('.rs__main'); if (!main) return;
    const pin = $('.rs__pin', main), em = $('.rs__intent em', main);
    const targets = $$('.rs__intent, .rs__prob', main);
    targets.forEach(el => { const walk = node => [...node.childNodes].forEach(n => {
      if (n.nodeType === 3) { const f = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(w => { if (!w.trim()) { f.append(w); return; } const s = document.createElement('span'); s.className = 'rw'; s.textContent = w; f.append(s); });
        n.replaceWith(f); } else walk(n); }); walk(el); });
    const ws = $$('.rw', main), n = ws.length;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ws.forEach(w => w.style.opacity = 1); main.classList.add('hl'); return; }
    let cur = 0, raf = 0;
    const frame = () => {
      raf = 0; const vh = innerHeight, r = main.getBoundingClientRect(), ph = pin.getBoundingClientRect().height;
      const raw = Math.min(1, Math.max(0, (0.8 * vh - r.top) / Math.max(1, r.height - ph + 0.5 * vh)));
      cur += (raw - cur) * 0.16; const busy = Math.abs(raw - cur) > 0.0015; if (!busy) cur = raw;
      ws.forEach((w, i) => { const wp = Math.min(0.14, Math.max(0, cur * 1.14 - i / n)) / 0.14; w.style.opacity = (0.16 + 0.84 * wp).toFixed(3); });
      main.classList.toggle('hl', cur > 0.45);
      if (busy) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); kick();
  })();


  /* ---------- Yuh pinned showcase + Shoots horizontal gallery ---------- */
  (function () {
    const ok = innerWidth > 800 && !matchMedia('(prefers-reduced-motion: reduce)').matches; if (!ok) return;
    const show = $('#yuhShow'), figs = show ? $$('.yuh-fig', show) : [], caps = show ? $$('.yuh-cap', show) : [], bars = show ? $$('.yuh-bars i', show) : [];
    const rail = $('#shootsRail'), track = rail && $('.bento', rail);
    let raf = 0, yc = 0, sc = 0;
    const clamp01 = v => Math.min(1, Math.max(0, v));
    const frame = () => {
      raf = 0; const vh = innerHeight; let busy = false;
      if (show) {
        const r = show.getBoundingClientRect(), st = $('.yuh-sticky', show), pt = parseFloat(getComputedStyle(st).top) || 0, sh = st.getBoundingClientRect().height, raw = clamp01((pt - r.top) / Math.max(1, r.height - sh));
        yc += (raw - yc) * 0.14; if (Math.abs(raw - yc) > 0.0015) busy = true; else yc = raw;
        const N = figs.length, pos = yc * (N - 0.0001);
        figs.forEach((f, i) => {
          const e = i === 0 ? 1 : clamp01((pos - i + 0.5) / 0.5), c = i === N - 1 ? 0 : clamp01((pos - (i + 1) + 0.5) / 0.5);
          const ee = 1 - Math.pow(1 - e, 3);
          f.style.transform = 'translateY(' + ((1 - ee) * 78).toFixed(2) + '%) scale(' + (1 - 0.06 * c).toFixed(4) + ')';
          f.style.filter = c > 0.01 ? 'brightness(' + (1 - 0.4 * c).toFixed(3) + ')' : 'none';
          f.style.zIndex = i + 1; const op = ((i === 0 ? 1 : Math.min(1, e * 2)) * (1 - c)); f.style.opacity = op.toFixed(3); f.style.pointerEvents = op < 0.85 ? 'none' : 'auto';
        });
        const idx = Math.min(N - 1, Math.floor(pos + 0.12));
        caps.forEach((c, i) => c.classList.toggle('on', i === idx));
        bars.forEach((b, i) => b.style.setProperty('--f', clamp01(pos - i).toFixed(3)));
      }
      if (rail && track) {
        const dist = Math.max(0, track.scrollWidth - innerWidth + 8);
        const sst = $('.shoots__sticky', rail), spt = parseFloat(getComputedStyle(sst).top) || 0, ssh = sst.getBoundingClientRect().height;
        rail.style.height = (ssh + dist) + 'px';
        const r = rail.getBoundingClientRect(), raw = clamp01((spt - r.top) / Math.max(1, dist));
        sc += (raw - sc) * 0.14; if (Math.abs(raw - sc) > 0.0015) busy = true; else sc = raw;
        track.style.setProperty('--sx', (-sc * dist).toFixed(1) + 'px');
      }
      if (busy) raf = requestAnimationFrame(frame);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); addEventListener('load', kick); kick();
  })();


  /* ---------- Yuh one-pager: click to view large ---------- */
  (function () {
    const img = $('.yuh-fig img[src*="yuh-p4"]'); if (!img) return;
    img.style.cursor = 'none';
    const bind = (el, label) => { el.addEventListener('mouseenter', () => { cur.classList.add('big'); curL.textContent = label; }); el.addEventListener('mouseleave', () => cur.classList.remove('big')); };
    bind(img, 'ZOOM'); addEventListener('scroll', () => { const f = img.closest('.yuh-fig'); if (f && f.style.pointerEvents === 'none') cur.classList.remove('big'); }, { passive: true });
    const box = document.createElement('div'); box.className = 'lightbox'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Yuh for You one-pager');
    box.innerHTML = '<img alt="Yuh for You one-pager, full size">';
    document.body.append(box);
    const big = box.querySelector('img'); bind(box, 'CLOSE');
    const close = () => { box.classList.remove('on'); document.documentElement.classList.remove('lb-open'); cur.classList.remove('big'); };
    const open = () => { big.src = img.currentSrc || img.src; box.classList.add('on'); document.documentElement.classList.add('lb-open'); curL.textContent = 'CLOSE'; cur.classList.add('big'); };
    img.addEventListener('click', () => {
      const fig = img.closest('.yuh-fig');
      if (fig && parseFloat(fig.style.opacity || 1) < 0.85) return;
      open();
    });
    box.addEventListener('click', close);
    addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
    ['wheel', 'touchmove'].forEach(t => box.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); }, { passive: false }));
  })();

  /* counters */
  const cio = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; cio.unobserve(e.target);
    const el = e.target, end = parseFloat(el.dataset.count), dec = (el.dataset.count.split('.')[1] || '').length, suf = el.dataset.suffix || '';
    const t0 = performance.now();
    const step = t => { const k = clamp((t - t0) / 1800); const v = end * (1 - Math.pow(1 - k, 4));
      el.textContent = v.toFixed(dec) + suf; if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), { threshold: .6 });
  $$('[data-count]').forEach(el => cio.observe(el));

  /* ---------- RM$ demo video ---------- */
  const demo = $('#rmsDemo'), snd = $('#rmsSound'), steps = $$('.demo__steps li');
  if (demo) {
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? demo.play().catch(() => {}) : demo.pause()), { threshold: .3 }).observe(demo);
    snd.addEventListener('click', () => { demo.muted = !demo.muted; setSnd(snd, demo.muted); if (demo.paused) demo.play(); });
    demo.addEventListener('timeupdate', () => {
      const t = demo.currentTime, marks = [0, 2.5, 5, 8.5, 13.5, 18.5];
      let k = 0; marks.forEach((m, i) => { if (t >= m) k = i; });
      steps.forEach((li, i) => li.classList.toggle('on', i <= k));
    });
  }

  /* ---------- YouTube: load player on click ---------- */
  $$('.yt').forEach(el => {
    const go = () => {
      if (el.querySelector('iframe')) return;
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${el.dataset.yt}?autoplay=1&rel=0&start=${el.dataset.start || 0}`;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      f.allowFullscreen = true; f.title = el.getAttribute('aria-label');
      el.append(f); cur.classList.remove('big');
    };
    el.addEventListener('click', go);
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });

  /* ---------- Maison Cangussu film ---------- */
  const film = $('#mcFilm'), fs = $('#mcSound');
  if (film) {
    new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? film.play().catch(() => {}) : film.pause()), { threshold: .25 }).observe(film);
    fs.addEventListener('click', () => { film.muted = !film.muted; setSnd(fs, film.muted); if (film.paused) film.play(); });
  }

  /* ---------- Aiyla clips: play in view, sound toggle ---------- */
  const lbMain = $('#lbMain');
  if (lbMain) {
    /* click to play: never autoplays */
    const wrap = lbMain.parentElement, b = wrap.querySelector('.film__sound');
    const pb = document.createElement('button');
    pb.type = 'button'; pb.className = 'film__play'; pb.setAttribute('aria-label', 'Play video'); pb.dataset.cursor = 'PLAY';
    pb.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
    wrap.appendChild(pb);
    const toggle = () => { lbMain.paused ? lbMain.play().catch(() => {}) : lbMain.pause(); };
    pb.addEventListener('click', toggle); lbMain.addEventListener('click', toggle);
    lbMain.addEventListener('play', () => wrap.classList.add('playing'));
    lbMain.addEventListener('pause', () => wrap.classList.remove('playing'));
    new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting && !lbMain.paused) lbMain.pause(); }), { threshold: .1 }).observe(lbMain);
    b.addEventListener('click', () => { lbMain.muted = !lbMain.muted; setSnd(b, lbMain.muted); });
  }

  /* ---------- Scroll-driven ---------- */
  const zooms = $$('.zoom');
  const lineup = $('#lineup'), lineImgs = lineup ? [...lineup.children] : [];
  const phones = $('#phones'), track = $('.phones__track');

  const frame = t => {
    scrollY = lenis ? lenis.scroll : window.scrollY;
    const vh = innerHeight;

    // cursor
    cpos.x = lerp(cpos.x, mouse.x, .2); cpos.y = lerp(cpos.y, mouse.y, .2);
    cur.style.transform = `translate(${cpos.x}px,${cpos.y}px) translate(-50%,-50%)`;
    ppos.x = lerp(ppos.x, mouse.x, .35); ppos.y = lerp(ppos.y, mouse.y, .35);
    if (prev) { prev.style.left = ppos.x + 'px'; prev.style.top = ppos.y + 'px'; }

    // hero
    tilt.x = lerp(tilt.x, tilt.tx, .06); tilt.y = lerp(tilt.y, tilt.ty, .06);
    const heroK = clamp(scrollY / vh);
    if (vid) vid.style.transform = `translate3d(${-tilt.x * 14}px,${-tilt.y * 10 + heroK * 80}px,0) scale(${1 + heroK * .08})`;
    depthEls.forEach(el => {
      const d = parseFloat(el.dataset.depth);
      const base = el.classList.contains('logo') ? 'translateX(-50%)' : 'translate(-50%,-50%)';
      el.style.transform = `${base} translate3d(${tilt.x * d * 40}px,${tilt.y * d * 25 + heroK * d * -200}px,0)`;
    });
    if (copy) { copy.style.transform = `translate3d(${tilt.x * -8}px,${heroK * -60}px,0)`; copy.style.opacity = 1 - heroK * 1.2; }

    // words
    words.forEach(({ el, ws }) => {
      const r = el.getBoundingClientRect();
      const k = clamp((vh * .85 - r.top) / (r.height + vh * .3));
      const n = Math.floor(k * ws.length * 1.15);
      ws.forEach((w, i) => w.classList.toggle('on', i < n));
    });

    // zoom frames (Apple-style expand)
    zooms.forEach(z => {
      if (innerWidth <= 800) return;
      const r = z.getBoundingClientRect();
      const k = clamp((vh - r.top) / (r.height));
      const e = clamp((k - .15) / .55);
      const img = z.firstElementChild.firstElementChild;
      img.style.transform = `scale(${.62 + e * .38})`;
      img.style.borderRadius = `${28 - e * 28}px`;
    });

    // lineup parallax
    if (lineup) {
      const r = lineup.getBoundingClientRect();
      const k = (r.top + r.height / 2 - vh / 2) / vh;
      lineImgs.forEach(im => { const d = parseFloat(im.dataset.depth); im.style.transform = `translateY(${k * d * 300}px) rotate(${k * d * 8}deg)`; });
    }

    // phones horizontal slide
    if (phones) {
      const r = phones.getBoundingClientRect();
      const k = clamp((vh - r.top) / (vh + r.height));
      const max = track.scrollWidth - innerWidth;
      track.style.transform = `translateX(${-k * max}px)`;
    }

    requestAnimationFrame(frame);
  };
  if (lenis) { const raf = t => { lenis.raf(t); requestAnimationFrame(raf); }; requestAnimationFrame(raf); }
  requestAnimationFrame(frame);
})();
