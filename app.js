const CATEGORIES = ['Labour', 'Brick', 'Rod', 'Cement', 'Sand', 'Stone', 'Other'];
const COLORS = ['#2f6fdf', '#c0392b', '#4d5562', '#9aa1ab', '#e0a526', '#2e8b57', '#8e5bd0'];
const money = n => '৳ ' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const $ = id => document.getElementById(id);
const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// { category: total } in CATEGORIES order; unknown categories are kept, appended at the end.
function summarize(rows) {
  const sums = Object.fromEntries(CATEGORIES.map(c => [c, 0]));
  for (const r of rows) sums[r.category] = (sums[r.category] || 0) + Number(r.amount);
  return sums;
}
console.assert(summarize([{ category: 'Brick', amount: '2.5' }, { category: 'Brick', amount: 3 }]).Brick === 5.5, 'summarize');

function cell(tr, text, cls) {
  const td = tr.insertCell();
  td.textContent = text; // textContent, never innerHTML: descriptions are user input
  if (cls) td.className = cls;
  return td;
}

function render(rows) {
  const sums = summarize(rows);
  const total = Object.values(sums).reduce((a, b) => a + b, 0);
  $('total').textContent = money(total);

  // Category table with a bar per row, plus a CSS conic-gradient pie.
  const body = $('summary').tBodies[0];
  body.replaceChildren();
  const stops = [], labels = [];
  let at = 0;
  Object.entries(sums).forEach(([cat, amt], i) => {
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

  const list = $('list').tBodies[0];
  list.replaceChildren();
  for (const r of rows) {
    const tr = list.insertRow();
    cell(tr, r.spent_on);
    cell(tr, r.category);
    cell(tr, r.description);
    cell(tr, money(Number(r.amount)), 'num');
    const del = document.createElement('button');
    del.className = 'secondary small';
    del.textContent = 'Delete';
    del.setAttribute('aria-label', `Delete ${r.category} ${r.spent_on}`);
    del.onclick = () => remove(r.id);
    tr.insertCell().append(del);
  }
}

async function load() {
  // shortcut: Supabase returns at most 1000 rows per request by default; add paging if you ever pass that.
  const { data, error } = await db.from('expenses').select('*')
    .order('spent_on', { ascending: false }).order('id', { ascending: false });
  if (error) return alert('Could not load expenses: ' + error.message);
  render(data);
}

async function remove(id) {
  if (!confirm('Delete this expense?')) return;
  const { error } = await db.from('expenses').delete().eq('id', id);
  if (error) return alert('Could not delete: ' + error.message);
  load();
}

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

// --- add expense ---
const addForm = $('add-form');
addForm.category.append(...CATEGORIES.map(c => new Option(c)));
addForm.spent_on.value = new Date().toLocaleDateString('en-CA'); // local date as YYYY-MM-DD

addForm.onsubmit = async e => {
  e.preventDefault();
  const button = addForm.querySelector('button');
  button.disabled = true; // stop double-clicks from saving the same expense twice
  const f = Object.fromEntries(new FormData(addForm));
  const { error } = await db.from('expenses').insert({ ...f, amount: Number(f.amount) });
  button.disabled = false;
  $('add-error').textContent = error ? 'Could not save: ' + error.message : '';
  if (error) return;
  addForm.amount.value = '';
  addForm.description.value = '';
  load();
};
