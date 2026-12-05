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
    dueDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10), term: 'Net 14', reference: '', tags: [], tagPerItem: false,
    salesperson: { name: '', phone: '' }, shippingInfo: { recipient: '', phone: '', address: '' }, autoAddRow: false, pricesIncludeTax: false,
    invoiceDiscountEnabled: false, invoiceDiscountMode: 'amount', invoiceDiscountValue: 0, shippingFee: 0, transactionFee: 0, withholding: 0, attachments: [], isDraft: true,
    profile: { name: 'Ruang Kreatif Studio', tagline: 'Ide baik, hasil berdampak.', email: 'halo@ruangkreatif.id', phone: '+62 812 3456 7890', address: 'Jl. Cendana No. 18, Bandung, Jawa Barat', signerName: 'Maman Rukman', signerTitle: 'Pemilik', logo: '', signature: '', stamp: '', accounts: [{ id: makeId(), type: 'Bank', name: 'Mandiri', holder: 'Ruang Kreatif Studio', number: '123 000 456 7890' }, { id: makeId(), type: 'E-Wallet', name: 'DANA', holder: 'Ruang Kreatif', number: '0812 3456 7890' }] },
    client: { name: '', company: '', contact: '', address: '' }, items: [{ id: makeId(), name: '', detail: '', sku: '', unit: 'unit', discountMode: 'percent', discountValue: 0, taxRate: 0, qty: 1, price: 0, date: today, dueDate: '', status: 'Belum Dibayar' }],
    discountEnabled: false, discountMode: 'amount', discountValue: 0, taxEnabled: false, taxRate: 0, paidAmount: 0, note: 'Terima kasih atas kepercayaan Anda. Pembayaran dapat dilakukan melalui rekening yang tertera.'
  });
  const readJSON = (key, fallback) => { try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; } catch { return fallback; } };
  const savedDraft = readJSON(STORAGE_KEY, {}) || {};
  const draftHasExplicitStatus = Object.hasOwn(savedDraft, 'isDraft');
  let state = { ...freshInvoice(), ...savedDraft };
  state.id ||= makeId();
  state.profile = { ...freshInvoice().profile, ...(state.profile || {}) };
  state.profile.accounts = Array.isArray(state.profile.accounts) ? state.profile.accounts : [];
  state.profile = { signerName: state.profile.name || '', signerTitle: 'Pemilik', logo: '', signature: '', stamp: '', ...state.profile };
  if (state.profile.signerName === 'Ruang Kreatif Studio') state.profile.signerName = 'Maman Rukman';
  state.client = { name: '', company: '', contact: '', address: '', ...(state.client || {}) };
  state.items = Array.isArray(state.items) ? state.items : [];
  state.isDraft ??= true;
  state.term ||= 'Net 14';
  state.tags = Array.isArray(state.tags) ? state.tags : [];
  state.attachments = Array.isArray(state.attachments) ? state.attachments : [];
  state.invoiceDiscountEnabled ??= Boolean(state.discountEnabled);
  state.invoiceDiscountMode ||= state.discountMode || 'amount';
  state.invoiceDiscountValue ??= safeNumber(state.discountValue);
  state.salesperson = { name: '', phone: '', ...(state.salesperson || {}) };
  state.shippingInfo = { recipient: '', phone: '', address: '', ...(state.shippingInfo || {}) };
  state.documentType ||= 'invoice';
  state.signatureMode ||= 'qr';
  let history = readJSON(HISTORY_KEY, []); let clients = readJSON(CLIENTS_KEY, []); let catalog = readJSON(CATALOG_KEY, []);
  let orders = readJSON(ORDERS_KEY, []);
  if (!Array.isArray(history)) history = [];
  if (!Array.isArray(clients)) clients = [];
  if (!Array.isArray(catalog)) catalog = [];
  if (!Array.isArray(orders)) orders = [];
  if (Object.keys(savedDraft).length && !draftHasExplicitStatus) state.isDraft = !history.some(invoice => invoice.id === state.id || invoice.number === state.number);
  let settings = { invoicePrefix: 'INV', ...(readJSON(SETTINGS_KEY, {}) || {}) };
  let invoiceFilter = 'all';
  let invoiceSort = { key: 'date', direction: 'desc' };
  let modalSubmitAction = null;
  let modalCloseTimer = null;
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
  const calculateTotals = invoice => {
    let subtotal = 0;
    let itemDiscount = 0;
    let taxableSubtotal = 0;
    let taxBeforeInvoiceDiscount = 0;
    (invoice.items || []).forEach(item => {
      const gross = safeNumber(item.qty) * safeNumber(item.price);
      const lineDiscount = item.discountMode === 'percent' ? gross * Math.min(100, safeNumber(item.discountValue)) / 100 : Math.min(gross, safeNumber(item.discountValue));
      const afterDiscount = Math.max(0, gross - lineDiscount);
      const hasItemTax = Object.hasOwn(item, 'taxRate');
      const taxRate = Math.min(100, safeNumber(hasItemTax ? item.taxRate : invoice.taxEnabled ? invoice.taxRate : 0));
      const includedTax = invoice.pricesIncludeTax && taxRate > 0;
      const base = includedTax ? afterDiscount / (1 + taxRate / 100) : afterDiscount;
      subtotal += includedTax ? gross / (1 + taxRate / 100) : gross;
      itemDiscount += lineDiscount;
      taxableSubtotal += base;
      taxBeforeInvoiceDiscount += includedTax ? afterDiscount - base : base * taxRate / 100;
    });
    const discountEnabled = Object.hasOwn(invoice, 'invoiceDiscountEnabled') ? invoice.invoiceDiscountEnabled : invoice.discountEnabled;
    const discountMode = invoice.invoiceDiscountMode || invoice.discountMode;
    const discountValue = safeNumber(Object.hasOwn(invoice, 'invoiceDiscountValue') ? invoice.invoiceDiscountValue : invoice.discountValue);
    const invoiceDiscount = discountEnabled ? discountMode === 'percent' ? taxableSubtotal * Math.min(100, discountValue) / 100 : Math.min(taxableSubtotal, discountValue) : 0;
    const discountRatio = taxableSubtotal > 0 ? invoiceDiscount / taxableSubtotal : 0;
    const tax = taxBeforeInvoiceDiscount * (1 - discountRatio);
    const total = Math.max(0, taxableSubtotal - invoiceDiscount + tax + safeNumber(invoice.shippingFee) + safeNumber(invoice.transactionFee) - safeNumber(invoice.withholding));
    const paid = safeNumber(invoice.paidAmount);
    return { subtotal, discount: itemDiscount + invoiceDiscount, itemDiscount, invoiceDiscount, tax, total, paid, balance: Math.max(0, total - paid) };
  };
  const totals = () => calculateTotals(state);
  const persist = () => { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); if (!state.isDraft) upsertInvoice(state); };
  function upsertInvoice(invoice) { const result = calculateTotals(invoice); const record = { ...structuredClone(invoice), isDraft: false, _total: result.total, _paid: result.paid, _balance: result.balance, _updatedAt: new Date().toISOString() }; if (record.profile) record.profile = { ...record.profile, logo: '', signature: '', stamp: '' }; const index = history.findIndex(entry => entry.id === record.id || entry.number === record.number); if (index >= 0) history[index] = record; else history.unshift(record); localStorage.setItem(HISTORY_KEY, JSON.stringify(history)); }
  const showToast = message => { const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(showToast.timer); showToast.timer = setTimeout(() => toast.classList.remove('show'), 2300); };
  const setPath = (path, value) => { const keys = path.split('.'); let target = state; for (const key of keys.slice(0, -1)) target = target[key]; target[keys.at(-1)] = value; };
  const getPath = path => path.split('.').reduce((value, key) => value?.[key], state);
  const invoiceStatusClass = status => status === 'Lunas' ? 'paid' : status === 'DP' ? 'partial' : status === 'Jatuh Tempo' ? 'overdue' : '';
  function formatNoteMarkup(value) {
    const formatInline = line => escapeHTML(line).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/__(.+?)__/g, '<u>$1</u>').replace(/_(.+?)_/g, '<em>$1</em>');
    return String(value || '').split('\n').map(line => line.startsWith('- ') ? `&bull; ${formatInline(line.slice(2))}` : formatInline(line)).join('<br>');
  }
  function syncFields() { $$('[data-bind]').forEach(field => { const value = getPath(field.dataset.bind); if (document.activeElement !== field) { if (field.type === 'checkbox') field.checked = Boolean(value); else field.value = value ?? ''; } }); $('#payment-term').value = state.term || 'Net 14'; $('#invoice-tags').value = (state.tags || []).join(', '); syncCurrencyLabels(); $$('.theme-option').forEach(button => { const active = button.dataset.theme === state.theme; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); }); $('#convert-to-invoice').hidden = state.documentType !== 'quotation' || !$('#view-invoice').classList.contains('active'); }
  function syncCurrencyLabels() { const label = state.currency === 'USD' ? 'USD' : state.currency === 'number' ? 'angka' : 'Rp'; $$('.affix-label').forEach(element => { element.textContent = state.currency === 'USD' ? '$' : state.currency === 'number' ? '#' : 'Rp'; }); $$('[data-item-field="price"]').forEach(field => { const caption = field.closest('label')?.querySelector('span'); if (caption) caption.textContent = `Harga satuan (${label})`; }); }
  function renderAccounts() { const markup = state.profile.accounts.map(account => `<div class="account-row" data-account-id="${escapeHTML(account.id)}"><select data-account-field="type" aria-label="Jenis rekening"><option ${account.type === 'Bank' ? 'selected' : ''}>Bank</option><option ${account.type === 'E-Wallet' ? 'selected' : ''}>E-Wallet</option></select><input data-account-field="name" value="${escapeHTML(account.name)}" placeholder="Bank / wallet" aria-label="Nama bank atau wallet"><input data-account-field="number" value="${escapeHTML(account.number)}" placeholder="Nomor rekening / akun" aria-label="Nomor rekening atau akun"><button class="remove-inline" data-remove-account="${escapeHTML(account.id)}" type="button" aria-label="Hapus rekening">×</button><input class="account-holder" data-account-field="holder" value="${escapeHTML(account.holder)}" placeholder="Nama pemilik rekening" aria-label="Nama pemilik rekening" style="grid-column:2 / 4"></div>`).join(''); $('#accounts-editor').innerHTML = markup; $('#settings-accounts-editor').innerHTML = markup; }
  function renderItemsEditor() {
    const options = catalog.map((entry, index) => `<option value="${index}">${escapeHTML(entry.name)}${entry.sku ? ` · ${escapeHTML(entry.sku)}` : ''}</option>`).join('');
    $('#invoice-items').innerHTML = state.items.length ? state.items.map(item => `<tr data-item-id="${escapeHTML(item.id)}"><td><select data-item-field="catalogId" aria-label="Pilih produk"><option value="">Pilih Produk</option>${options}</select><input data-item-field="name" value="${escapeHTML(item.name || '')}" placeholder="Produk manual"></td><td><input data-item-field="detail" value="${escapeHTML(item.detail || '')}" placeholder="Deskripsi"></td><td><input type="number" min="0" step="0.01" data-item-field="qty" value="${escapeHTML(item.qty ?? 1)}" aria-label="Kuantitas"></td><td><input data-item-field="unit" value="${escapeHTML(item.unit || 'unit')}" aria-label="Satuan"></td><td><div class="item-discount-control"><select data-item-field="discountMode" aria-label="Jenis diskon"><option value="percent" ${item.discountMode === 'percent' ? 'selected' : ''}>%</option><option value="amount" ${item.discountMode === 'amount' ? 'selected' : ''}>Rp</option></select><input type="number" min="0" data-item-field="discountValue" value="${escapeHTML(item.discountValue || 0)}" aria-label="Nilai diskon"></div></td><td><input type="number" min="0" step="1000" data-item-field="price" value="${escapeHTML(item.price || 0)}" aria-label="Harga"></td><td><input type="number" min="0" max="100" step="0.1" data-item-field="taxRate" value="${escapeHTML(item.taxRate || 0)}" aria-label="Pajak persen"></td><td class="line-amount" data-line-amount="${escapeHTML(item.id)}">${formatMoney(calculateTotals({ ...state, items: [item], invoiceDiscountEnabled: false, invoiceDiscountValue: 0, shippingFee: 0, transactionFee: 0, withholding: 0, paidAmount: 0 }).total)}</td><td><button class="billing-delete-row" type="button" data-remove-item aria-label="Hapus baris">×</button></td></tr>`).join('') : '<tr><td class="empty-row" colspan="9">Belum ada item. Tambahkan baris untuk mulai.</td></tr>';
  }
  function renderPickers() {
    const selectedClient = clients.findIndex(client => client.name === state.client.name && (client.company || '') === (state.client.company || ''));
    $('#client-picker').innerHTML = '<option value="">Pilih kontak</option>' + clients.map((client, index) => `<option value="${index}" ${index === selectedClient ? 'selected' : ''}>${escapeHTML(client.company || client.name)}</option>`).join('');
    $('#catalog-picker').innerHTML = '<option value="">Tambah dari katalog layanan</option>' + catalog.map((item, index) => `<option value="${index}">${escapeHTML(item.name)} · ${escapeHTML(item.unit || 'unit')} · ${formatMoney(item.price)}</option>`).join('');
  }
  function renderBillingTotals() {
    const result = totals();
    const values = { 'summary-subtotal': result.subtotal, 'summary-discount': result.discount, 'summary-shipping': state.shippingFee, 'summary-transaction': state.transactionFee, 'summary-total': result.total, 'summary-withholding': state.withholding, 'summary-paid': result.paid, 'summary-balance': result.balance };
    Object.entries(values).forEach(([id, value]) => { const element = $(`#${id}`); if (element) element.textContent = `${['summary-discount', 'summary-withholding', 'summary-paid'].includes(id) ? '− ' : ''}${formatMoney(value)}`; });
    state.items.forEach(item => { const line = $(`[data-line-amount="${CSS.escape(item.id)}"]`); if (line) line.textContent = formatMoney(calculateTotals({ ...state, items: [item], invoiceDiscountEnabled: false, invoiceDiscountValue: 0, shippingFee: 0, transactionFee: 0, withholding: 0, paidAmount: 0 }).total); });
    $$('#invoice-items [data-item-field="catalogId"]').forEach((select, index) => { select.value = state.items[index]?.catalogId ?? ''; });
  }
  function renderAttachmentList() { $('#attachment-list').innerHTML = state.attachments.map((file, index) => `<li><span>${escapeHTML(file.name)} · ${new Intl.NumberFormat('id-ID').format(Math.ceil(file.size / 1024))} KB</span><button type="button" data-remove-attachment="${index}" aria-label="Hapus lampiran">×</button></li>`).join(''); }
  function renderHistory() { $('#history-list').innerHTML = history.length ? history.map((invoice, index) => `<div class="history-row"><button class="history-load" type="button" data-history-load="${index}"><b>${escapeHTML(invoice.number || 'Invoice')}</b><small>${escapeHTML(invoice.client?.name || 'Klien baru')} · ${formatMoney(invoice._total || 0)}</small></button><span class="history-actions"><button type="button" data-history-duplicate="${index}" title="Duplikasi" aria-label="Duplikasi invoice">⧉</button><button type="button" data-history-delete="${index}" title="Hapus" aria-label="Hapus invoice">×</button></span></div>`).join('') : '<p class="history-empty">Invoice tersimpan akan muncul di sini.</p>'; }
  function accountMarkup() { if (!state.profile.accounts.length) return '<span class="payment-chip">Belum ada rekening pembayaran</span>'; return state.profile.accounts.map(account => `<span class="payment-chip"><b>${escapeHTML(account.name || account.type)}</b>${escapeHTML(account.number || '')}${account.holder ? `<br>a.n. ${escapeHTML(account.holder)}` : ''}</span>`).join(''); }
  function renderRows(clean = false) { if (!state.items.length) return '<tr><td class="empty-row" colspan="6">Belum ada item tagihan.</td></tr>'; return state.items.map((item, index) => { const lineTotal = calculateTotals({ ...state, items: [item], invoiceDiscountEnabled: false, invoiceDiscountValue: 0, shippingFee: 0, transactionFee: 0, withholding: 0, paidAmount: 0 }).total; return `<tr><td>${String(index + 1).padStart(2, '0')}</td><td><div class="description-main">${escapeHTML(item.name || 'Item tagihan')}</div>${item.detail ? `<div class="description-detail">${escapeHTML(item.detail)}</div>` : ''}</td>${clean ? `<td>${fmtDate(item.date)}</td><td>${fmtDate(item.dueDate || state.dueDate)}</td><td class="money">${formatMoney(lineTotal)}</td>` : `<td>${escapeHTML(item.qty)} × ${formatMoney(item.price)}</td><td class="money">${formatMoney(lineTotal)}</td>`}<td><span class="line-status">${escapeHTML(item.status || state.status)}</span></td></tr>`; }).join(''); }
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
    const discountRow = discount > 0 ? `<div class="summary-row discount"><span>Diskon</span><strong>− ${formatMoney(discount)}</strong></div>` : '';
    const taxRow = tax > 0 ? `<div class="summary-row"><span>Pajak</span><strong>${formatMoney(tax)}</strong></div>` : '';
    const extraRows = `${state.shippingFee ? `<div class="summary-row"><span>Biaya pengiriman</span><strong>${formatMoney(state.shippingFee)}</strong></div>` : ''}${state.transactionFee ? `<div class="summary-row"><span>Biaya transaksi</span><strong>${formatMoney(state.transactionFee)}</strong></div>` : ''}${state.withholding ? `<div class="summary-row discount"><span>Pemotongan</span><strong>− ${formatMoney(state.withholding)}</strong></div>` : ''}`;
    const summary = `<div class="summary-box"><div class="summary-row"><span>${quote ? 'Nilai Sebelum Potongan' : 'Sub Total'}</span><strong>${formatMoney(subtotal)}</strong></div>${discountRow}${taxRow}${extraRows}<div class="summary-row total"><span>${totalLabel}</span><strong>${formatMoney(amountDisplayed)}</strong></div>${!quote && !receipt ? `<div class="summary-row paid"><span>Uang muka</span><strong>${formatMoney(paid)}</strong></div><div class="summary-row balance"><span>Sisa Tagihan</span><strong>${formatMoney(balance)}</strong></div>` : ''}</div>`;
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
    const financeDates = `<div class="invoice-dates"><span>${dateLabels[0]} <b>${fmtDate(state.date)}</b></span><span>${dateLabels[1]} <b>${fmtDate(secondDate)}</b></span>${state.reference ? `<span>Referensi <b>${escapeHTML(state.reference)}</b></span>` : ''}</div>`;
    const signatureImage = showSignatureImage ? `<img class="signature-image" src="${escapeHTML(state.profile.signature)}" alt="Tanda tangan ${escapeHTML(state.profile.signerName || profileName)}">` : '';
    const stampImage = state.profile.stamp ? `<img class="stamp-image" src="${escapeHTML(state.profile.stamp)}" alt="Stempel usaha">` : '';
    const signatureBlock = state.signatureMode === 'none' ? '' : `<div class="signature-block"><div class="signature-art">${signatureImage}<div id="signature-qr" class="signature-qr" ${showSignatureQR ? '' : 'hidden'}></div>${stampImage}</div><div class="signature-space"></div><strong>${escapeHTML(state.profile.signerName || state.profile.name || '')}</strong><small>${escapeHTML(state.profile.signerTitle || '')}</small></div>`;
    const paper = `<div class="${clean ? 'clean-body' : ''} paper-body">${paymentMethods}${partyGrid}${financeDates}<table class="invoice-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Qty × Harga</th><th style="text-align:right">Total</th><th>Status</th></tr></thead><tbody>${renderRows()}</tbody></table><div class="clean-table-wrap"><table class="invoice-table clean-table"><thead><tr><th>No</th><th>Jenis Tagihan / Deskripsi</th><th>Tanggal Dibuat</th><th>Jatuh Tempo</th><th style="text-align:right">Harga / Total</th><th>Status</th></tr></thead><tbody>${renderRows(true)}</tbody></table></div><div class="summary-area">${summary}</div><div class="bottom-content">${quote ? '' : `<div class="amount-words"><b>Terbilang:</b> ${escapeHTML(numberToWords(Math.round(amountWords)))} rupiah.</div>`}${state.note ? `<p class="paper-note">${escapeHTML(state.note)}</p>` : ''}<footer class="paper-footer"><span>${escapeHTML(state.profile.email || '')}${state.profile.phone ? `<br>${escapeHTML(state.profile.phone)}` : ''}</span>${signatureBlock}</footer>${showSignatureQR ? '<p class="verification-disclaimer">QR berisi data dokumen; bukan tanda tangan digital.</p>' : ''}</div></div>`;
    const preview = $('#invoice-preview');
    preview.className = `invoice-paper theme-${state.theme} document-${type}${state.items.length > 8 ? ' invoice-many-items' : ''}`;
    preview.innerHTML = header + paper;
    const note = $('.paper-note', preview);
    if (note) note.innerHTML = formatNoteMarkup(state.note);
    $$('.line-status', preview).forEach(element => { element.textContent = quote ? 'Penawaran' : receipt ? 'Diterima' : paymentStatus; });
    renderSignatureQR();
  }
  function renderSignatureQR() {
    const container = $('#signature-qr');
    if (!container) return;
    container.replaceChildren();
    if (!['qr', 'combined'].includes(state.signatureMode)) return;
    if (typeof QRCode === 'undefined') { container.textContent = 'QR tidak tersedia'; return; }
    const base = window.location.origin === 'null' ? window.location.href.split(/[?#]/)[0] : `${window.location.origin}/`;
    const url = `${base}?verify=${encodeURIComponent(state.number || '')}`;
    new QRCode(container, { text: url, width: 148, height: 148, colorDark: '#111820', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.M });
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
  const cleanInvoiceRecord = invoice => { const record = structuredClone(invoice); delete record._total; delete record._paid; delete record._balance; delete record._updatedAt; record.isDraft = false; record.profile = { ...record.profile, logo: state.profile.logo || '', signature: state.profile.signature || '', stamp: state.profile.stamp || '' }; return record; };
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
    $('#master-catalog-rows').innerHTML = catalog.length ? catalog.map((item, index) => `<tr><td><strong>${escapeHTML(item.name)}</strong></td><td>${escapeHTML(item.sku || '—')}</td><td>${escapeHTML(item.unit || 'unit')}</td><td>${escapeHTML(item.detail || '—')}</td><td class="align-right money-cell">${moneyFor(item.price)}</td><td><div class="row-actions"><button class="mini-action" data-add-catalog="${index}" type="button">＋ Ke invoice</button><button class="mini-icon" data-catalog-edit="${index}" type="button" title="Edit item" aria-label="Edit item">✎</button><button class="mini-icon danger-action" data-catalog-delete="${index}" type="button" title="Hapus item" aria-label="Hapus item">×</button></div></td></tr>`).join('') : '<tr><td colspan="6" class="empty-table">Belum ada item katalog.</td></tr>';
  }
  function renderAllPages() { renderDashboard(); renderSalesOverview(); renderTagihan(); renderOrders(); renderQuotes(); renderIncome(); renderReportPending(); renderMasterClients(); renderMasterCatalog(); }
  function renderAll() { syncFields(); renderAccounts(); renderItemsEditor(); renderPickers(); renderHistory(); renderAttachmentList(); renderBillingTotals(); renderPreview(); }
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
  function saveCurrentInvoice() {
    if (!state.client.name.trim()) { $('#client-picker').focus(); showToast('Pilih pelanggan terlebih dahulu'); return false; }
    if (!state.date) { $('[data-bind="date"]').focus(); showToast('Tanggal transaksi wajib diisi'); return false; }
    state.isDraft = false;
    suggestPaymentStatus();
    persist();
    renderHistory();
    renderAllPages();
    renderPreview();
    renderBillingTotals();
    showToast('Tagihan tersimpan');
    return true;
  }
  function saveCurrentDraft() {
    if (!state.isDraft) { state.id = makeId(); state.number = nextInvoiceNumber(); }
    state.isDraft = true;
    persist();
    $('.save-menu').open = false;
    showToast('Draft tersimpan di browser ini');
  }
  $('#save-history').addEventListener('click', saveCurrentInvoice);
  $('#save-draft').addEventListener('click', saveCurrentDraft);
  $('#cancel-invoice').addEventListener('click', () => showPage('dashboard'));
  $('#preview-a4').addEventListener('click', () => { const preview = $('#a4-preview'); preview.open = true; preview.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $('#invoice-guide').addEventListener('click', () => openModal('Panduan singkat', '<p class="modal-copy">Pilih pelanggan, lengkapi tanggal dan termin, lalu tambahkan produk. Diskon, pajak, biaya, dan uang muka langsung memperbarui total. Simpan draft untuk melanjutkan nanti atau simpan tagihan untuk memperbarui laporan.</p>', 'Mengerti', closeModal));
  $('#save-and-send').addEventListener('click', () => {
    if (!saveCurrentInvoice()) return;
    const text = buildWhatsAppMessage();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    openModal('Tagihan tersimpan', `<p class="modal-copy">Tagihan ${escapeHTML(state.number)} sudah tersimpan. Lihat pratinjau A4 atau buka WhatsApp dengan ringkasan tagihan.</p><a class="button button-outline" href="${waUrl}" target="_blank" rel="noopener">Kirim via WhatsApp</a>`, 'Pratinjau A4', () => { closeModal(); const preview = $('#a4-preview'); preview.open = true; preview.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  });
  document.addEventListener('click', event => {
    const themeButton = event.target.closest('[data-theme]'); if (themeButton) { state.theme = themeButton.dataset.theme; persist(); syncFields(); renderPreview(); }
    const itemCard = event.target.closest('[data-item-id]'); if (itemCard) { const index = state.items.findIndex(item => item.id === itemCard.dataset.itemId); if (event.target.closest('[data-remove-item]')) { state.items.splice(index, 1); renderItemsEditor(); persist(); renderPreview(); } const move = event.target.closest('[data-move]')?.dataset.move; if (move) { const next = index + (move === 'up' ? -1 : 1); if (next >= 0 && next < state.items.length) [state.items[index], state.items[next]] = [state.items[next], state.items[index]]; renderItemsEditor(); persist(); renderPreview(); } }
    const accountId = event.target.closest('[data-remove-account]')?.dataset.removeAccount; if (accountId) { state.profile.accounts = state.profile.accounts.filter(account => account.id !== accountId); renderAccounts(); persist(); renderPreview(); }
    const loadIndex = event.target.closest('[data-history-load]')?.dataset.historyLoad; if (loadIndex !== undefined) { const record = history[Number(loadIndex)]; if (record) { state = cleanInvoiceRecord(record); renderAll(); persist(); showToast('Invoice dimuat dari riwayat'); } }
    const duplicateIndex = event.target.closest('[data-history-duplicate]')?.dataset.historyDuplicate; if (duplicateIndex !== undefined) { const record = cleanInvoiceRecord(history[Number(duplicateIndex)]); if (record) { record.id = makeId(); record.number = nextInvoiceNumber(); record.date = today; record.dueDate = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10); record.paidAmount = 0; record.status = 'Belum Dibayar'; record.items.forEach(item => { item.status = 'Belum Dibayar'; }); state = record; renderAll(); persist(); showToast('Invoice berhasil diduplikasi'); } }
    const deleteIndex = event.target.closest('[data-history-delete]')?.dataset.historyDelete; if (deleteIndex !== undefined) { history.splice(Number(deleteIndex), 1); saveHistory(); renderHistory(); showToast('Invoice dihapus dari riwayat'); }
  });
  const blankInvoiceItem = () => ({ id: makeId(), catalogId: '', name: '', sku: '', detail: '', unit: 'unit', discountMode: 'percent', discountValue: 0, taxRate: 0, qty: 1, price: 0, date: today, dueDate: state.dueDate, status: state.status });
  $('#add-item').addEventListener('click', () => { state.items.push(blankInvoiceItem()); renderItemsEditor(); persist(); renderPreview(); renderBillingTotals(); });
  $('#add-account').addEventListener('click', () => { state.profile.accounts.push({ id: makeId(), type: 'Bank', name: '', holder: '', number: '' }); renderAccounts(); persist(); });
  $('#client-picker').addEventListener('change', event => { const client = event.target.value === '' ? null : clients[Number(event.target.value)]; if (client) { state.client = { name: client.name, company: client.company || '', phone: client.phone || '', email: client.email || '', contact: client.phone || client.email || '', address: client.address || '' }; renderAll(); persist(); } });
  $('#save-client').addEventListener('click', () => openModal('Tambah pelanggan', '<label class="field"><span>Nama pelanggan</span><input name="name" required></label><label class="field"><span>Perusahaan</span><input name="company"></label><label class="field"><span>Telepon / WhatsApp</span><input name="phone" type="tel"></label><label class="field"><span>Email</span><input name="email" type="email"></label><label class="field"><span>Alamat</span><input name="address"></label>', 'Tambah pelanggan', form => {
    const name = String(form.get('name') || '').trim();
    if (!name) return showToast('Nama pelanggan wajib diisi');
    const client = { id: makeId(), name, company: String(form.get('company') || '').trim(), phone: String(form.get('phone') || '').trim(), email: String(form.get('email') || '').trim(), address: String(form.get('address') || '').trim() };
    clients.push(client);
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients));
    state.client = { ...client, contact: client.phone || client.email };
    renderAll(); persist(); closeModal(); showToast('Pelanggan ditambahkan');
  }));
  $('#catalog-picker').addEventListener('change', event => { const item = catalog[Number(event.target.value)]; if (item) { state.items.push({ ...blankInvoiceItem(), catalogId: String(Number(event.target.value)), sku: item.sku || '', name: item.name, detail: item.detail || '', unit: item.unit || 'unit', qty: 1, price: item.price || 0 }); suggestPaymentStatus(); renderItemsEditor(); renderPreview(); renderBillingTotals(); persist(); } event.target.value = ''; });
  $('#save-catalog').addEventListener('click', () => { const item = state.items[0]; if (!item?.name.trim()) return showToast('Isi deskripsi item terlebih dahulu'); const existing = catalog.findIndex(entry => entry.name.toLowerCase() === item.name.toLowerCase()); const record = { name: item.name, detail: item.detail, price: safeNumber(item.price) }; if (existing >= 0) catalog[existing] = record; else catalog.push(record); localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); renderPickers(); showToast('Item tersimpan di katalog'); });
  function setDueDateFromTerm() {
    if (state.term === 'Custom' || !state.date) return;
    const days = Number(state.term.match(/\d+/)?.[0]) || 0;
    const due = new Date(`${state.date}T00:00:00`);
    due.setDate(due.getDate() + days);
    state.dueDate = `${due.getFullYear()}-${String(due.getMonth() + 1).padStart(2, '0')}-${String(due.getDate()).padStart(2, '0')}`;
    $('[data-bind="dueDate"]').value = state.dueDate;
    state.items.forEach(item => { item.dueDate = state.dueDate; });
    persist(); renderPreview();
  }
  $('#payment-term').addEventListener('change', event => { state.term = event.target.value; setDueDateFromTerm(); });
  document.addEventListener('change', event => {
    const field = event.target;
    if (field.matches('[data-bind="date"]') && state.term !== 'Custom') setDueDateFromTerm();
    if (field.matches('[data-bind="tagPerItem"]')) { renderItemsEditor(); persist(); }
    if (field.matches('[data-item-field="catalogId"]')) {
      const row = field.closest('[data-item-id]');
      const item = state.items.find(entry => entry.id === row?.dataset.itemId);
      const product = catalog[Number(field.value)];
      if (item && product) {
        Object.assign(item, { catalogId: field.value, sku: product.sku || '', name: product.name, detail: product.detail || '', unit: product.unit || 'unit', price: safeNumber(product.price) });
        if (state.autoAddRow) state.items.push(blankInvoiceItem());
        renderItemsEditor(); suggestPaymentStatus(); persist(); renderPreview(); renderBillingTotals();
      }
    }
    if (field.matches('#billing-attachments')) {
      state.attachments.push(...[...field.files].map(file => ({ id: makeId(), name: file.name, size: file.size, type: file.type })));
      field.value = ''; renderAttachmentList(); persist();
    }
    if (field.matches('[data-item-field]')) {
      if (['qty', 'price', 'discountValue', 'discountMode', 'taxRate'].includes(field.dataset.itemField)) suggestPaymentStatus();
      persist(); renderBillingTotals(); renderPreview();
      if (!state.isDraft) renderAllPages();
    }
    if (field.matches('[data-bind]') && ['paidAmount', 'invoiceDiscountEnabled', 'invoiceDiscountMode', 'invoiceDiscountValue', 'shippingFee', 'transactionFee', 'withholding', 'pricesIncludeTax'].includes(field.dataset.bind)) {
      suggestPaymentStatus(); persist(); renderBillingTotals(); renderPreview();
      if (!state.isDraft) renderAllPages();
    }
  });
  document.addEventListener('input', event => {
    const field = event.target;
    if (field.matches('#invoice-tags')) { state.tags = field.value.split(',').map(tag => tag.trim()).filter(Boolean); if (state.tagPerItem) renderItemsEditor(); persist(); }
    if (field.matches('[data-bind], [data-item-field]')) renderBillingTotals();
    if (field.matches('[data-bind]') && ['paidAmount', 'invoiceDiscountEnabled', 'invoiceDiscountMode', 'invoiceDiscountValue', 'shippingFee', 'transactionFee', 'withholding'].includes(field.dataset.bind)) {
      suggestPaymentStatus(); persist(); renderPreview(); renderBillingTotals();
      if (!state.isDraft) renderAllPages();
    }
    if (field.matches('[data-item-field]') && ['qty', 'price', 'discountValue', 'discountMode', 'taxRate'].includes(field.dataset.itemField)) {
      suggestPaymentStatus(); persist(); renderPreview(); renderBillingTotals();
      if (!state.isDraft) renderAllPages();
    }
  });
  $('#barcode-search').addEventListener('keydown', event => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const query = event.currentTarget.value.trim().toLocaleLowerCase();
    const found = catalog.find(item => (item.sku && item.sku.toLocaleLowerCase() === query) || item.name.toLocaleLowerCase() === query) || catalog.find(item => item.name.toLocaleLowerCase().includes(query));
    if (!found) return showToast('Produk tidak ditemukan di katalog');
    state.items.push({ ...blankInvoiceItem(), catalogId: String(catalog.indexOf(found)), sku: found.sku || '', name: found.name, detail: found.detail || '', unit: found.unit || 'unit', price: safeNumber(found.price) });
    if (state.autoAddRow) state.items.push(blankInvoiceItem());
    event.currentTarget.value = ''; renderItemsEditor(); suggestPaymentStatus(); persist(); renderPreview(); renderBillingTotals();
  });
  document.addEventListener('click', event => {
    const summaryToggle = event.target.closest('[data-summary-toggle]');
    if (summaryToggle) { const options = $(`[data-summary-options="${summaryToggle.dataset.summaryToggle}"]`); options.hidden = !options.hidden; }
    if (event.target.closest('[data-remove-item]')) renderBillingTotals();
    const removeAttachment = event.target.closest('[data-remove-attachment]');
    if (removeAttachment) { state.attachments.splice(Number(removeAttachment.dataset.removeAttachment), 1); renderAttachmentList(); persist(); }
    const formatButton = event.target.closest('[data-format]');
    if (formatButton) {
      const note = $('#billing-note'); const start = note.selectionStart; const end = note.selectionEnd; const selected = note.value.slice(start, end);
      const token = formatButton.dataset.format === 'bold' ? '**' : formatButton.dataset.format === 'italic' ? '_' : formatButton.dataset.format === 'underline' ? '__' : null;
      const insert = token ? `${token}${selected || 'teks'}${token}` : `\n- ${selected || 'item'}`;
      note.setRangeText(insert, start, end, 'select'); note.dispatchEvent(new Event('input', { bubbles: true })); note.focus();
    }
  });
  $('#print-invoice').addEventListener('click', () => window.print());
  $('#convert-to-invoice').addEventListener('click', () => { state.documentType = 'invoice'; persist(); renderAll(); showPage('invoice'); showToast('Dokumen diubah menjadi invoice'); });
  function buildWhatsAppMessage() { const { subtotal, discount, tax, total, paid, balance } = totals(); return `*TAGIHAN ${state.number || ''}*\nDari: ${state.profile.name || '-'}\nUntuk: ${fullName(state.client)}\nTanggal: ${fmtDate(state.date)} | Jatuh tempo: ${fmtDate(state.dueDate)}\n\n${state.items.map((item, index) => `${index + 1}. ${item.name || 'Item'} (${item.qty} x ${formatMoney(item.price)}) — ${formatMoney(calculateTotals({ ...state, items: [item], invoiceDiscountEnabled: false, invoiceDiscountValue: 0, shippingFee: 0, transactionFee: 0, withholding: 0, paidAmount: 0 }).total)}`).join('\n')}\n\nSubtotal: ${formatMoney(subtotal)}${discount ? `\nDiskon: -${formatMoney(discount)}` : ''}${tax ? `\nPajak: ${formatMoney(tax)}` : ''}${state.shippingFee ? `\nPengiriman: ${formatMoney(state.shippingFee)}` : ''}${state.transactionFee ? `\nBiaya transaksi: ${formatMoney(state.transactionFee)}` : ''}${state.withholding ? `\nPemotongan: -${formatMoney(state.withholding)}` : ''}\n*Total: ${formatMoney(total)}*\nUang muka: ${formatMoney(paid)}\nSisa: ${formatMoney(balance)}\nStatus: ${invoiceStatus(state)}`; }
  $('#copy-whatsapp').addEventListener('click', async () => { try { await navigator.clipboard.writeText(buildWhatsAppMessage()); showToast('Ringkasan tagihan disalin'); } catch { showToast('Clipboard tidak tersedia di browser ini'); } });
  function openModal(title, content, submitLabel, action) { clearTimeout(modalCloseTimer); $('#modal-title').textContent = title; $('#modal-content').innerHTML = content; $('#modal-submit').textContent = submitLabel; modalSubmitAction = action; const modal = $('#app-modal'); modal.hidden = false; modal.classList.remove('closing'); modal.classList.add('open'); setTimeout(() => $('#modal-content input')?.focus(), 40); }
  function closeModal() { const modal = $('#app-modal'); if (modal.hidden) return; clearTimeout(modalCloseTimer); modal.classList.add('closing'); modal.classList.remove('open'); modalCloseTimer = setTimeout(() => { modal.hidden = true; modal.classList.remove('closing'); modalSubmitAction = null; }, 190); }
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
  function addCatalogItem(item) { state.items.push({ ...blankInvoiceItem(), catalogId: String(catalog.indexOf(item)), sku: item.sku || '', name: item.name, detail: item.detail || '', unit: item.unit || 'unit', qty: 1, price: safeNumber(item.price) }); suggestPaymentStatus(); renderAll(); persist(); showPage('invoice'); showToast('Item ditambahkan ke invoice'); }
  function saveClientMaster() {
    const name = $('#master-client-name').value.trim(); if (!name) return showToast('Nama klien wajib diisi');
    const record = { id: editingClientIndex >= 0 ? clients[editingClientIndex].id : makeId(), name, company: $('#master-client-company').value.trim(), phone: $('#master-client-phone').value.trim(), email: $('#master-client-email').value.trim(), address: $('#master-client-address').value.trim() };
    if (editingClientIndex >= 0) clients[editingClientIndex] = record; else clients.push(record);
    localStorage.setItem(CLIENTS_KEY, JSON.stringify(clients)); editingClientIndex = -1; $('#client-form-heading').textContent = 'Tambah klien'; $('#cancel-client-edit').hidden = true;
    ['master-client-name', 'master-client-company', 'master-client-phone', 'master-client-email', 'master-client-address'].forEach(id => { $(`#${id}`).value = ''; }); renderMasterClients(); renderPickers(); showToast('Data klien tersimpan');
  }
  function saveCatalogMaster() {
    const name = $('#master-item-name').value.trim(); if (!name) return showToast('Nama item wajib diisi');
    const record = { name, sku: $('#master-item-sku').value.trim(), unit: $('#master-item-unit').value.trim() || 'unit', detail: $('#master-item-detail').value.trim(), price: safeNumber($('#master-item-price').value) };
    if (editingCatalogIndex >= 0) catalog[editingCatalogIndex] = record; else catalog.push(record);
    localStorage.setItem(CATALOG_KEY, JSON.stringify(catalog)); editingCatalogIndex = -1; $('#catalog-form-heading').textContent = 'Tambah item katalog'; $('#cancel-item-edit').hidden = true;
    ['master-item-name', 'master-item-sku', 'master-item-unit', 'master-item-detail', 'master-item-price'].forEach(id => { $(`#${id}`).value = ''; }); renderMasterCatalog(); renderPickers(); showToast('Item katalog tersimpan');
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
  $('#cancel-item-edit').addEventListener('click', () => { editingCatalogIndex = -1; $('#catalog-form-heading').textContent = 'Tambah item katalog'; $('#cancel-item-edit').hidden = true; ['master-item-name', 'master-item-sku', 'master-item-unit', 'master-item-detail', 'master-item-price'].forEach(id => { $(`#${id}`).value = ''; }); });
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
    const itemEdit = event.target.closest('[data-catalog-edit]'); if (itemEdit) { editingCatalogIndex = Number(itemEdit.dataset.catalogEdit); const item = catalog[editingCatalogIndex]; $('#master-item-name').value = item.name; $('#master-item-sku').value = item.sku || ''; $('#master-item-unit').value = item.unit || 'unit'; $('#master-item-detail').value = item.detail || ''; $('#master-item-price').value = item.price || 0; $('#catalog-form-heading').textContent = 'Edit item katalog'; $('#cancel-item-edit').hidden = false; $('#master-item-name').focus(); }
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