# Test plan

## Rules being tested

1. Users must log in. A token stops working after logout.
2. Students borrow 1–5 items for 1–14 days.
3. A request reserves stock immediately. It cannot exceed what is available.
4. Only staff can approve, reject or return a loan.
5. Status moves `pending → approved → returned` or `pending → rejected`. Nothing else is allowed.
6. Rejecting or returning a loan puts the stock back.
7. Students see only their own loans. Staff see all loans.

## Approach

- Rules are tested at the API level, where tests are fast and can cover many inputs.
- UI tests cover the main user journeys and what the user sees when something goes wrong.
- SQL checks confirm what was saved, independently of the API response.

| Technique | Where it is used |
|---|---|
| Boundary value analysis | Quantity 0, 1, 5, 6 and days 0, 1, 14, 15 (API-08) |
| Equivalence partitioning | Negative, decimal, text and missing quantity (API-09) |
| State transition testing | Returning twice, approving after rejection (API-12, API-13) |

## Automated test cases

| ID | Test case | Rule | Risk |
|---|---|---|---|
| UI-01 | Student can log in | 1 | High |
| UI-02 | Wrong password shows an error | 1 | High |
| UI-03 | User stays logged out after a reload | 1 | Medium |
| UI-04 | Search ignores upper and lower case, and shows an empty result | – | Low |
| UI-05 | Student requests a loan and stock goes down | 2, 3 | High |
| UI-06 | Invalid loan shows an error and keeps the form open | 2 | Medium |
| UI-07 | Borrow is disabled when stock runs out | 3 | Medium |
| UI-08 | Staff approves a loan and marks it returned | 4, 5, 6 | High |
| UI-09 | Staff rejects a loan and stock goes back | 5, 6 | High |
| API-01 | Login returns a token and role | 1 | High |
| API-02 | Bad login details are refused (3 inputs) | 1 | High |
| API-03 | Requests without a login are refused | 1 | High |
| API-04 | Token stops working after logout | 1 | High |
| API-05 | Student cannot approve their own loan | 4 | High |
| API-06 | Student cannot see another student's loan | 7 | High |
| API-07 | New loan is saved correctly and reserves stock | 3 | High |
| API-08 | Quantity and day limits (8 inputs) | 2 | High |
| API-09 | Invalid quantity types are refused (4 inputs) | 2 | Medium |
| API-10 | Unknown equipment returns 404 | – | Low |
| API-11 | Two students cannot reserve the same stock | 3 | High |
| API-12 | A loan cannot be returned twice | 5, 6 | High |
| API-13 | A rejected loan cannot be approved | 5 | High |

## Left for manual testing

| Check | Why it is not automated |
|---|---|
| Layout on a phone-sized screen | Needs human judgement, and the design may still change |
| Wording of messages | Quick to review by eye |
| Exploratory testing | The goal is to find problems nobody has written a case for |
