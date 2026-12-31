'use strict';
/* Happy New Year Wish Cards — frontend (no build step, no dependencies). */

const $ = (sel) => document.querySelector(sel);
const ICON_NAMES = new Set([
  'heart', 'sparkles', 'mail', 'gift', 'layers', 'shield', 'search', 'check-circle',
  'download', 'eye', 'pencil', 'play', 'pause', 'trash', 'save', 'link',
  'user-round', 'users', 'image', 'pen-line', 'share', 'calendar-days'
]);
function icon(name, extraClass) {
  if (!ICON_NAMES.has(name)) throw new Error('Unknown icon: ' + name);
  return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') +
    '" aria-hidden="true" focusable="false"><use href="#icon-' + name + '"></use></svg>';
}
const REL = {
  friend:  { label: 'বন্ধু',        grad: 'linear-gradient(150deg,#f59e0b,#ec4899 60%,#8b5cf6)',
             sign: 'তোমার বন্ধু', suggest: 'নতুন বছর তোমার জীবনে হাসি, সাফল্য আর অনেক মজার মুহূর্ত নিয়ে আসুক। বন্ধুত্বটা যেন আরও গভীর হয়। Happy New Year! 🎉' },
  partner: { label: 'প্রিয় মানুষ', grad: 'linear-gradient(150deg,#ff2e7e,#c026d3 60%,#7c3aed)',
             sign: 'ভালোবাসাসহ', suggest: 'নতুন বছরের প্রতিটা দিন তোমার হাসিতে ভরে উঠুক। তুমি পাশে থাকলেই প্রতিটা বছরই আমার কাছে বিশেষ। Happy New Year, প্রিয়! 💖' },
  parent:  { label: 'বাবা-মা',     grad: 'linear-gradient(150deg,#d97706,#b45309 55%,#7c2d12)',
             sign: 'শ্রদ্ধা ও ভালোবাসাসহ', suggest: 'নতুন বছর আপনাদের সুস্থতা, শান্তি আর দীর্ঘ জীবন নিয়ে আসুক। আপনাদের আশীর্বাদই আমার সবচেয়ে বড় শক্তি। Happy New Year! 🙏' },
  family:  { label: 'পরিবার',      grad: 'linear-gradient(150deg,#059669,#0d9488 55%,#2563eb)',
             sign: 'ভালোবাসাসহ', suggest: 'নতুন বছর আমাদের পরিবারে সুখ, শান্তি আর একসাথে থাকার আনন্দ নিয়ে আসুক। Happy New Year! 🏡' },
  sibling: { label: 'ভাই-বোন',    grad: 'linear-gradient(150deg,#ea580c,#db2777 60%,#9333ea)',
             sign: 'তোমার আপনজন', suggest: 'নতুন বছরে তোর সব স্বপ্ন পূরণ হোক, আর আমাদের খুনসুটি যেন কখনো শেষ না হয়। Happy New Year! 🧡' },
  teacher: { label: 'শিক্ষক',      grad: 'linear-gradient(150deg,#2563eb,#7c3aed 60%,#db2777)',
             sign: 'শ্রদ্ধাসহ', suggest: 'নতুন বছর আপনার সুস্থতা ও সাফল্য নিয়ে আসুক। আপনার শেখানো পথেই এগিয়ে যেতে চাই। Happy New Year! 📚' }
};
const REACTIONS = [
  { type: 'heart', emoji: '❤️' }, { type: 'love', emoji: '😍' },
  { type: 'hug', emoji: '🥰' }, { type: 'sparkle', emoji: '💖' }
];

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function toast(msg, iconName) {
  const t = $('#toast');
  t.innerHTML = (iconName ? icon(iconName, 'toast-icon') : '') + '<span>' + esc(msg) + '</span>';
  t.classList.remove('hidden');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.add('hidden'), 2600);
}
async function api(path, opts) {
  const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
  let data = {};
  try { data = await res.json(); } catch (_) {}
  if (!res.ok) throw new Error(data.error || 'কিছু একটা সমস্যা হয়েছে।');
  return data;
}
function creatorToken() { return localStorage.getItem('wish_creator_token') || ''; }
function wishLink(code) { return location.origin + '/wish/' + code; }

