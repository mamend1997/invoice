(() => {
  const STORAGE_KEY = 'nota-studio-draft-v1';
  const HISTORY_KEY = 'nota-studio-history-v1';
  const CLIENTS_KEY = 'nota-studio-clients-v1';
  const CATALOG_KEY = 'nota-studio-catalog-v1';
  const SETTINGS_KEY = 'nota-studio-settings-v1';
  const ORDERS_KEY = 'nota-studio-orders-v1';
  const today = new Date().toISOString().slice(0, 10);
  const makeId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const freshInvoice = () => ({
    id: makeId(), theme: 'corporate', documentType: 'invoice', signatureMode: 'qr', currency: 'IDR', number: `INV-${new Date().getFullYear()}-001`, date: today,
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), status: 'Belum Dibayar',
    profile: { name: 'Ruang Kreatif Studio', tagline: 'Ide baik, hasil berdampak.', email: 'halo@ruangkreatif.id', phone: '+62 812 3456 7890', address: 'Jl. Cendana No. 18, Bandung, Jawa Barat', signerName: 'Ruang Kreatif Studio', signerTitle: 'Pemilik', logo: '', signature: '', stamp: '', accounts: [{ id: makeId(), type: 'Bank', name: 'Mandiri', holder: 'Ruang Kreatif Studio', number: '123 000 456 7890' }, { id: makeId(), type: 'E-Wallet', name: 'DANA', holder: 'Ruang Kreatif', number: '0812 3456 7890' }] },
    client: { name: '', contact: '', address: '' }, items: [{ id: makeId(), name: 'Desain identitas visual', detail: 'Riset, konsep, dan finalisasi aset brand', qty: 1, price: 2500000, date: today, dueDate: '', status: 'Belum Dibayar' }],
    discountEnabled: false, discountMode: 'amount', discountValue: 0, taxEnabled: false, taxRate: 0, paidAmount: 0, note: 'Terima kasih atas kepercayaan Anda. Pembayaran dapat dilakukan melalui rekening yang tertera.'
  });
  const readJSON = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; } catch { return fallback; } };
  const savedDraft = readJSON(STORAGE_KEY, {}) || {};
  let state = { ...freshInvoice(), ...savedDraft };
  state.id ||= makeId();
  state.profile = { ...freshInvoice().profile, ...(state.profile || {}) };
  state.profile.accounts = Array.isArray(state.profile.accounts) ? state.profile.accounts : [];
  state.profile = { signerName: state.profile.name || '', signerTitle: 'Pemilik', logo: '', signature: '', stamp: '', ...state.profile };
  state.client = { name: '', contact: '', address: '', ...(state.client || {}) };
  state.items = Array.isArray(state.items) ? state.items : [];
  state.documentType ||= 'invoice';
  state.signatureMode ||= 'qr';
  let history = readJSON(HISTORY_KEY, []); let clients = readJSON(CLIENTS_KEY, []); let catalog = readJSON(CATALOG_KEY, []);
  let orders = readJSON(ORDERS_KEY, []);
  if (!Array.isArray(history)) history = [];
  if (!Array.isArray(clients)) clients = [];
  if (!Array.isArray(catalog)) catalog = [];
  if (!Array.isArray(orders)) orders = [];
  let settings = { invoicePrefix: 'INV', ...(readJSON(SETTINGS_KEY, {}) || {}) };
  let invoiceFilter = 'all';
  let invoiceSort = { key: 'date', direction: 'desc' };
  let modalSubmitAction = null;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const escapeHTML = (value = '') => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const safeNumber = value => Math.max(0, Number(value) || 0);
  if (!Object.hasOwn(savedDraft, 'discountEnabled')) state.discountEnabled = safeNumber(state.discountValue) > 0;
  if (!Object.hasOwn(savedDraft, 'taxEnabled')) state.taxEnabled = safeNumber(state.taxRate) > 0;
  history.forEach(invoice => { if (!invoice || typeof invoice !== 'object') return; invoice.documentType ||= 'invoice'; invoice.signatureMode ||= 'qr'; invoice.discountEnabled ??= safeNumber(invoice.discountValue) > 0; invoice.taxEnabled ??= safeNumber(invoice.taxRate) > 0; if (invoice.profile) invoice.profile = { ...invoice.profile, logo: '', signature: '', stamp: '' }; });
  const fieldValue = field => field.type === 'checkbox' ? field.checked : field.type === 'number' ? safeNumber(field.value) : field.value;
  const fmtDate = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
  const formatMoney = value => { const number = Number(value) || 0; if (state.currency === 'number') return new Intl.NumberFormat('id-ID').format(Math.round(number)); if (state.currency === 'USD') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(number); return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(number))}`; };
  const calculateTotals = invoice => { const subtotal = (invoice.items || []).reduce((sum, item) => sum + safeNumber(item.qty) * safeNumber(item.price), 0); const discount = invoice.discountEnabled && invoice.discountMode === 'percent' ? subtotal * Math.min(100, safeNumber(invoice.discountValue)) / 100 : invoice.discountEnabled ? Math.min(subtotal, safeNumber(invoice.discountValue)) : 0; const taxable = Math.max(0, subtotal - discount); const tax = invoice.taxEnabled ? taxable * Math.min(100, safeNumber(invoice.taxRate)) / 100 : 0; const total = taxable + tax; const paid = safeNumber(invoice.paidAmount); return { subtotal, discount, tax, total, paid, balance: Math.max(0, total - paid) }; };
  const totals = () => calculateTotals(state);
  const persist = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); upsertInvoice(state); };
  function upsertInvoice(invoice) { const result = calculateTotals(invoice); const record = { ...structuredClone(invoice), _total: result.total, _paid: result.paid, _balance: result.balance, _updatedAt: new Date().toISOString() }; if (record.profile) record.profile = { ...record.profile, logo: '', signature: '', stamp: '' }; const index = history.findIndex(entry => entry.id === record.id || entry.number === record.number); if (index >= 0) history[index] = record; else history.unshift(record); localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
  const showToast = message => { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300); };
  const setPath = (path, value) => { const keys = path.split('.'); let target = state; for (const key of keys.slice(0, -1)) target = target[key]; target[keys.at(-1)] = value; };
  const getPath = path => path.split('.').reduce((value, key) => value?.[key], state);
  const invoiceStatusClass = status => status === 'Lunas' ? 'paid' : status === 'DP' ? 'partial' : status === 'Jatuh Tempo' ? 'overdue' : '';
  function syncFields() { $$('[data-bind]').forEach(field => { const value = getPath(field.dataset.bind); if (document.activeElement !== field) { if (field.type === 'checkbox') field.checked = Boolean(value); else field.value = value ?? ''; } }); syncCurrencyLabels(); $$('.theme-option').forEach(button => { const active = button.dataset.theme === state.theme; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); }); $('#convert-to-invoice').hidden = state.documentType !== 'quotation' || !$('#view-invoice').classList.contains('active'); }
  function syncCurrencyLabels() { const label = state.currency === 'USD' ? 'USD' : state.currency === 'number' ? 'angka' : 'Rp'; $$('.affix-label').forEach(element => { element.textContent = state.currency === 'USD' ? '$' : state.currency === 'number' ? '#' : 'Rp'; }); $$('[data-item-field="price"]').forEach(field => { const caption = field.closest('label')?.querySelector('span'); if (caption) caption.textContent = `Harga satuan (${label})`; }); }
  function renderAccounts() { const markup = state.profile.accounts.map(account => `<div class="account-row" data-account-id="${escapeHTML(account.id)}"><select data-account-field="type" aria-label="Jenis rekening"><option ${account.type === 'Bank' ? 'selected' : ''}>Bank</option><option ${account.type === 'E-Wallet' ? 'selected' : ''}>E-Wallet</option></select><input data-account-field="name" value="${escapeHTML(account.name)}" placeholder="Bank / wallet" aria-label="Nama bank atau wallet"><input data-account-field="number" value="${escapeHTML(account.number)}" placeholder="Nomor rekening / akun" aria-label="Nomor rekening atau akun"><button class="remove-inline" data-remove-account="${escapeHTML(account.id)}" type="button" aria-label="Hapus rekening">×</button><input class="account-holder" data-account-field="holder" value="${escapeHTML(account.holder)}" placeholder="Nama pemilik rekening" aria-label="Nama pemilik rekening" style="grid-column:2 / 4"></div>`).join(''); $('#accounts-editor').innerHTML = markup; $('#settings-accounts-editor').innerHTML = markup; }
  function renderItemsEditor() { $('#items-editor').innerHTML = state.items.map((item, index) => `<div class="item-edit-card" data-item-id="${escapeHTML(item.id)}"><div class="item-card-top"><span class="item-index">BARIS ${String(index + 1).padStart(2, '0')}</span><span class="item-controls"><button type="button" data-move="up" title="Pindah ke atas" aria-label="Pindah ke atas" ${index === 0 ? 'disabled' : ''}>↑</button><button type="button" data-move="down" title="Pindah ke bawah" aria-label="Pindah ke bawah" ${index === state.items.length - 1 ? 'disabled' : ''}>↓</button><button type="button" data-remove-item title="Hapus item" aria-label="Hapus item">×</button></span></div><div class="item-fields"><label class="wide"><span>Jenis tagihan / deskripsi</span><input data-item-field="name" value="${escapeHTML(item.name)}" placeholder="Nama layanan atau item"></label><label class="wide"><span>Keterangan</span><input data-item-field="detail" value="${escapeHTML(item.detail)}" placeholder="Rincian singkat (opsional)"></label><label><span>Qty</span><input type="number" min="0" step="1" data-item-field="qty" value="${escapeHTML(item.qty)}"></label><label><span>Harga satuan (${state.currency === 'USD' ? 'USD' : state.currency === 'number' ? 'angka' : 'Rp'})</span><input type="number" min="0" step="1000" data-item-field="price" value="${escapeHTML(item.price)}"></label></div><div class="item-meta"><label><span>Tanggal dibuat</span><input type="date" data-item-field="date" value="${escapeHTML(item.date || '')}"></label><label><span>Jatuh tempo</span><input type="date" data-item-field="dueDate" value="${escapeHTML(item.dueDate || '')}"></label><label><span>Status</span><select data-item-field="status"><option ${item.status === 'Belum Dibayar' ? 'selected' : ''}>Belum Dibayar</option><option ${item.status === 'DP' ? 'selected' : ''}>DP</option><option ${item.status === 'Lunas' ? 'selected' : ''}>Lunas</option></select></label></div></div>`).join(''); }
  function renderPickers() { $('#client-picker').innerHTML = '<option value="">Pilih klien tersimpan</option>' + clients.map((client, index) => `<option value="${index}">${escapeHTML(client.name)}</option>`).join(''); $('#catalog-picker').innerHTML = '<option value="">Tambah dari katalog layanan</option>' + catalog.map((item, index) => `<option value="${index}">${escapeHTML(item.name)} · ${escapeHTML(item.unit || 'unit')} · ${formatMoney(item.price)}</option>`).join(''); }
  function renderHistory() { $('#history-list').innerHTML = history.length ? history.map((invoice, index) => `<div class="history-row"><button class="history-load" type="button" data-history-load="${index}"><b>${escapeHTML(invoice.number || 'Invoice')}</b><small>${escapeHTML(invoice.client?.name || 'Klien baru')} · ${formatMoney(invoice._total || 0)}</small></button><span class="history-actions"><button type="button" data-history-duplicate="${index}" title="Duplikasi" aria-label="Duplikasi invoice">⧉</button><button type="button" data-history-delete="${index}" title="Hapus" aria-label="Hapus invoice">×</button></span></div>`).join('') : '<p class="history-empty">Invoice tersimpan akan muncul di sini.</p>'; }
  function accountMarkup() { if (!state.profile.accounts.length) return '<span class="payment-chip">Belum ada rekening pembayaran</span>'; return state.profile.accounts.map(account => `<span class="payment-chip"><b>${escapeHTML(account.name || account.type)}</b>${escapeHTML(account.number || '')}${account.holder ? `<br>a.n. ${escapeHTML(account.holder)}` : ''}</span>`).join(''); }
  function renderRows(clean = false) { if (!state.items.length) return '<tr><td class="empty-row" colspan="6">Belum ada item tagihan.</td></tr>'; return state.items.map((item, index) => `<tr><td>${String(index + 1).padStart(2, '0')}</td><td><div class="description-main">${escapeHTML(item.name || 'Item tagihan')}</div>${item.detail ? `<div class="description-detail">${escapeHTML(item.detail)}</div>` : ''}</td>${clean ? `<td>${fmtDate(item.date)}</td><td>${fmtDate(item.dueDate || state.dueDate)}</td><td class="money">${formatMoney(safeNumber(item.qty) * safeNumber(item.price))}</td>` : `<td>${escapeHTML(item.qty)} × ${formatMoney(item.price)}</td><td class="money">${formatMoney(safeNumber(item.qty) * safeNumber(item.price))}</td>`}<td><span class="line-status">${escapeHTML(item.status || state.status)}</span></td></tr>`).join(''); }
  function renderPreview() {
    const { subtotal, discount, tax, total, paid, balance } = totals(); const clean = state.theme === 'clean'; const statusClass = invoiceStatusClass(state.status);
    const subtotalRow = `<div class="summary-row"><span>Tagihan Pokok</span><strong>${formatMoney(subtotal)}</strong></div>`;
    const discountRow = discount ? `<div class="summary-row discount"><span>Potongan / Diskon${state.discountMode === 'percent' ? ` (${safeNumber(state.discountValue)}%)` : ''}</span><strong>− ${formatMoney(discount)}</strong></div>` : '';
    const taxRow = tax ? `<div class="summary-row"><span>Pajak (${safeNumber(state.taxRate)}%)</span><strong>${formatMoney(tax)}</strong></div>` : '';
    const summary = `<div class="summary-box">${subtotalRow}${discountRow}${taxRow}<div class="summary-row total"><span>Total Tagihan</span><strong>${formatMoney(total)}</strong></div><div class="summary-row paid"><span>Jumlah Bayar</span><strong>${formatMoney(paid)}</strong></div><div class="summary-row balance"><span>Sisa Tagihan</span><strong>${formatMoney(balance)}</strong></div></div>`;
    const profileName = escapeHTML(state.profile.name || 'Nama Usaha');
    const header = `<header class="paper-head"><div class="paper-brand">${profileName}</div><p class="paper-tagline">${escapeHTML(state.profile.tagline || '')}</p><div class="paper-title-line"><h2 class="paper-title">INVOICE</h2><div class="paper-number">NOMOR INVOICE<strong>${escapeHTML(state.number || 'INV-0000')}</strong></div></div></header>`;
    const paper = `<div class="${clean ? 'clean-body' : ''} paper-body">${clean ? `<div class="payment-methods"><h3>Metode Pembayaran</h3><div class="payment-chips">${accountMarkup()}</div></div>` : ''}<div class="invoice-parties"><div><div class="party-label">Dari</div><div class="party-name">${profileName}</div><div class="party-info">${escapeHTML(state.profile.address || '')}${state.profile.email ? `<br>${escapeHTML(state.profile.email)}` : ''}${state.profile.phone ? `<br>${escapeHTML(state.profile.phone)}` : ''}</div></div><div><div class="party-label">Untuk</div><div class="party-name">${escapeHTML(state.client.name || 'Nama Klien')}</div><div class="party-info">${escapeHTML(state.client.address || '')}${state.client.contact ? `<br>${escapeHTML(state.client.contact)}` : ''}</div></div><div class="status-block"><div class="party-label">Status Pembayaran</div><span class="status-pill ${statusClass}">${escapeHTML(state.status)}</span></div></div><div class="invoice-dates"><span>Tanggal terbit <b>${fmtDate(state.date)}</b></span><span>Jatuh tempo <b>${fmtDate(state.dueDate)}</b></span></div><table class="invoice-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Qty × Harga</th><th style="text-align:right">Total</th><th>Status</th></tr></thead><tbody>${renderRows()}</tbody></table><div class="clean-table-wrap"><table class="invoice-table clean-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Tanggal Dibuat</th><th>Jatuh Tempo</th><th style="text-align:right">Harga / Total</th><th>Status</th></tr></thead><tbody>${renderRows(true)}</tbody></table></div><div class="summary-area">${summary}</div><div class="bottom-content"><div class="amount-words"><b>Terbilang:</b> ${escapeHTML(numberToWords(Math.round(total)))} rupiah.</div>${state.note ? `<p class="paper-note">${escapeHTML(state.note)}</p>` : ''}<footer class="paper-footer"><span>${escapeHTML(state.profile.email || '')}${state.profile.phone ? `<br>${escapeHTML(state.profile.phone)}` : ''}</span><span class="signature"><span class="signature-space"></span><strong>${profileName}</strong></span></footer></div></div>`;
    const preview = $('#invoice-preview'); preview.className = `invoice-paper theme-${state.theme}`; preview.innerHTML = header + paper;
  }
  function renderPreview() {
    const { subtotal, discount, tax, total, paid, balance } = totals();
    const type = state.documentType || 'invoice';
    const clean = state.theme === 'clean';
    const quote = type === 'quotation';
    const receipt = type === 'receipt';
    const title = quote ? 'PENAWARAN HARGA' : receipt ? 'KUITANSI' : 'INVOICE';
    const numberLabel = quote ? 'NOMOR PENAWARAN' : receipt ? 'NOMOR KUITANSI' : 'NOMOR INVOICE';
    const paymentStatus = invoiceStatus(state);
    const visibleStatus = quote ? 'Penawaran' : receipt ? (paid > 0 ? 'Pembayaran Diterima' : 'Kuitansi') : paymentStatus;
    const statusClass = invoiceStatusClass(paymentStatus);
    const totalLabel = quote ? 'Total Penawaran' : receipt ? 'Jumlah Diterima' : 'Total Tagihan';
    const amountDisplayed = receipt ? paid : total;
    const amountWords = quote ? total : amountDisplayed;
    const discountRow = state.discountEnabled && discount > 0 ? `<div class="summary-row discount"><span>Diskon${state.discountMode === 'percent' ? ` (${safeNumber(state.discountValue)}%)` : ''}</span><strong>− ${formatMoney(discount)}</strong></div>` : '';
    const taxRow = state.taxEnabled && tax > 0 ? `<div class="summary-row"><span>Pajak (${safeNumber(state.taxRate)}%)</span><strong>${formatMoney(tax)}</strong></div>` : '';
    const summary = `<div class="summary-box"><div class="summary-row"><span>${quote ? 'Nilai Sebelum Potongan' : 'Tagihan Pokok'}</span><strong>${formatMoney(subtotal)}</strong></div>${discountRow}${taxRow}<div class="summary-row total"><span>${totalLabel}</span><strong>${formatMoney(amountDisplayed)}</strong></div>${!quote && !receipt ? `<div class="summary-row paid"><span>Jumlah Bayar</span><strong>${formatMoney(paid)}</strong></div><div class="summary-row balance"><span>Sisa Tagihan</span><strong>${formatMoney(balance)}</strong></div>` : ''}</div>`;
    const profileName = escapeHTML(state.profile.name || 'Nama Usaha');
    const logo = state.profile.logo ? `<img class="paper-logo" src="${escapeHTML(state.profile.logo)}" alt="Logo ${profileName}">` : '';
    const dateLabels = quote ? ['Tanggal penawaran', 'Berlaku hingga'] : receipt ? ['Tanggal kuitansi', 'Tanggal diterima'] : ['Tanggal terbit', 'Jatuh tempo'];
    const secondDate = quote ? state.dueDate : receipt ? state.date : state.dueDate;
    const header = `<header class="paper-head"><div class="paper-business">${logo}<div><div class="paper-brand">${profileName}</div><p class="paper-tagline">${escapeHTML(state.profile.tagline || '')}</p></div></div><div class="paper-title-line"><h2 class="paper-title">${title}</h2><div class="paper-number">${numberLabel}<strong>${escapeHTML(state.number || 'INV-0000')}</strong></div></div></header>`;
    const showSignatureImage = ['image', 'combined'].includes(state.signatureMode) && state.profile.signature;
    const showSignatureQR = ['qr', 'combined'].includes(state.signatureMode);
    const statusLabel = quote ? 'Status Penawaran' : receipt ? 'Status Kuitansi' : 'Status Pembayaran';
    const statusPill = `<span class="status-pill ${statusClass}">${escapeHTML(visibleStatus)}</span>`;
    const partyGrid = `<div class="invoice-parties"><div><div class="party-label">Dari</div><div class="party-name">${profileName}</div><div class="party-info">${escapeHTML(state.profile.address || '')}${state.profile.email ? `<br>${escapeHTML(state.profile.email)}` : ''}${state.profile.phone ? `<br>${escapeHTML(state.profile.phone)}` : ''}</div></div><div><div class="party-label">Untuk</div><div class="party-name">${escapeHTML(state.client.company || state.client.name || 'Nama Klien')}</div><div class="party-info">${state.client.company && state.client.name ? `${escapeHTML(state.client.name)}<br>` : ''}${escapeHTML(state.client.address || '')}${state.client.contact ? `<br>${escapeHTML(state.client.contact)}` : ''}</div></div><div class="status-block"><div class="party-label">${statusLabel}</div>${statusPill}</div></div>`;
    const paymentMethods = clean ? `<div class="payment-methods"><h3>Metode Pembayaran</h3><div class="payment-chips">${accountMarkup()}</div></div>` : '';
    const financeDates = `<div class="invoice-dates"><span>${dateLabels[0]} <b>${fmtDate(state.date)}</b></span><span>${dateLabels[1]} <b>${fmtDate(secondDate)}</b></span></div>`;
    const signatureImage = showSignatureImage ? `<img class="signature-image" src="${escapeHTML(state.profile.signature)}" alt="Tanda tangan ${escapeHTML(state.profile.signerName || profileName)}">` : '';
    const stampImage = state.profile.stamp ? `<img class="stamp-image" src="${escapeHTML(state.profile.stamp)}" alt="Stempel usaha">` : '';
    const signatureBlock = state.signatureMode === 'none' ? '' : `<div class="signature-block"><div class="signature-art">${signatureImage}<div id="signature-qr" class="signature-qr" ${showSignatureQR ? '' : 'hidden'}></div>${stampImage}</div><div class="signature-space"></div><strong>${escapeHTML(state.profile.signerName || state.profile.name || '')}</strong><small>${escapeHTML(state.profile.signerTitle || '')}</small></div>`;
    const paper = `<div class="${clean ? 'clean-body' : ''} paper-body">${paymentMethods}${partyGrid}${financeDates}<table class="invoice-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Qty × Harga</th><th style="text-align:right">Total</th><th>Status</th></tr></thead><tbody>${renderRows()}</tbody></table><div class="clean-table-wrap"><table class="invoice-table clean-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Tanggal Dibuat</th><th>Jatuh Tempo</th><th style="text-align:right">Harga / Total</th><th>Status</th></tr></thead><tbody>${renderRows(true)}</tbody></table></div><div class="summary-area">${summary}</div><div class="bottom-content">${quote ? '' : `<div class="amount-words"><b>Terbilang:</b> ${escapeHTML(numberToWords(Math.round(amountWords)))} rupiah.</div>`}${state.note ? `<p class="paper-note">${escapeHTML(state.note)}</p>` : ''}<footer class="paper-footer"><span>${escapeHTML(state.profile.email || '')}${state.profile.phone ? `<br>${escapeHTML(state.profile.phone)}` : ''}</span>${signatureBlock}</footer>${showSignatureQR ? '<p class="verification-disclaimer">QR berisi data dokumen; bukan tanda tangan digital.</p>' : ''}</div></div>`;
    const preview = $('#invoice-preview');
    preview.className = `invoice-paper theme-${state.theme} document-${type}`;
    preview.innerHTML = header + paper;
    $$('.line-status', preview).forEach(element => { element.textContent = quote ? 'Penawaran' : receipt ? 'Diterima' : paymentStatus; });
    renderSignatureQR();
  }
  function verificationPayload() {
    const { total } = totals();
    return { issuer: state.profile.name || '', signer: state.profile.signerName || '', title: state.profile.signerTitle || '', number: state.number || '', type: state.documentType || 'invoice', date: state.date || '', client: state.client.company || state.client.name || '', total, currency: state.currency, status: invoiceStatus(state) };
  }
  function renderSignatureQR() {
    const container = $('#signature-qr');
    if (!container || !['qr', 'combined'].includes(state.signatureMode)) return;
    container.replaceChildren();
    if (typeof QRCode === 'undefined') { container.textContent = 'QR tidak tersedia'; return; }
    const data = verificationPayload();
    const proof = encodeURIComponent(JSON.stringify(data));
    const base = window.location.origin === 'null' ? window.location.href.split(/[?#]/)[0] : `${window.location.origin}/`;
    const url = `${base}?verify=${encodeURIComponent(state.number || '')}&proof=${proof}`;
    new QRCode(container, { text: url, width: 104, height: 104, colorDark: '#111820', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
  }
  function renderVerificationPage() {
    const params = new URLSearchParams(window.location.search);
    const number = params.get('verify');
    if (!number) return false;
    let proof = null;
    try { proof = JSON.parse(params.get('proof') || 'null'); } catch { proof = null; }
    const stored = history.find(invoice => invoice.number === number);
    const data = stored ? { issuer: stored.profile?.name, number: stored.number, date: stored.date, client: stored.client?.company || stored.client?.name, total: calculateTotals(stored).total, currency: stored.currency, status: invoiceStatus(stored) } : proof;
    const verified = Boolean(data && String(data.number) === number);
    const details = verified ? `<dl class="verify-details"><div><dt>Nomor dokumen</dt><dd>${escapeHTML(number)}</dd></div><div><dt>Penerbit</dt><dd>${escapeHTML(data.issuer || 'Tidak tersedia')}</dd></div><div><dt>Klien</dt><dd>${escapeHTML(data.client || 'Tidak tersedia')}</dd></div><div><dt>Tanggal</dt><dd>${fmtDate(data.date)}</dd></div><div><dt>Total</dt><dd>${moneyFor(data.total, data.currency)}</dd></div><div><dt>Status</dt><dd>${escapeHTML(data.status || 'Tidak tersedia')}</dd></div></dl>` : `<p class="verify-missing">Dokumen dengan nomor ${escapeHTML(number)} tidak ditemukan pada data lokal atau QR ini tidak memuat informasi ringkasan.</p>`;
    document.body.classList.add('verify-mode'); $('#app-pages').hidden = true; $('#verification-page').hidden = false;
    $('#verification-page').innerHTML = `<section class="verify-card ${verified ? 'is-verified' : 'is-missing'}"><div class="verify-mark">${verified ? '✓' : '?'}</div><h1>${verified ? 'Dokumen Terverifikasi Sah' : 'Dokumen Tidak Ditemukan'}</h1><p class="verify-subtitle">${stored ? 'Nomor cocok dengan riwayat perangkat.' : verified ? 'Data berasal dari QR; tidak ditandatangani server.' : 'Periksa nomor dokumen atau tautan QR.'}</p>${details}<a class="verify-home" href="/">Kembali</a></section>`;
    return true;
  }
  function numberToWords(number) {
    const words = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
    const convert = value => { if (value < 12) return words[value]; if (value < 20) return `${convert(value - 10)} belas`; if (value < 100) return `${convert(Math.floor(value / 10))} puluh ${convert(value % 10)}`.trim(); if (value < 200) return `seratus ${convert(value - 100)}`.trim(); if (value < 1000) return `${convert(Math.floor(value / 100))} ratus ${convert(value % 100)}`.trim(); if (value < 2000) return `seribu ${convert(value - 1000)}`.trim(); if (value < 1000000) return `${convert(Math.floor(value / 1000))} ribu ${convert(value % 1000)}`.trim(); if (value < 1000000000) return `${convert(Math.floor(value / 1000000))} juta ${convert(value % 1000000)}`.trim(); return new Intl.NumberFormat('id-ID').format(value); };
    return number === 0 ? 'nol' : convert(number).replace(/\s+/g, ' ').trim();
  }
  const invoiceStatus = invoice => { const result = calculateTotals(invoice); if (result.paid > 0 && result.paid >= result.total) return 'Lunas'; const overdue = invoice.dueDate && invoice.dueDate < today && result.balance > 0; if (overdue) return 'Jatuh Tempo'; if (result.paid > 0) return 'DP'; return invoice.status || 'Belum Dibayar'; };
  const isPendingInvoice = invoice => { const result = calculateTotals(invoice); return result.balance > 0 || ['Belum Dibayar', 'DP', 'DP / Cicilan', 'Jatuh Tempo'].includes(invoiceStatus(invoice)); };
  const cleanInvoiceRecord = invoice => { const record = structuredClone(invoice); delete record._total; delete record._paid; delete record._balance; delete record._updatedAt; record.profile = { ...record.profile, logo: state.profile.logo || '', signature: state.profile.signature || '', stamp: state.profile.stamp || '' }; return record; };
  const fullName = client => client?.company || client?.name || 'Klien baru';
  const moneyFor = (value, currency = state.currency) => { if (currency === 'USD') return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(Number(value) || 0); if (currency === 'number') return new Intl.NumberFormat('id-ID').format(Math.round(Number(value) || 0)); return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(Number(value) || 0))}`; };
  const dateValue = value => value ? new Date(`${value}T00:00:00`) : null;
  const statusBadge = status => `<span class="table-status ${status === 'Lunas' ? 'status-paid' : status === 'DP' ? 'status-dp' : status === 'Jatuh Tempo' ? 'status-overdue' : 'status-open'}">${escapeHTML(status === 'DP' ? 'DP / Cicilan' : status)}</span>`;
  const routeLabels = { dashboard: ['Dashboard'], overview: ['Penjualan', 'Overview'], tagihan: ['Penjualan', 'Tagihan'], orders: ['Penjualan', 'Pemesanan'], quotes: ['Penjualan', 'Penawaran'], catalog: ['Produk'], clients: ['Klien'], reports: ['Laporan'], settings: ['Pengaturan'], invoice: ['Penjualan', 'Buat Invoice'] };
  function showPage(page) {
    $$('.page-view').forEach(view => view.classList.toggle('active', view.dataset.pageView === page));
    $$('.nav-tab').forEach(tab => { const active = tab.dataset.page === page; tab.classList.toggle('active', active); if (active) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current'); });
    const salesPage = ['overview', 'tagihan', 'orders', 'quotes'].includes(page);
    $('#sales-group').classList.toggle('open', salesPage || $('#sales-group').classList.contains('open'));
    $('[data-menu-toggle="sales-group"]').setAttribute('aria-expanded', String($('#sales-group').classList.contains('open')));
    const breadcrumbItems = routeLabels[page] || [page];
    $('#breadcrumb').innerHTML = `<span>Beranda</span>${breadcrumbItems.map((item, index) => `<span class="breadcrumb-divider">/</span>${index === breadcrumbItems.length - 1 ? `<strong>${escapeHTML(item)}</strong>` : `<span>${escapeHTML(item)}</span>`}`).join('')}`;
    $('#print-invoice').hidden = page !== 'invoice'; $('#copy-whatsapp').hidden = page !== 'invoice';
    syncFields();
    if (page === 'dashboard') renderDashboard();
    if (page === 'overview') renderSalesOverview();
    if (page === 'tagihan') renderTagihan();
    if (page === 'orders') renderOrders();
    if (page === 'quotes') renderQuotes();
    if (page === 'reports') { renderIncome(); renderReportPending(); }
    if (page === 'clients') renderMasterClients();
    if (page === 'catalog') renderMasterCatalog();
    if (page === 'settings') { syncFields(); renderAccounts(); $('#invoice-prefix').value = settings.invoicePrefix; }
    document.body.classList.remove('mobile-sidebar-open');
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function pendingInvoices() { return history.filter(invoice => invoice.documentType !== 'quotation' && isPendingInvoice(invoice)).sort((a, b) => String(a.dueDate || '').localeCompare(String(b.dueDate || ''))); }
  function renderDashboard() {
    const period = $('#dashboard-period').value || new Date().toISOString().slice(0, 7);
    const periodInvoices = history.filter(invoice => String(invoice.date || '').slice(0, 7) === period);
    const salesInvoices = periodInvoices.filter(invoice => invoice.documentType !== 'quotation');
    const income = salesInvoices.reduce((sum, invoice) => sum + calculateTotals(invoice).paid, 0);
    const invoiceValue = salesInvoices.reduce((sum, invoice) => sum + calculateTotals(invoice).total, 0);
    const settled = salesInvoices.filter(invoice => invoiceStatus(invoice) === 'Lunas').length;
    const pending = pendingInvoices(); const pendingValue = pending.reduce((sum, invoice) => sum + calculateTotals(invoice).balance, 0);
    const deadline = new Date(); deadline.setDate(deadline.getDate() + 7);
    const followups = pending.filter(invoice => { const due = dateValue(invoice.dueDate); return due && due <= deadline; }).length;
    $('#kpi-income').textContent = moneyFor(income); $('#kpi-pending').textContent = moneyFor(pendingValue);
    $('#kpi-invoice-value').textContent = moneyFor(invoiceValue); $('#kpi-invoice-count').textContent = `${salesInvoices.length} invoice pada periode`;
    $('#kpi-followup').textContent = followups;
    $('#kpi-paid-ratio').textContent = `${salesInvoices.length ? Math.round(settled / salesInvoices.length * 100) : 0}%`;
    const pendingRows = pending.slice(0, 5);
    $('#dashboard-pending').innerHTML = pendingRows.length ? pendingRows.map(invoice => `<tr><td><strong>${escapeHTML(invoice.number)}</strong><small>${escapeHTML(fullName(invoice.client))}</small></td><td>${fmtDate(invoice.dueDate)}</td><td class="money-cell">${moneyFor(calculateTotals(invoice).balance, invoice.currency)}</td><td>${statusBadge(invoiceStatus(invoice))}</td></tr>`).join('') : '<tr><td colspan="4" class="empty-table">Belum ada tagihan pending.</td></tr>';
    renderIncomeChart();
  }
  function initDashboardPeriod() {
    const select = $('#dashboard-period'); const current = new Date(); const months = [];
    for (let offset = 0; offset < 12; offset++) { const date = new Date(current.getFullYear(), current.getMonth() - offset, 1); const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; months.push(`<option value="${key}">${date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</option>`); }
    select.innerHTML = months.join('');
  }
  function renderIncomeChart(target = '#income-chart') {
    const now = new Date(); const months = [];
    for (let offset = 5; offset >= 0; offset--) { const date = new Date(now.getFullYear(), now.getMonth() - offset, 1); const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; const total = history.filter(invoice => String(invoice.date || '').slice(0, 7) === key).reduce((sum, invoice) => sum + calculateTotals(invoice).paid, 0); months.push({ label: date.toLocaleDateString('id-ID', { month: 'short' }), total }); }
    const max = Math.max(...months.map(month => month.total), 1);
    $(target).innerHTML = months.map(month => `<div class="chart-column"><div class="chart-value">${month.total ? escapeHTML(moneyFor(month.total)) : '—'}</div><div class="chart-track"><span style="height:${Math.max(month.total ? 7 : 0, month.total / max * 100)}%"></span></div><div class="chart-month">${escapeHTML(month.label)}</div></div>`).join('');
  }
  function incomeRecords() {
    const from = $('#income-from').value; const to = $('#income-to').value; const status = $('#income-status').value; const query = $('#income-search').value.trim().toLowerCase();
    return history.map(invoice => ({ invoice, amount: calculateTotals(invoice).paid, status: invoiceStatus(invoice) })).filter(record => record.amount > 0)
      .filter(record => !from || record.invoice.date >= from).filter(record => !to || record.invoice.date <= to)
      .filter(record => status === 'all' || (status === 'Lunas' ? record.status === 'Lunas' : record.status !== 'Lunas'))
      .filter(record => !query || `${record.invoice.number} ${fullName(record.invoice.client)}`.toLowerCase().includes(query))
      .sort((a, b) => String(b.invoice.date || '').localeCompare(String(a.invoice.date || '')));
  }
  function renderIncome() {
    const records = incomeRecords(); const total = records.reduce((sum, record) => sum + record.amount, 0);
    $('#income-result-count').textContent = `${records.length} transaksi`; $('#income-filter-total').textContent = moneyFor(total);
    $('#income-rows').innerHTML = records.length ? records.map(({ invoice, amount, status }) => `<tr><td>${fmtDate(invoice.date)}</td><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(fullName(invoice.client))}</td><td>${statusBadge(status)}</td><td class="align-right money-cell">${moneyFor(amount, invoice.currency)}</td></tr>`).join('') : '<tr><td colspan="5" class="empty-table">Tidak ada transaksi yang sesuai filter.</td></tr>';
  }
  function renderPending() {
    const invoices = pendingInvoices(); $('#pending-count').textContent = `${invoices.length} invoice`;
    $('#pending-rows').innerHTML = invoices.length ? invoices.map(invoice => { const result = calculateTotals(invoice); const status = invoiceStatus(invoice); return `<tr><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(fullName(invoice.client))}</td><td>${fmtDate(invoice.dueDate)}</td><td class="money-cell">${moneyFor(result.total, invoice.currency)}</td><td class="money-cell">${moneyFor(result.paid, invoice.currency)}</td><td class="money-cell outstanding-cell">${moneyFor(result.balance, invoice.currency)}</td><td>${statusBadge(status)}</td><td><div class="row-actions"><button class="mini-action" data-pending-pay="${escapeHTML(invoice.number)}" type="button">Pelunasan / Update Bayar</button><button class="mini-icon" data-reminder="${escapeHTML(invoice.number)}" type="button" title="Salin Reminder WA" aria-label="Salin Reminder WA">↗</button><button class="mini-icon" data-edit-invoice="${escapeHTML(invoice.number)}" type="button" title="Edit invoice" aria-label="Edit invoice">✎</button></div></td></tr>`; }).join('') : '<tr><td colspan="8" class="empty-table">Tidak ada invoice dengan sisa tagihan.</td></tr>';
  }
  function renderSalesOverview() {
    const sales = history.filter(invoice => invoice.documentType !== 'quotation');
    const total = sales.reduce((sum, invoice) => sum + calculateTotals(invoice).total, 0);
    const paid = sales.reduce((sum, invoice) => sum + calculateTotals(invoice).paid, 0);
    const pending = pendingInvoices(); const pendingTotal = pending.reduce((sum, invoice) => sum + calculateTotals(invoice).balance, 0);
    const overdue = pending.filter(invoice => invoiceStatus(invoice) === 'Jatuh Tempo').length;
    $('#overview-sales').textContent = moneyFor(total); $('#overview-paid').textContent = moneyFor(paid);
    $('#overview-pending-total').textContent = moneyFor(pendingTotal); $('#overview-overdue').textContent = overdue;
    const flow = [
      ['Penawaran', history.filter(invoice => invoice.documentType === 'quotation').length],
      ['Pemesanan', orders.length],
      ['Tagihan', sales.length],
      ['Lunas', sales.filter(invoice => invoiceStatus(invoice) === 'Lunas').length]
    ];
    $('#sales-flow').innerHTML = flow.map(([label, count]) => `<div class="flow-step"><strong>${count}</strong><span>${label}</span></div>`).join('');
    $('#overview-pending').innerHTML = pending.length ? pending.slice(0, 6).map(invoice => `<tr><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(fullName(invoice.client))}</td><td>${fmtDate(invoice.dueDate)}</td><td class="money-cell">${moneyFor(calculateTotals(invoice).balance, invoice.currency)}</td><td>${statusBadge(invoiceStatus(invoice))}</td></tr>`).join('') : '<tr><td colspan="5" class="empty-table">Belum ada tagihan.</td></tr>';
    renderIncomeChart('#overview-chart');
  }
  function renderTagihan() {
    const search = $('#invoice-search').value.trim().toLowerCase(); const from = $('#invoice-from').value; const to = $('#invoice-to').value;
    const invoices = history.filter(invoice => invoice.documentType !== 'quotation').filter(invoice => {
      const status = invoiceStatus(invoice); const totals = calculateTotals(invoice);
      const statusMatch = invoiceFilter === 'all' || (invoiceFilter === 'unpaid' && status === 'Belum Dibayar') || (invoiceFilter === 'partial' && status === 'DP') || (invoiceFilter === 'paid' && status === 'Lunas') || (invoiceFilter === 'overdue' && status === 'Jatuh Tempo');
      const queryMatch = !search || `${invoice.number} ${fullName(invoice.client)}`.toLowerCase().includes(search);
      return statusMatch && queryMatch && (!from || invoice.date >= from) && (!to || invoice.date <= to) && (invoiceFilter === 'all' || totals.total >= 0);
    });
    invoices.sort((a, b) => { const key = invoiceSort.key; const left = key === 'client' ? fullName(a.client) : key === 'date' ? a.date : a[key]; const right = key === 'client' ? fullName(b.client) : key === 'date' ? b.date : b[key]; const compared = String(left || '').localeCompare(String(right || ''), 'id', { numeric: true }); return invoiceSort.direction === 'asc' ? compared : -compared; });
    $('#invoice-rows').innerHTML = invoices.length ? invoices.map(invoice => { const result = calculateTotals(invoice); const status = invoiceStatus(invoice); return `<tr><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(fullName(invoice.client))}</td><td>${fmtDate(invoice.dueDate)}</td><td>${statusBadge(status)}</td><td class="money-cell">${moneyFor(result.total, invoice.currency)}</td><td class="money-cell">${moneyFor(result.paid, invoice.currency)}</td><td class="money-cell outstanding-cell">${moneyFor(result.balance, invoice.currency)}</td><td><div class="row-actions"><button class="mini-icon" data-pending-pay="${escapeHTML(invoice.number)}" type="button" title="Catat pembayaran" aria-label="Catat pembayaran">＋</button><button class="mini-icon" data-reminder="${escapeHTML(invoice.number)}" type="button" title="Salin WA" aria-label="Salin WA">↗</button><button class="mini-icon" data-edit-invoice="${escapeHTML(invoice.number)}" type="button" title="Edit" aria-label="Edit">✎</button><button class="mini-icon" data-print-invoice="${escapeHTML(invoice.number)}" type="button" title="Cetak" aria-label="Cetak">⎙</button></div></td></tr>`; }).join('') : '<tr><td colspan="8" class="empty-table">Tidak ada tagihan pada filter ini.</td></tr>';
    $$('.filter-tab').forEach(button => button.classList.toggle('active', button.dataset.invoiceFilter === invoiceFilter));
  }
  function renderOrders() {
    $('#order-rows').innerHTML = orders.length ? orders.map(order => `<tr><td><strong>${escapeHTML(order.number)}</strong></td><td>${escapeHTML(order.client)}</td><td>${fmtDate(order.date)}</td><td>${escapeHTML(order.detail)}</td><td class="money-cell">${moneyFor(order.total)}</td><td>${statusBadge(order.status)}</td><td><div class="row-actions"><button class="mini-action" data-order-convert="${escapeHTML(order.id)}" type="button">Buat Tagihan</button><button class="mini-icon danger-action" data-order-delete="${escapeHTML(order.id)}" type="button" title="Hapus" aria-label="Hapus">×</button></div></td></tr>`).join('') : '<tr><td colspan="7" class="empty-table">Belum ada pemesanan.</td></tr>';
  }
  function renderQuotes() {
    const quotes = history.filter(invoice => invoice.documentType === 'quotation');
    $('#quotation-rows').innerHTML = quotes.length ? quotes.map(invoice => `<tr><td><strong>${escapeHTML(invoice.number)}</strong></td><td>${escapeHTML(fullName(invoice.client))}</td><td>${fmtDate(invoice.date)}</td><td>${fmtDate(invoice.dueDate)}</td><td class="money-cell">${moneyFor(calculateTotals(invoice).total, invoice.currency)}</td><td>${statusBadge('Penawaran')}</td><td><div class="row-actions"><button class="mini-action" data-quote-to-order="${escapeHTML(invoice.number)}" type="button">Jadi Pesanan</button><button class="mini-action" data-quote-to-invoice="${escapeHTML(invoice.number)}" type="button">Jadi Tagihan</button><button class="mini-icon" data-edit-invoice="${escapeHTML(invoice.number)}" type="button" title="Edit" aria-label="Edit">✎</button></div></td></tr>`).join('') : '<tr><td colspan="7" class="empty-table">Belum ada penawaran.</td></tr>';
  }
  function renderReportPending() {
    const pending = pendingInvoices();
    $('#report-pending-rows').innerHTML = pending.length ? pending.map(invoice => { const result = calculateTotals(invoice); return `<tr><td>${escapeHTML(invoice.number)}</td><td>${escapeHTML(fullName(invoice.client))}</td><td>${fmtDate(invoice.dueDate)}</td><td class="money-cell">${moneyFor(result.total, invoice.currency)}</td><td class="money-cell">${moneyFor(result.paid, invoice.currency)}</td><td class="money-cell">${moneyFor(result.balance, invoice.currency)}</td><td>${statusBadge(invoiceStatus(invoice))}</td></tr>`; }).join('') : '<tr><td colspan="7" class="empty-table">Belum ada piutang.</td></tr>';
  }
  function renderMasterClients() {
    $('#master-client-rows').innerHTML = clients.length ? clients.map((client, index) => { const count = history.filter(invoice => invoice.client?.name === client.name || (client.company && invoice.client?.company === client.company)).length; return `<tr><td><strong>${escapeHTML(client.name)}</strong></td><td>${escapeHTML(client.company || '—')}</td><td>${escapeHTML(client.phone || '—')}</td><td>${escapeHTML(client.email || '—')}</td><td>${escapeHTML(client.address || '—')}</td><td>${count}</td><td><div class="row-actions"><button class="mini-icon" data-client-edit="${index}" type="button" title="Edit klien" aria-label="Edit klien">✎</button><button class="mini-icon danger-action" data-client-delete="${index}" type="button" title="Hapus klien" aria-label="Hapus klien">×</button></div></td></tr>`; }).join('') : '<tr><td colspan="7" class="empty-table">Belum ada klien tersimpan.</td></tr>';
  }
  function renderMasterCatalog() {
    $('#master-catalog-rows').innerHTML = catalog.length ? catalog.map((item, index) => `<tr><td><strong>${escapeHTML(item.name)}</strong></td><td>${escapeHTML(item.unit || 'unit')}</td><td>${escapeHTML(item.detail || '—')}</td><td class="align-right money-cell">${moneyFor(item.price)}</td><td><div class="row-actions"><button class="mini-action" data-add-catalog="${index}" type="button">＋ Ke invoice</button><button class="mini-icon" data-catalog-edit="${index}" type="button" title="Edit item" aria-label="Edit item">✎</button><button class="mini-icon danger-action" data-catalog-delete="${index}" type="button" title="Hapus item" aria-label="Hapus item">×</button></div></td></tr>`).join('') : '<tr><td colspan="5" class="empty-table">Belum ada item katalog.</td></tr>';
  }
  function renderAllPages() { renderDashboard(); renderSalesOverview(); renderTagihan(); renderOrders(); renderQuotes(); renderIncome(); renderReportPending(); renderMasterClients(); renderMasterCatalog(); }
  function renderAll() { syncFields(); renderAccounts(); renderItemsEditor(); renderPickers(); renderHistory(); renderPreview(); }
  function suggestPaymentStatus() { const { paid, total } = totals(); state.status = paid <= 0 ? 'Belum Dibayar' : paid >= total ? 'Lunas' : 'DP'; state.items.forEach(item => { item.status = state.status; }); syncFields(); }
  document.addEventListener('input', event => {
    const field = event.target;
    if (field.matches('[data-bind]')) { setPath(field.dataset.bind, fieldValue(field)); if (field.dataset.bind === 'currency') syncCurrencyLabels(); if (['paidAmount', 'discountValue', 'discountMode', 'discountEnabled', 'taxRate', 'taxEnabled'].includes(field.dataset.bind)) suggestPaymentStatus(); if (field.dataset.bind === 'documentType') syncFields(); if (field.dataset.bind === 'status') state.items.forEach(item => { item.status = state.status; }); persist(); renderPreview(); }
    else if (field.matches('[data-item-field]')) { const item = state.items.find(entry => entry.id === field.closest('[data-item-id]').dataset.itemId); if (item) { item[field.dataset.itemField] = field.type === 'number' ? safeNumber(field.value) : field.value; if (['qty', 'price'].includes(field.dataset.itemField)) suggestPaymentStatus(); persist(); renderPreview(); } }
    else if (field.matches('[data-account-field]')) { const account = state.profile.accounts.find(entry => entry.id === field.closest('[data-account-id]').dataset.accountId); if (account) { account[field.dataset.accountField] = field.value; persist(); renderPreview(); } }
  });
  document.addEventListener('change', event => { const field = event.target; if (field.matches('[data-upload]')) { const file = field.files[0]; if (!file) return; if (!['image/png', 'image/jpeg', 'image/svg+xml'].includes(file.type) || file.size > 700 * 1024) { field.value = ''; return showToast('Gunakan PNG, JPG, atau SVG maksimal 700 KB'); } const reader = new FileReader(); reader.onload = () => { setPath(field.dataset.upload, reader.result); persist(); renderPreview(); showToast('Gambar profil tersimpan'); }; reader.onerror = () => showToast('Gambar tidak dapat dibaca'); reader.readAsDataURL(file); } if (field.matches('[data-bind]')) { setPath(field.dataset.bind, fieldValue(field)); if (field.dataset.bind === 'currency') syncCurrencyLabels(); if (['paidAmount', 'discountValue', 'discountMode', 'discountEnabled', 'taxRate', 'taxEnabled'].includes(field.dataset.bind)) suggestPaymentStatus(); if (field.dataset.bind === 'documentType') syncFields(); if (field.dataset.bind === 'status') state.items.forEach(item => { item.status = state.status; }); persist(); renderPreview(); } if (field.matches('[data-item-field]')) { const item = state.items.find(entry => entry.id === field.closest('[data-item-id]').dataset.itemId); if (item) { item[field.dataset.itemField] = field.value; if (['qty', 'price'].includes(field.dataset.itemField)) suggestPaymentStatus(); persist(); renderPreview(); } } if (field.matches('[data-account-field]')) { const account = state.profile.accounts.find(entry => entry.id === field.closest('[data-account-id]').dataset.accountId); if (account) { account[field.dataset.accountField] = field.value; persist(); renderPreview(); } } });
  function nextInvoiceNumber() { const prefix = settings.invoicePrefix || 'INV'; const year = new Date().getFullYear(); const matcher = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-${year}-(\\d+)$`); const numbers = history.map(entry => entry.number).concat(state.number || []).map(number => Number(String(number || '').match(matcher)?.[1]) || 0); const max = Math.max(0, ...numbers); return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`; }
  function saveHistory() { localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
  $('#save-history').addEventListener('click', () => { upsertInvoice(state); renderHistory(); renderAllPages(); showToast('Invoice tersimpan di riwayat'); });
  document.addEventListener('click', event => {
    const themeButton = event.target.closest('[data-theme]'); if (themeButton) { state.theme = themeButton.dataset.theme; persist(); syncFields(); renderPreview(); }
    const itemCard = event.target.closest('[data-item-id]'); if (itemCard) { const index = state.items.findIndex(item => item.id === itemCard.dataset.itemId); if (event.target.closest('[data-remove-item]')) { state.items.splice(index, 1); renderItemsEditor(); persist(); renderPreview(); } const move = event.target.closest('[data-move]')?.dataset.move; if (move) { const next = index + (move === 'up' ? -1 : 1); if (next >= 0 && next < state.items.length) [state.items[index], state.items[next]] = [state.items[next], state.items[index]]; renderItemsEditor(); persist(); renderPreview(); } }
    const accountId = event.target.closest('[data-remove-account]')?.dataset.removeAccount; if (accountId) { state.profile.accounts = state.profile.accounts.filter(account => account.id !== accountId); renderAccounts(); persist(); renderPreview(); }
    const loadIndex = event.target.closest('[data-history-load]')?.dataset.historyLoad; if (loadIndex !== undefined) { const record = history[Number(loadIndex)]; if (record) { state = cleanInvoiceRecord(record); renderAll(); persist(); showToast('Invoice dimuat dari riwayat'); } }
    const duplicateIndex = event.target.closest('[data-history-duplicate]')?.dataset.historyDuplicate; if (duplicateIndex !== undefined) { const record = cleanInvoiceRecord(history[Number(duplicateIndex)]); if (record) { record.id = makeId(); record.number = nextInvoiceNumber(); record.date = today; record.dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10); record.paidAmount = 0; record.status = 'Belum Dibayar'; record.items.forEach(item => { item.status = 'Belum Dibayar'; }); state = record; renderAll(); persist(); showToast('Invoice berhasil diduplikasi'); } }
    const deleteIndex = event.target.closest('[data-history-delete]')?.dataset.historyDelete; if (deleteIndex !== undefined) { history.splice(Number(deleteIndex), 1); saveHistory(); renderHistory(); showToast('Invoice dihapus dari riwayat'); }
  });
  $('#add-item').addEventListener('click', () => { state.items.push({ id: makeId(), name: '', detail: '', qty: 1, price: 0, date: today, dueDate: state.dueDate, status: state.status }); renderItemsEditor(); persist(); renderPreview(); });
  $('#add-account').addEventListener('click', () => { state.profile.accounts.push({ id: makeId(), type: 'Bank', name: '', holder: '', number: '' }); renderAccounts(); persist(); });
  $('#client-picker').addEventListener('change', event => { const client = event.target.value === '' ? null : clients[Number(event.target.value)]; if (client) { state.client = { name: client.name, company: client.company || '', phone: client.phone || '', email: client.email || '', contact: client.phone || client.email || '', address: client.address || '' }; renderAll(); persist(); } });
  $('#save-client').addEventListener('click', () => { if (!state.client.name.trim()) return showToast('Isi nama klien terlebih dahulu'); const client = { id: makeId(), name: state.client.name, company: state.client.company || '', phone: state.client.phone || state.client.contact || '', email: state.client.email || '', address: state.client.address || '' }; const existing = clients.findIndex(entry => entry.name.toLowerCase() === client.name.toLowerCase()); if (existing >= 0) clients[existing] = { ...clients[existing], ...client }; else clients.push(client); localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); renderPickers(); showToast('Klien tersimpan'); });
  $('#catalog-picker').addEventListener('change', event => { const item = catalog[Number(event.target.value)]; if (item) { state.items.push({ id: makeId(), name: item.name, detail: item.detail || '', qty: 1, price: item.price || 0, date: today, dueDate: state.dueDate, status: state.status }); suggestPaymentStatus(); renderItemsEditor(); renderPreview(); persist(); } event.target.value = ''; });
  $('#save-catalog').addEventListener('click', () => { const item = state.items[0]; if (!item?.name.trim()) return showToast('Isi deskripsi item terlebih dahulu'); const existing = catalog.findIndex(entry => entry.name.toLowerCase() === item.name.toLowerCase()); const record = { name: item.name, detail: item.detail, price: safeNumber(item.price) }; if (existing >= 0) catalog[existing] = record; else catalog.push(record); localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); renderPickers(); showToast('Item tersimpan di katalog'); });
  $('#print-invoice').addEventListener('click', () => window.print());
  $('#convert-to-invoice').addEventListener('click', () => { state.documentType = 'invoice'; persist(); renderAll(); showPage('invoice'); showToast('Dokumen diubah menjadi invoice'); });
  $('#copy-whatsapp').addEventListener('click', async () => { const { subtotal, discount, tax, total, paid, balance } = totals(); const text = `*INVOICE ${state.number || ''}*\nDari: ${state.profile.name || '-'}\nUntuk: ${state.client.name || '-'}\nTanggal: ${fmtDate(state.date)} | Jatuh tempo: ${fmtDate(state.dueDate)}\n\n${state.items.map((item, index) => `${index + 1}. ${item.name} (${item.qty} x ${formatMoney(item.price)}) — ${formatMoney(item.qty * item.price)}`).join('\n')}\n\nSubtotal: ${formatMoney(subtotal)}${discount ? `\nDiskon: -${formatMoney(discount)}` : ''}${tax ? `\nPajak: ${formatMoney(tax)}` : ''}\n*Total: ${formatMoney(total)}*\nDibayar: ${formatMoney(paid)}\nSisa: ${formatMoney(balance)}\nStatus: ${state.status}`; try { await navigator.clipboard.writeText(text); showToast('Ringkasan invoice disalin'); } catch { showToast('Clipboard tidak tersedia di browser ini'); } });
  function openModal(title, content, submitLabel, action) { $('#modal-title').textContent = title; $('#modal-content').innerHTML = content; $('#modal-submit').textContent = submitLabel; modalSubmitAction = action; const modal = $('#app-modal'); modal.hidden = false; modal.classList.remove('closing'); requestAnimationFrame(() => modal.classList.add('open')); setTimeout(() => $('#modal-content input')?.focus(), 40); }
  function closeModal() { const modal = $('#app-modal'); if (modal.hidden) return; modal.classList.add('closing'); modal.classList.remove('open'); setTimeout(() => { modal.hidden = true; modal.classList.remove('closing'); modalSubmitAction = null; }, 190); }
  function createQuotation() { const profile = structuredClone(state.profile); const number = `Q-${nextInvoiceNumber()}`; state = freshInvoice(); state.profile = profile; state.number = number; state.documentType = 'quotation'; state.items.forEach(item => { item.status = 'Belum Dibayar'; }); renderAll(); persist(); showPage('invoice'); }
  function nextOrderNumber() { const year = new Date().getFullYear(); const max = orders.reduce((highest, order) => Math.max(highest, Number(String(order.number).match(/(\d+)$/)?.[1]) || 0), 0); return `PO-${year}-${String(max + 1).padStart(3, '0')}`; }
  function convertOrderToInvoice(order) { const profile = structuredClone(state.profile); const next = freshInvoice(); next.profile = profile; next.number = nextInvoiceNumber(); next.client = { name: order.client || '', contact: '', address: '' }; next.items = [{ id: makeId(), name: order.detail || 'Pesanan', detail: `Referensi ${order.number}`, qty: 1, price: safeNumber(order.total), date: today, dueDate: next.dueDate, status: 'Belum Dibayar' }]; state = next; order.status = 'Ditagihkan'; localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); renderAll(); persist(); renderOrders(); showPage('invoice'); }
  function convertQuoteToInvoice(number) { const quotation = history.find(invoice => invoice.number === number && invoice.documentType === 'quotation'); if (!quotation) return; state = cleanInvoiceRecord(quotation); state.id = makeId(); state.number = nextInvoiceNumber(); state.documentType = 'invoice'; state.date = today; state.dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10); state.paidAmount = 0; state.status = 'Belum Dibayar'; state.items.forEach(item => { item.status = 'Belum Dibayar'; }); renderAll(); persist(); showPage('invoice'); }
  $('#modal-form').addEventListener('submit', event => { event.preventDefault(); if (modalSubmitAction) modalSubmitAction(new FormData(event.currentTarget)); });
  $('#modal-close').addEventListener('click', closeModal); $('#modal-cancel').addEventListener('click', closeModal);
  $('#app-modal').addEventListener('click', event => { if (event.target === $('#app-modal')) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeModal(); });
  $('#new-invoice').addEventListener('click', createNewInvoice); $('#reset-invoice').addEventListener('click', () => openModal('Invoice baru', '<p class="modal-copy">Perubahan invoice saat ini akan diganti.</p>', 'Buat baru', () => { closeModal(); createNewInvoice(); }));
  $('#new-quotation').addEventListener('click', createQuotation);
  $('#new-order').addEventListener('click', () => openModal('Tambah Pesanan', '<label class="field"><span>Nama klien</span><input name="client" required></label><label class="field"><span>Rincian pesanan</span><input name="detail" required></label><label class="field"><span>Nilai pesanan</span><input name="total" type="number" min="0" step="1000" required></label>', 'Simpan Pesanan', form => { const order = { id: makeId(), number: nextOrderNumber(), client: String(form.get('client') || '').trim(), detail: String(form.get('detail') || '').trim(), total: safeNumber(form.get('total')), date: today, status: 'Menunggu' }; orders.unshift(order); localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); closeModal(); renderOrders(); renderSalesOverview(); showToast('Pesanan tersimpan'); }));
  $('#sidebar-collapse').addEventListener('click', event => { document.body.classList.toggle('sidebar-collapsed'); const collapsed = document.body.classList.contains('sidebar-collapsed'); localStorage.setItem('nota-sidebar-collapsed', collapsed ? '1' : '0'); event.currentTarget.title = collapsed ? 'Perlebar menu' : 'Ciutkan menu'; event.currentTarget.setAttribute('aria-label', event.currentTarget.title); });
  $('#sidebar-mobile-toggle').addEventListener('click', () => document.body.classList.toggle('mobile-sidebar-open'));
  $('#sidebar-scrim').addEventListener('click', () => document.body.classList.remove('mobile-sidebar-open'));
  $('[data-menu-toggle="sales-group"]').addEventListener('click', event => { const group = $('#sales-group'); if (document.body.classList.contains('sidebar-collapsed')) { document.body.classList.remove('sidebar-collapsed'); localStorage.setItem('nota-sidebar-collapsed', '0'); group.classList.add('open'); } else group.classList.toggle('open'); event.currentTarget.setAttribute('aria-expanded', String(group.classList.contains('open'))); });
  if (localStorage.getItem('nota-sidebar-collapsed') === '1') document.body.classList.add('sidebar-collapsed');
  function createNewInvoice() { const profile = structuredClone(state.profile); state = freshInvoice(); state.profile = profile; state.number = nextInvoiceNumber(); renderAll(); persist(); showPage('invoice'); showToast('Invoice baru siap dibuat'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  let editingClientIndex = -1; let editingCatalogIndex = -1;
  function addCatalogItem(item) { state.items.push({ id: makeId(), name: item.name, detail: item.detail || '', qty: 1, price: safeNumber(item.price), date: today, dueDate: state.dueDate, status: state.status }); suggestPaymentStatus(); renderAll(); persist(); showPage('invoice'); showToast('Item ditambahkan ke invoice'); }
  function saveClientMaster() {
    const name = $('#master-client-name').value.trim(); if (!name) return showToast('Nama klien wajib diisi');
    const record = { id: editingClientIndex >= 0 ? clients[editingClientIndex].id : makeId(), name, company: $('#master-client-company').value.trim(), phone: $('#master-client-phone').value.trim(), email: $('#master-client-email').value.trim(), address: $('#master-client-address').value.trim() };
    if (editingClientIndex >= 0) clients[editingClientIndex] = record; else clients.push(record);
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); editingClientIndex = -1; $('#client-form-heading').textContent = 'Tambah klien'; $('#cancel-client-edit').hidden = true;
    ['master-client-name', 'master-client-company', 'master-client-phone', 'master-client-email', 'master-client-address'].forEach(id => { $(`#${id}`).value = ''; }); renderMasterClients(); renderPickers(); showToast('Data klien tersimpan');
  }
  function saveCatalogMaster() {
    const name = $('#master-item-name').value.trim(); if (!name) return showToast('Nama item wajib diisi');
    const record = { name, unit: $('#master-item-unit').value.trim() || 'unit', detail: $('#master-item-detail').value.trim(), price: safeNumber($('#master-item-price').value) };
    if (editingCatalogIndex >= 0) catalog[editingCatalogIndex] = record; else catalog.push(record);
    localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); editingCatalogIndex = -1; $('#catalog-form-heading').textContent = 'Tambah item katalog'; $('#cancel-item-edit').hidden = true;
    ['master-item-name', 'master-item-unit', 'master-item-detail', 'master-item-price'].forEach(id => { $(`#${id}`).value = ''; }); renderMasterCatalog(); renderPickers(); showToast('Item katalog tersimpan');
  }
  function exportFile(filename, content, type) { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
  function exportIncomeCSV() {
    const records = incomeRecords(); const rows = [['Tanggal', 'No. Invoice', 'Klien', 'Status', 'Jumlah Masuk'], ...records.map(({ invoice, amount, status }) => [invoice.date || '', invoice.number || '', fullName(invoice.client), status, amount])];
    const csv = '\ufeff' + rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n'); exportFile('nota-pemasukan.csv', csv, 'text/csv;charset=utf-8');
  }
  function exportBackup() {
    const backup = { app: 'Nota Studio', version: 1, exportedAt: new Date().toISOString(), draft: state, history, clients, catalog, orders, settings };
    exportFile(`nota-studio-backup-${today}.json`, JSON.stringify(backup, null, 2), 'application/json'); showToast('Backup JSON berhasil dibuat');
  }
  async function importBackup(file) {
    try {
      const backup = JSON.parse(await file.text());
      if (!backup || typeof backup !== 'object' || !backup.draft || !Array.isArray(backup.history) || !Array.isArray(backup.clients) || !Array.isArray(backup.catalog)) throw new Error('Struktur backup tidak sesuai');
      state = backup.draft; history = backup.history; clients = backup.clients; catalog = backup.catalog; orders = Array.isArray(backup.orders) ? backup.orders : []; settings = { invoicePrefix: 'INV', ...(backup.settings || {}) };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      renderAll(); renderAllPages(); $('#invoice-prefix').value = settings.invoicePrefix; showToast('Backup berhasil dipulihkan');
    } catch (error) { showToast(error.message === 'Struktur backup tidak sesuai' ? error.message : 'File backup tidak valid atau rusak'); }
  }
  $$('[data-page]').forEach(tab => tab.addEventListener('click', event => { event.preventDefault(); showPage(tab.dataset.page); }));
  $$('[data-action="new-invoice"]').forEach(button => button.addEventListener('click', createNewInvoice));
  $$('[data-go-page]').forEach(button => button.addEventListener('click', () => showPage(button.dataset.goPage)));
  $$('.filter-tab').forEach(button => button.addEventListener('click', () => { invoiceFilter = button.dataset.invoiceFilter; renderTagihan(); }));
  ['invoice-search', 'invoice-from', 'invoice-to'].forEach(id => $(`#${id}`).addEventListener('input', renderTagihan));
  $$('[data-sort-invoices]').forEach(button => button.addEventListener('click', () => { const key = button.dataset.sortInvoices; invoiceSort = { key, direction: invoiceSort.key === key && invoiceSort.direction === 'asc' ? 'desc' : 'asc' }; renderTagihan(); }));
  $('#dashboard-period').addEventListener('change', renderDashboard);
  ['income-from', 'income-to', 'income-status', 'income-search'].forEach(id => $(`#${id}`).addEventListener('input', renderIncome));
  $('#export-income').addEventListener('click', exportIncomeCSV);
  $('#save-master-client').addEventListener('click', saveClientMaster);
  $('#cancel-client-edit').addEventListener('click', () => { editingClientIndex = -1; $('#client-form-heading').textContent = 'Tambah klien'; $('#cancel-client-edit').hidden = true; ['master-client-name', 'master-client-company', 'master-client-phone', 'master-client-email', 'master-client-address'].forEach(id => { $(`#${id}`).value = ''; }); });
  $('#save-master-item').addEventListener('click', saveCatalogMaster);
  $('#cancel-item-edit').addEventListener('click', () => { editingCatalogIndex = -1; $('#catalog-form-heading').textContent = 'Tambah item katalog'; $('#cancel-item-edit').hidden = true; ['master-item-name', 'master-item-unit', 'master-item-detail', 'master-item-price'].forEach(id => { $(`#${id}`).value = ''; }); });
  $('#settings-add-account').addEventListener('click', () => { state.profile.accounts.push({ id: makeId(), type: 'Bank', name: '', holder: '', number: '' }); renderAccounts(); persist(); });
  $('#invoice-prefix').addEventListener('input', event => { settings.invoicePrefix = event.target.value.trim() || 'INV'; localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); });
  $('#export-backup').addEventListener('click', exportBackup);
  $('#import-backup-button').addEventListener('click', () => $('#import-backup-file').click());
  $('#import-backup-file').addEventListener('change', event => { const file = event.target.files[0]; if (file) importBackup(file); event.target.value = ''; });
  document.addEventListener('click', event => {
    const convertOrder = event.target.closest('[data-order-convert]'); if (convertOrder) { const order = orders.find(item => item.id === convertOrder.dataset.orderConvert); if (order) convertOrderToInvoice(order); }
    const deleteOrder = event.target.closest('[data-order-delete]'); if (deleteOrder) { orders = orders.filter(item => item.id !== deleteOrder.dataset.orderDelete); localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); renderOrders(); renderSalesOverview(); }
    const quoteOrder = event.target.closest('[data-quote-to-order]'); if (quoteOrder) { const quotation = history.find(item => item.number === quoteOrder.dataset.quoteToOrder); if (quotation) { const result = calculateTotals(quotation); orders.unshift({ id: makeId(), number: nextOrderNumber(), client: fullName(quotation.client), detail: quotation.items.map(item => item.name).join(', '), total: result.total, date: today, status: 'Menunggu', quoteNumber: quotation.number }); localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); renderOrders(); renderSalesOverview(); showToast('Penawaran jadi pesanan'); } }
    const quoteInvoice = event.target.closest('[data-quote-to-invoice]'); if (quoteInvoice) convertQuoteToInvoice(quoteInvoice.dataset.quoteToInvoice);
    const printInvoice = event.target.closest('[data-print-invoice]'); if (printInvoice) { const invoice = history.find(item => item.number === printInvoice.dataset.printInvoice); if (invoice) { state = cleanInvoiceRecord(invoice); renderAll(); persist(); showPage('invoice'); setTimeout(() => window.print(), 80); } }
  });
  document.addEventListener('click', async event => {
    const clientEdit = event.target.closest('[data-client-edit]'); if (clientEdit) { editingClientIndex = Number(clientEdit.dataset.clientEdit); const client = clients[editingClientIndex]; $('#master-client-name').value = client.name || ''; $('#master-client-company').value = client.company || ''; $('#master-client-phone').value = client.phone || ''; $('#master-client-email').value = client.email || ''; $('#master-client-address').value = client.address || ''; $('#client-form-heading').textContent = 'Edit klien'; $('#cancel-client-edit').hidden = false; $('#master-client-name').focus(); }
    const clientDelete = event.target.closest('[data-client-delete]'); if (clientDelete) { clients.splice(Number(clientDelete.dataset.clientDelete), 1); localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); renderMasterClients(); renderPickers(); showToast('Klien dihapus'); }
    const itemEdit = event.target.closest('[data-catalog-edit]'); if (itemEdit) { editingCatalogIndex = Number(itemEdit.dataset.catalogEdit); const item = catalog[editingCatalogIndex]; $('#master-item-name').value = item.name; $('#master-item-unit').value = item.unit || 'unit'; $('#master-item-detail').value = item.detail || ''; $('#master-item-price').value = item.price || 0; $('#catalog-form-heading').textContent = 'Edit item katalog'; $('#cancel-item-edit').hidden = false; $('#master-item-name').focus(); }
    const itemDelete = event.target.closest('[data-catalog-delete]'); if (itemDelete) { catalog.splice(Number(itemDelete.dataset.catalogDelete), 1); localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); renderMasterCatalog(); renderPickers(); showToast('Item katalog dihapus'); }
    const addCatalog = event.target.closest('[data-add-catalog]'); if (addCatalog) addCatalogItem(catalog[Number(addCatalog.dataset.addCatalog)]);
    const payButton = event.target.closest('[data-pending-pay]'); if (payButton) {
      const invoice = history.find(record => record.number === payButton.dataset.pendingPay); if (!invoice) return;
      const result = calculateTotals(invoice);
      openModal(`Catat pembayaran · ${invoice.number}`, `<p class="modal-copy">Sisa tagihan ${moneyFor(result.balance, invoice.currency)}.</p><label class="field"><span>Jumlah diterima</span><input name="amount" type="number" min="1" step="1" value="${Math.round(result.balance)}" required></label>`, 'Simpan Pembayaran', form => {
        const amount = safeNumber(form.get('amount')); if (!amount) return showToast('Masukkan jumlah pembayaran');
        invoice.paidAmount = Math.min(result.total, result.paid + amount); invoice.status = invoiceStatus(invoice); upsertInvoice(invoice);
        if (state.number === invoice.number) { state = cleanInvoiceRecord(invoice); renderAll(); persist(); }
        closeModal(); renderAllPages(); renderHistory(); showToast(invoiceStatus(invoice) === 'Lunas' ? 'Pembayaran lunas dicatat' : 'Pembayaran diperbarui');
      });
    }
    const reminderButton = event.target.closest('[data-reminder]'); if (reminderButton) {
      const invoice = history.find(record => record.number === reminderButton.dataset.reminder); if (!invoice) return;
      const result = calculateTotals(invoice); const account = invoice.profile?.accounts?.[0];
      const reminder = `Halo ${fullName(invoice.client)}, kami ingin mengingatkan dengan hormat mengenai invoice ${invoice.number}.\nTotal tagihan: ${moneyFor(result.total, invoice.currency)}\nSudah dibayar: ${moneyFor(result.paid, invoice.currency)}\nSisa pembayaran: ${moneyFor(result.balance, invoice.currency)}\nJatuh tempo: ${fmtDate(invoice.dueDate)}${account ? `\nPembayaran dapat dikirim ke ${account.name} ${account.number}${account.holder ? ` a.n. ${account.holder}` : ''}.` : ''}\n\nTerima kasih.`;
      try { await navigator.clipboard.writeText(reminder); showToast('Reminder WhatsApp disalin'); } catch { showToast('Clipboard tidak tersedia di browser ini'); }
    }
    const editInvoice = event.target.closest('[data-edit-invoice]'); if (editInvoice) { const invoice = history.find(record => record.number === editInvoice.dataset.editInvoice); if (invoice) { state = cleanInvoiceRecord(invoice); renderAll(); persist(); showPage('invoice'); } }
  });
  window.addEventListener('beforeprint', renderPreview);
  initDashboardPeriod();
  upsertInvoice(state);
  renderAll(); renderAllPages(); showPage('dashboard');
  renderVerificationPage();
})();