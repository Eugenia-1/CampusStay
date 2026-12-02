const $ = (s, e = document) => e.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ghs = (n) => 'GH₵' + Number(n).toLocaleString('en-GH', { maximumFractionDigits: 2 });
const qs = new URLSearchParams(location.search);
const tags = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean).map((x) => `<span class="tag">${esc(x)}</span>`).join('');
const years = () => { const d = new Date(), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return [`${y}/${y + 1}`, `${y + 1}/${y + 2}`]; };
async function api(path, o = {}) {
  const opt = { method: o.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (o.body instanceof FormData) opt.body = o.body; else if (o.body) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(o.body); }
  const r = await fetch('/api' + path, opt), d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'Request failed'), { status: r.status });
  return d;
}
function toast(msg, err) {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.append(t); }
  const d = document.createElement('div'); if (err) d.className = 'err'; d.textContent = msg; t.append(d); setTimeout(() => d.remove(), 4500);
}
const fail = (e) => toast(e.message, true);
const badge = (s) => `<span class="tag ${{ confirmed: 'ok', paid: 'ok', pending: 'warn', unpaid: 'warn', cancelled: 'bad', expired: 'bad', failed: 'bad', abandoned: 'bad', refund_pending: 'warn' }[s] || ''}">${esc(String(s).replace('_', ' '))}</span>`;
async function layout(requireRole) {
  const { user } = await api('/auth/me').catch(() => ({ user: null }));
  const dash = user ? (user.role === 'manager' ? 'manager-dashboard.html' : 'student-dashboard.html') : null;
  document.body.insertAdjacentHTML('afterbegin', `<header class="top"><div class="wrap"><a class="logo" href="/">Campus<span>Stay</span></a><nav>
    <a href="/">Home</a><a href="/hostels.html">Find Hostels</a><a href="/about.html">About</a>
    ${user ? `<a href="/${dash}">Dashboard</a><a href="#" id="logout">Logout (${esc(user.fullName.split(' ')[0])})</a>` : '<a href="/login.html">Login</a><a class="btn alt sm" href="/register.html">Register</a>'}</nav></div></header>`);
  document.body.insertAdjacentHTML('beforeend', `<footer><div class="wrap">© CampusStay — student accommodation in Ghana. <a style="color:#fff" href="/register.html?role=manager">List your hostel</a> · <a style="color:#fff" href="/about.html">About</a></div></footer>`);
  const lo = $('#logout'); if (lo) lo.onclick = async (e) => { e.preventDefault(); await api('/auth/logout', { method: 'POST' }); location.href = '/'; };
  if (requireRole && (!user || user.role !== requireRole)) { location.href = '/login.html?next=' + encodeURIComponent(location.pathname + location.search); return null; }
  return user;
}
function hostelCard(h, compare) {
  const avail = h.available_rooms > 0;
  return `<div class="card hcard">${h.photo ? `<img loading="lazy" src="/uploads/${esc(h.photo)}" alt="${esc(h.name)}">` : '<div class="ph">No photo yet</div>'}
  <div class="b"><a href="/hostel-details.html?id=${h.id}"><b>${esc(h.name)}</b></a><div>${esc(h.university)} · ${esc(h.location)}</div>
  <div>${h.room_count ? `From <span class="price">${ghs(h.min_semester)}</span>/semester · <span class="price">${ghs(h.min_year)}</span>/year` : 'No rooms listed yet'}</div>
  <div>${(h.occupancies || '').split(',').filter(Boolean).sort().map((o) => `<span class="tag">${o} in a room</span>`).join('')}</div><div>${tags(h.facilities)}</div>
  <div>${avail ? `<span class="tag ok">${h.available_rooms} room(s) available</span>` : '<span class="tag bad">Fully booked / none listed</span>'}</div>
  <div class="row" style="margin-top:auto"><a class="btn sm" href="/hostel-details.html?id=${h.id}">View rooms</a>${compare ? `<label class="chk"><input type="checkbox" class="cmp" value="${h.id}" style="width:auto"> Compare</label>` : ''}</div></div></div>`;
}
