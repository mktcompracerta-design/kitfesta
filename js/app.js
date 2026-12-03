(function () {
  'use strict';
  var d = document, w = window;
  var $ = function (s, c) { return (c || d).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); };
  var reduce = w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]; }); }

  /* ---------- revelar ao rolar ---------- */
  var targets = $$('.rv, .split');
  if ('IntersectionObserver' in w && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    targets.forEach(function (t) { io.observe(t); });
  } else {
    targets.forEach(function (t) { t.classList.add('in'); });
  }

  /* ---------- data + contagem até meia-noite ---------- */
  var hoje = $('#hoje'), clock = $('#clock');
  hoje.textContent = new Date().toLocaleDateString('pt-BR');
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var now = new Date(), end = new Date(now); end.setHours(23, 59, 59, 999);
    var s = Math.max(0, Math.floor((end - now) / 1000));
    clock.textContent = pad(Math.floor(s / 3600)) + ':' + pad(Math.floor(s % 3600 / 60)) + ':' + pad(s % 60);
  }
  tick(); setInterval(tick, 1000);

  /* ---------- palavra girando no hero ---------- */
  var rot = $('#rot'), rem = rot.querySelector('em'), rw = ['Frozen','Stitch','Patrulha Canina','Sonic','Barbie','Bluey','Mickey','Homem Aranha','Moana','Cars'], ri = 0;
  function fitRot() { rot.style.width = Math.ceil(rem.getBoundingClientRect().width) + 'px'; }
  fitRot();
  if (d.fonts && d.fonts.ready) d.fonts.ready.then(fitRot);
  if (!reduce) setInterval(function () {
    rem.classList.add('out');                 // some o nome atual
    setTimeout(function () {
      ri = (ri + 1) % rw.length;
      rem.textContent = rw[ri];               // troca o texto só depois de sumir
      fitRot();
      rem.classList.remove('out'); rem.classList.add('pre');
      void rem.offsetWidth;
      rem.classList.remove('pre');            // entra o novo nome
    }, 320);
  }, 2400);

  /* ---------- rolagem: barra de progresso, menu, barra fixa, parallax ---------- */
  var prog = $('#progress'), sticky = $('#sticky'), stage = $('#stage');
  var cards = $$('.fcard'), offer = $('#oferta'), hero = $('#topo');
  var heroGone = false, offerIn = false, ticking = false;
  function onScroll() {
    ticking = false;
    var y = w.scrollY || w.pageYOffset, h = d.documentElement.scrollHeight - w.innerHeight;
    prog.style.transform = 'scaleX(' + (h > 0 ? y / h : 0) + ')';
    if (!reduce && y < w.innerHeight * 1.4) {
      cards.forEach(function (c) { c.style.setProperty('--py', (-y * (parseFloat(c.dataset.depth) / 100)).toFixed(1) + 'px'); });
    }
  }
  w.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  function updSticky() { sticky.classList.toggle('show', heroGone && !offerIn); }
  if ('IntersectionObserver' in w) {
    new IntersectionObserver(function (es) { heroGone = !es[0].isIntersecting && es[0].boundingClientRect.top < 0; updSticky(); }, { threshold: 0.05 }).observe($('.hero-cta'));
    new IntersectionObserver(function (es) { offerIn = es[0].isIntersecting; updSticky(); }, { rootMargin: '-30% 0px -30% 0px' }).observe(offer);
  }

  /* ---------- hero 3D com o mouse ---------- */
  var phone = $('#phone');
  if (!reduce && w.matchMedia('(hover:hover) and (pointer:fine)').matches) {
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, yy = (e.clientY - r.top) / r.height - 0.5;
      phone.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg');
      phone.style.setProperty('--rx', (-yy * 8).toFixed(2) + 'deg');
      cards.forEach(function (c) { c.style.setProperty('--px', (x * parseFloat(c.dataset.depth) * 1.4).toFixed(1) + 'px'); });
    });
    stage.addEventListener('pointerleave', function () {
      phone.style.setProperty('--ry', '0deg'); phone.style.setProperty('--rx', '0deg');
      cards.forEach(function (c) { c.style.setProperty('--px', '0px'); });
    });
    $$('.tile').forEach(function (t) {
      t.addEventListener('pointermove', function (e) {
        var r = t.getBoundingClientRect();
        t.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        t.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }


  /* ---------- valores subindo nas barras de economia ---------- */
  function fmt(v, dec) { return v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }); }
  var counted = false;
  function runCount() {
    if (counted) return; counted = true;
    $$('#save [data-to]').forEach(function (s, i) {
      var to = parseFloat(s.dataset.to), dec = parseInt(s.dataset.dec || '0', 10), dur = 1900, t0 = null, delay = i * 180;
      if (reduce) { s.textContent = fmt(to, dec); return; }
      function step(t) {
        if (t0 === null) t0 = t + delay;
        var k = Math.min(1, Math.max(0, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3);
        s.textContent = fmt(to * e, dec);
        if (k < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }
  if ('IntersectionObserver' in w) {
    var sio = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { $('#save').classList.add('in'); runCount(); sio.disconnect(); } }, { threshold: 0.35 });
    sio.observe($('#save'));
  } else { runCount(); }

  /* ---------- enfeites que podem esperar a página carregar ---------- */
  function later(fn) {
    var run = function () { (w.requestIdleCallback || function (f) { setTimeout(f, 1); })(fn, { timeout: 1500 }); };
    if (d.readyState === 'complete') run(); else w.addEventListener('load', run);
  }
  later(function () {
  /* ---------- bexigas nas seções coloridas ---------- */
  var bid = 0;
  function balloon(c) {
    var id = 'bg' + (++bid);
    return '<svg viewBox="0 0 60 130" aria-hidden="true"><defs><radialGradient id="' + id + '" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity=".95"/></radialGradient></defs>' +
      '<path d="M30 2C14 2 3 15 3 31c0 19 15 34 25 41h4c10-7 25-22 25-41C57 15 46 2 30 2z" fill="url(#' + id + ')"/>' +
      '<path d="M26 72l4 7 4-7z" fill="' + c + '"/>' +
      '<ellipse cx="20" cy="20" rx="5" ry="9" fill="#fff" opacity=".45" transform="rotate(-25 20 20)"/>' +
      '<path d="M30 79c-6 10 6 18 0 28s5 16 0 22" fill="none" stroke="rgba(255,255,255,.8)" stroke-width="1.4"/></svg>';
  }
  var cores = ['#FDE047', '#34D399', '#38BDF8', '#FF4F8B', '#FB923C', '#A78BFA', '#F43F5E'];
  var pal = [['#FDE047','#34D399','#38BDF8','#FF4F8B','#FB923C','#F43F5E'],['#FDE047','#34D399','#38BDF8','#A78BFA','#FFFFFF','#2DD4BF']];
  var layout = [
    { l: '3%', s: 70, t: 18, dl: -2 }, { l: '88%', s: 62, t: 21, dl: -9 }, { l: '12%', s: 50, t: 24, dl: -15, m: 1 },
    { l: '78%', s: 76, t: 17, dl: -5, m: 1 }, { l: '93%', s: 46, t: 26, dl: -19, m: 1 }, { l: '0%', s: 58, t: 22, dl: -12 }
  ];
  $$('.app, .final').forEach(function (sec, k) {
    var box = d.createElement('div'); box.className = 'balloons'; box.setAttribute('aria-hidden', 'true');
    var html = layout.map(function (b, i) {
      return '<div class="bl' + (b.m ? ' hide-m' : '') + '" style="left:' + b.l + ';--s:' + b.s + 'px;--t:' + b.t + 's;--dl:' + (b.dl - k * 3) + 's">' + balloon(pal[k][i % pal[k].length]) + '</div>';
    }).join('');
    // dois cachinhos parados balançando nos cantos de cima
    html += '<div class="bl still" style="left:2%;top:18px;--s:58px">' + balloon(pal[k][3]) + '</div>';
    html += '<div class="bl still" style="right:3%;left:auto;top:40px;--s:50px;--dl:-2s">' + balloon(pal[k][5]) + '</div>';
    box.innerHTML = html;
    sec.insertBefore(box, sec.firstChild);
    var setH = function () {
      var H = sec.offsetHeight + 320;
      box.style.setProperty('--H', H + 'px');
      $$('.bl:not(.still)', box).forEach(function (el, i) { el.style.setProperty('--t', (H / 55 + i * 1.7).toFixed(1) + 's'); });
    };
    setH(); w.addEventListener('resize', setH);
  });

  /* ---------- títulos palavra por palavra ---------- */
  $$('.split').forEach(function (el) {
    var words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map(function (t, i) { return '<span class="w" aria-hidden="true" style="--i:' + i + '">' + esc(t) + '</span>'; }).join(' ');
  });

  /* ---------- carrosséis passando sozinhos (arrastar continua funcionando) ---------- */
  function autoCarousel(el, speed, onlyMobile) {
    var mq = onlyMobile ? w.matchMedia('(max-width:639px)') : null;
    var items = Array.prototype.slice.call(el.children);
    if (!items.length) return;
    items.forEach(function (it) {
      var cl = it.cloneNode(true);
      cl.classList.add('clone'); cl.classList.remove('rv'); cl.setAttribute('aria-hidden', 'true');
      $$('img', cl).forEach(function (im) { im.alt = ''; im.loading = 'eager'; });
      el.appendChild(cl);
    });
    el.classList.add('auto');
    var firstClone = el.children[items.length];
    var pos = el.scrollLeft, hold = 0, last = 0, visible = false;
    function loopW() { return firstClone.offsetLeft - items[0].offsetLeft; }
    function pause() { hold = Date.now() + 2500; }
    ['pointerdown', 'touchstart', 'wheel'].forEach(function (ev) { el.addEventListener(ev, pause, { passive: true }); });
    el.addEventListener('scroll', function () {
      if (Date.now() < hold) {
        var L = loopW();
        if (L > 0 && el.scrollLeft >= L) { el.scrollLeft -= L; }
        else if (L > 0 && el.scrollLeft <= 0) { el.scrollLeft += L; }
        pos = el.scrollLeft;
      }
    }, { passive: true });
    if ('IntersectionObserver' in w) new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }).observe(el);
    else visible = true;
    function frame(t) {
      var dt = last ? Math.min(t - last, 64) : 16; last = t;
      if (visible && Date.now() >= hold && (!mq || mq.matches) && !reduce) {
        var L = loopW();
        if (L > 0) {
          pos += speed * dt / 1000;
          if (pos >= L) pos -= L;
          el.scrollLeft = pos;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  autoCarousel($('.bento'), 28, true);
  autoCarousel($('#tests'), 32, false);

  });

  /* ---------- vídeo: ativar som ---------- */
  var v = $('#vsl'), um = $('#unmute');
  function loadVideo() {
    if (v.getAttribute('src')) return;
    v.src = v.getAttribute('data-src');
    var pp = v.play(); if (pp && pp.catch) pp.catch(function () {});
  }
  if (d.readyState === 'complete') setTimeout(loadVideo, 200);
  else w.addEventListener('load', function () { setTimeout(loadVideo, 200); });
  um.addEventListener('click', function () {
    loadVideo();
    try { v.currentTime = 0; } catch (_) {}
    v.muted = false; v.controls = true;
    var p = v.play(); if (p && p.catch) p.catch(function () {});
    um.classList.add('hide');
  });

  /* ---------- botões que levam até a oferta ---------- */
  // rola até o elemento e, quando a rolagem parar, confere e corrige a posição
  // (imagens/seções que terminam de carregar no caminho podem mudar a altura da página)
  function scrollToEl(el, gap) {
    d.documentElement.classList.add('cv-off');
    var tries = 0;
    function target() { return Math.max(0, el.getBoundingClientRect().top + (w.scrollY || w.pageYOffset) - gap); }
    function go(smooth) { w.scrollTo({ top: target(), behavior: smooth && !reduce ? 'smooth' : 'auto' }); }
    go(true);
    var lastY = -1, still = 0;
    (function watch() {
      var y = w.scrollY || w.pageYOffset;
      still = (Math.abs(y - lastY) < 1) ? still + 1 : 0; lastY = y;
      if (still < 8) return requestAnimationFrame(watch);           // ainda rolando
      var off = Math.abs(el.getBoundingClientRect().top - gap);
      if (off > 3 && tries++ < 3) { go(false); still = 0; requestAnimationFrame(watch); }
    })();
  }
  function goOffer() { scrollToEl($('#oferta-topo'), 16); }
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', goOffer); });
  $$('[data-to-plan]').forEach(function (b) {
    b.addEventListener('click', function () {
      scrollToEl(d.getElementById(b.getAttribute('data-to-plan')), 30);
    });
  });

  /* ---------- checkout (o js/capi-tracking.js intercepta antes e faz o rastreio;
     isto só roda se o script de rastreio não carregar) ---------- */
  $$('[data-checkout]').forEach(function (b) {
    b.addEventListener('click', function () { w.location.href = b.getAttribute('data-checkout'); });
  });

  /* ---------- oferta especial (upgrade) ---------- */
  var modal = $('#upsell'), lastFocus = null;
  function openM() {
    lastFocus = d.activeElement;
    modal.classList.add('open');
    requestAnimationFrame(function () { modal.classList.add('vis'); });
    d.body.style.overflow = 'hidden';
    setTimeout(function () { var f = modal.querySelector('[data-checkout]'); if (f) f.focus({ preventScroll: true }); }, 60);
  }
  function closeM() {
    modal.classList.remove('vis');
    d.body.style.overflow = '';
    setTimeout(function () { modal.classList.remove('open'); }, 300);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $('#open-upsell').addEventListener('click', openM);
  $$('[data-close]', modal).forEach(function (x) { x.addEventListener('click', closeM); });
  d.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closeM(); });

  /* ---------- prova social (mesmos nomes e tempos da página anterior) ---------- */
  var ppl = [{ name: 'Fernanda', product: 'Pacote Básico', time: '1min atrás' }, { name: 'Juliana', product: 'Pacote Premium + BÔNUS', time: '3min atrás' }, { name: 'Mariana', product: 'Pacote Premium + BÔNUS', time: ' agora' }, { name: 'Camila', product: 'Pacote Básico', time: '5min atrás' }, { name: 'Beatriz', product: 'Pacote Premium + BÔNUS', time: '2min atrás' }];
  var toast = $('#toast'), ti = 0;
  function showT() {
    $('#t-name').textContent = ppl[ti].name; $('#t-prod').textContent = ppl[ti].product; $('#t-time').textContent = ppl[ti].time;
    toast.classList.add('on');
  }
  setTimeout(function () {
    showT();
    setInterval(function () {
      toast.classList.remove('on');
      setTimeout(function () { ti = (ti + 1) % ppl.length; showT(); }, 1000);
    }, 10000);
  }, 30000);

  /* ---------- redirecionamento ao voltar (mesma lógica da página anterior) ---------- */
  (function () {
    var c = 'https://festaeconomicaoferta.netlify.app/';
    var h = function () { w.history.length < 3 && (w.history.pushState({ b_r: 1 }, '', w.location.href), w.history.pushState({ b_r: 2 }, '', w.location.href)); };
    var dd = function () { w.location.replace(c); };
    setTimeout(h, 500);
    w.addEventListener('popstate', dd);
    var g = function () { h(); w.removeEventListener('click', g); };
    w.addEventListener('click', g);
  })();
})();
