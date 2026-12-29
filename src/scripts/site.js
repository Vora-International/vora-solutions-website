// Every page shares this file. A part that is not on this page gets an empty stand-in.
const $ = (i) => document.getElementById(i) || document.createElement('i'),
  all = (s, e = document) => [...e.querySelectorAll(s)],
  calm = matchMedia('(prefers-reduced-motion:reduce)'),
  wait = (t) => new Promise((r) => setTimeout(r, calm.matches ? Math.min(t, 250) : t));
const nav = $('nav'),
  mb = $('mb'),
  menu = (o) => {
    nav.classList.toggle('o', o);
    mb.setAttribute('aria-expanded', o);
    mb.setAttribute('aria-label', o ? 'Close menu' : 'Open menu');
    document.documentElement.classList.toggle('mlock', o);
  };
mb.onclick = () => menu(!nav.classList.contains('o'));
nav.onclick = (e) => {
  if (e.target.closest('a')) menu(false);
};
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('o')) {
    menu(false);
    mb.focus();
  }
});

const pick = (box, f) =>
  (box.onclick = (e) => {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    all('button', box).forEach((x) => x.setAttribute('aria-pressed', x === b));
    f && f(b);
  });
// services
pick($('wf'), (b) =>
  all('.wc', $('wg')).forEach(
    (c) => (c.hidden = !!b.dataset.f && !c.dataset.k.split(' ').includes(b.dataset.f)),
  ),
);

// words fill as you read
const mc = $('mc'),
  calls = all('main .bkc,footer .bkc'),
  lastCall = document.querySelector('footer .bkc');
let tick = 0,
  cur = document.querySelector('.page').dataset.page;
const onS = () => {
  tick = 0;
  const near = calls.some((b) => {
      const r = b.getBoundingClientRect();
      return r.width && r.bottom > 20 && r.top < innerHeight + 120;
    }),
    end = lastCall.getBoundingClientRect().top < innerHeight + 120;
  mc.classList.toggle('on', scrollY > 120 && !near && !end && cur !== 'contact' && cur !== 'plan');
};
addEventListener(
  'scroll',
  () => {
    if (!tick) tick = requestAnimationFrame(onS);
  },
  { passive: true },
);
addEventListener('resize', onS);
onS();

// brief sentence and form
if (document.getElementById('fm')) {
  const fm = $('fm'),
    sent = () => {
      const w = fm.querySelector('[name=who]:checked').value,
        n = all('[name=need]:checked', fm).map((x) => x.value),
        j = n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n.at(-1) : n[0] || 'some advice';
      $('sn').innerHTML =
        `<span><span class="dim">We are</span> <u>${w}</u> <span class="dim">and we need</span> <u>${j}</u>.</span>`;
    };
  fm.addEventListener('change', sent);
  sent();
  const enc = (x) =>
    encodeURIComponent(x.toWellFormed ? x.toWellFormed() : x.replace(/[\ud800-\udfff]/g, ''));
  fm.onsubmit = (e) => {
    e.preventDefault();
    const val = (i) => $(i).value.trim(),
      a = val('nm'),
      m = /^[^\s@,;?&]+@[^\s@,;?&]+\.[^\s@,;?&]+$/.test(val('em'));
    [
      ['nm', 'e1', a, 'Enter your name.'],
      ['em', 'e2', m, 'Enter an email like name@example.com.'],
    ].forEach(([i, x, good, t]) => {
      $(x).textContent = good ? '' : t;
      good ? $(i).removeAttribute('aria-invalid') : $(i).setAttribute('aria-invalid', 'true');
    });
    const wrong = !a ? 'nm' : !m ? 'em' : '';
    if (wrong) {
      $('bd').hidden = true;
      $(wrong).focus();
      return;
    }
    const n =
        all('[name=need]:checked', fm)
          .map((x) => x.value)
          .join(', ') || 'some advice',
      msg = [
        'Hello Vora,',
        '',
        'I would like to talk about a project.',
        '',
        'Name: ' + a,
        'Email: ' + val('em'),
        val('ph') ? 'Phone: ' + val('ph') : 0,
        'I am with: ' +
          fm.querySelector('[name=who]:checked').value +
          (val('co') ? ' (' + val('co') + ')' : ''),
        'I need: ' + n,
        val('ms') ? 'What slows us down: ' + val('ms') : 0,
      ]
        .filter((x) => x !== 0)
        .join('\n');
    $('bt').textContent = msg;
    const chat = e.submitter?.value === 'whatsapp';
    $('bm').href = chat
      ? all('.now a')[0].href + '?text=' + enc(msg)
      : 'mailto:hello@vorainternational.com?subject=' +
        enc('Message from ' + a) +
        '&body=' +
        enc(msg);
    $('bm').target = chat ? '_blank' : '';
    $('bm').textContent = chat ? 'Open WhatsApp' : 'Open my email app';
    $('bw').textContent = chat
      ? 'WhatsApp should now show this message. Press send there and it is on its way to us.'
      : 'Your email app should now show this message. Press send there and it is on its way to us.';
    $('bs').textContent = '';
    $('bd').hidden = false;
    $('bd').focus({ preventScroll: true });
    $('bd').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'center' });
    window.gtag?.('event', 'generate_lead');
    $('bm').click();
  };
  $('bc').onclick = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText($('bt').textContent);
      ok = true;
    } catch {
      const r = document.createRange();
      r.selectNodeContents($('bt'));
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
      try {
        ok = document.execCommand('copy');
      } catch {}
    }
    $('bs').textContent = ok
      ? 'Copied. Paste it in an email to hello@vorainternational.com.'
      : 'The message is selected. Copy it, then email it to hello@vorainternational.com.';
  };
  fm.addEventListener('input', () => {
    $('bd').hidden = true;
  });

  // A service link can choose the need and fill in the message: /book-a-call#need=n4&ask=Logo
  const wish = new URLSearchParams(location.hash.slice(1));
  if (wish.has('need')) {
    all('[name=need]', fm).forEach((x) => (x.checked = x.id === wish.get('need')));
    sent();
  }
  if (wish.has('ask')) $('ms').value = 'We need: ' + wish.get('ask').slice(0, 200) + '.';
}
// Links from before every page had its own address: /#work
const OLD = __PAGES__,
  old = location.hash.slice(1);
