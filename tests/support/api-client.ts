import { expect, type APIRequestContext, type APIResponse } from '@playwright/test';

export type Equipment = { id: number; name: string; total: number; available: number };
export type Loan = {
  id: number;
  equipmentId: number;
  equipment: string;
  borrower: string;
  quantity: number;
  days: number;
  status: 'pending' | 'approved' | 'rejected' | 'returned';
};
type LoanRequest = { equipmentId: unknown; quantity: unknown; days: unknown };

/** One logged-in user talking to the API. */
export class ApiClient {
  private constructor(
    private readonly request: APIRequestContext,
    private readonly token: string,
  ) {}

  static async login(request: APIRequestContext, user: { username: string; password: string }) {
    const response = await request.post('/api/login', { data: user });
    expect(response.status(), 'login should succeed').toBe(200);
    return new ApiClient(request, (await response.json()).token);
  }

  get(url: string): Promise<APIResponse> {
    return this.request.get(url, { headers: this.headers });
  }

  post(url: string, data?: unknown): Promise<APIResponse> {
    return this.request.post(url, { headers: this.headers, data });
  }

  requestLoan(data: LoanRequest): Promise<APIResponse> {
    return this.post('/api/loans', data);
  }

  /** Use this when the loan is only setup for the test, not the thing being tested. */
  async createLoan(data: LoanRequest): Promise<Loan> {
    const response = await this.requestLoan(data);
    expect(response.status(), 'loan setup should succeed').toBe(201);
    return response.json();
  }

  updateLoan(id: number, action: 'approve' | 'reject' | 'return'): Promise<APIResponse> {
    return this.post(`/api/loans/${id}/${action}`);
  }

  async loans(): Promise<Loan[]> {
    return (await this.get('/api/loans')).json();
  }

  private get headers() {
    return { Authorization: `Bearer ${this.token}` };
  }
}
