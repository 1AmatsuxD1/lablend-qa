const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return `${salt}:${crypto.scryptSync(password, salt, 32).toString('hex')}`;
}

function verifyPassword(password, stored) {
  const [salt] = stored.split(':');
  return crypto.timingSafeEqual(Buffer.from(hashPassword(password, salt)), Buffer.from(stored));
}

// Every start begins from the same demo data, so tests never depend on an old run.
function openDatabase(file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });

  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE users (
      id            INTEGER PRIMARY KEY,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role          TEXT NOT NULL CHECK (role IN ('student', 'staff'))
    );
    CREATE TABLE equipment (
      id        INTEGER PRIMARY KEY,
      name      TEXT NOT NULL UNIQUE,
      total     INTEGER NOT NULL CHECK (total >= 1),
      available INTEGER NOT NULL CHECK (available >= 0 AND available <= total)
    );
    CREATE TABLE loans (
      id           INTEGER PRIMARY KEY,
      user_id      INTEGER NOT NULL REFERENCES users(id),
      equipment_id INTEGER NOT NULL REFERENCES equipment(id),
      quantity     INTEGER NOT NULL,
      days         INTEGER NOT NULL,
      status       TEXT NOT NULL DEFAULT 'pending'
                   CHECK (status IN ('pending', 'approved', 'rejected', 'returned'))
    );
  `);

  const addUser = db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)');
  addUser.run('student1', hashPassword('student123'), 'student');
  addUser.run('student2', hashPassword('student123'), 'student');
  addUser.run('staff1', hashPassword('staff123'), 'staff');

  const addEquipment = db.prepare('INSERT INTO equipment (name, total, available) VALUES (?, ?, ?)');
  for (const [name, total] of [
    ['Oscilloscope', 4],
    ['Digital Multimeter', 12],
    ['Soldering Station', 6],
    ['STM32 Nucleo Board', 20],
    ['Logic Analyzer', 3],
  ]) addEquipment.run(name, total, total);

  return db;
}

module.exports = { openDatabase, verifyPassword };
