# AGENTS.md — BusPass Frontend

This document provides context, business rules, architectural guidelines, and coding conventions for AI agents and developers working on the **BusPass** frontend application.

---

## 1. Project Overview & Scope

**BusPass** is a web-based passenger and trip management platform built to solve two real-world transportation bottlenecks through a unified system with two distinct business modalities:

1. **Municipal / Institutional Transport (`PREFEITURA`) — *Current MVP Focus***

   * **Problem:** University students using municipal transport to commute to colleges in neighboring cities must physically visit the Department of Education with printed document copies to obtain a student bus pass.
   * **Solution:** Municipal staff register recurring university trips. Students submit required documents (PDF/images) online for administrative review (`PENDENTE`, `APROVADO`, `REJEITADO`). Once approved, students receive a digital pass with a QR Code for driver verification.
   * **Constraints:** No seat reservation and no payment processing required.

2. **Commercial Bus Ticketing (`EMPRESA`) — *Future / Secondary Phase***

   * **Problem:** High in-person demand during peak periods prevents ticket agents from responding to WhatsApp/online ticket requests.
   * **Solution:** Passengers purchase tickets and reserve specific seats online. In-person agents also use the platform as a single source of truth to prevent overbooking. Paid tickets generate a digital pass with a per-trip QR Code.

---

## 2. Tech Stack

* **Framework:** Next.js (App Router, Client Components where interactivity is required)
* **Language:** TypeScript (strict typing)
* **Styling:** Tailwind CSS v4 (configured via `@theme` in `app/globals.css`)
* **HTTP Client:** Axios (`services/api.ts`)
* **Backend Integration:** Spring Boot REST API (handles database persistence, business rules, and Google Drive file storage via Service Account)

---

## 3. Project Structure

```text
├── app/
│   ├── admin/
│   │   ├── page.tsx
│   │   └── trips/              # Admin trip management (list, new, [id], [id]/edit)
│   ├── documents/
│   │   ├── page.tsx            # Student document dashboard
│   │   ├── new/page.tsx        # New document upload
│   │   └── [id]/edit/page.tsx  # Re-submission of rejected documents
│   ├── trips/                  # Passenger trip browsing
│   ├── user/                   # User profile & sign-up
│   ├── login/                  # Authentication
│   ├── globals.css             # Tailwind v4 @theme tokens & base styles
│   └── layout.tsx
├── components/                 # Reusable UI & Form components (DocumentForm, TripForm, etc.)
├── services/                   # Axios API service modules (api.ts, documents.ts, trips.ts)
└── types/                      # TypeScript interfaces (document.ts, trip.ts, form.ts)
```

---

## 4. Core Business Rules (Frontend)

### 4.1. Document Management (`PREFEITURA` Modality)

* **Standard Required Documents:** Every student must submit:
  1. `"RG ou CPF"`
  2. `"Comprovante de residência"`
  3. `"Declaração de vínculo"` *(Forms may also allow `"Outros"` as an optional category).*
* **Ghost Documents Pattern:** On `app/documents/page.tsx`, the frontend merges the backend response with `STANDARD_DOCUMENTS`. Any missing required document is rendered as a placeholder ("ghost") card with:
  * Synthetic ID: `missing-${stdType}`
  * Frontend-only status: `"NÃO ENVIADO"` (displayed as *"Pendente de Envio"*)
  * Direct CTA button linking to `/documents/new?type=${doc.type}` to pre-select the document type.
* **Document Status Lifecycle:**
  * `NÃO ENVIADO`: Frontend-only state for missing documents.
  * `PENDENTE`: Uploaded and awaiting municipal staff review (displayed as *"Em Análise"*).
  * `APROVADO`: Approved by staff.
  * `REJEITADO`: Rejected by staff; unlocks the **"Reenviar"** action routing to `/documents/[id]/edit`.
* **File Validation Rules:**
  * **Max Size:** 5 MB (`5 * 1024 * 1024` bytes).
  * **Allowed MIME Types:** `application/pdf`, `image/jpeg`, `image/png`.
* **File Upload & Update Architecture:**
  * Files are uploaded to the Spring Boot backend (never directly to Google Drive from the frontend).
  * Both creation (`uploadDocument`) and re-submission (`updateDocument`) **must** send the physical `File` using `FormData`.
  * **CRITICAL:** Never manually set the `Content-Type: multipart/form-data` header in Axios/Fetch requests using `FormData`; let the browser automatically generate the header with the required `boundary`.

### 4.2. Trip Management

* Trips are categorized by `type`: `"EMPRESA"` or `"PREFEITURA"`.
* Required fields for trip creation/editing: `origin`, `destination`, `departureTime` (`datetime-local`), and `type`. `details` is optional.

---

## 5. Coding Conventions & Best Practices

### 5.1. Form Validation & Error Handling

* Use the shared `FormErrors` interface (`types/form.ts`):

  ```ts
  export interface FormErrors {
      global?: string;
      [key: string]: string | undefined;
  }
  ```
* **Fail-Fast Validation:** Validate all fields *before* entering the `try/catch` block. Accumulate all field errors into a local `newErrors` object, call `setErrors(newErrors)`, and `return` if `Object.keys(newErrors).length > 0`.
* **No Native `required` Conflicts:** Avoid HTML `required` attributes on inputs that use custom `FormErrors` validation so the browser does not block custom error messages.
* **Clear Errors on Change:** Clear a specific field's error (`setErrors(prev => ({ ...prev, fieldName: undefined }))`) as soon as the user modifies that input.
* **Type Guards:** Use explicit type guards (e.g., `if (!file) return;`) before API calls instead of non-null assertions (`!`).

### 5.2. Navigation & Side Effects

* Never attach `router.push(...)` to the `onClick` handler of a `type="submit"` button. Always trigger navigation *after* the async API call resolves successfully.
* Keep API calls isolated in `services/` and pass submit handlers down to reusable form components (e.g., `TripForm` receives `onSubmit` from its parent page).

### 5.3. Styling & Design System

* Use the semantic Tailwind v4 tokens defined in `app/globals.css`:
  * **Brand:** `bg-brand`, `hover:bg-brand-strong`, `text-brand-text` (Yellow `#FACC15` with dark slate text `#0F172A`).
  * **Surfaces:** `bg-neutral-primary`, `bg-neutral-secondary-low`, `bg-neutral-secondary-medium`.
  * **Status:** `text-status-approved`, `text-status-pending`, `text-status-rejected`.
  * **Typography:** `text-heading`, `text-body`, default font family set to `Arial, Helvetica, sans-serif` via `--font-sans`.
* Avoid conflicting Tailwind utility classes (e.g., do not combine a static `border-neutral-secondary-medium` with a conditional `border-red-500`; keep `border` static and toggle only the color class).

---

## 6. Current Limitations & TODOs

* **Authentication:** `currentUserId` is currently hardcoded to `1` in document pages/forms until auth/session context is implemented.
* **Document Upload Service:** `uploadDocument` and `updateDocument` in `services/documents.ts` currently use mocked Promises (`setTimeout`) while the Spring Boot + Google Drive integration is being built.
* **Admin Document Review UI:** Interface for municipal staff to list pending documents and trigger `approveDocument` / `rejectDocument`.
* **Digital Pass & QR Code:** Student pass screen displaying approved status and scannable QR Code.