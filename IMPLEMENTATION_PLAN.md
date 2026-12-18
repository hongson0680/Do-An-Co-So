# Context

The production build is now green, but the previous pass did not fulfill the requested redesign or fully validate lending business rules. It mostly migrated color classes and introduced shared page primitives, so much of the application still retains the incumbent flat CRUD/card presentation. The system also has concrete payment and loan-schedule validation gaps that can create financially incorrect records.

The next pass will preserve existing routes, API contracts, permissions, and Vietnamese banking terminology while making the redesign visible at the shell, authentication, dashboard, and highest-risk operational pages. It will also enforce business invariants at the backend boundary; frontend validation will improve feedback but will not be trusted as the source of truth.

# Findings driving the work

- `ThanhToanController.Create` checks only `SoTienDaTra > 0`; it does not reject negative component allocations or enforce that `SoTienDaTra` equals the component sum.
- `ThanhToanController.Create` accepts an amount greater than the remaining balance of a repayment period and simply marks the period paid.
- `LoanScheduleService.BuildSchedule` silently coerces an invalid date range to one period and accepts negative principal/rates; invalid loan dates should be rejected by the service/controller boundary.
- `HoSoVayController.UpdateTrangThai` must be reviewed and constrained as a real state machine rather than accepting arbitrary status strings from a permitted caller.
- `OverdueContractJob` determines overdue severity from the latest overdue due date and updates contracts, but payment/closure transitions and stale overdue states need explicit consistency checks.
- Current high-visibility UI still uses a familiar dark sidebar + white header + repeated bordered panel pattern. It needs hierarchy and composition changes, not only palette changes.

# Recommended implementation

## 1. Backend business-rule hardening

Modify:

- `backend/src/QuanLyTinDung.Api/Controllers/ThanhToanController.cs`
- `backend/src/QuanLyTinDung.Application/Services/LoanScheduleService.cs`
- `backend/src/QuanLyTinDung.Api/Controllers/HopDongController.cs`
- `backend/src/QuanLyTinDung.Api/Controllers/HoSoVayController.cs`
- `backend/src/QuanLyTinDung.Api/Services/OverdueContractJob.cs`
- Related DTO/entity validation files under `backend/src/QuanLyTinDung.Application/DTOs/` and `backend/src/QuanLyTinDung.Domain/Entities/` only where required.

Implement:

1. Payment invariants in one transaction:
   - reject any negative `SoTienApGoc`, `SoTienApLai`, or `SoTienApPhi`;
   - require `SoTienDaTra` to equal the component sum within a decimal-safe exact comparison;
   - calculate already-paid amount for the selected schedule and reject a new payment greater than the remaining amount;
   - reject a payment with a date before the contract/schedule date if the domain rules require chronological records;
   - preserve partial-payment and fully-paid transitions;
   - update the parent contract to `DA_DONG` only when all repayment schedules are fully paid, without changing overdue history incorrectly;
   - keep audit logging after the committed transaction and return a clear, recoverable error when validation fails.
2. Replace silent date/rate coercion in `LoanScheduleService` with explicit argument validation. Keep the existing reducing-balance calculation and final-period remainder behavior, but add tests for invalid dates, zero/negative values, one-month loans, rounding, and leap/month-end dates.
3. Make contract creation and disbursement state-safe: re-check approval, latest decision, loan status, duplicate contract, and disbursement preconditions inside the transaction immediately before mutation. Do not rely on UI filtering.
4. Define an explicit allowed transition map for `HoSoVayController.UpdateTrangThai`; reject unknown and backward/role-incompatible transitions. Preserve the existing approval policy and raw-SQL trigger workarounds.
5. Make overdue processing idempotent and consistent with repayment closure. Ensure the job never reopens a closed/cancelled contract and that fully paid schedules cannot cause an overdue status. Add focused tests rather than changing the job interval behavior.

Tests:

- Extend `backend/tests/QuanLyTinDung.Tests/LoanScheduleServiceTests.cs`.
- Add payment/domain tests using the existing test conventions, covering negative allocation, component mismatch, overpayment, partial payment, duplicate payment, all-schedules-paid closure, and invalid lifecycle transitions.
- Run `dotnet test backend/tests/QuanLyTinDung.Tests/QuanLyTinDung.Tests.csproj` and `dotnet build backend/QuanLyTinDung.slnx`.

## 2. Frontend operational correctness

Modify:

