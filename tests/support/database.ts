import { DatabaseSync } from 'node:sqlite';
import { DB_PATH } from './env';

/** Read-only access, so a test can check what was really saved without going through the API. */
export class Database {
  private readonly db = new DatabaseSync(DB_PATH, { readOnly: true });

  availableStock(equipmentId: number): number {
    const row = this.db.prepare('SELECT available FROM equipment WHERE id = ?').get(equipmentId);
    return Number(row?.available);
  }

  loansFor(equipmentId: number) {
    return this.db
      .prepare(
        `SELECT users.username AS borrower, loans.quantity, loans.days, loans.status
         FROM loans
         JOIN users ON users.id = loans.user_id
         WHERE loans.equipment_id = ?
         ORDER BY loans.id`,
      )
      .all(equipmentId)
      .map((row) => ({ ...row }));
  }

  close() {
    this.db.close();
  }
}