/* ---------- floating bokeh: one lightweight canvas, capped ---------- */
(function hearts() {
  const canvas = $('#hearts-canvas');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, particles = [], raf = null, running = false;
  function resize() {
    W = canvas.width = innerWidth;
    H = canvas.height = innerHeight;
    const cap = reduced ? 0 : Math.min(24, Math.max(10, Math.floor(W / 60)));
    while (particles.length < cap) particles.push(spawn(true));
    particles.length = cap;
  }
  function spawn(anywhere) {
    return {
      x: Math.random() * W, y: anywhere ? Math.random() * H : -30,
      s: 1.5 + Math.random() * 3, v: 0.12 + Math.random() * 0.24,
      sway: Math.random() * Math.PI * 2, swayV: 0.004 + Math.random() * 0.01,
      alpha: 0.12 + Math.random() * 0.2
    };
  }
  function drawBokeh(x, y, s, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#e9c98d';
    ctx.shadowColor = '#e9c98d';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(x, y, s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  function frame() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < particles.length; i++) {
      const particle = particles[i];
      particle.y += particle.v; particle.sway += particle.swayV;
      particle.x += Math.sin(particle.sway) * 0.25;
      if (particle.y > H + 12) particles[i] = spawn(false);
      drawBokeh(particle.x, particle.y, particle.s, particle.alpha);
    }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!running && !reduced) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); ctx.clearRect(0, 0, W, H); }
  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { document.hidden ? stop() : start(); });
  resize(); start();
})();

/* ---------- countdown ---------- */
(function countdown() {
  const now = new Date();
  const targetYear = (now.getMonth() === 0 && now.getDate() === 1) ? now.getFullYear() : now.getFullYear() + 1;
  $('#year-badge').innerHTML = icon('calendar-days') + '<span>' + targetYear + '</span>';
  const target = new Date(targetYear, 0, 1, 0, 0, 0);
  const box = $('#countdown');
  function tick() {
    let diff = Math.max(0, target - new Date());
    const d = Math.floor(diff / 86400000); diff %= 86400000;
    const h = Math.floor(diff / 3600000); diff %= 3600000;
    const m = Math.floor(diff / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const cells = [[d, 'দিন'], [h, 'ঘণ্টা'], [m, 'মিনিট'], [s, 'সেকেন্ড']];
    box.innerHTML = cells.map(([n, l]) =>
      '<div class="cell"><span class="num">' + n + '</span><span class="lab">' + l + '</span></div>').join('');
  }
  tick(); setInterval(tick, 1000);
})();

/* ---------- navigation ---------- */
const VIEWS = ['home', 'create', 'my', 'open', 'card', 'admin'];
function show(view) {
  VIEWS.forEach((v) => $('#view-' + v).classList.toggle('hidden', v !== view));
  document.querySelectorAll('#bottom-nav button').forEach((b) =>
    b.classList.toggle('active', b.dataset.nav === view));
  const bare = view === 'admin' || view === 'card';
  $('#bottom-nav').classList.toggle('hidden', view === 'admin');
  $('#topbar').classList.toggle('hidden', bare);
  scrollTo({ top: 0 });
  if (view === 'my') loadMine();
}
document.querySelectorAll('[data-nav]').forEach((el) =>
  el.addEventListener('click', () => { history.pushState({}, '', '/'); show(el.dataset.nav); }));

const howDialog = $('#how-dialog');
$('#how-open').addEventListener('click', () => howDialog.showModal());
$('#how-close').addEventListener('click', () => howDialog.close());
howDialog.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    event.preventDefault();
    howDialog.close();
  }
});
howDialog.addEventListener('click', (event) => {
  if (event.target === howDialog) howDialog.close();
});

/* ---------- photo compression ---------- */
let photoDataUrl = null;
$('#f-photo').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { toast('JPG, PNG বা WebP ছবি দাও।'); return; }
  const img = new Image();
  img.onload = () => {
    const max = 800;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    photoDataUrl = c.toDataURL('image/jpeg', 0.82);
    $('#photo-preview').src = photoDataUrl;
    $('#photo-row').classList.remove('hidden');
    URL.revokeObjectURL(img.src);
  };
  img.onerror = () => toast('ছবিটা পড়া যাচ্ছে না।');
  img.src = URL.createObjectURL(file);
});
$('#photo-remove').addEventListener('click', () => {
  photoDataUrl = null;
  $('#f-photo').value = '';
  $('#photo-row').classList.add('hidden');
});
$('#suggest-btn').addEventListener('click', () => {
  const rel = REL[$('#f-relationship').value] || REL.friend;
  $('#f-message').value = rel.suggest;
});

