const BASE = ['Labour', 'Brick', 'Rod', 'Cement', 'Sand', 'Stone'];
const OTHER = 'Other';
const COLORS = ['#2f6fdf', '#c0392b', '#4d5562', '#9aa1ab', '#e0a526', '#2e8b57', '#8e5bd0', '#e67e22', '#17a2b8', '#d63384'];
const money = n => '৳ ' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const $ = id => document.getElementById(id);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const addForm = $('add-form');
let rows = [];               // all expenses, newest first
const picked = new Set();    // categories ticked in the filter; empty = show all
const selected = new Set();  // expense ids ticked for "Delete selected"

// Base categories, then custom ones you named under "Other" (A-Z), then "Other" last.
function categoriesOf(rows) {
  const custom = [...new Set(rows.map(r => r.category))].filter(c => !BASE.includes(c) && c !== OTHER).sort();
  return [...BASE, ...custom, OTHER];
}

// Match an existing category ignoring capitals ("tiles" -> "Tiles"); otherwise capitalise the new name.
function normalizeCategory(name, known) {
  const typed = name.trim().replace(/\s+/g, ' ');
  if (!typed) return OTHER;
  return known.find(c => c.toLowerCase() === typed.toLowerCase()) || typed[0].toUpperCase() + typed.slice(1);
}

function summarize(rows) {
  const sums = Object.fromEntries(categoriesOf(rows).map(c => [c, 0]));
  for (const r of rows) sums[r.category] += Number(r.amount);
  return sums;
}
{
  const s = summarize([{ category: 'Brick', amount: '2.5' }, { category: 'Brick', amount: 3 }, { category: 'Tiles', amount: 1 }]);
  console.assert(s.Brick === 5.5 && s.Tiles === 1 && s.Other === 0, 'summarize');
}

// 112304 -> "১ লক্ষ ১২ হাজার ৩ শত ৪ টাকা", so a missing or extra digit is easy to spot.
const bnDigits = n => String(n).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
function amountInBangla(value) {
  const n = Number(value);
  if (!value || !isFinite(n) || n === 0) return '';
  let taka = Math.floor(Math.abs(n));
  const paisa = Math.round((Math.abs(n) - taka) * 100);
  const parts = [];
  for (const [size, word] of [[1e7, 'কোটি'], [1e5, 'লক্ষ'], [1e3, 'হাজার'], [100, 'শত']]) {
    if (taka >= size) { parts.push(`${bnDigits(Math.floor(taka / size))} ${word}`); taka %= size; }
  }
  if (taka) parts.push(bnDigits(taka));
  let words = parts.length ? parts.join(' ') + ' টাকা' : '';
  if (paisa) words += (words ? ' ' : '') + bnDigits(paisa) + ' পয়সা';
  return (n < 0 ? 'ফেরত ' : '') + words;
}
console.assert(amountInBangla('2000') === '২ হাজার টাকা', 'bn 2000');
console.assert(amountInBangla('7203') === '৭ হাজার ২ শত ৩ টাকা', 'bn 7203');
console.assert(amountInBangla('112304') === '১ লক্ষ ১২ হাজার ৩ শত ৪ টাকা', 'bn 112304');
console.assert(amountInBangla('-12500000.5') === 'ফেরত ১ কোটি ২৫ লক্ষ টাকা ৫০ পয়সা', 'bn refund');
console.assert(amountInBangla('') === '' && amountInBangla('0') === '', 'bn empty');

const showAmountWords = () => { $('amount-words').textContent = amountInBangla(addForm.amount.value); };

const filtered = () => picked.size ? rows.filter(r => picked.has(r.category)) : rows;
const filterName = () => picked.size ? [...picked].join(', ') : 'All categories';
const sum = list => list.reduce((a, r) => a + Number(r.amount), 0);

function cell(tr, text, cls) {
  const td = tr.insertCell();
  td.textContent = text; // textContent, never innerHTML: descriptions are user input
  if (cls) td.className = cls;
  return td;
}

