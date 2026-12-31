'use strict';
/*
 * Happy New Year Wish Cards — zero-dependency Node.js server.
 * Data: data/db.json + uploads/ folder. Admin password: ADMIN_PASSWORD env var.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { URL } = require('url');

const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DATA_DIR = path.join(ROOT, 'data');
const UPLOAD_DIR = path.join(ROOT, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');

// ---- tiny .env loader (real environment variables win) ----
try {
  const envText = fs.readFileSync(path.join(ROOT, '.env'), 'utf8');
  for (const line of envText.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
} catch (_) { /* no .env file — fine */ }

const PORT = Number(process.env.PORT || 3000);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
if (!ADMIN_PASSWORD) {
  console.warn('WARNING: ADMIN_PASSWORD is not set. Admin login is disabled until you set it (see .env.example).');
}

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---- JSON database ----
let db = { cards: [] };
try {
  const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  if (parsed && Array.isArray(parsed.cards)) db = parsed;
} catch (_) { /* fresh database */ }

let saveTimer = null;
function saveDb() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const tmp = DB_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
    fs.renameSync(tmp, DB_FILE);
  }, 30);
}

// ---- helpers ----
const RELATIONSHIPS = ['friend', 'partner', 'parent', 'family', 'sibling', 'teacher'];
const REACTION_TYPES = ['heart', 'love', 'hug', 'sparkle'];
const MAX_BODY = 4 * 1024 * 1024;       // 4 MB request cap
const MAX_PHOTO = 2.5 * 1024 * 1024;    // 2.5 MB decoded photo cap
const sessions = new Map();              // token -> expiry timestamp

function token(bytes) {
  return crypto.randomBytes(bytes).toString('base64url');
}
function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
function sendJson(res, status, obj, extraHeaders) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  }, extraHeaders || {}));
  res.end(body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('too large'), { status: 413 })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch (_) { reject(Object.assign(new Error('bad json'), { status: 400 })); }
    });
    req.on('error', reject);
  });
}
function parseCookies(req) {
  const out = {};
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}
function isAdmin(req) {
  const t = parseCookies(req).admin_session;
  if (!t) return false;
  const exp = sessions.get(t);
  if (!exp || exp < Date.now()) { sessions.delete(t); return false; }
  return true;
}
function passwordMatches(given) {
  if (!ADMIN_PASSWORD || typeof given !== 'string' || !given) return false;
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  return crypto.timingSafeEqual(a, b);
}
function publicCard(card) {
  return {
    id: card.id, code: card.code, recipient: card.recipient,
    relationship: card.relationship, message: card.message, sender: card.sender,
    photoUrl: card.photo ? '/uploads/' + card.photo : null,
    reactions: card.reactions, disabled: !!card.disabled, createdAt: card.createdAt
  };
}
function validateCardInput(body, partial) {
  const out = {};
  if (!partial || body.recipient !== undefined) {
    out.recipient = cleanText(body.recipient, 60);
    if (!out.recipient) return { error: 'প্রাপকের নাম দাও।' };
  }
  if (!partial || body.relationship !== undefined) {
    out.relationship = RELATIONSHIPS.includes(body.relationship) ? body.relationship : 'friend';
  }
  if (!partial || body.message !== undefined) {
    out.message = cleanText(body.message, 600);
    if (!out.message) return { error: 'একটা মিষ্টি বার্তা লেখো।' };
  }
  if (!partial || body.sender !== undefined) {
    out.sender = cleanText(body.sender, 60);
  }
  return { value: out };
}
function savePhoto(dataUrl, cardId) {
  if (typeof dataUrl !== 'string' || !dataUrl) return null;
  const m = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
  if (!m) throw Object.assign(new Error('ছবির ধরন ঠিক নয়। JPG, PNG বা WebP ছবি দাও।'), { status: 400 });
  const buf = Buffer.from(m[2], 'base64');
  if (!buf.length || buf.length > MAX_PHOTO) {
    throw Object.assign(new Error('ছবিটা অনেক বড়। ছোট ছবি দাও।'), { status: 400 });
  }
  const ext = m[1] === 'jpeg' ? 'jpg' : m[1];
  const name = cardId + '-' + token(6) + '.' + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), buf);
  return name;
}
function removePhoto(name) {
  if (!name) return;
  const safe = path.basename(name);
  fs.unlink(path.join(UPLOAD_DIR, safe), () => {});
}

