import type { Locator, Page } from '@playwright/test';

export class EquipmentPage {
  readonly heading: Locator;
  readonly message: Locator;
  readonly emptySearch: Locator;
  readonly borrowDialog: Locator;
  readonly rows: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Equipment', exact: true });
    this.message = page.getByRole('status');
    this.emptySearch = page.getByText('No equipment matches your search.');
    this.borrowDialog = page.getByRole('dialog');
    this.rows = page.getByRole('table', { name: 'Equipment', exact: true }).locator('tbody tr');
  }

  equipmentRow(name: string): Locator {
    return this.rows.filter({ hasText: name });
  }

  borrowButton(name: string): Locator {
    return this.equipmentRow(name).getByRole('button', { name: 'Borrow' });
  }

  loanRow(name: string): Locator {
    return this.page.getByRole('table', { name: /loans/ }).getByRole('row').filter({ hasText: name });
  }

  async search(text: string) {
    await this.page.getByLabel('Search equipment').fill(text);
  }

  async requestLoan(name: string, { quantity, days }: { quantity: number; days: number }) {
    await this.borrowButton(name).click();
    await this.borrowDialog.getByLabel('Quantity').fill(String(quantity));
    await this.borrowDialog.getByLabel('Days').fill(String(days));
    await this.borrowDialog.getByRole('button', { name: 'Send request' }).click();
  }

  async staffAction(name: string, action: 'Approve' | 'Reject' | 'Mark returned') {
    await this.loanRow(name).getByRole('button', { name: action }).click();
  }

  async logout() {
    await this.page.getByRole('button', { name: 'Log out' }).click();
  }
}
