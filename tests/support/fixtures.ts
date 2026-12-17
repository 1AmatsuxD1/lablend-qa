import { randomUUID } from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { EquipmentPage } from '../pages/equipment-page';
import { LoginPage } from '../pages/login-page';
import { ApiClient, type Equipment } from './api-client';
import { Database } from './database';
import { USERS } from './env';

type Fixtures = {
  student: ApiClient;
  otherStudent: ApiClient;
  staff: ApiClient;
  /** A brand-new item with 5 in stock. Each test gets its own, so tests can run in parallel. */
  equipment: Equipment;
  database: Database;
  loginPage: LoginPage;
  equipmentPage: EquipmentPage;
};

export const test = base.extend<Fixtures>({
  student: async ({ request }, use) => use(await ApiClient.login(request, USERS.student)),
  otherStudent: async ({ request }, use) => use(await ApiClient.login(request, USERS.otherStudent)),
  staff: async ({ request }, use) => use(await ApiClient.login(request, USERS.staff)),

  equipment: async ({ staff }, use) => {
    const response = await staff.post('/api/equipment', { name: `Test item ${randomUUID()}`, total: 5 });
    expect(response.status(), 'equipment setup should succeed').toBe(201);
    await use(await response.json());
  },

  database: async ({}, use) => {
    const database = new Database();
    await use(database);
    database.close();
  },

  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  equipmentPage: async ({ page }, use) => use(new EquipmentPage(page)),
});

export { expect };