- `src/features/payments/pages/PaymentList.tsx`
- `src/features/contracts/pages/ContractList.tsx`
- `src/features/loans/pages/LoanList.tsx`
- `src/features/approval/pages/ApprovalList.tsx`
- `src/features/appraisal/pages/AppraisalList.tsx`
- `src/api/*.api.ts` only where a verified backend contract mismatch exists.

Implement:

- Mirror payment validation before submission: non-negative components, exact total, remaining balance display, and an explicit overpayment error.
- Show the selected schedule’s due date, paid-to-date, remaining principal/interest/fee, and resulting status before saving.
- Disable submit until a valid contract, schedule, allocation, and payment date are selected; preserve server-side errors.
- After successful payment, refresh payments, contract schedules, and dashboard-relevant state; show a success confirmation rather than silently closing.
- Reset pagination when filters change and avoid unbounded `pageSize=500` assumptions where the API supports server-side filters.
- Ensure action buttons are gated by both permission and valid entity status; do not present actions the backend will reject.
- Preserve the existing API field names and route behavior unless a mismatch is verified against controller attributes.

## 3. Real visual redesign: Operate / Ledger institutional banking

The approved visual direction in `DESIGN.md` remains the foundation, but the implementation scope expands from shell + Dashboard to the operational surfaces that users see most. Read and follow the existing `PRODUCT.md`, `DESIGN.md`, `impeccable` new-work/operate guidance, and craft floor before UI edits.

Modify:

- `src/components/layout/Sidebar.tsx`
- `src/components/layout/Header.tsx`
- `src/layouts/PrivateLayout.tsx`
- `src/features/auth/pages/Login.tsx`
- `src/features/dashboard/pages/Dashboard.tsx`
- `src/features/loans/pages/LoanList.tsx`
- `src/features/payments/pages/PaymentList.tsx`
- `src/features/contracts/pages/ContractList.tsx`
- Shared primitives under `src/components/common/` only when the change benefits multiple surfaces.
- `src/index.css`, `tailwind.config.js`, and `DESIGN.md` only when the rendered system requires token/brief updates.

Design changes must be structural and visible:

1. Shell: create a stronger institutional workbench with a clear current-work context, compact breadcrumb/page context, role-aware utility area, and more deliberate navigation grouping. Keep routes and permission filtering unchanged. Active navigation must use structure and weight, not only a thin color marker.
2. Login: replace the generic split panel with a composed banking operations entry screen: restrained brand mark, operational context, clear form hierarchy, robust error state, and responsive mobile composition. Do not invent marketing claims or statistics.
3. Dashboard: replace the repeated panel rhythm with one dominant portfolio overview, a compact queue/action rail, a meaningful cash-flow/status composition, and a risk/attention section. Use real API data only; preserve loading/error/empty states and links. Avoid four equal KPI cards as the primary identity.
4. Loan and payment operations: make lifecycle and money movement visually explicit. Use status progression, amount hierarchy, due/paid/remaining treatment, and action priority. Keep tables dense and readable rather than wrapping every region in a card.
5. Shared components: keep radius restrained, use borders for data boundaries, reserve elevation for overlays/priority surfaces, improve keyboard/focus states, and keep motion to purposeful 150–320ms transitions with reduced-motion support.
6. Remove generic/ad-hoc duplicated page headers and card grids only where the new composition is ready; do not mass-replace classes without a rendered reason.

## 4. Visual verification and QA

- Start the frontend and backend with the project’s existing commands.
- Capture rendered screenshots at desktop and mobile sizes using the `impeccable shot` workflow for Login, Dashboard, Loans, Payments, and Contracts.
- Review screenshots in batches for hierarchy, overflow, contrast, table containment, modal geometry, and state clarity; fix then re-capture.
- Test keyboard navigation, focus-visible states, mobile drawer, dropdowns, modals, validation errors, loading, empty, and API failure states.
- Test role behavior for credit officer, appraiser, approver, finance/payment staff, branch manager, and admin.
- Run frontend `npm run build`, backend `dotnet build`, and backend tests.
- Report any unverified external/integration behavior instead of claiming it works.

# Critical files

Backend: `ThanhToanController.cs`, `LoanScheduleService.cs`, `HopDongController.cs`, `HoSoVayController.cs`, `OverdueContractJob.cs`, existing test project.

Frontend: `PaymentList.tsx`, `LoanList.tsx`, `ContractList.tsx`, `ApprovalList.tsx`, `AppraisalList.tsx`, `PrivateLayout.tsx`, `Sidebar.tsx`, `Header.tsx`, `Login.tsx`, `Dashboard.tsx`, and shared common primitives.