function checkbox(checked, label, onchange) {
  const c = document.createElement('input');
  c.type = 'checkbox';
  c.checked = checked;
  c.setAttribute('aria-label', label);
  c.onchange = onchange;
  return c;
}

// Refill a <select>, keeping the current choice if it still exists.
function setOptions(select, values) {
  const keep = select.value;
  select.replaceChildren(...values.map(v => new Option(v)));
  if (values.includes(keep)) select.value = keep;
}

function render() {
  const cats = categoriesOf(rows);
  setOptions(addForm.category, cats);
  toggleNewCategory();
  renderFilter(cats);
  renderSummary(cats);
  renderList();
}

function renderFilter(cats) {
  for (const c of picked) if (!cats.includes(c)) picked.delete(c);
  $('filter').replaceChildren($('filter').querySelector('legend'), ...cats.map(c => {
    const label = document.createElement('label');
    label.append(checkbox(picked.has(c), c, e => {
      e.target.checked ? picked.add(c) : picked.delete(c);
      renderList();
    }), c);
    return label;
  }));
}

function renderSummary(cats) {
  const sums = summarize(rows);
  const total = sum(rows);
  $('total').textContent = money(total);

  // Category table with a bar per row, plus a CSS conic-gradient pie.
  const body = $('summary').tBodies[0];
  body.replaceChildren();
  const stops = [], labels = [];
  // Shares are of the positive category totals; a category whose refunds exceed its spending gets no slice.
  const positive = Object.values(sums).reduce((a, v) => a + Math.max(v, 0), 0);
  let at = 0;
  cats.forEach((cat, i) => {
    const amt = sums[cat];
    if (!amt) return;
    const color = COLORS[i % COLORS.length];
    const tr = body.insertRow();
    cell(tr, cat, 'swatch').style.setProperty('--c', color);
    cell(tr, money(amt), 'num');
    if (amt < 0) return cell(tr, '');
    const pct = amt / positive * 100;
    stops.push(`${color} ${at}% ${(at += pct)}%`);
    labels.push(`${cat} ${pct.toFixed(1)}%`);
    const bar = document.createElement('div');
    bar.className = 'bar';
    bar.style.width = pct + '%';
    bar.style.background = color;
    cell(tr, pct.toFixed(1) + '%', 'share').prepend(bar);
  });
  $('pie').style.background = stops.length ? `conic-gradient(${stops.join(',')})` : '';
  $('pie').setAttribute('aria-label', labels.length ? 'Share by category: ' + labels.join(', ') : 'No expenses yet');
}

function renderList() {
  const shown = filtered();
  // Only expenses you can see stay selected, so "Delete selected" never removes hidden ones.
  const shownIds = new Set(shown.map(r => r.id));
  for (const id of selected) if (!shownIds.has(id)) selected.delete(id);

  $('filter-summary').textContent = 'Show: ' + filterName();
  $('shown-total').textContent = `${filterName()}: ${shown.length} item(s), total ${money(sum(shown))}`;
  const list = $('list').tBodies[0];
  list.replaceChildren();
  for (const r of shown) {
    const tr = list.insertRow();
    const what = `${r.category} ${r.spent_on} ${money(Number(r.amount))}`;
    tr.insertCell().append(checkbox(selected.has(r.id), 'Select ' + what, e => {
      e.target.checked ? selected.add(r.id) : selected.delete(r.id);
      updateSelection();
    }));
    tr.cells[0].className = 'no-print pick';
    cell(tr, r.spent_on);
    cell(tr, r.category);
    cell(tr, r.description);
    cell(tr, money(Number(r.amount)), 'num');
    tr.insertCell().append(button('Edit', what, () => startEdit(r)), button('Delete', what, () => remove([r.id])));
    tr.cells[5].className = 'no-print actions';
  }
  updateSelection();
}

