# Context

The project already has two high-value capabilities: Risk Heatmap and Smart Approval Assistant. The next key differentiator is a Credit Scenario Simulator that lets an approver test alternative loan terms without changing the real application or database. It should answer: “If the amount, term, income, expenses, collateral, or rate changes, how does the approval recommendation change?”

The simulator must preserve the existing approval flow, routes, permissions, Vietnamese terminology, and database schema. All scenario calculations are temporary and must be clearly labeled as simulation data.

# Recommended approach

Build the simulator on top of the existing `ApprovalAdvisorService` rather than creating a parallel rules engine.

1. Add a simulation-specific input/result contract in the Application layer. Extend the scenario model with the values needed for meaningful sensitivity analysis: requested amount, term, verified monthly income, monthly expenses, collateral value, annual interest rate, and the existing policy/risk inputs. Return the simulated monthly installment, simulated DTI, simulated LTV, recommendation, confidence score, and changed checks.
2. Add a pure `AdviseScenario` method to `ApprovalAdvisorService`. Reuse the existing risk, LTV, collateral, term, SLA, and approval-limit checks. For simulation-only DTI, calculate the reducing-balance monthly installment from amount, rate, and term, then evaluate `(monthly installment + monthly expenses) / monthly income`. Keep the current persisted advisor behavior unchanged.
3. Add read-only/simulation API endpoints under `PheDuyetController`:
   - A snapshot endpoint that returns the current advisor inputs plus the current recommendation for a selected loan.
   - A `POST` simulation endpoint that accepts temporary scenario values, invokes `AdviseScenario`, and never calls `SaveChanges`, audit logging, notification, or any mutation path. Keep it restricted to the existing approver roles.
4. Add a `CreditScenarioSimulator` component beside the approval workspace. Open it from the selected loan’s decision brief. Provide numeric inputs/sliders for amount, term, income, expenses, collateral value, and interest rate; a reset-to-current action; and an explicit “Chạy mô phỏng” action.
5. Present the result as a before/after decision comparison:
   - Current recommendation versus simulated recommendation.
   - Confidence score delta.
   - Monthly installment, DTI, LTV, and requested amount.
   - Checks that improved, worsened, or stayed unchanged.
   - A prominent “Dữ liệu mô phỏng — không thay đổi hồ sơ thật” notice.
   - A “Áp dụng thông số” action that only fills the existing approval form after the user confirms; it must not auto-submit or write the scenario.
6. Keep the existing `ApprovalAdvisorPanel` for the normal decision brief. Share verdict/check styling and formatters with the simulator instead of duplicating visual rules.

# Critical files

Backend:

- `backend/src/QuanLyTinDung.Application/DTOs/PheDuyetDtos.cs` — scenario input, snapshot, and result contracts.
- `backend/src/QuanLyTinDung.Application/Services/ApprovalAdvisorService.cs` — pure scenario calculation and reusable checks.
- `backend/src/QuanLyTinDung.Api/Controllers/PheDuyetController.cs` — read-only snapshot and simulation endpoints; no database mutation.
- `backend/tests/QuanLyTinDung.Tests/ApprovalAdvisorServiceTests.cs` — scenario calculation and boundary tests.
- `backend/src/QuanLyTinDung.Application/Services/LoanScheduleService.cs` — reuse its reducing-balance rules or extract only a pure installment helper if required; do not alter persisted loan behavior.

Frontend:

- `src/api/pheduyet.api.ts` — snapshot/simulation types and calls.
- `src/features/approval/components/CreditScenarioSimulator.tsx` — controls, comparison result, reset, confirmation, and simulation notice.
- `src/features/approval/pages/ApprovalList.tsx` — open the simulator, load the selected loan snapshot, and apply confirmed values to the existing decision form.
- `src/features/approval/components/ApprovalAdvisorPanel.tsx` — reuse verdict/check presentation patterns where practical.

# Verification

1. Run backend unit tests and add cases for:
   - Increasing amount crossing approval-limit, DTI, or LTV thresholds.
   - Reducing amount moving a scenario from `TU_CHOI` to `XEM_XET` or `DUYET`.
   - Term/rate changes affecting monthly installment and DTI.
   - Zero income, zero collateral, invalid term, and boundary values.
   - Confirming the simulator never persists data.
2. Run `dotnet build .\backend\src\QuanLyTinDung.Api\QuanLyTinDung.Api.csproj` and `npm run build`.
3. Start the backend on `http://localhost:5071` and frontend on `http://localhost:3000`, open `/approval`, select a real pending loan, and verify the simulator loads current values.
4. Run at least three scenarios in the UI: baseline, increased amount, and reduced amount. Confirm the before/after result changes and the real loan remains unchanged after closing/reloading.
5. Verify approver permissions, keyboard access, mobile modal layout, loading/error states, reset behavior, and reduced-motion presentation.
6. Review the final diff and stage only implementation/test files; do not stage planning files, generated output, or secrets.
