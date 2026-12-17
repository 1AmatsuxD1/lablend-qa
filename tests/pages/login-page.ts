import type { Locator, Page } from '@playwright/test';

export class LoginPage {
  readonly heading: Locator;
  readonly error: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Log in' });
    this.error = page.getByRole('alert');
  }

  async open() {
    await this.page.goto('/');
  }

  async login(user: { username: string; password: string }) {
    await this.page.getByLabel('Username').fill(user.username);
    await this.page.getByLabel('Password').fill(user.password);
    await this.page.getByRole('button', { name: 'Log in' }).click();
  }
}
