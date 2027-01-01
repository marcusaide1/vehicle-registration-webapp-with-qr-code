# VREG ID — Vehicle Registration & Driver Identification Management System

A full-stack digital platform for vehicle registration, ownership documentation, fee payment processing, cryptographically signed QR & Code 128 barcode generation, printing, and role-gated enforcement verification.

## Features Implemented

- **Module 1 — Vehicle Owner Registration (`/register` & `/register/confirm`)**:
  - Personal Information (Full Name, Gender, 11-digit NIN encrypted with AES-256-GCM, Phone, Email, dynamic Nigeria 36 States + FCT & LGA dropdowns, Address, Marital Status)
  - Vehicle Information (Type, Make & Model, Colour, Year, Plate Number with live duplicate prevention, Chassis/VIN, Driving Route, Ownership Status)
  - Supporting document uploads (Proof of Ownership, Driver’s Licence, Insurance, Roadworthiness)
  - Full review & confirmation step with editable draft preservation, accuracy declaration, and NDPA 2023 consent
- **Module 2 — Payment Processing (`/payment/:ref` & `/payment/confirm/:ref`)**:
  - Dynamic fee schedule calculated by vehicle type & ownership status (supports initial registration & annual renewal)
  - Paystack & Flutterwave gateway adapter (runs locally in Sandbox Mode; live keys configurable via `.env`)
  - Server-side verification, electronic printable receipt, automatic status transition to `PAYMENT_CONFIRMED`, and instant signed QR issuance
- **Module 3 — QR Code Generation & Printing (`/qr` & `/print/:ref`)**:
  - Unique HMAC-SHA256 signed QR codes paired with Code 128 barcodes directly underneath
  - Download high-res PNG ID Card (QR + Barcode + details) or QR-only PNG
  - Print-ready Identification Package (Driver Wallet ID Card + Windscreen Verification Decal)
- **Module 4 — Driver Identification Page (`/driver-id/:code`)**:
  - Scannable QR code, Code 128 barcode underneath, Driver ID Code, Plate Number, Driver Name, Vehicle Make/Model, and live status badge
  - Automatic masking of sensitive fields for public visitors
- **Module 5 — QR & Barcode Scanning / Verification (`/verify`)**:
  - Live device camera QR scanner, image upload QR decoder, and manual/barcode-wedge lookup
  - Detects authentic vs. forged/tampered QR signatures (`HMAC-SHA256`)
  - Displays `ACTIVE`, `PAYMENT_CONFIRMED`, `EXPIRED`, `SUSPENDED`, or `INVALID` verdict
  - Logs every verification scan to the immutable Audit Trail
- **User Dashboard (`/dashboard`) & Admin Portal (`/admin`)**:
  - Owner dashboard with inline QR codes, payment/renewal actions, and SMS notification history
  - Role-Based Access Control (`admin`, `registration_officer`, `enforcement_officer`, `owner`)
  - Approval, suspension, expiry, and rejection controls with SMS notifications
  - Audited full NIN reveal (restricted strictly to Admin & Registration Officer)
  - Payments ledger, User & Role management, Audit Trail viewer, and SMS Outbox

## Quick Start (Local)

```bash
npm install
npm run dev
```

- Frontend (Vite): `http://localhost:5173`
- Backend API (Express + SQLite): `http://localhost:4000`

### Production Build

```bash
npm run build
npm start
```

## CI/CD and Security

GitHub Actions runs on pushes and pull requests to `main`:

- installs dependencies with `npm ci`
- audits dependencies and fails on high-severity findings
- runs the TypeScript check and production build
- performs CodeQL static analysis
- builds the Docker image and scans it with Trivy
- publishes `latest` and commit SHA tags to GHCR on pushes to `main`
- optionally deploys `dist` to Netlify on `main`

Configure repository secrets before enabling those deployments:

- `NETLIFY_AUTH_TOKEN`
- `NETLIFY_SITE_ID`

The Netlify deployment runs only when both secrets are present. GHCR publishing uses the automatically provided `GITHUB_TOKEN` and requires repository Actions to have package write access.

### Provisioning the First System Admin

No default or hardcoded credentials are shipped in source code. Public sign-up creates **Vehicle Owner** accounts only. To bootstrap the first **System Admin** account:

```bash
ADMIN_EMAIL=admin@yourdomain.gov.ng ADMIN_PASSWORD="StrongPassword!" npm run create-admin
```

Once signed in, the System Admin can provision **Registration Officer**, **Enforcement Officer**, and additional **System Admin** accounts from **Admin Portal → Users & Roles**.

## Security & Compliance Notes

- **Database**: Uses Node.js built-in `node:sqlite` locally (`server/data/vreg.sqlite`) with a production **PostgreSQL / Supabase** schema & Row Level Security policies in [`server/db/postgres-schema.sql`](server/db/postgres-schema.sql).
- **NDPA 2023 Protection**: NINs are encrypted at rest with AES-256-GCM; QR codes never embed raw NIN or residential addresses; public endpoints mask sensitive data; full NIN reveals are strictly role-gated and audit-logged.
- **External Adapters**: Paystack/Flutterwave payment processing, authorized NIMC NIN verification, and SMS delivery operate cleanly in sandbox/outbox modes out of the box. Override keys in `.env` (see `.env.example`) for live integrations.
- **Deployment**: Includes `Dockerfile`, `docker-compose.yml`, and `nginx.conf`.
# vehicle-registration-webapp-with-qr-code
