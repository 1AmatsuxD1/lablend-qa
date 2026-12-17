const $ = (id) => document.getElementById(id);
let session = JSON.parse(sessionStorage.getItem('session') || 'null');
let equipment = [];
let loans = [];
let selected = null;

async function api(method, url, body) {
  const response = await fetch(`/api${url}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(session && { Authorization: `Bearer ${session.token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const data = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    if (response.status === 401 && session) setSession(null);
    throw new Error(data.error);
  }
  return data;
}

function setSession(value) {
  session = value;
  if (value) sessionStorage.setItem('session', JSON.stringify(value));
  else sessionStorage.removeItem('session');
}

function notify(message = '', error = '') {
  $('message').textContent = message;
  $('error').textContent = error;
}

function cell(row, text) {
  const td = row.insertCell();
  td.textContent = text;
  return td;
}

function addButton(parent, label, onClick, disabled = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.disabled = disabled;
  button.addEventListener('click', onClick);
  parent.append(button);
}

function renderEquipment() {
  const term = $('search').value.trim().toLowerCase();
  const matches = equipment.filter((item) => item.name.toLowerCase().includes(term));
  $('equipment').replaceChildren();
  for (const item of matches) {
    const row = $('equipment').insertRow();
    cell(row, item.name);
    cell(row, `${item.available} / ${item.total}`);
    const action = row.insertCell();
    if (session.role === 'student') addButton(action, 'Borrow', () => openBorrow(item), item.available === 0);
  }
  $('no-equipment').hidden = matches.length > 0;
}

function renderLoans() {
  $('loans').replaceChildren();
  for (const loan of loans) {
    const row = $('loans').insertRow();
    for (const value of [loan.equipment, loan.borrower, loan.quantity, loan.days, loan.status]) cell(row, value);
    const action = row.insertCell();
    if (session.role !== 'staff') continue;
    if (loan.status === 'pending') {
      addButton(action, 'Approve', () => updateLoan(loan, 'approve'));
      addButton(action, 'Reject', () => updateLoan(loan, 'reject'));
    }
    if (loan.status === 'approved') addButton(action, 'Mark returned', () => updateLoan(loan, 'return'));
  }
  $('no-loans').hidden = loans.length > 0;
}

async function refresh() {
  if (session) {
    try {
      [equipment, loans] = await Promise.all([api('GET', '/equipment'), api('GET', '/loans')]);
    } catch (error) {
      notify('', error.message);
    }
  }
  $('login-view').hidden = Boolean(session);
  $('app-view').hidden = !session;
  $('session').hidden = !session;
  if (!session) return;
  $('who').textContent = `${session.username} (${session.role})`;
  $('loans-title').textContent = session.role === 'staff' ? 'All loans' : 'My loans';
  renderEquipment();
  renderLoans();
}

function openBorrow(item) {
  selected = item;
  $('borrow-form').reset();
  $('borrow-error').textContent = '';
  $('borrow-title').textContent = `Borrow ${item.name}`;
  $('borrow-dialog').showModal();
}

async function updateLoan(loan, action) {
  try {
    const updated = await api('POST', `/loans/${loan.id}/${action}`);
    notify(`${loan.equipment}: ${updated.status}`);
  } catch (error) {
    notify('', error.message);
  }
  await refresh();
}

$('login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  try {
    setSession(await api('POST', '/login', { username: form.username.value, password: form.password.value }));
    form.reset();
    $('search').value = '';
    notify();
    await refresh();
  } catch (error) {
    notify('', error.message);
  }
});

$('logout').addEventListener('click', async () => {
  await api('POST', '/logout').catch(() => {});
  setSession(null);
  notify();
  await refresh();
});

$('borrow-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  try {
    await api('POST', '/loans', {
      equipmentId: selected.id,
      quantity: Number(form.quantity.value),
      days: Number(form.days.value),
    });
    $('borrow-dialog').close();
    notify(`Request sent for ${selected.name}`);
    await refresh();
  } catch (error) {
    $('borrow-error').textContent = error.message;
  }
});

$('cancel').addEventListener('click', () => $('borrow-dialog').close());
$('search').addEventListener('input', renderEquipment);
refresh();
