import { USERS } from '../support/env';
import { expect, test } from '../support/fixtures';

test.describe('student', () => {
  // "equipment" is listed first so the item exists before the page loads.
  test.beforeEach(async ({ equipment, loginPage, equipmentPage }) => {
    await loginPage.open();
    await loginPage.login(USERS.student);
    await expect(equipmentPage.equipmentRow(equipment.name)).toBeVisible();
  });

  test('UI-04 search shows only matching equipment', async ({ equipment, equipmentPage }) => {
    await equipmentPage.search(equipment.name.toUpperCase());
    await expect(equipmentPage.rows).toHaveCount(1);
    await expect(equipmentPage.rows).toContainText(equipment.name);

    await equipmentPage.search('nothing has this name');
    await expect(equipmentPage.rows).toHaveCount(0);
    await expect(equipmentPage.emptySearch).toBeVisible();
  });

  test('UI-05 student can request a loan and stock goes down', async ({ equipment, equipmentPage }) => {
    await equipmentPage.requestLoan(equipment.name, { quantity: 2, days: 7 });

    await expect(equipmentPage.message).toHaveText(`Request sent for ${equipment.name}`);
    await expect(equipmentPage.loanRow(equipment.name)).toContainText('pending');
    await expect(equipmentPage.equipmentRow(equipment.name)).toContainText('3 / 5');
  });

  test('UI-06 invalid loan shows an error and keeps the form open', async ({ equipment, equipmentPage }) => {
    await equipmentPage.requestLoan(equipment.name, { quantity: 1, days: 15 });

    await expect(equipmentPage.borrowDialog.getByRole('alert')).toHaveText(
      'Days must be a whole number from 1 to 14',
    );
    await expect(equipmentPage.loanRow(equipment.name)).toHaveCount(0);
  });

  test('UI-07 borrow button is disabled when stock runs out', async ({ equipment, equipmentPage }) => {
    await equipmentPage.requestLoan(equipment.name, { quantity: 5, days: 1 });

    await expect(equipmentPage.equipmentRow(equipment.name)).toContainText('0 / 5');
    await expect(equipmentPage.borrowButton(equipment.name)).toBeDisabled();
  });
});

test.describe('staff', () => {
  // The loan is created through the API: it is setup here, and UI-05 already covers the form.
  test.beforeEach(async ({ student, equipment, loginPage, equipmentPage }) => {
    await student.createLoan({ equipmentId: equipment.id, quantity: 2, days: 7 });
    await loginPage.open();
    await loginPage.login(USERS.staff);
    await expect(equipmentPage.loanRow(equipment.name)).toContainText('pending');
  });

  test('UI-08 staff can approve a loan and mark it returned', async ({ equipment, equipmentPage }) => {
    await equipmentPage.staffAction(equipment.name, 'Approve');
    await expect(equipmentPage.loanRow(equipment.name)).toContainText('approved');
    await expect(equipmentPage.equipmentRow(equipment.name)).toContainText('3 / 5');

    await equipmentPage.staffAction(equipment.name, 'Mark returned');
    await expect(equipmentPage.loanRow(equipment.name)).toContainText('returned');
    await expect(equipmentPage.equipmentRow(equipment.name)).toContainText('5 / 5');
  });

  test('UI-09 rejecting a loan puts the stock back', async ({ equipment, equipmentPage }) => {
    await equipmentPage.staffAction(equipment.name, 'Reject');

    await expect(equipmentPage.loanRow(equipment.name)).toContainText('rejected');
    await expect(equipmentPage.equipmentRow(equipment.name)).toContainText('5 / 5');
  });
});
