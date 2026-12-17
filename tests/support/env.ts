import path from 'node:path';

// The tests use their own port and database, so they never touch a running dev copy.
export const PORT = 3100;
export const DB_PATH = path.join(__dirname, '..', '..', 'data', 'test.db');

export const USERS = {
  student: { username: 'student1', password: 'student123' },
  otherStudent: { username: 'student2', password: 'student123' },
  staff: { username: 'staff1', password: 'staff123' },
} as const;
