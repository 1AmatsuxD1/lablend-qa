const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const { openDatabase, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'lablend.db');

const MAX_QUANTITY = 5;
const MAX_DAYS = 14;

const db = openDatabase(DB_PATH);
const sessions = new Map(); // token -> { id, username, role }
const app = express();

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const fail = (res, status, error) => res.status(status).json({ error });
const isWholeNumber = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

function requireLogin(req, res, next) {
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  req.user = sessions.get(token);
  if (!req.user) return fail(res, 401, 'Please log in');
  req.token = token;
  next();
}

function requireStaff(req, res, next) {
  if (req.user.role !== 'staff') return fail(res, 403, 'Staff only');
  next();
}

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/login', (req, res) => {
  const { username, password } = req.body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return fail(res, 400, 'Username and password are required');
  }
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return fail(res, 401, 'Invalid username or password');
  }
  const token = crypto.randomUUID();
  sessions.set(token, { id: user.id, username: user.username, role: user.role });
  res.json({ token, username: user.username, role: user.role });
});

app.post('/api/logout', requireLogin, (req, res) => {
  sessions.delete(req.token);
  res.status(204).end();
});

app.get('/api/equipment', requireLogin, (_req, res) => {
  res.json(db.prepare('SELECT * FROM equipment ORDER BY name').all());
});

app.post('/api/equipment', requireLogin, requireStaff, (req, res) => {
  const { name, total } = req.body ?? {};
  if (typeof name !== 'string' || !name.trim()) return fail(res, 400, 'Name is required');
  if (!isWholeNumber(total, 1, 999)) return fail(res, 400, 'Total must be a whole number from 1 to 999');
  if (db.prepare('SELECT 1 FROM equipment WHERE name = ?').get(name.trim())) {
    return fail(res, 409, 'Equipment already exists');
  }
  const { lastInsertRowid } = db
    .prepare('INSERT INTO equipment (name, total, available) VALUES (?, ?, ?)')
    .run(name.trim(), total, total);
  res.status(201).json(db.prepare('SELECT * FROM equipment WHERE id = ?').get(lastInsertRowid));
});

const LOAN_QUERY = `
  SELECT loans.id, loans.equipment_id AS equipmentId, equipment.name AS equipment,
         users.username AS borrower, loans.quantity, loans.days, loans.status
  FROM loans
  JOIN equipment ON equipment.id = loans.equipment_id
  JOIN users ON users.id = loans.user_id`;
const findLoan = (id) => db.prepare(`${LOAN_QUERY} WHERE loans.id = ?`).get(id);

// Students see their own loans; staff see all of them.
app.get('/api/loans', requireLogin, (req, res) => {
  res.json(
    req.user.role === 'staff'
      ? db.prepare(`${LOAN_QUERY} ORDER BY loans.id DESC`).all()
      : db.prepare(`${LOAN_QUERY} WHERE loans.user_id = ? ORDER BY loans.id DESC`).all(req.user.id),
  );
});

// Stock is reserved as soon as a request is made, so it cannot be promised twice.
app.post('/api/loans', requireLogin, (req, res) => {
  const { equipmentId, quantity, days } = req.body ?? {};
  if (req.user.role !== 'student') return fail(res, 403, 'Only students can borrow');
  if (!isWholeNumber(quantity, 1, MAX_QUANTITY)) {
    return fail(res, 400, `Quantity must be a whole number from 1 to ${MAX_QUANTITY}`);
  }
  if (!isWholeNumber(days, 1, MAX_DAYS)) {
    return fail(res, 400, `Days must be a whole number from 1 to ${MAX_DAYS}`);
  }
  const equipment = Number.isInteger(equipmentId)
    ? db.prepare('SELECT * FROM equipment WHERE id = ?').get(equipmentId)
    : undefined;
  if (!equipment) return fail(res, 404, 'Equipment not found');
  if (quantity > equipment.available) return fail(res, 409, 'Not enough items available');

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE equipment SET available = available - ? WHERE id = ?').run(quantity, equipment.id);
    const { lastInsertRowid } = db
      .prepare('INSERT INTO loans (user_id, equipment_id, quantity, days) VALUES (?, ?, ?, ?)')
      .run(req.user.id, equipment.id, quantity, days);
    db.exec('COMMIT');
    res.status(201).json(findLoan(lastInsertRowid));
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});

const TRANSITIONS = {
  approve: { from: 'pending', to: 'approved', restock: false },
  reject: { from: 'pending', to: 'rejected', restock: true },
  return: { from: 'approved', to: 'returned', restock: true },
};

app.post('/api/loans/:id/:action', requireLogin, requireStaff, (req, res) => {
  const transition = Object.hasOwn(TRANSITIONS, req.params.action) ? TRANSITIONS[req.params.action] : undefined;
  if (!transition) return fail(res, 404, 'Unknown action');
  const loan = findLoan(Number(req.params.id));
  if (!loan) return fail(res, 404, 'Loan not found');
  if (loan.status !== transition.from) {
    return fail(res, 409, `Cannot ${req.params.action} a loan that is ${loan.status}`);
  }

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE loans SET status = ? WHERE id = ?').run(transition.to, loan.id);
    if (transition.restock) {
      db.prepare('UPDATE equipment SET available = available + ? WHERE id = ?').run(loan.quantity, loan.equipmentId);
    }
    db.exec('COMMIT');
    res.json(findLoan(loan.id));
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
});

app.use('/api', (_req, res) => fail(res, 404, 'Not found'));
app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') return fail(res, 400, 'Invalid JSON');
  console.error(error);
  fail(res, 500, 'Something went wrong');
});

app.listen(PORT, () => console.log(`LabLend is running at http://localhost:${PORT}`));
