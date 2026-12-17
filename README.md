# LabLend QA

Automated tests for LabLend, a small web app where students borrow lab equipment and staff approve the loans. The app is included so the whole suite runs with one command.

![Borrowing an item in LabLend](docs/app.png)

## What is tested

| Layer | Tool | Coverage |
|---|---|---|
| UI | Playwright, TypeScript | 9 tests: login, search, borrowing, approving, rejecting, returning |
| API | Playwright, TypeScript | 25 tests: login, permissions, boundary values, stock, loan status |
| Database | SQL (SQLite) | Checks inside the API tests that the right data was saved |
| API flow | Postman, Newman | 11 requests covering one loan from request to return |
| CI | GitHub Actions | Runs everything on each push and keeps the HTML report |

The rules, test cases and reasons for automating each one are in the [test plan](docs/test-plan.md).

## Run it

You need Node.js 22.13 or newer.

```bash
npm ci
npx playwright install chromium
npm test
```

| Command | What it does |
|---|---|
| `npm run test:ui` | UI tests only |
| `npm run test:api` | API tests only |
| `npm run test:headed` | UI tests in a visible browser |
| `npm run test:postman` | Postman collection through Newman |
| `npm run report` | Opens the last HTML report |
| `npm start` | Starts the app at http://localhost:3000 |

Demo accounts: `student1` / `student123` and `staff1` / `staff123`. Data resets each time the app starts.

## How the tests are built

- **Independent tests.** Each loan test creates its own equipment, so tests run in parallel and in any order.
- **Page objects.** Locators live in `tests/pages`, so a UI change is fixed in one place.
- **User-facing locators.** Tests find elements by role and label. There are no fixed waits.
- **Setup through the API.** Staff UI tests create their loan through the API, which is faster than repeating the form.
- **Failure evidence.** A failed UI test keeps a screenshot and a trace.

![Playwright report](docs/report.png)

## Limits

Only Chromium is tested. Load, security and mobile testing are out of scope.

This project was built with AI assistance.