if (Object.hasOwn(OLD, old)) location.replace(OLD[old]);
all('a', nav).forEach((l) => {
  const t = l.getAttribute('href');
  if (t === location.pathname || (t !== '/' && location.pathname.startsWith(t + '/')))
    l.setAttribute('aria-current', 'page');
});
// Laptop menu: a soft pill glides to the link under the pointer, then back to the current page.
{
  const pill = document.createElement('i'),
    links = all(':scope > a:not(.bkc)', nav);
  pill.className = 'gl';
  pill.setAttribute('aria-hidden', 'true');
  nav.append(pill);
  nav.classList.add('gld');
  const go = (link) => {
    const shown = pill.classList.contains('on');
    pill.classList.toggle('on', !!link);
    if (!link) return;
    // Its first place is taken without gliding in from the side.
    pill.classList.toggle('set', !shown);
    pill.style.width = link.offsetWidth + 'px';
    pill.style.transform = `translateX(${link.offsetLeft}px)`;
  };
  const rest = () => go(nav.querySelector('[aria-current]'));
  links.forEach((link) => {
    link.addEventListener('pointerenter', () => go(link));
    link.addEventListener('focus', () => go(link));
    link.addEventListener('blur', rest);
  });
  nav.addEventListener('pointerleave', rest);
  addEventListener('resize', rest);
  document.fonts.ready.then(rest);
  rest();
}
// About, on a phone: the project in the middle of the screen gets the marker.
if (cur === 'about' && matchMedia('(hover:none)').matches) {
  const eye = new IntersectionObserver(
    (seen) => seen.forEach((x) => x.target.classList.toggle('lit', x.isIntersecting)),
    { rootMargin: '-50% 0px -50% 0px' },
  );
  all('.abp li a').forEach((link) => eye.observe(link));
}
addEventListener('click', (e) => {
  const l = e.target.closest('a[href^="/"]');
  if (!l || e.ctrlKey || e.metaKey || e.shiftKey || l.getAttribute('href') !== location.pathname)
    return;
  e.preventDefault();
  menu(false);
  scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
});
document.documentElement.classList.add('js');
// Projects lie side by side. Scrolling down moves them sideways. So do the arrows, a swipe and, when you rest, time.
if (document.querySelector('#hzs')) {
  const side = $('hzs'),
    row = side.querySelector('.hzl'),
    items = [...row.children],
    live = matchMedia('(prefers-reduced-motion:no-preference)').matches,
    start = () => items[0].offsetLeft,
    // Where the row is, and how far it can go.
    far = () => row.scrollWidth - (live ? innerWidth : row.clientWidth),
    room = () => side.offsetHeight - side.firstElementChild.offsetHeight,
    top = () => side.getBoundingClientRect().top + scrollY,
    place = () =>
      live ? Math.min(1, Math.max(0, (scrollY - top()) / room())) * far() : row.scrollLeft,
    spot = (i) => Math.min(far(), items[i].offsetLeft - start()),
    now = () => {
      const x = place();
      return items.reduce((a, _, i) => (Math.abs(spot(i) - x) < Math.abs(spot(a) - x) ? i : a), 0);
    };
  let wait,
    ride = 0,
    rest = 0,
    own = false;
  const paint = () => {
    wait = 0;
    const x = place();
    if (live) {
      const { top: a, bottom: b } = side.getBoundingClientRect();
      if (a > innerHeight || b < 0) return;
      row.style.transform = `translate3d(${-x}px,0,0)`;
    }
    items.forEach((e) => {
      const d = Math.min(1, Math.abs(e.offsetLeft - start() - x) / innerWidth);
      if (live) e.style.setProperty('--z', (1 - 0.3 * d).toFixed(3));
    });
  };
  const stop = () => cancelAnimationFrame(ride);
  const glide = (i, time = 900) => {
    if (!live) return row.scrollTo({ left: spot(i), behavior: 'auto' });
    stop();
    const from = scrollY,
      to = top() + (spot(i) / far()) * room(),
      t0 = performance.now();
    const run = (t) => {
      const k = Math.min(1, (t - t0) / time);
      scrollTo({ top: from + (to - from) * (1 - (1 - k) ** 4), behavior: 'instant' });
      if (k < 1) ride = requestAnimationFrame(run);
    };
    ride = requestAnimationFrame(run);
  };
  const step = (n) => {
    own = true;
    glide((now() + n + items.length) % items.length);
  };
  $('hzb').onclick = () => step(-1);
  $('hzn').onclick = () => step(1);
  const queue = () => {
    rest = 0;
    wait ||= requestAnimationFrame(paint);
  };
  if (live) {
    side.classList.add('move');
    const fit = () => {
      side.style.height = far() * 0.75 + innerHeight + 'px';
      paint();
    };
    let w = innerWidth;
    fit();
    addEventListener('load', fit);
    addEventListener('resize', () => {
      if (innerWidth !== w || !matchMedia('(hover:none)').matches) fit();
      w = innerWidth;
    });
    addEventListener('scroll', queue, { passive: true });
    for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown'])
      addEventListener(e, () => ((rest = 0), stop()), { passive: true });
    // A sideways swipe, or two fingers sideways on a trackpad.
    let x0 = 0,
      y0 = 0,
      at = 0,
      drag = false;
    const box = side.firstElementChild;
    box.addEventListener(
      'touchstart',
      (e) => {
        [x0, y0, at, drag] = [e.touches[0].clientX, e.touches[0].clientY, scrollY, false];
      },
      { passive: true },
    );
    box.addEventListener(
      'touchmove',
      (e) => {
        const dx = e.touches[0].clientX - x0;
        if (!drag && Math.abs(dx) < Math.abs(e.touches[0].clientY - y0) + 6) return;
        drag = own = true;
        if (e.cancelable) e.preventDefault();
        const a = top();
        scrollTo({
          top: Math.min(a + room(), Math.max(a, at - (dx / far()) * room())),
          behavior: 'instant',
        });
      },
      { passive: false },
    );
    box.addEventListener('touchend', (e) => {
      if (!drag) return;
      const dx = e.changedTouches[0].clientX - x0,
        was = Math.min(1, Math.max(0, (at - top()) / room())) * far(),
        i = items.reduce(
          (a, _, n) => (Math.abs(spot(n) - was) < Math.abs(spot(a) - was) ? n : a),
          0,
        );
      glide(
        Math.min(items.length - 1, Math.max(0, Math.abs(dx) > 40 ? i - Math.sign(dx) : i)),
        500,
      );
    });
    box.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        own = true;
        const a = top();
        scrollTo({
          top: Math.min(a + room(), Math.max(a, scrollY + (e.deltaX / far()) * room())),
          behavior: 'instant',
        });
      },
      { passive: false },
    );
    // It moves on by itself when you rest here, and never again once you have moved it yourself.
    let over = false;
    row.onmouseenter = () => (over = true);
    row.onmouseleave = () => (over = false);
    setInterval(() => {
      const a = side.getBoundingClientRect().top,
        here = a <= 1 && -a < room() - 2;
      if (!here || own || over || document.hidden || document.body.classList.contains('pau'))
        return void (rest = 0);
      if (row.contains(document.activeElement)) return;
      rest += 200;
      if (rest >= 2800 && now() < items.length - 1) {
        glide(now() + 1, 1300);
        rest = -1300;
      }
    }, 200);
    // The keyboard reaches a project that is still off the screen: bring it in.
    items.forEach((e, i) => {
      e.firstElementChild.onfocus = () => {
        if (!e.firstElementChild.matches(':focus-visible')) return;
        row.scrollLeft = 0;
        side.firstElementChild.scrollLeft = 0;
        glide(i, 1);
      };
    });
  }
}
// Lists grow as you reach each line.
if (matchMedia('(prefers-reduced-motion:no-preference) and (scripting:enabled)').matches) {
  const grow = all('.opl li');
  let wait;
  const paint = () => {
    wait = 0;
    grow.forEach((e) => {
      const r = e.getBoundingClientRect();
      if (r.bottom < -80 || r.top > innerHeight + 80) return;
      const d = Math.min(1, Math.abs((r.top + r.height / 2) / innerHeight - 0.46) / 0.3);
      e.style.setProperty('--f', ((1 - d) * (1 - d)).toFixed(3));
    });
  };
  grow.forEach((e) => e.classList.add('gro'));
  paint();
  addEventListener('scroll', () => (wait ||= requestAnimationFrame(paint)), { passive: true });
  addEventListener('resize', paint);
}
// A picture that does not arrive leaves clean space, not a broken icon.
const lost = (x) => x.classList.add('lost');
addEventListener('error', (e) => e.target.tagName === 'IMG' && lost(e.target), true);
// Some fail before this script is here to notice. One that has not started yet has no currentSrc.
const missed = () =>
  all('img').forEach((x) => x.complete && !x.naturalWidth && x.currentSrc && lost(x));
