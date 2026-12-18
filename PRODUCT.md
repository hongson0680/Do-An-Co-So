# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary users are multiple banking roles sharing one credit-management system: credit officers, appraisal staff, approvers, cashiers/payment staff, branch managers, and administrators. They use it to move customer applications through a controlled lending workflow and manage the resulting contracts and payments.

## Product Purpose

QuanLyTinDung coordinates the full lending lifecycle in one place: customer records, loan applications, appraisal, collateral, approval, contracts, repayment, notifications, exports, and audit history. Success means each role can complete their part of the process without losing context, while managers can understand current workload and portfolio status.

## Positioning

Its meaningful mechanism is a single, role-aware workflow connecting lending operations from application intake through contract and payment, rather than separate tools for each department.

## Operating Context

Users work in branch and back-office banking operations. They review structured customer and loan records, attach and inspect loan documents, evaluate collateral, perform credit appraisal, approve or reject applications, manage contracts, record payments, monitor overdue contracts, and export operational data.

## Capabilities and Constraints

- Vietnamese-language banking terminology and interface.
- Role-based access control: each role must see and perform only the functions permitted to it.
- Lending workflow covering customers, loan applications, appraisal, collateral, documents, approval, contracts, payments, branches, notifications, exports, and audit logs.
- Important actions must remain traceable through system audit logs.
- The existing implementation is a React/Vite web frontend with a .NET backend and API-driven workflows.

## Evidence on Hand

The repository contains implemented frontend routes and pages for authentication, dashboard, customers, loans, appraisal, approval, contracts, payments, branches, loan documents, collateral, notifications, users, and audit logs. Backend controllers, DTOs, services, and tests cover corresponding lending operations. No external testimonials, customer claims, or performance benchmarks are available and future work must not fabricate them.

## Product Principles

- Keep the lending lifecycle connected from intake to repayment.
- Make role boundaries explicit and dependable.
- Preserve operational context so users can act without searching across disconnected screens.
- Make decisions and changes traceable.
- Use clear Vietnamese terms that match banking work.

## Accessibility & Inclusion

No product-specific accessibility standard has been confirmed yet. Future interface work should preserve standard web keyboard access, readable contrast, clear focus states, and responsive use across common desktop and tablet widths.
