const BASE = ['Labour', 'Brick', 'Rod', 'Cement', 'Sand', 'Stone'];
const OTHER = 'Other';
const COLORS = ['#2f6fdf', '#c0392b', '#4d5562', '#9aa1ab', '#e0a526', '#2e8b57', '#8e5bd0', '#e67e22', '#17a2b8', '#d63384'];
const money = n => '৳ ' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const $ = id => document.getElementById(id);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const addForm = $('add-form');
let rows = []; // all expenses, newest first

// Base categories, then custom ones you named under "Other" (A-Z), then "Other" last.
function categoriesOf(rows) {
  const custom = [...new Set(rows.map(r => r.category))].filter(c => !BASE.includes(c) && c !== OTHER).sort();
  return [...BASE, ...custom, OTHER];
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

const filtered = () => $('filter').value ? rows.filter(r => r.category === $('filter').value) : rows;
const sum = list => list.reduce((a, r) => a + Number(r.amount), 0);

function cell(tr, text, cls) {
  const td = tr.insertCell();
  td.textContent = text; // textContent, never innerHTML: descriptions are user input
  if (cls) td.className = cls;
  return td;
}

// Refill a <select>, keeping the current choice if it still exists.
function setOptions(select, values, first) {
  const keep = select.value;
  select.replaceChildren(...(first ? [new Option(first, '')] : []), ...values.map(v => new Option(v)));
  if ([...select.options].some(o => o.value === keep)) select.value = keep;
}

function render() {
  const cats = categoriesOf(rows);
  setOptions(addForm.category, cats);
  setOptions($('filter'), cats, 'All categories');
  toggleNewCategory();
  renderSummary(cats);
  renderList();
}

function renderSummary(cats) {
  const sums = summarize(rows);
  const total = sum(rows);
  $('total').textContent = money(total);

  // Category table with a bar per row, plus a CSS conic-gradient pie.
  const body = $('summary').tBodies[0];
  body.replaceChildren();
  const stops = [], labels = [];
  let at = 0;
  cats.forEach((cat, i) => {
    const amt = sums[cat];
    if (!amt) return;
    const pct = amt / total * 100, color = COLORS[i % COLORS.length];
    stops.push(`${color} ${at}% ${(at += pct)}%`);
    labels.push(`${cat} ${pct.toFixed(1)}%`);
    const tr = body.insertRow();
    cell(tr, cat, 'swatch').style.setProperty('--c', color);
    cell(tr, money(amt), 'num');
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
  $('shown-total').textContent = `${$('filter').value || 'All categories'}: ${shown.length} item(s), total ${money(sum(shown))}`;
  const list = $('list').tBodies[0];
  list.replaceChildren();
  for (const r of shown) {
    const tr = list.insertRow();
    cell(tr, r.spent_on);
    cell(tr, r.category);
    cell(tr, r.description);
    cell(tr, money(Number(r.amount)), 'num');
    tr.insertCell().append(button('Edit', r, () => startEdit(r)), button('Delete', r, () => remove(r.id)));
    tr.cells[4].className = 'no-print actions';
  }
}

function button(label, r, onclick) {
  const b = document.createElement('button');
  b.className = 'secondary small';
  b.textContent = label;
  b.setAttribute('aria-label', `${label} ${r.category} ${r.spent_on} ${money(Number(r.amount))}`);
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

async function remove(id) {
  if (!confirm('Delete this expense?')) return;
  const { error } = await db.from('expenses').delete().eq('id', id);
  if (error) return alert('Could not delete: ' + error.message);
  if (id === editingId) stopEdit();
  load();
}

// --- export ---
const fileLabel = () => ($('filter').value || 'all').replace(/[^\w-]+/g, '_');

// CSV opens directly in Excel; the BOM makes Excel read ৳ and Bangla text correctly.
function exportCsv() {
  const shown = filtered();
  // Leading = + - @ would make Excel run the text as a formula.
  const q = v => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const lines = [['Date', 'Category', 'Description', 'Amount (BDT)'],
    ...shown.map(r => [r.spent_on, r.category, r.description, r.amount]),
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
  $('print-info').textContent = `House expenses: ${$('filter').value || 'All categories'}. Printed ${new Date().toLocaleDateString('en-GB')}`;
  const title = document.title;
  document.title = `house-expenses-${fileLabel()}`; // becomes the suggested PDF file name
  window.print();
  document.title = title;
}

$('filter').onchange = renderList;
$('export-csv').onclick = exportCsv;
$('export-pdf').onclick = exportPdf;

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
}
$('cancel-edit').onclick = stopEdit;

function toggleNewCategory() {
  $('new-cat-label').hidden = addForm.category.value !== OTHER;
}
addForm.category.onchange = toggleNewCategory;
setOptions(addForm.category, categoriesOf([]));
addForm.spent_on.value = new Date().toLocaleDateString('en-CA'); // local date as YYYY-MM-DD

addForm.onsubmit = async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(addForm));
  let category = f.category;
  const typed = f.new_category.trim().replace(/\s+/g, ' ');
  if (category === OTHER && typed) {
    // Reuse an existing category if only the capitalisation differs ("tiles" -> "Tiles").
    category = categoriesOf(rows).find(c => c.toLowerCase() === typed.toLowerCase())
      || typed[0].toUpperCase() + typed.slice(1);
  }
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
  }
  await load();
  addForm.category.value = category; // a newly named category is now in the list; keep it selected
  toggleNewCategory();
};
