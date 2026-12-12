// เว็บแอปตัวอย่างสำหรับ workshop (ไม่มี dependency ภายนอก)
// ใช้เพื่อการเรียนรู้เท่านั้น: token ไม่ปลอดภัย
// ใช้งาน (base64) เพื่อให้ server ไม่ต้องจำ session
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = Number(process.env.PORT ?? 3100);
const ENV_NAME = process.env.ENV_NAME ?? 'local';
const FIXED_LATENCY = process.env.LATENCY ? Number(process.env.LATENCY) : undefined;
const PUBLIC_DIR = join(fileURLToPath(new URL('.', import.meta.url)), 'public');

const USERS = {
  alice: { password: 'password123', role: 'user', name: 'Alice Wonder' },
  bob: { password: 'password123', role: 'user', name: 'Bob Builder' },
  admin: { password: 'admin123', role: 'admin', name: 'Admin Boss' },
};

const seed = () => [
  { id: 1, owner: 'alice', type: 'annual', startDate: '2026-12-21', endDate: '2026-12-25', reason: 'Year end holiday', status: 'approved' },
  { id: 2, owner: 'alice', type: 'sick', startDate: '2026-11-03', endDate: '2026-11-04', reason: 'Flu and fever', status: 'approved' },
  { id: 3, owner: 'alice', type: 'personal', startDate: '2027-01-10', endDate: '2027-01-10', reason: 'Visa appointment', status: 'pending' },
  { id: 4, owner: 'bob', type: 'annual', startDate: '2027-02-01', endDate: '2027-02-05', reason: 'Family trip to Chiang Mai', status: 'pending' },
  { id: 5, owner: 'bob', type: 'sick', startDate: '2026-10-12', endDate: '2026-10-12', reason: 'Dentist appointment', status: 'rejected' },
];
let requests = seed();
let nextId = 100;

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch { resolve({}); }
    });
  });

const makeToken = (username) => Buffer.from(`${username}:${USERS[username].role}`).toString('base64url');
function currentUser(req) {
  const m = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie ?? '');
  if (!m) return null;
  const [username] = Buffer.from(m[1], 'base64url').toString().split(':');
  return USERS[username] ? { username, ...USERS[username] } : null;
}

function validate(b) {
  const errors = {};
  if (!['annual', 'sick', 'personal'].includes(b.type)) errors.type = 'Leave type is required';
  if (!b.startDate) errors.startDate = 'Start date is required';
  if (!b.endDate) errors.endDate = 'End date is required';
  if (b.startDate && b.endDate && b.endDate < b.startDate) errors.endDate = 'End date must be on or after start date';
  if (!b.reason || b.reason.trim().length < 5) errors.reason = 'Reason must be at least 5 characters';
  return errors;
}

async function handleApi(req, res, url) {
  const { pathname } = url;
  const method = req.method;
  const user = currentUser(req);

  // ความหน่วงของ API จำลองสภาพจริง (สุ่ม 150-600ms) ปรับได้ด้วย ?delay= หรือ env LATENCY
  const delay = url.searchParams.get('delay');
  const latency = delay ? Number(delay) : (FIXED_LATENCY ?? 150 + Math.floor(Math.random() * 450));
  await sleep(latency);

  if (pathname === '/api/config' && method === 'GET') return json(res, 200, { env: ENV_NAME });

  if (pathname === '/api/reset' && method === 'POST') {
    requests = seed();
    return json(res, 200, { ok: true });
  }

  if (pathname === '/api/login' && method === 'POST') {
    const { username, password } = await readBody(req);
    const u = USERS[username];
    if (!u || u.password !== password) return json(res, 401, { message: 'Invalid username or password' });
    res.setHeader('Set-Cookie', `session=${makeToken(username)}; Path=/; HttpOnly; SameSite=Lax`);
    return json(res, 200, { username, role: u.role, name: u.name });
  }

  if (pathname === '/api/logout' && method === 'POST') {
    res.setHeader('Set-Cookie', 'session=; Path=/; Max-Age=0');
    return json(res, 200, { ok: true });
  }

  if (!user) return json(res, 401, { message: 'Unauthorized' });

  if (pathname === '/api/me') return json(res, 200, { username: user.username, role: user.role, name: user.name });

  const scoped = () => (user.role === 'admin' ? requests : requests.filter((r) => r.owner === user.username));
  const withName = (r) => ({ ...r, ownerName: USERS[r.owner].name });

  if (pathname === '/api/stats' && method === 'GET') {
    const list = scoped();
    const count = (s) => list.filter((r) => r.status === s).length;
    return json(res, 200, { pending: count('pending'), approved: count('approved'), rejected: count('rejected') });
  }

  if (pathname === '/api/requests' && method === 'GET') {
    const status = url.searchParams.get('status');
    const list = scoped().filter((r) => !status || r.status === status);
    return json(res, 200, list.map(withName));
  }

  if (pathname === '/api/requests' && method === 'POST') {
    const body = await readBody(req);
    const errors = validate(body);
    if (Object.keys(errors).length) return json(res, 422, { errors });
    const created = { id: nextId++, owner: user.username, status: 'pending', type: body.type, startDate: body.startDate, endDate: body.endDate, reason: body.reason.trim() };
    requests.push(created);
    return json(res, 201, withName(created));
  }

  const m = /^\/api\/requests\/(\d+)\/(approve|reject)$/.exec(pathname);
  if (m && method === 'POST') {
    if (user.role !== 'admin') return json(res, 403, { message: 'Forbidden' });
    const item = requests.find((r) => r.id === Number(m[1]));
    if (!item) return json(res, 404, { message: 'Not found' });
    if (item.status !== 'pending') return json(res, 409, { message: 'Request already reviewed' });
    item.status = m[2] === 'approve' ? 'approved' : 'rejected';
    item.reviewedBy = user.username;
    return json(res, 200, withName(item));
  }

  return json(res, 404, { message: 'Not found' });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    let file = url.pathname === '/' ? '/index.html' : url.pathname;
    const full = normalize(join(PUBLIC_DIR, file));
    if (!full.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end(); }
    const data = await readFile(full);
    res.writeHead(200, { 'Content-Type': MIME[extname(full)] ?? 'application/octet-stream' });
    res.end(data);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
});

server.listen(PORT, () => console.log(`Demo web app [${ENV_NAME}] listening on http://localhost:${PORT}`));
