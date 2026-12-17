import { USERS } from '../support/env';
import { expect, test } from '../support/fixtures';

test('API-01 login returns a token and the user role', async ({ request }) => {
  const response = await request.post('/api/login', { data: USERS.staff });

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ token: expect.any(String), username: 'staff1', role: 'staff' });
});

for (const { title, data, status } of [
  { title: 'wrong password', data: { username: 'student1', password: 'wrong' }, status: 401 },
  { title: 'unknown user', data: { username: 'nobody', password: 'student123' }, status: 401 },
  { title: 'missing password', data: { username: 'student1' }, status: 400 },
]) {
  test(`API-02 login with ${title} returns ${status}`, async ({ request }) => {
    const response = await request.post('/api/login', { data });
    expect(response.status()).toBe(status);
  });
}

test('API-03 requests without a login are refused', async ({ request }) => {
  for (const url of ['/api/equipment', '/api/loans']) {
    expect((await request.get(url)).status(), url).toBe(401);
  }
});

test('API-04 a token stops working after logout', async ({ student }) => {
  expect((await student.get('/api/loans')).status()).toBe(200);
  expect((await student.post('/api/logout')).status()).toBe(204);
  expect((await student.get('/api/loans')).status()).toBe(401);
});

test('API-05 student cannot approve their own loan', async ({ student, equipment, database }) => {
  const loan = await student.createLoan({ equipmentId: equipment.id, quantity: 1, days: 1 });

  expect((await student.updateLoan(loan.id, 'approve')).status()).toBe(403);
  expect(database.loansFor(equipment.id)).toMatchObject([{ status: 'pending' }]);
});

test("API-06 student cannot see another student's loan", async ({ student, otherStudent, staff, equipment }) => {
  const loan = await student.createLoan({ equipmentId: equipment.id, quantity: 1, days: 1 });
  const ids = async (client: typeof student) => (await client.loans()).map(({ id }) => id);

  expect(await ids(student)).toContain(loan.id);
  expect(await ids(staff)).toContain(loan.id);
  expect(await ids(otherStudent)).not.toContain(loan.id);
});