/* ---------- card rendering ---------- */
function cardHtml(card, withReactions) {
  const rel = REL[card.relationship] || REL.friend;
  const photo = card.photoUrl
    ? '<img class="photo" src="' + esc(card.photoUrl) + '" alt="">'
    : '<div class="photo-fallback">' + icon('user-round', 'fallback-icon') + '</div>';
  const reactions = withReactions
    ? '<div class="reactions">' + REACTIONS.map((r) =>
        '<button class="react-btn" data-react="' + r.type + '" data-code="' + esc(card.code) + '" type="button">' +
        r.emoji + '<b>' + (card.reactions[r.type] || 0) + '</b></button>').join('') + '</div>'
    : '';
  return '<article class="wish-card">' +
    photo +
    '<h2>Happy New Year, ' + esc(card.recipient) + '! ' + icon('sparkles', 'heading-icon') + '</h2>' +
    '<div class="rel">' + icon('users', 'rel-icon') + ' ' + rel.label + 'ের জন্য বিশেষ উইশ</div>' +
    '<p class="msg">' + esc(card.message) + '</p>' +
    (card.sender ? '<div class="from">— ' + rel.sign + ', ' + esc(card.sender) + ' ' + icon('heart', 'signature-icon') + '</div>' : '') +
    reactions + '</article>';
}
function burst(x, y) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'burst-heart';
    s.textContent = ['❤️', '💖', '🥰', '😍'][i % 4];
    s.style.left = x + 'px'; s.style.top = y + 'px';
    s.style.setProperty('--dx', (Math.random() * 170 - 85) + 'px');
    s.style.setProperty('--rot', (Math.random() * 70 - 35) + 'deg');
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1200);
  }
}
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-react]');
  if (!btn) return;
  burst(e.clientX, e.clientY);
  try {
    const data = await api('/api/cards/' + encodeURIComponent(btn.dataset.code) + '/react', {
      method: 'POST', body: JSON.stringify({ type: btn.dataset.react })
    });
    document.querySelectorAll('[data-react]').forEach((b) => {
      b.querySelector('b').textContent = data.reactions[b.dataset.react] || 0;
    });
  } catch (_) { /* reaction is best-effort */ }
});

/* ---------- download card as PNG ---------- */
function wrapText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; }
    else line = test;
  }
  if (line) lines.push(line);
  return lines;
}
async function downloadPng(card) {
  const rel = REL[card.relationship] || REL.friend;
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, W, H);
  const stops = { friend: ['#f59e0b', '#8b5cf6'], partner: ['#ff2e7e', '#7c3aed'],
    parent: ['#d97706', '#7c2d12'], family: ['#059669', '#2563eb'],
    sibling: ['#ea580c', '#9333ea'], teacher: ['#2563eb', '#db2777'] }[card.relationship] || ['#ff2e7e', '#7c3aed'];
  grad.addColorStop(0, stops[0]); grad.addColorStop(1, stops[1]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = 0; i < 46; i++) {
    ctx.beginPath();
    ctx.arc(Math.random() * W, Math.random() * H, 3 + Math.random() * 7, 0, 7);
    ctx.fill();
  }
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  const cx = W / 2;
  if (card.photoUrl) {
    try {
      const img = await new Promise((res, rej) => {
        const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = card.photoUrl;
      });
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, 300, 165, 0, 7); ctx.closePath(); ctx.clip();
      const side = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, cx - 165, 135, 330, 330);
      ctx.restore();
      ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.beginPath(); ctx.arc(cx, 300, 165, 0, 7); ctx.stroke();
    } catch (_) { drawAvatarMark(ctx, cx, 300); }
  } else {
    drawAvatarMark(ctx, cx, 300);
  }
  ctx.font = '800 76px "Baloo Da 2","Hind Siliguri",sans-serif';
  wrapText(ctx, 'Happy New Year, ' + card.recipient + '!', W - 150)
    .forEach((line, i) => ctx.fillText(line, cx, 575 + i * 88));
  ctx.font = '600 42px "Hind Siliguri",sans-serif';
  ctx.fillText(rel.label + 'ের জন্য বিশেষ উইশ', cx, 800);
  ctx.font = '500 46px "Hind Siliguri",sans-serif';
  wrapText(ctx, card.message, W - 190).slice(0, 6)
    .forEach((line, i) => ctx.fillText(line, cx, 895 + i * 66));
  if (card.sender) {
    ctx.font = '700 44px "Hind Siliguri",sans-serif';
    ctx.fillText('— ' + rel.sign + ', ' + card.sender, cx, H - 90);
  }
  const a = document.createElement('a');
  a.download = 'happy-new-year-' + card.recipient.replace(/[^\p{L}\p{N}]+/gu, '-') + '.png';
  a.href = c.toDataURL('image/png');
  a.click();
  toast('কার্ড ডাউনলোড হয়ে গেছে!', 'check-circle');
}

