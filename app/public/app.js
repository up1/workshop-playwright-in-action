// helper ที่ใช้ร่วมกันทุกหน้า
export async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.message ?? 'Request failed'); e.status = res.status; e.data = data; throw e; }
  return data;
}

export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(message, ms = 3000) {
  const t = el(`<div class="toast" role="status">${esc(message)}</div>`);
  document.body.append(t);
  setTimeout(() => t.remove(), ms);
}

// สร้าง header + ตรวจ login (redirect ไป /login.html ถ้ายังไม่ login)
export async function initShell({ active, requireRole } = {}) {
  let me;
  try { me = await api('/api/me'); } catch { location.href = '/login.html'; return null; }
  const cfg = await api('/api/config').catch(() => ({ env: 'unknown' }));
  const link = (href, label, key) => `<a href="${href}" ${active === key ? 'aria-current="page"' : ''}>${label}</a>`;
  const header = document.getElementById('app-header');
  header.className = 'app';
  header.innerHTML = `
    <a class="brand" href="/">LeaveHub</a>
    <span class="env-badge" data-testid="env-badge">${esc(cfg.env)}</span>
    <nav aria-label="Main">
      ${link('/', 'Dashboard', 'dashboard')}
      ${link('/new-request.html', 'New request', 'new')}
      ${me.role === 'admin' ? link('/admin.html', 'Admin', 'admin') : ''}
    </nav>
    <div class="user-box">
      <span data-testid="user-name">${esc(me.name)}</span>
      <button id="logout">Sign out</button>
    </div>`;
  header.querySelector('#logout').addEventListener('click', async () => {
    await api('/api/logout', { method: 'POST' });
    localStorage.removeItem('displayName');
    location.href = '/login.html';
  });
  localStorage.setItem('displayName', me.name);
  return me;
}
