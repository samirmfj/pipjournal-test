// Keeps the browser copy and the server in step. Unsent changes are retried.
const post = (url, body) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
let synced = JSON.parse(localStorage.getItem('pj_synced') || '{}'), queue = Promise.resolve(), ready = false;
const saveLocal = saveData;
saveData = () => { saveLocal(); if (ready) queue = queue.then(push); };
async function push() {
  const now = Object.fromEntries(trades.map(t => [t.id, JSON.stringify(t)]));
  const upsert = trades.filter(t => synced[t.id] !== now[t.id]);
  const remove = Object.keys(synced).filter(id => !(id in now));
  try {
    for (let i = 0; i === 0 || i < upsert.length; i += 500) {
      const r = await post('/api/data', { upsert: upsert.slice(i, i + 500), remove: i ? [] : remove, settings });
      if (!r.ok) throw new Error(r.status);
    }
    synced = now; localStorage.setItem('pj_synced', JSON.stringify(now));
    return true;
  } catch (e) { showToast('Not synced yet. Saved on this device.'); return false; }
}
async function start(id) {
  const owner = localStorage.getItem('pj_user');
  if (owner && owner !== String(id)) { trades = []; synced = {}; saveLocal(); localStorage.removeItem('pj_synced'); }
  localStorage.setItem('pj_user', id);
  document.getElementById('login').style.display = 'none';
  const pending = trades.some(t => synced[t.id] !== JSON.stringify(t)) || Object.keys(synced).some(k => !trades.some(t => t.id === k));
  if (pending && !(await push())) { ready = true; return; }
  const r = await fetch('/api/data'); if (!r.ok) return;
  const d = await r.json();
  trades = d.trades.map(clean); Object.assign(settings, d.settings);
  synced = Object.fromEntries(trades.map(t => [t.id, JSON.stringify(t)]));
  localStorage.setItem('pj_synced', JSON.stringify(synced));
  acctBalance.value = settings.balance; riskPercent.value = settings.riskPercent;
  saveLocal(); ready = true; renderAll();
}
async function auth(action) {
  const buttons = document.querySelectorAll('#login button');
  loginError.textContent = '';
  buttons.forEach(b => b.disabled = true);
  try {
    const r = await post('/api/auth', { action, email: email.value, password: password.value });
    const d = await r.json().catch(() => ({}));
    if (r.ok) return start(d.id);
    loginError.textContent = d.error || 'Server error. Try again.';
  } catch (e) {
    loginError.textContent = 'Cannot reach the server. Check your connection.';
  } finally {
    buttons.forEach(b => b.disabled = false);
  }
}
async function logout() {
  if (!(await push()) && !confirm('Some changes are not synced and will be lost. Sign out?')) return;
  await post('/api/auth', { action: 'logout' });
  ['pj3_trades', 'pj3_settings', 'pj_synced', 'pj_user'].forEach(k => localStorage.removeItem(k));
  location.reload();
}
document.addEventListener('DOMContentLoaded', async () => {
  const r = await fetch('/api/auth').catch(() => null);
  if (r?.ok) start((await r.json()).id);
  else if (!r && localStorage.getItem('pj_user')) document.getElementById('login').style.display = 'none';
  document.getElementById('login').style.visibility = 'visible';
});

// Screenshots are shrunk in the browser, then stored on the server
let formImages = [];
function showThumbs() {
  thumbs.innerHTML = formImages.map((id, i) => `<img src="/api/images?id=${id}" alt="Screenshot, tap to remove" onclick="formImages.splice(${i},1);showThumbs()">`).join('');
}
async function addImages(input) {
  saveBtn.disabled = true;
  try {
    for (const file of [...input.files].slice(0, 3 - formImages.length)) {
      const bmp = await createImageBitmap(file), k = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
      const c = Object.assign(document.createElement('canvas'), { width: bmp.width * k, height: bmp.height * k });
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const r = await post('/api/images', { tradeId: editingId, data: c.toDataURL('image/jpeg', 0.75).split(',')[1] });
      if (!r.ok) throw new Error(r.status);
      formImages.push((await r.json()).id); showThumbs();
    }
  } catch (e) { showToast('Image upload failed. Check your connection.'); }
  saveBtn.disabled = false; input.value = '';
}
// Opens the print dialog, where "Save as PDF" makes the file
function printReport(html) {
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;width:0;height:0;border:0';
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); };
  f.srcdoc = html; document.body.appendChild(f);
  setTimeout(() => f.remove(), 120000);
}