function drawAvatarMark(ctx, cx, cy) {
  ctx.save();
  ctx.strokeStyle = '#e7ca91';
  ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(cx, cy, 165, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy - 40, 48, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy + 120, 88, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

/* ---------- create ---------- */
$('#create-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#create-error');
  const btn = $('#create-submit');
  err.classList.add('hidden');
  btn.disabled = true; btn.textContent = 'তৈরি হচ্ছে...';
  try {
    const data = await api('/api/cards', {
      method: 'POST',
      body: JSON.stringify({
        recipient: $('#f-recipient').value,
        relationship: $('#f-relationship').value,
        message: $('#f-message').value,
        sender: $('#f-sender').value,
        photoDataUrl,
        creatorToken: creatorToken()
      })
    });
    localStorage.setItem('wish_creator_token', data.creatorToken);
    const link = wishLink(data.card.code);
    const box = $('#create-result');
    box.classList.remove('hidden');
    box.innerHTML = '<h3 class="result-title">' + icon('check-circle') + ' কার্ড তৈরি! এখন link-টা পাঠিয়ে দাও</h3>' +
      cardHtml(data.card, false) +
      '<div class="card-panel" style="margin-top:16px">' +
      '<label>গোপন wish link<div class="link-box"><input readonly value="' + esc(link) + '" id="result-link">' +
      '<button class="btn btn-primary" id="copy-link" type="button">Copy</button></div></label>' +
      '<div style="text-align:center">' +
      '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/?text=' +
        encodeURIComponent('🎁 তোমার জন্য একটা Happy New Year সারপ্রাইজ আছে! ' + link) + '">WhatsApp-এ পাঠাও</a>' +
      '<button class="btn" id="result-download" type="button">' + icon('download') + ' কার্ড ডাউনলোড করো</button>' +
      '</div></div>';
    $('#copy-link').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(link); toast('Link copy হয়ে গেছে!', 'check-circle'); }
      catch (_) { $('#result-link').select(); document.execCommand('copy'); toast('Link copy হয়ে গেছে!', 'check-circle'); }
    });
    $('#result-download').addEventListener('click', () => downloadPng(data.card));
    box.scrollIntoView({ behavior: 'smooth' });
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove('hidden');
  } finally {
    btn.disabled = false; btn.innerHTML = icon('heart') + ' কার্ড তৈরি করো';
  }
});