// ---- API ----
async function handleApi(req, res, url) {
  const parts = url.pathname.split('/').filter(Boolean); // ['api', ...]
  const method = req.method;

  // POST /api/cards — create (normal user)
  if (method === 'POST' && url.pathname === '/api/cards') {
    const body = await readBody(req);
    const v = validateCardInput(body, false);
    if (v.error) return sendJson(res, 400, { error: v.error });
    let creatorToken = cleanText(body.creatorToken, 128);
    if (!/^[A-Za-z0-9_-]{16,128}$/.test(creatorToken)) creatorToken = token(24);
    const card = Object.assign({
      id: token(9), code: token(18), creatorToken,
      photo: null, reactions: { heart: 0, love: 0, hug: 0, sparkle: 0 },
      disabled: false, createdAt: new Date().toISOString()
    }, v.value);
    try { card.photo = savePhoto(body.photoDataUrl, card.id); }
    catch (e) { return sendJson(res, e.status || 400, { error: e.message }); }
    db.cards.push(card);
    saveDb();
    return sendJson(res, 201, { card: publicCard(card), creatorToken });
  }

  // GET /api/cards/mine — creator's own cards only
  if (method === 'GET' && url.pathname === '/api/cards/mine') {
    const t = req.headers['x-creator-token'] || '';
    if (!t) return sendJson(res, 200, { cards: [] });
    const mine = db.cards.filter((c) => c.creatorToken === t)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(publicCard);
    return sendJson(res, 200, { cards: mine });
  }

  // GET /api/cards/:code — recipient view (only this card)
  if (method === 'GET' && parts.length === 3 && parts[1] === 'cards') {
    const card = db.cards.find((c) => c.code === parts[2]);
    if (!card || card.disabled) return sendJson(res, 404, { error: 'এই উইশটা পাওয়া যাচ্ছে না।' });
    return sendJson(res, 200, { card: publicCard(card) });
  }

  // POST /api/cards/:code/react
  if (method === 'POST' && parts.length === 4 && parts[1] === 'cards' && parts[3] === 'react') {
    const body = await readBody(req);
    const card = db.cards.find((c) => c.code === parts[2]);
    if (!card || card.disabled) return sendJson(res, 404, { error: 'এই উইশটা পাওয়া যাচ্ছে না।' });
    const type = REACTION_TYPES.includes(body.type) ? body.type : 'heart';
    card.reactions[type] = (card.reactions[type] || 0) + 1;
    saveDb();
    return sendJson(res, 200, { reactions: card.reactions });
  }

  // PATCH/DELETE /api/cards/by-id/:id — creator manages own card
  if ((method === 'PATCH' || method === 'DELETE') && parts.length === 4 && parts[1] === 'cards' && parts[2] === 'by-id') {
    const t = req.headers['x-creator-token'] || '';
    const idx = db.cards.findIndex((c) => c.id === parts[3]);
    if (idx < 0 || !t || db.cards[idx].creatorToken !== t) {
      return sendJson(res, 404, { error: 'কার্ডটা পাওয়া যাচ্ছে না।' });
    }
    if (method === 'DELETE') {
      removePhoto(db.cards[idx].photo);
      db.cards.splice(idx, 1);
      saveDb();
      return sendJson(res, 200, { ok: true });
    }
    const body = await readBody(req);
    const v = validateCardInput(body, true);
    if (v.error) return sendJson(res, 400, { error: v.error });
    Object.assign(db.cards[idx], v.value);
    if (body.photoDataUrl !== undefined) {
      try {
        const name = savePhoto(body.photoDataUrl, db.cards[idx].id);
        removePhoto(db.cards[idx].photo);
        db.cards[idx].photo = name;
      } catch (e) { return sendJson(res, e.status || 400, { error: e.message }); }
    }
    saveDb();
    return sendJson(res, 200, { card: publicCard(db.cards[idx]) });
  }

  // ---- Admin ----
  if (method === 'POST' && url.pathname === '/api/admin/login') {
    const body = await readBody(req);
    if (!passwordMatches(body.password)) {
      return sendJson(res, 401, { error: 'Password ঠিক হয়নি, আবার চেষ্টা করো।' });
    }
    const t = token(32);
    sessions.set(t, Date.now() + 1000 * 60 * 60 * 12);
    return sendJson(res, 200, { ok: true }, {
      'Set-Cookie': 'admin_session=' + t + '; HttpOnly; Path=/; SameSite=Lax; Max-Age=43200'
    });
  }
  if (method === 'POST' && url.pathname === '/api/admin/logout') {
    const t = parseCookies(req).admin_session;
    if (t) sessions.delete(t);
    return sendJson(res, 200, { ok: true }, {
      'Set-Cookie': 'admin_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0'
    });
  }
  if (url.pathname.startsWith('/api/admin/')) {
    if (!isAdmin(req)) return sendJson(res, 401, { error: 'Admin login লাগবে।' });

    if (method === 'GET' && url.pathname === '/api/admin/cards') {
      const q = (url.searchParams.get('q') || '').toLowerCase();
      let cards = db.cards.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (q) cards = cards.filter((c) =>
        [c.recipient, c.sender, c.message, c.relationship, c.code]
          .join(' ').toLowerCase().includes(q));
      return sendJson(res, 200, { cards: cards.map(publicCard), total: db.cards.length });
    }
    if ((method === 'PATCH' || method === 'DELETE') && parts.length === 4 && parts[1] === 'admin' && parts[2] === 'cards') {
      const idx = db.cards.findIndex((c) => c.id === parts[3]);
      if (idx < 0) return sendJson(res, 404, { error: 'কার্ডটা পাওয়া যাচ্ছে না।' });
      if (method === 'DELETE') {
        removePhoto(db.cards[idx].photo);
        db.cards.splice(idx, 1);
        saveDb();
        return sendJson(res, 200, { ok: true });
      }
      const body = await readBody(req);
      const v = validateCardInput(body, true);
      if (v.error) return sendJson(res, 400, { error: v.error });
      Object.assign(db.cards[idx], v.value);
      if (typeof body.disabled === 'boolean') db.cards[idx].disabled = body.disabled;
      saveDb();
      return sendJson(res, 200, { card: publicCard(db.cards[idx]) });
    }
  }

  return sendJson(res, 404, { error: 'Not found' });
}

// ---- static files ----
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};
function serveFile(res, filePath) {
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Not found'); }
    res.writeHead(200, {
      'Content-Type': MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname);

    if (pathname.startsWith('/api/')) return await handleApi(req, res, url);

    if (pathname.startsWith('/uploads/')) {
      const name = path.basename(pathname);
      if (!/^[A-Za-z0-9_-]+\.(jpg|png|webp)$/.test(name)) {
        res.writeHead(404); return res.end('Not found');
      }
      return serveFile(res, path.join(UPLOAD_DIR, name));
    }

    // SPA routes: home, hidden admin, private wish link
    if (pathname === '/' || pathname === '/admin' || pathname.startsWith('/wish/')) {
      return serveFile(res, path.join(PUBLIC_DIR, 'index.html'));
    }

    const filePath = path.normalize(path.join(PUBLIC_DIR, pathname));
    if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
    return serveFile(res, filePath);
  } catch (e) {
    return sendJson(res, e.status || 500, { error: e.status ? e.message : 'Server error' });
  }
});

server.listen(PORT, () => {
  console.log('Happy New Year Wish Cards running at http://localhost:' + PORT);
  console.log('Admin panel: http://localhost:' + PORT + '/admin');
});
