# Context

The project now has Risk Heatmap, Smart Approval Assistant, and Credit Scenario Simulator. The next key differentiator is a Decision Evidence Pack: a traceable, exportable dossier that explains why a loan decision was made, not only the final status. It should support an approver, reviewer, or auditor during a demo without adding or changing database schema.

The pack must use only real persisted data, preserve existing permissions and routes, and never mutate a loan, approval, audit log, or payment record.

# Recommended approach

Build a read-only evidence-pack endpoint and a preview/download experience in the existing approval workspace. Reuse the existing QuestPDF/ClosedXML infrastructure only for the PDF path; do not create a second export framework.

1. Define an evidence-pack DTO in the Application layer containing:
   - Header: hồ sơ ID/display code, customer, product, amount, term, purpose, current status, creation/submission dates, originator.
   - Customer profile: masked/appropriate identity fields, contact and risk classification.
   - Appraisal evidence: latest appraisal result, risk score, DTI, verified income, monthly expenses, recommendation, notes, appraisal date.
   - Collateral evidence: all collateral items, estimated value, LTV inputs, legal state, insurance expiry/state.
   - Approval evidence: decision, approved amount/rate, approval level, approver name, conditions/rejection reason, decision date.
   - Contract/repayment summary when present: contract number/status, disbursement date, maturity, principal, total payable, schedule totals and paid/overdue counts.
   - Audit timeline: relevant logs for the loan entity, ordered chronologically, with actor, action, old/new values, and timestamp. Exclude raw IP from the user-facing pack unless an explicit admin-only policy is added.
   - Advisor summary: current Smart Approval Assistant recommendation/check counts; label it as an advisory calculation, not the persisted decision.
2. Add a read-only `EvidencePackService` in the Application/API boundary that loads the related data with existing EF entities and maps it into the DTO. Keep query logic centralized so the JSON preview and PDF use exactly the same snapshot. Select the latest appraisal/approval deterministically and include all related collateral, schedules, payments, and audit entries without writing anything.
3. Add an endpoint under `ExportController` for one loan:
   - JSON preview for the frontend.
   - PDF download using a dedicated QuestPDF document layout: cover/header, decision summary, evidence sections, audit timeline, and footer with generation timestamp and “Dữ liệu trích xuất từ hệ thống — không phải chứng từ pháp lý” disclaimer.
   - Restrict the endpoint to the existing reporting/approval-capable roles (`Roles.Reporters`, or a verified shared policy that matches `PERM.EXPORT_DATA`). Do not allow a credit officer to bypass the existing export permission.
   - Keep the endpoint read-only and avoid audit logging the export itself unless the existing product policy explicitly requires it; if logged, do so only through the existing audit service after a successful response decision, never by changing business entities.
4. Extend `src/api/export.api.ts` with typed preview/download methods. Preserve existing generic exports. Use the existing blob filename handling for PDF downloads.
5. Add an Evidence Pack preview component in the approval feature. From the selected loan’s decision brief/detail actions, provide one clear CTA: “Xem bộ hồ sơ quyết định”. The preview should:
   - Show a prominent read-only label and generation timestamp.
   - Render summary, appraisal, collateral, approval, repayment, and audit timeline sections with empty states when a section has no persisted data.
   - Show the Smart Approval Assistant result separately from the human approval decision.
   - Offer “Tải PDF” and close actions; never offer editing or save actions.
   - Work in the existing modal/drawer system, remain keyboard accessible, and scroll safely on mobile.
6. Reuse shared formatting, status labels, `SectionCard`, `DetailSection`, `StatusBadge`, and existing motion tokens. Avoid duplicating the full approval decision form or treating the Evidence Pack as a second decision workflow.

# Critical files

Backend:

- `backend/src/QuanLyTinDung.Application/DTOs/` — add evidence-pack DTOs.
- `backend/src/QuanLyTinDung.Application/Services/` — add the read-only snapshot/mapping service; reuse `IApprovalAdvisorService`.
- `backend/src/QuanLyTinDung.Api/Controllers/ExportController.cs` — add JSON/PDF evidence-pack endpoints and role guard.
- `backend/src/QuanLyTinDung.Api/Services/ExportService.cs` or a dedicated PDF document class — implement the structured QuestPDF pack without breaking generic exports.
- `backend/tests/QuanLyTinDung.Tests/` — test mapping/empty sections, latest appraisal/approval selection, audit ordering, and no mutation assumptions.

Frontend:

- `src/api/export.api.ts` — typed preview and PDF download methods.
- `src/features/approval/components/DecisionEvidencePack.tsx` — read-only preview.
- `src/features/approval/pages/ApprovalList.tsx` — open the preview for the selected loan and connect the download action.
- Existing shared components under `src/components/common/` only when reuse is beneficial.

# Verification

1. Add backend tests for a complete hồ sơ, a hồ sơ without appraisal/approval/contract/collateral, multiple audit entries, multiple appraisals/approvals, and schedule/payment summaries. Verify deterministic ordering and no database writes.
2. Run `dotnet test .\backend\tests\QuanLyTinDung.Tests\QuanLyTinDung.Tests.csproj` and `dotnet build .\backend\src\QuanLyTinDung.Api\QuanLyTinDung.Api.csproj`.
3. Run `npm run build`.
4. Start backend on `http://localhost:5071` and frontend on `http://localhost:3000`; open `/approval`, select a real loan, open the Evidence Pack preview, and download the PDF.
5. Verify the PDF contains the real hồ sơ code, customer, appraisal/approval evidence, audit timeline, and empty-state labels where data is absent.
6. Verify that opening/downloading does not alter hồ sơ status, approval, contract, payment, audit, or database row counts.
7. Verify permissions with an approver/admin/report viewer and confirm unauthorized roles receive the expected 403/hidden action. Test keyboard close/focus, mobile scrolling, loading, error, and reduced-motion states.
8. Stage only implementation/test files when committing; do not stage planning files, generated output, secrets, or database scripts.