/* ---------- my cards ---------- */
async function loadMine() {
  const list = $('#my-list');
  list.innerHTML = '<p class="muted">লোড হচ্ছে...</p>';
  try {
    const data = await api('/api/cards/mine', { headers: { 'x-creator-token': creatorToken() } });
    if (!data.cards.length) {
      list.innerHTML = '<p class="muted">এখনো কোনো কার্ড বানাওনি। “কার্ড বানাও” থেকে প্রথমটা বানাও ' + icon('mail') + '</p>';
      return;
    }
    list.innerHTML = data.cards.map((card) => miniCard(card, false)).join('');
    bindMiniActions(list, data.cards, false);
  } catch (ex) {
    list.innerHTML = '<p class="error-text">' + esc(ex.message) + '</p>';
  }
}
function miniCard(card, isAdmin) {
  const rel = REL[card.relationship] || REL.friend;
  const thumb = card.photoUrl
    ? '<img src="' + esc(card.photoUrl) + '" alt="">'
    : '<div class="avatar-fallback">' + icon('user-round', 'fallback-icon') + '</div>';
  return '<div class="mini-card" data-id="' + esc(card.id) + '">' +
    '<div class="row">' + thumb + '<div><h3>' + esc(card.recipient) + '</h3>' +
    '<span class="tag">' + icon('users') + ' ' + rel.label + '</span> ' +
    (card.disabled ? '<span class="tag off">বন্ধ আছে</span>' : '') +
    '<p>' + esc(card.message) + '</p>' +
    (card.sender ? '<p>— ' + esc(card.sender) + '</p>' : '') +
    '<p>❤️ ' + (card.reactions.heart || 0) + ' 😍 ' + (card.reactions.love || 0) +
    ' 🥰 ' + (card.reactions.hug || 0) + ' 💖 ' + (card.reactions.sparkle || 0) + '</p></div></div>' +
    '<div class="link-box"><input readonly value="' + esc(wishLink(card.code)) + '">' +
    '<button class="btn btn-small" data-act="copy" type="button">Copy link</button></div>' +
    '<div>' +
    '<button class="btn btn-small" data-act="view" type="button">' + icon('eye') + ' দেখো</button>' +
    '<button class="btn btn-small" data-act="download" type="button">' + icon('download') + ' ডাউনলোড</button>' +
    (isAdmin
      ? '<button class="btn btn-small" data-act="edit" type="button">' + icon('pencil') + ' বদলাও</button>' +
        '<button class="btn btn-small" data-act="toggle" type="button">' + (card.disabled ? icon('play') + ' চালু করো' : icon('pause') + ' বন্ধ করো') + '</button>'
      : '') +
    '<button class="btn btn-small btn-danger" data-act="delete" type="button">' + icon('trash') + ' মোছো</button>' +
    '</div></div>';
}
function bindMiniActions(container, cards, isAdmin) {
  container.querySelectorAll('.mini-card').forEach((el) => {
    const card = cards.find((c) => c.id === el.dataset.id);
    el.querySelectorAll('[data-act]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const act = btn.dataset.act;
        try {
          if (act === 'copy') {
            await navigator.clipboard.writeText(wishLink(card.code));
            toast('Link copy হয়ে গেছে!', 'check-circle');
          } else if (act === 'view') {
            openGift(card);
          } else if (act === 'download') {
            downloadPng(card);
          } else if (act === 'delete') {
            if (!confirm(card.recipient + '-এর কার্ডটা মুছে ফেলবে?')) return;
            if (isAdmin) await api('/api/admin/cards/' + card.id, { method: 'DELETE' });
            else await api('/api/cards/by-id/' + card.id, {
              method: 'DELETE', headers: { 'x-creator-token': creatorToken() } });
            toast('কার্ড মোছা হয়েছে', 'check-circle');
            isAdmin ? loadAdmin() : loadMine();
          } else if (act === 'toggle') {
            await api('/api/admin/cards/' + card.id, {
              method: 'PATCH', body: JSON.stringify({ disabled: !card.disabled }) });
            loadAdmin();
          } else if (act === 'edit') {
            showAdminEdit(card);
          }
        } catch (ex) { toast(ex.message); }
      });
    });
  });
}

/* ---------- open wish / gift ---------- */
function extractCode(input) {
  const s = String(input || '').trim();
  const m = s.match(/\/wish\/([A-Za-z0-9_-]+)/) || s.match(/#w=([A-Za-z0-9_-]+)/);
  return m ? m[1] : s;
}
async function openByCode(code) {
  const data = await api('/api/cards/' + encodeURIComponent(code));
  openGift(data.card);
}
function openGift(card) {
  show('card');
  const wrap = $('#gift-wrap');
  wrap.innerHTML = '<div class="gift">' +
    '<p class="muted">' + icon('gift') + ' তোমার জন্য একটা সারপ্রাইজ আছে, ' + esc(card.recipient) + '!</p>' +
    '<button class="gift-box" id="gift-box" type="button" aria-label="Gift খোলো">' + icon('gift') + '</button>' +
    '<p>Gift-টায় tap করো ' + icon('heart') + '</p></div>';
  $('#gift-box').addEventListener('click', (e) => {
    burst(e.clientX, e.clientY);
    wrap.innerHTML = cardHtml(card, true) +
      '<div class="card-actions">' +
      '<button class="btn btn-primary" id="card-download" type="button">' + icon('download') + ' কার্ড ডাউনলোড করো</button>' +
      '<button class="btn" id="make-own" type="button">' + icon('mail') + ' আমিও কার্ড বানাই</button></div>';
    $('#card-download').addEventListener('click', () => downloadPng(card));
    $('#make-own').addEventListener('click', () => { history.pushState({}, '', '/'); show('create'); });
  });
}
$('#open-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#open-error');
  err.classList.add('hidden');
  try { await openByCode(extractCode($('#open-input').value)); }
  catch (ex) { err.textContent = ex.message; err.classList.remove('hidden'); }
});