function updateSelection() {
  const n = selected.size, shown = filtered().length;
  $('delete-selected').hidden = !n;
  $('delete-selected').textContent = `Delete selected (${n})`;
  $('select-all').checked = n > 0 && n === shown;
  $('select-all').indeterminate = n > 0 && n < shown;
}

$('select-all').onchange = e => {
  for (const r of filtered()) e.target.checked ? selected.add(r.id) : selected.delete(r.id);
  renderList();
};

function button(label, what, onclick) {
  const b = document.createElement('button');
  b.className = 'secondary small';
  b.textContent = label;
  b.setAttribute('aria-label', `${label} ${what}`);
  b.onclick = onclick;
  return b;
}

async function load() {
  // shortcut: Supabase returns at most 1000 rows per request by default; add paging if you ever pass that.
  const { data, error } = await db.from('expenses').select('*')
    .order('spent_on', { ascending: false }).order('id', { ascending: false });
  if (error) return alert('Could not load expenses: ' + error.message);
  rows = data;
  render();
}

async function remove(ids) {
  const doomed = rows.filter(r => ids.includes(r.id));
  const msg = ids.length === 1 ? 'Delete this expense?'
    : `Delete ${ids.length} expenses totalling ${money(sum(doomed))}? This cannot be undone.`;
  if (!confirm(msg)) return;
  const { data, error } = await db.from('expenses').delete().in('id', ids).select('id');
  if (error) return alert('Could not delete: ' + error.message);
  if (data.length < ids.length) alert(`Only ${data.length} of ${ids.length} expenses were deleted.`);
  if (ids.includes(editingId)) stopEdit();
  ids.forEach(id => selected.delete(id));
  load();
}
$('delete-selected').onclick = () => remove([...selected]);
$('filter-clear').onclick = () => { picked.clear(); render(); };

// --- export ---
const fileLabel = () => (picked.size ? [...picked].join('+') : 'all').replace(/[^\w+-]+/g, '_').slice(0, 60);