missed();
addEventListener('load', missed);
{
  // The header hides its button while another call button is on screen.
  const seen = new Set(),
    eye = new IntersectionObserver(
      (e) => {
        e.forEach((x) => (x.isIntersecting ? seen.add(x.target) : seen.delete(x.target)));
        document.body.classList.toggle('one', seen.size > 0);
        onS();
      },
      { rootMargin: '-20px 0px 0px' },
    );
  calls.forEach((b) => eye.observe(b));
}
// home: the headline names a gain, and the scrap of paper about it lifts
if (cur === 'home' && !calm.matches) {
  const R = [
      ['visitors', 'customers.'],
      ['paper files', 'one system.'],
      ['daily sales', 'clear numbers.'],
      ['passwords', 'a safe sign-in.'],
    ],
    E = 'cubic-bezier(.3,.9,.25,1)',
    paper = all('.osp'),
    paused = () => document.body.classList.contains('pau');
  let n = 0,
    hold = false;
  const pass = (t) => new Promise((r) => setTimeout(r, t)),
    nap = async (t) => {
      while (t > 0) {
        await pass(50);
        if (!hold && !document.hidden && !paused() && scrollY < innerHeight / 2) t -= 50;
      }
    };
  const type = async (el, t) => {
    const w = el.offsetWidth,
      k = document.createElement('i'),
      o = document.createElement('span');
    o.className = 'ro typd';
    o.innerHTML = [...t].map((c) => (c === ' ' ? ' ' : '<b>' + c + '</b>')).join('');
    el.classList.remove('sel');
    el.replaceChildren(o);
    if (getComputedStyle(el).display !== 'block')
      el.animate([{ width: w + 'px' }, { width: el.offsetWidth + 'px' }], {
        duration: 320,
        easing: E,
      });
    k.className = 'cur';
    o.prepend(k);
    // The first word is there at once, so the line is never empty.
    const kept = t.split(' ')[0].length,
      B = all('b', o);
    B.slice(0, kept).forEach((c) => (c.className = 'y'));
    B[kept - 1].after(k);
    await pass(200);
    for (const c of B.slice(kept)) {
      c.className = 'y';
      c.after(k);
      if (!paused()) await pass(24 + Math.random() * 32);
    }
    o.textContent = t;
  };
  $('rt').onmouseenter = () => (hold = true);
  $('rt').onmouseleave = () => (hold = false);
  (async () => {
    for (;;) {
      await nap(3600);
      $('r1').classList.add('sel');
      await pass(480);
      n = (n + 1) % R.length;
      paper.forEach((x) => x.classList.toggle('act', +x.dataset.i === n));
      await type($('r1'), R[n][0]);
      $('r2').classList.add('sel');
      await pass(480);
      await type($('r2'), R[n][1]);
    }
  })();
}
// home: your scroll clears the papers, then dives through the orange part of each thing into the next one
if (
  cur === 'home' &&
  matchMedia('(prefers-reduced-motion:no-preference) and (scripting:enabled)').matches
) {
  const box = $('hz'),
    stage = box.firstElementChild,
    text = $('hc'),
    room = $('osc'),
    caps = all('.ocap'),
    paper = all('.osp').map((el) => ({ el, dx: 0, dy: 0, i: +el.dataset.i })),
    LAST = caps.length + 0.2,
    mix = (a, b, t) => a + (b - a) * t,
    clamp = (x) => Math.min(1, Math.max(0, x)),
    soft = (x) => ((x = clamp(x)), x * x * x * (x * (6 * x - 15) + 10)),
    // The point the camera flies through: across, down and width inside each picture.
    EYE = {
      web: [0.5, 0.47, 0.16],
      file: [0.727, 0.33, 0.075],
      bell: [0.439, 0.116, 0.104],
      till: [0.42, 0.693, 0.108],
      stack: [0.747, 0.312, 0.05],
      cable: [0.4955, 0.4, 0.012],
    },
    SHAPE = {
      web: 1373 / 868,
      file: 1,
      bell: 800 / 690,
      till: 1,
      stack: 760 / 912,
      cable: 3092 / 340,
    },
    // How much of the free width and height each thing may take: beside the words, or under them.
    ROOM = {
      web: [1, 1],
      file: [0.86, 1],
      bell: [0.86, 0.9],
      till: [0.86, 1],
      stack: [0.8, 0.9],
    },
    // Where each paper lies, from the middle of the screen: right, down (in % of it) and tilt.
    WIDE = [
      [-37.5, -17, -8],
      [37, -19, 6],
      [-35, 27, 5],
      [36, 27, -6],
    ],
    TALL = [
      [-25, 36, -9],
      [27, 35, 7],
      [-14, 47, 5],
      [22, 48, -5],
    ];
  // Placed while hidden, so nothing seems to jump while the page loads.
  box.classList.add('live', 'set');
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.remove('set')));
  const photo = all('.oph').map((el) => {
    const name = el.dataset.p,
      [x, y, w] = EYE[name];
    room.append(el);
    return { el, name, x, y, eye: w };
  });
  let W, H, tall, lie, pitch, top, cx, cy, low;
  const size = () => {
    W = stage.clientWidth;
    H = stage.clientHeight;
    tall = W < 900 && H >= 520;
    lie = tall ? TALL : WIDE;
    top = box.getBoundingClientRect().top + scrollY;
    pitch = (box.offsetHeight - H) / LAST;
    // On a phone the words are on top, so the pictures start under the tallest caption.
    const head = 116 + Math.max(...caps.map((c) => c.firstElementChild.offsetHeight)),
      cta = text.querySelector('.cta');
    paper.forEach((s) => (s.el.style.transform = 'none'));
    const mid = stage.getBoundingClientRect().top + H / 2;
    low = tall ? cta.offsetTop + cta.offsetHeight + 16 - H / 2 : -9999;
    paper.forEach((s) => (s.up = mid - s.el.firstElementChild.getBoundingClientRect().top));
    cx = tall ? W / 2 : W * 0.7;
    cy = tall ? head + (H - head - 90) / 2 : H < 520 ? 40 + H / 2 : H * 0.53;
    const wide = tall ? W - 40 : Math.min(W * 0.5, W > 2000 ? 1080 : 760),
      high = tall ? H - head - 96 : H < 520 ? H - 110 : Math.min(H * 0.72, W > 2000 ? 960 : 720);
    photo.forEach((q) => {
      if (q.name === 'cable') {
        // The cable crosses the whole screen, under its words.
        q.h = tall ? 170 : Math.min(H * (H < 520 ? 0.32 : 0.42), 340);
        q.w = q.h * SHAPE.cable;
        q.ax = W / 2;
        q.ay = tall ? cy : H * (H < 520 ? 0.78 : 0.7);
      } else {
        const [a, b] = ROOM[q.name];
        q.w = Math.min(wide * a, high * b * SHAPE[q.name]);
        q.h = q.w / SHAPE[q.name];
        q.ax = cx + (q.x - 0.5) * q.w;
        q.ay = cy + (q.y - 0.5) * q.h;
      }
      q.el.style.width = q.w + 'px';
    });
  };
  // Puts a picture on the stage so that its orange part is at x, y.
  const put = (q, scale, x, y, see) => {
    q.el.style.opacity = see;
    q.el.style.visibility = see ? 'visible' : 'hidden';
    if (see)
      q.el.style.transform = `translate(${x - q.x * q.w * scale}px,${y - q.y * q.h * scale}px) scale(${scale})`;
  };
  let at = -1,
    p = 0,
    raf = 0,
    mx = 0,
    my = 0,
    tx = 0,
    ty = 0,
    last = 0;
  const draw = () => {
    // p counts moments: 0 the headline, then one for each thing.
    const out = soft((p - 0.04) / 0.46);
    text.style.opacity = 1 - out;
    text.style.transform = `translate3d(0,${-out * 70}px,0) scale(${1 - out * 0.05})`;
    text.classList.toggle('gone', p > 0.52);
    paper.forEach((s) => {
      const [x, y, turn] = lie[s.i],
        g = soft((p - 0.1 - s.i * 0.06) / 0.62),
        gone = soft((p - 0.66) / 0.2),
        lift = Math.sin(g * Math.PI),
        depth = 9 + s.i * 5;
      s.el.style.opacity = 1 - gone;
      s.el.style.visibility = gone === 1 ? 'hidden' : 'visible';
      s.el.style.transform = `translate3d(${mix((x * W) / 100 + s.dx + mx * depth, cx - W / 2, g)}px,${mix(Math.max((y * H) / 100, low + s.up + (s.i > 1 ? 46 : 14)) + s.dy + my * depth, cy - H / 2, g) - lift * 60}px,0) rotate(${mix(turn, (s.i - 1.5) * 3, g) + lift * (s.i % 2 ? 14 : -14)}deg) scale(${mix(1, 0.86, g) + lift * 0.08})`;
    });
    const born = soft((p - 0.62) / 0.36);
    photo.forEach((q, i) => {
      // From the thing before into this one, and from this one into the next.
      const come = i ? clamp((p - i - 0.42) / 0.56) : 1,
        go = i < photo.length - 1 ? clamp((p - i - 1.42) / 0.56) : 0;
      let scale = 1,
        x = q.ax,
        y = q.ay,
        see = i ? soft((come - 0.45) / 0.1) : born;
      const dive = (t, a, b) => {
        const e = soft(t),
          // Close enough to feel, not so close that the picture runs out of pixels.
          deep = 1 + 0.9 * Math.sin(Math.PI * e) ** 2;
        x = mix(a.ax, b.ax, e);
        y = mix(a.ay, b.ay, e);
        return (mix(a.eye * a.w, b.eye * b.w, e) * deep) / (q.eye * q.w);
      };
      if (!i) scale = mix(0.9, 1, born);
      if (i && come < 1) scale = dive(come, photo[i - 1], q);
      if (go) {
        scale = dive(go, q, photo[i + 1]);
        see = 1 - soft((go - 0.45) / 0.1);
      }
      if (!come || go === 1) see = 0;
      put(q, scale, x + mx * 14, y + my * 14, see);
    });
    // The words change at the moment one thing becomes the next, so there are always words.
    const now = p < 0.36 ? -1 : Math.min(caps.length - 1, Math.max(0, Math.floor(p - 0.7))),
      into = p - 1 - now,
      calm = now < 0 || (into > -0.03 && (into < 0.42 || now === caps.length - 1));
    if (now !== at) {
      at = now;
      caps.forEach((x, i) => x.classList.toggle('on', i === now));
      stage.classList.toggle('told', now >= 0);
    }
    stage.classList.toggle('dive', !calm);
  };
  const goal = () => Math.min(LAST, Math.max(0, (scrollY - top) / pitch));
  const step = (time) => {
    const t = Math.min(50, time - last || 16),
      e = 1 - Math.exp(-t / 95),
      g = goal();
    last = time;
    p += (g - p) * e;
    mx += (tx - mx) * e;
    my += (ty - my) * e;
    if (Math.abs(g - p) < 0.0005) p = g;
    draw();
    const moving = p !== g || Math.abs(tx - mx) + Math.abs(ty - my) > 0.002;
    raf = moving ? requestAnimationFrame(step) : 0;
    if (!moving) last = 0;
  };
  const ask = () => {
    if (!raf && scrollY < top + box.offsetHeight + H) raf = requestAnimationFrame(step);
  };
  const fresh = () => {
    size();
    p = goal();
    draw();
  };
  fresh();
  addEventListener('scroll', ask, { passive: true });
  // A phone hides its address bar while you scroll. That is not a new screen, so nothing moves.
  let seenW = innerWidth,
    seenH = innerHeight;
  addEventListener('resize', () => {
    if (
      innerWidth === seenW &&
      Math.abs(innerHeight - seenH) < 140 &&
      matchMedia('(hover:none)').matches
    )
      return;
    [seenW, seenH] = [innerWidth, innerHeight];
    fresh();
  });
  // Twice the pixels for the close-ups, once someone scrolls towards them and the line allows it.
  const sharpen = () => {
    const net = navigator.connection;
    if (net?.saveData || /2g|3g/.test(net?.effectiveType || '')) return;
    all('[data-big]').forEach(async (x) => {
      const big = new Image();
      big.src = x.dataset.big;
      await big.decode().then(
        () => (x.src = big.src),
        () => {},
      );
    });
  };
  addEventListener('load', () =>
    scrollY > 0 ? sharpen() : addEventListener('scroll', sharpen, { once: true, passive: true }),
  );
  addEventListener('load', fresh);
  // The keyboard reaches a link that the scroll has not shown yet: go there.
  caps.forEach((c, i) =>
    c.addEventListener('focusin', () => {
      if (at !== i) scrollTo({ top: top + pitch * (i + 1.12), behavior: 'instant' });
    }),
  );
  if (matchMedia('(hover:hover)').matches) {
    stage.addEventListener('pointermove', (e) => {
      if (document.body.classList.contains('pau')) return;
      tx = e.clientX / W - 0.5;
      ty = e.clientY / H - 0.5;
      ask();
    });
    // The papers can be picked up and put somewhere else.
    paper.forEach((s) => {
      s.el.onpointerdown = (e) => {
        const x = e.clientX - s.dx,
          y = e.clientY - s.dy;
        e.preventDefault();
        s.el.setPointerCapture(e.pointerId);
        s.el.classList.add('held');
        s.el.onpointermove = (v) => {
          s.dx = v.clientX - x;
          s.dy = v.clientY - y;
          draw();
        };
      };
      s.el.onpointerup = s.el.onpointercancel = () => {
        s.el.onpointermove = null;
        s.el.classList.remove('held');
      };
    });
  }
}
if (matchMedia('(hover:none)').matches && !calm.matches) {
  const io = new IntersectionObserver(
    (e) =>
      e.forEach((x) => {
        if (x.isIntersecting) {
          io.unobserve(x.target);
          setTimeout(() => {
            x.target.classList.add('play');
            setTimeout(() => x.target.classList.remove('play'), 3200);
          }, 1400);
        }
      }),
    { threshold: 1 },
  );
  all('.bkc').forEach((b) => io.observe(b));
}
{
  const tf = $('tf'),
    show = () => {
      $('te').textContent = '';
      $('tr').hidden = false;
      $('tr').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'nearest' });
    };
  $('ts').onclick = () => {
    $('tc').value = 'VORA-0001';
    show();
  };
  tf.onsubmit = (e) => {
    e.preventDefault();
    const v = $('tc').value.trim().toUpperCase();
    if (v === 'VORA-0001') return show();
    $('tr').hidden = true;
    $('te').textContent = v
      ? 'We could not find ' +
        v +
        '. Check the code in your proposal, or write to hello@vorainternational.com.'
      : 'Enter your project code.';
    $('tc').focus();
  };
}
{
  const show = () => {
    $('ve').textContent = '';
    $('vr').hidden = false;
    $('vr').scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth', block: 'nearest' });
  };
  $('vs').onclick = () => {
    $('vc').value = 'INV-0001';
    show();
  };
  $('vf').onsubmit = (e) => {
    e.preventDefault();
    const v = $('vc').value.trim().toUpperCase();
    if (v === 'INV-0001') return show();
    $('vr').hidden = true;
    $('ve').textContent = v
      ? 'We could not find ' +
        v +
        '. Check the number, or write to hello@vorainternational.com and we send you a copy.'
      : 'Enter your invoice number.';
    $('vc').focus();
  };
}
{
  const d = document.createElement('dialog');
  d.className = 'lb';
  d.setAttribute('aria-label', 'Enlarged screen');
  d.innerHTML =
    '<button class="b" type="button">Close</button><div><img alt="Enlarged screen"></div><p></p>';
  document.body.append(d);
  const m = d.querySelector('img');
  d.firstChild.onclick = () => d.close();
  d.onclick = (e) => {
    if (e.target === d) d.close();
  };
  all('.zm').forEach(
    (b) =>
      (b.onclick = () => {
        const i = b.querySelector('img'),
          n = b.closest('.ins')?.querySelector('.nt2');
        m.removeAttribute('width');
        m.removeAttribute('height');
        m.src = i.src;
        m.alt = i.alt;
        d.querySelector('p').textContent = i.alt + (n ? ' ' + n.textContent : '');
        d.showModal();
      }),
  );
}
{
  const p = $('pz');
  p.onclick = () => {
    const o = document.body.classList.toggle('pau');
    p.setAttribute('aria-pressed', o);
    p.setAttribute('aria-label', o ? 'Start movement' : 'Pause movement');
  };
}

