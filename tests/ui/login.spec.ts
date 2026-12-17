import { USERS } from '../support/env';
import { expect, test } from '../support/fixtures';

test.beforeEach(async ({ loginPage }) => {
  await loginPage.open();
});

test('UI-01 student can log in', async ({ loginPage, equipmentPage, page }) => {
  await loginPage.login(USERS.student);

  await expect(equipmentPage.heading).toBeVisible();
  await expect(page.getByText('student1 (student)')).toBeVisible();
});

test('UI-02 wrong password shows an error and stays on the login page', async ({ loginPage }) => {
  await loginPage.login({ username: 'student1', password: 'wrong' });

  await expect(loginPage.error).toHaveText('Invalid username or password');
  await expect(loginPage.heading).toBeVisible();
});

test('UI-03 user stays logged out after reloading the page', async ({ loginPage, equipmentPage, page }) => {
  await loginPage.login(USERS.student);
  await expect(equipmentPage.heading).toBeVisible();

  await equipmentPage.logout();
  await expect(loginPage.heading).toBeVisible();
  await page.reload();

  await expect(loginPage.heading).toBeVisible();
  await expect(equipmentPage.heading).toBeHidden();
});
