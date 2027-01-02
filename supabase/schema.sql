-- ============================================================================
-- VREG ID — Supabase (PostgreSQL) Schema
-- Paste and run this entire script inside: Supabase Dashboard → SQL Editor
-- ============================================================================

create table if not exists public.users (
  id bigserial primary key,
  full_name text not null,
  email text not null unique,
  phone text not null,
  password_hash text not null,
  role text not null default 'owner'
    check (role in ('owner', 'enforcement_officer', 'registration_officer', 'admin')),
  department text,
  is_active integer not null default 1,
  reset_token_hash text,
  reset_token_expires timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.registrations (
  id bigserial primary key,
  reg_ref text not null unique,
  driver_code text not null unique,
  owner_user_id bigint references public.users(id) on delete set null,
  full_name text not null,
  gender text not null,
  nin_encrypted text not null, -- AES-256-GCM ciphertext (server-side only)
  nin_last4 text not null,
  nin_hash text not null,      -- HMAC-SHA256 blind index
  nin_verified integer not null default 0,
  nin_verification_ref text,
  phone text not null,
  email text,
  state text not null,
  lga text not null,
  address text not null,
  marital_status text not null,
  vehicle_type text not null,
  vehicle_make text not null,
  vehicle_model text not null,
  vehicle_colour text not null,
  year_of_manufacture integer not null,
  plate_number text not null,
  plate_normalized text not null unique,
  chassis_number text not null,
  driving_route text not null,
  ownership_status text not null,
  status text not null default 'PENDING_PAYMENT'
    check (status in ('PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'REJECTED')),
  fee_amount integer not null default 0,
  qr_payload text,
  issued_at timestamptz,
  expires_at timestamptz,
  approved_by bigint references public.users(id) on delete set null,
  approved_at timestamptz,
  status_note text,
  accuracy_confirmed integer not null default 1,
  ndpa_consent integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.documents (
  id bigserial primary key,
  registration_id bigint not null references public.registrations(id) on delete cascade,
  doc_type text not null,
  original_name text not null,
  stored_name text not null,
  mime_type text not null,
  file_size bigint not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists public.payments (
  id bigserial primary key,
  payment_ref text not null unique,
  registration_id bigint not null references public.registrations(id) on delete cascade,
  user_id bigint references public.users(id) on delete set null,
  purpose text not null default 'REGISTRATION',
  gateway text not null default 'paystack',
  gateway_ref text,
  method text,
  amount integer not null,
  fee_breakdown_json text not null,
  status text not null default 'INITIALIZED',
  receipt_number text unique,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  actor_user_id bigint references public.users(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details_json text,
  ip_address text,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id bigserial primary key,
  user_id bigint references public.users(id) on delete set null,
  registration_id bigint references public.registrations(id) on delete set null,
  channel text not null default 'SMS',
  recipient text not null,
  event_type text not null,
  message text not null,
  status text not null default 'QUEUED_OUTBOX',
  created_at timestamptz not null default now()
);

create index if not exists idx_reg_driver_code on public.registrations(driver_code);
create index if not exists idx_reg_plate_norm on public.registrations(plate_normalized);
create index if not exists idx_reg_owner on public.registrations(owner_user_id);
create index if not exists idx_reg_status on public.registrations(status);
create index if not exists idx_payments_reg on public.payments(registration_id);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- Enable Row Level Security (locks out direct browser anon access;
-- the Express / Netlify Function backend uses SUPABASE_SERVICE_ROLE_KEY safely server-side).
alter table public.users enable row level security;
alter table public.registrations enable row level security;
alter table public.documents enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;
alter table public.notifications enable row level security;

-- Create private storage bucket for uploaded vehicle documents (Proof of Ownership, Licence, etc.)
insert into storage.buckets (id, name, public)
values ('vreg-documents', 'vreg-documents', false)
on conflict (id) do nothing;