all('[data-go]').forEach(
  (b) =>
    (b.onclick = () => {
      const t = $(b.dataset.go);
      t.scrollIntoView({ behavior: calm.matches ? 'auto' : 'smooth' });
      t.focus({ preventScroll: true });
    }),
);
// Google Analytics loads only after a visitor says yes, and only if src/site.config.json has an id.
const tagId = document.documentElement.dataset.ga,
  count = (yes) => {
    if (!tagId) return;
    window['ga-disable-' + tagId] = !yes;
    if (!yes) {
      for (const c of document.cookie.split('; ')) {
        const n = c.split('=')[0];
        if (n.startsWith('_ga'))
          for (const d of ['', '; domain=' + location.hostname, '; domain=.' + location.hostname])
            document.cookie = n + '=; max-age=0; path=/' + d;
      }
      return;
    }
    if (window.gtag) return;
    window.dataLayer = [];
    window.gtag = function () {
      dataLayer.push(arguments);
    };
    gtag('js', new Date());
    gtag('config', tagId, { allow_google_signals: false, allow_ad_personalization_signals: false });
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(tagId);
    document.head.append(s);
  };
{
  const c = $('ck');
  let v = null;
  try {
    v = localStorage.getItem('vora-visits');
  } catch {}
  const sh = (o) => {
    c.hidden = !o;
    document.body.classList.toggle('cko', o);
  };
  if (v === 'yes') count(true);
  if (tagId && !v) setTimeout(() => sh(true), 2500);
  all('[data-v]', c).forEach(
    (b) =>
      (b.onclick = () => {
        try {
          localStorage.setItem('vora-visits', b.dataset.v);
        } catch {}
        count(b.dataset.v === 'yes');
        sh(false);
      }),
  );
  all('[data-ck]').forEach(
    (b) =>
      (b.onclick = () => {
        sh(true);
        c.querySelector('button').focus();
      }),
  );
}
{
  const ed = () =>
    all('.edt').forEach((e) => {
      const r = e.getBoundingClientRect();
      if (!r.width || r.top > innerHeight * 1.2 || r.bottom < -200) return;
      e.style.setProperty('--w', r.width + 'px');
      const one = innerWidth < 900,
        p = calm.matches
          ? 1
          : Math.min(1, Math.max(0, (innerHeight * 0.82 - r.top) / (innerHeight * 0.55)));
      e.style.setProperty('--p', p.toFixed(4));
      all('li', e).forEach((l, k) => {
        const t = l.getBoundingClientRect().top,
          q = calm.matches ? 1 : one ? (innerHeight * 0.86 - t) / (innerHeight * 0.42) : p * 4 - k;
        l.style.setProperty('--q', Math.min(1, Math.max(0, q)).toFixed(3));
      });
    });
  const tc = () => {
    const g = document.querySelector('.page.on .lgx');
    if (!g) return;
    const t = g.closest('.page').querySelector('.lgt'),
      on = t.querySelector('[aria-current]');
    if (!t.dataset.x) {
      t.dataset.x = '1';
      t.scrollLeft = on.offsetLeft - t.offsetLeft - 20;
    }
    const s = all('section', g);
    let c = s[0];
    s.forEach((x) => {
      if (x.getBoundingClientRect().top < innerHeight * 0.4) c = x;
    });
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) c = s.at(-1);
    all('.page.on .lgb [data-go]').forEach((b) =>
      b.dataset.go === c.id
        ? b.setAttribute('aria-current', 'true')
        : b.removeAttribute('aria-current'),
    );
  };
  let w = 0;
  const run = () => {
      w = 0;
      ed();
      tc();
    },
    ask = () => {
      if (!w) w = requestAnimationFrame(run);
    };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  ask();
  if (innerWidth < 860) all('.lgb details').forEach((d) => (d.open = false));
}
addEventListener('click', (e) => {
  if (e.target.closest('a[href*="calendly.com"]')) window.gtag?.('event', 'generate_lead');
});
// services page: pick a service and its panel opens
{
  const x = $('svx'),
    L = all('.sx', x),
    wide = matchMedia('(min-width:900px)');
  let t;
  const pick = (e, shut) => {
    const on = e.classList.contains('on'),
      b = e.querySelector('button'),
      y = b.getBoundingClientRect().top;
    if (on && !shut) return;
    L.forEach((o) => {
      const q = o === e && !on;
      o.classList.toggle('on', q);
      o.classList.toggle('go', q);
      o.querySelector('button').setAttribute('aria-expanded', q);
    });
    if (!wide.matches) scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' });
  };
  L.forEach((e) => {
    const b = e.querySelector('button');
    b.onclick = () =>
      wide.matches && e.classList.contains('on')
        ? e.querySelector('a').click()
        : pick(e, !wide.matches);
    b.onpointerenter = (v) => {
      if (v.pointerType === 'mouse' && wide.matches) t = setTimeout(() => pick(e), 90);
    };
    b.onpointerleave = () => clearTimeout(t);
  });
  wide.addEventListener('change', () => {
    if (wide.matches && L[0] && !L.some((e) => e.classList.contains('on'))) pick(L[0]);
  });
}
$('yr').textContent = new Date().getFullYear();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker
    .register('/sw.js')
    .then(async () => {
      const { active } = await navigator.serviceWorker.ready,
        net = navigator.connection;
      if (!net?.saveData && !/2g/.test(net?.effectiveType || ''))
        setTimeout(() => active.postMessage('save-site'), 4000);
    })
    .catch(() => {});
}