/* ---------- admin (hidden /admin route only) ---------- */
$('#admin-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#admin-error');
  err.classList.add('hidden');
  try {
    await api('/api/admin/login', {
      method: 'POST', body: JSON.stringify({ password: $('#admin-password').value }) });
    $('#admin-password').value = '';
    $('#admin-login').classList.add('hidden');
    $('#admin-panel').classList.remove('hidden');
    loadAdmin();
  } catch (ex) {
    err.textContent = ex.message;
    err.classList.remove('hidden');
    const form = $('#admin-login');
    form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
  }
});
$('#admin-logout').addEventListener('click', async () => {
  await api('/api/admin/logout', { method: 'POST', body: '{}' }).catch(() => {});
  $('#admin-panel').classList.add('hidden');
  $('#admin-login').classList.remove('hidden');
});
let adminSearchTimer = null;
$('#admin-search').addEventListener('input', () => {
  clearTimeout(adminSearchTimer);
  adminSearchTimer = setTimeout(loadAdmin, 300);
});
async function loadAdmin() {
  const list = $('#admin-list');
  try {
    const q = encodeURIComponent($('#admin-search').value.trim());
    const data = await api('/api/admin/cards?q=' + q);
    $('#admin-stats').textContent = 'মোট কার্ড: ' + data.total + ' • দেখাচ্ছে: ' + data.cards.length;
    list.innerHTML = data.cards.length
      ? data.cards.map((c) => miniCard(c, true)).join('')
      : '<p class="muted">কোনো কার্ড পাওয়া যায়নি।</p>';
    bindMiniActions(list, data.cards, true);
  } catch (ex) {
    if (/login/i.test(ex.message)) {
      $('#admin-panel').classList.add('hidden');
      $('#admin-login').classList.remove('hidden');
    } else toast(ex.message);
  }
}
function showAdminEdit(card) {
  const box = $('#admin-edit');
  box.classList.remove('hidden');
  box.innerHTML = '<h3>' + icon('pencil') + ' কার্ড বদলাও</h3>' +
    '<label>নাম<input id="ae-recipient" maxlength="60" value="' + esc(card.recipient) + '"></label>' +
    '<label>সম্পর্ক<select id="ae-relationship">' +
      Object.entries(REL).map(([k, v]) =>
        '<option value="' + k + '"' + (k === card.relationship ? ' selected' : '') + '>' + v.label + '</option>').join('') +
    '</select></label>' +
    '<label>বার্তা<textarea id="ae-message" rows="3" maxlength="600">' + esc(card.message) + '</textarea></label>' +
    '<label>প্রেরক<input id="ae-sender" maxlength="60" value="' + esc(card.sender) + '"></label>' +
    '<div><button class="btn btn-primary" id="ae-save" type="button">' + icon('save') + ' Save করো</button>' +
    '<button class="btn" id="ae-cancel" type="button">বাদ দাও</button></div>';
  box.scrollIntoView({ behavior: 'smooth' });
  $('#ae-cancel').addEventListener('click', () => box.classList.add('hidden'));
  $('#ae-save').addEventListener('click', async () => {
    try {
      await api('/api/admin/cards/' + card.id, {
        method: 'PATCH',
        body: JSON.stringify({
          recipient: $('#ae-recipient').value,
          relationship: $('#ae-relationship').value,
          message: $('#ae-message').value,
          sender: $('#ae-sender').value
        })
      });
      box.classList.add('hidden');
      toast('কার্ড বদলানো হয়েছে', 'check-circle');
      loadAdmin();
    } catch (ex) { toast(ex.message); }
  });
}

/* ---------- routing ---------- */
async function route() {
  if (location.hash === '#admin') { history.replaceState({}, '', '/admin'); }
  if (location.pathname === '/admin') { show('admin'); return; }
  const wishMatch = location.pathname.match(/^\/wish\/([A-Za-z0-9_-]+)/);
  const hashMatch = location.hash.match(/#w=([A-Za-z0-9_-]+)/);
  const code = wishMatch ? wishMatch[1] : (hashMatch ? hashMatch[1] : null);
  if (code) {
    try { await openByCode(code); return; }
    catch (ex) { show('open'); const err = $('#open-error'); err.textContent = ex.message; err.classList.remove('hidden'); return; }
  }
  show('home');
}
addEventListener('popstate', route);
route();
