import { expect, test } from '../support/fixtures';

test('API-07 a new loan is saved correctly and reserves stock', async ({ student, equipment, database }) => {
  const response = await student.requestLoan({ equipmentId: equipment.id, quantity: 2, days: 7 });

  expect(response.status()).toBe(201);
  expect(await response.json()).toMatchObject({
    equipment: equipment.name,
    borrower: 'student1',
    quantity: 2,
    days: 7,
    status: 'pending',
  });
  expect(database.loansFor(equipment.id)).toEqual([
    { borrower: 'student1', quantity: 2, days: 7, status: 'pending' },
  ]);
  expect(database.availableStock(equipment.id)).toBe(3);
});

// Boundary values: the rules allow quantity 1-5 and days 1-14.
for (const { quantity, days, status } of [
  { quantity: 0, days: 7, status: 400 },
  { quantity: 1, days: 7, status: 201 },
  { quantity: 5, days: 7, status: 201 },
  { quantity: 6, days: 7, status: 400 },
  { quantity: 1, days: 0, status: 400 },
  { quantity: 1, days: 1, status: 201 },
  { quantity: 1, days: 14, status: 201 },
  { quantity: 1, days: 15, status: 400 },
]) {
  test(`API-08 quantity ${quantity}, days ${days} returns ${status}`, async ({ student, equipment, database }) => {
    const response = await student.requestLoan({ equipmentId: equipment.id, quantity, days });

    expect(response.status()).toBe(status);
    expect(database.availableStock(equipment.id)).toBe(status === 201 ? 5 - quantity : 5);
  });
}

for (const { title, quantity } of [
  { title: 'negative', quantity: -1 },
  { title: 'decimal', quantity: 1.5 },
  { title: 'text', quantity: '2' },
  { title: 'missing', quantity: undefined },
]) {
  test(`API-09 ${title} quantity is refused`, async ({ student, equipment }) => {
    const response = await student.requestLoan({ equipmentId: equipment.id, quantity, days: 7 });
    expect(response.status()).toBe(400);
  });
}

test('API-10 unknown equipment returns 404', async ({ student }) => {
  const response = await student.requestLoan({ equipmentId: 999_999, quantity: 1, days: 7 });
  expect(response.status()).toBe(404);
});

test('API-11 two students cannot reserve the same stock', async ({ student, otherStudent, equipment, database }) => {
  const loan = { equipmentId: equipment.id, quantity: 3, days: 7 };
  const responses = await Promise.all([student.requestLoan(loan), otherStudent.requestLoan(loan)]);

  expect(responses.map((response) => response.status()).sort()).toEqual([201, 409]);
  expect(database.availableStock(equipment.id)).toBe(2);
});

test('API-12 a loan cannot be returned twice', async ({ student, staff, equipment, database }) => {
  const loan = await student.createLoan({ equipmentId: equipment.id, quantity: 2, days: 7 });
  expect((await staff.updateLoan(loan.id, 'approve')).status()).toBe(200);
  expect((await staff.updateLoan(loan.id, 'return')).status()).toBe(200);

  const secondReturn = await staff.updateLoan(loan.id, 'return');

  expect(secondReturn.status()).toBe(409);
  expect(await secondReturn.json()).toEqual({ error: 'Cannot return a loan that is returned' });
  expect(database.availableStock(equipment.id)).toBe(5);
});

test('API-13 a rejected loan cannot be approved', async ({ student, staff, equipment, database }) => {
  const loan = await student.createLoan({ equipmentId: equipment.id, quantity: 2, days: 7 });
  expect((await staff.updateLoan(loan.id, 'reject')).status()).toBe(200);

  expect((await staff.updateLoan(loan.id, 'approve')).status()).toBe(409);
  expect(database.loansFor(equipment.id)).toMatchObject([{ status: 'rejected' }]);
  expect(database.availableStock(equipment.id)).toBe(5);
});