// CSV opens directly in Excel; the BOM makes Excel read ৳ and Bangla text correctly.
function exportCsv() {
  const shown = filtered();
  // Numbers go out as-is (refunds keep their minus); text starting with = + - @ is escaped
  // because Excel would run it as a formula.
  const q = v => typeof v === 'number' ? v : `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Date', 'Category', 'Description', 'Amount (BDT)'],
    ...shown.map(r => [r.spent_on, r.category, r.description, Number(r.amount)]),
    ['', '', 'Total', sum(shown)]];
  const blob = new Blob(['﻿' + lines.map(l => l.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `house-expenses-${fileLabel()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Browser print dialog -> "Save as PDF". Handles ৳ and Bangla text without a PDF library.
function exportPdf() {
  $('print-info').textContent = `House expenses: ${filterName()}. Printed ${new Date().toLocaleDateString('en-GB')}`;
  const title = document.title;
  document.title = `house-expenses-${fileLabel()}`; // becomes the suggested PDF file name
  window.print();
  document.title = title;
}

$('export-csv').onclick = exportCsv;
$('export-pdf').onclick = exportPdf;

// --- import CSV ---
function parseCsv(text) {
  text = text.replace(/^﻿/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const sep = firstLine.includes(';') && !firstLine.includes(',') ? ';' : ','; // some Excel locales save with ;
  const out = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') { field += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); out.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); out.push(row); }
  return out.filter(r => r.some(v => v.trim()));
}

// "2026-12-31" or "31/12/2026" (day first, as in Bangladesh) -> "2026-12-31"; null if not a real date.
function parseDate(s) {
  let m = s.trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
  if (m) [, y, mo, d] = m;
  else if ((m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/))) [, d, mo, y] = m;
  else return null;
  const iso = `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  const dt = new Date(iso + 'T00:00:00Z');
  return !isNaN(dt) && dt.toISOString().slice(0, 10) === iso ? iso : null;
}

function toRecords(table, known) {
  const header = (table[0] || []).map(h => h.trim().toLowerCase());
  const col = name => header.findIndex(h => h.startsWith(name));
  const c = { date: col('date'), category: col('category'), description: col('description'), amount: col('amount') };
  const missing = ['date', 'category', 'amount'].filter(k => c[k] < 0);
  if (missing.length) return { records: [], errors: [`Header row must have columns: Date, Category, Description, Amount (missing: ${missing.join(', ')})`] };

  const records = [], errors = [], cats = [...known];
  table.slice(1).forEach((cells, i) => {
    const get = k => (c[k] >= 0 ? cells[c[k]] || '' : '').trim();
    const line = i + 2;
    if (!get('date') && get('description').toLowerCase() === 'total') return; // total row from "Export Excel"
    const spent_on = parseDate(get('date'));
    const amount = Number(get('amount').replace(/[৳,\s]|bdt|tk/gi, ''));
    if (!spent_on) return errors.push(`Line ${line}: date "${get('date')}" is not a valid date`);
    if (!amount || !isFinite(amount)) return errors.push(`Line ${line}: amount "${get('amount')}" is not a number other than 0`);
    const category = normalizeCategory(get('category'), cats);
    if (!cats.includes(category)) cats.push(category);
    // Undo the ' that "Export Excel" puts before text starting with = + - @
    records.push({ spent_on, category, description: get('description').replace(/^'(?=[=+\-@])/, ''), amount });
  });
  return { records, errors };
}
{
  const t = parseCsv('﻿"Date","Category","Description","Amount (BDT)"\r\n"2026-12-03","brick","\'=x ""2000"" bricks, red","24,000"\r\n31/02/2026,Rod,,5\r\n05/12/2026,,misc,0\r\n06/12/2026,,misc,7\r\n07/12/2026,Brick,Refund: returned,-1500\r\n"","","Total","24000"');
  const { records, errors } = toRecords(t, ['Brick', OTHER]);
  console.assert(records.length === 3 && errors.length === 2 && records[2].amount === -1500, 'import counts');
  console.assert(records[0].category === 'Brick' && records[0].description === '=x "2000" bricks, red' && records[0].amount === 24000, 'import row');
  console.assert(records[1].spent_on === '2026-12-06' && records[1].category === OTHER, 'import date/category');
}

let pending = []; // parsed rows waiting for "Add"

function resetImport() {
  pending = [];
  $('import-file').value = '';
  $('import-preview').textContent = '';
  $('import-confirm').hidden = $('import-cancel').hidden = true;
}

$('import-file').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return resetImport();
  const { records, errors } = toRecords(parseCsv(await file.text()), categoriesOf(rows));
  pending = records;
  const key = r => [r.spent_on, r.category, r.description, Number(r.amount)].join('|');
  const existing = new Set(rows.map(key));
  const dupes = records.filter(r => existing.has(key(r))).length;

  const p = $('import-preview');
  p.replaceChildren();
  const add = (text, cls) => { const el = document.createElement('p'); el.textContent = text; if (cls) el.className = cls; p.append(el); };
  add(`${records.length} expense(s) ready to add, total ${money(sum(records))}.`);
  if (dupes) add(`Warning: ${dupes} of them match expenses you already have (same date, category, description and amount). Was this file imported before?`, 'error');
  if (errors.length) {
    add(`${errors.length} line(s) will be skipped:`, 'error');
    const ul = document.createElement('ul');
    errors.slice(0, 10).forEach(t => { const li = document.createElement('li'); li.textContent = t; ul.append(li); });
    if (errors.length > 10) { const li = document.createElement('li'); li.textContent = `…and ${errors.length - 10} more`; ul.append(li); }
    p.append(ul);
  }
  $('import-confirm').textContent = `Add ${records.length} expense(s)`;
  $('import-confirm').hidden = !records.length;
  $('import-cancel').hidden = false;
};

$('import-confirm').onclick = async () => {
  const b = $('import-confirm');
  b.disabled = true;
  const { error } = await db.from('expenses').insert(pending); // one request: all rows are saved, or none
  b.disabled = false;
  if (error) return alert('Could not import: ' + error.message);
  const n = pending.length;
  resetImport();
  $('import-preview').textContent = `Added ${n} expense(s).`;
  load();
};
$('import-cancel').onclick = resetImport;

// --- install as an app (Android Chrome) ---
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
let installPrompt = null;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); // show our own button instead of Chrome's mini bar
  installPrompt = e;
  $('install').hidden = false;
});
$('install').onclick = () => {
  $('install').hidden = true;
  installPrompt?.prompt();
  installPrompt = null;
};
addEventListener('appinstalled', () => { $('install').hidden = true; });

// --- auth ---
db.auth.onAuthStateChange((event, session) => {
  $('login-view').hidden = !!session;
  $('app-view').hidden = !session;
  $('logout').hidden = !session;
  // setTimeout: Supabase warns against awaiting its calls inside this callback.
  if (session && event !== 'TOKEN_REFRESHED') setTimeout(load);
});

$('login-form').onsubmit = async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const { error } = await db.auth.signInWithPassword({ email: f.get('email'), password: f.get('password') });
  $('login-error').textContent = error ? error.message : '';
};
$('logout').onclick = () => db.auth.signOut();

// --- add / edit expense ---
let editingId = null; // id of the expense being edited, null when adding

function startEdit(r) {
  editingId = r.id;
  addForm.spent_on.value = r.spent_on;
  addForm.category.value = r.category;
  addForm.amount.value = r.amount;
  addForm.description.value = r.description;
  addForm.new_category.value = '';
  toggleNewCategory();
  showAmountWords();
  $('form-title').textContent = 'Edit expense';
  $('submit-btn').textContent = 'Save changes';
  $('cancel-edit').hidden = false;
  $('add-error').textContent = '';
  addForm.scrollIntoView({ behavior: 'smooth' });
  addForm.amount.focus({ preventScroll: true });
}

function stopEdit() {
  editingId = null;
  addForm.amount.value = '';
  addForm.description.value = '';
  addForm.new_category.value = '';
  addForm.spent_on.value = new Date().toLocaleDateString('en-CA');
  $('form-title').textContent = 'Add expense';
  $('submit-btn').textContent = 'Add';
  $('cancel-edit').hidden = true;
  $('add-error').textContent = '';
  showAmountWords();
}
$('cancel-edit').onclick = stopEdit;

function toggleNewCategory() {
  $('new-cat-label').hidden = addForm.category.value !== OTHER;
}
addForm.category.onchange = toggleNewCategory;
addForm.amount.oninput = showAmountWords;
setOptions(addForm.category, categoriesOf([]));
addForm.spent_on.value = new Date().toLocaleDateString('en-CA'); // local date as YYYY-MM-DD

addForm.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(addForm));
  if (!Number(f.amount)) return ($('add-error').textContent = 'Amount cannot be 0.');
  let category = f.category;
  if (category === OTHER && f.new_category.trim()) category = normalizeCategory(f.new_category, categoriesOf(rows));
  const submit = $('submit-btn');
  submit.disabled = true; // stop double-clicks from saving the same expense twice
  const values = { spent_on: f.spent_on, category, description: f.description.trim(), amount: Number(f.amount) };
  let error;
  if (editingId) {
    // .select() returns the changed row: an empty result means nothing was updated (e.g. no update permission).
    const res = await db.from('expenses').update(values).eq('id', editingId).select('id');
    error = res.error || (res.data.length ? null : { message: 'expense not found or no permission to update it' });
  } else {
    ({ error } = await db.from('expenses').insert(values));
  }
  submit.disabled = false;
  $('add-error').textContent = error ? 'Could not save: ' + error.message : '';
  if (error) return;
  if (editingId) stopEdit();
  else {
    addForm.amount.value = '';
    addForm.description.value = '';
    addForm.new_category.value = '';
    showAmountWords();
  }
  await load();
  addForm.category.value = category; // a newly named category is now in the list; keep it selected
  toggleNewCategory();
};
