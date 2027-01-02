-- Production PostgreSQL / Supabase Migration Schema
-- Vehicle Registration and Driver Identification Management System (VREG ID)
-- Compliant with Nigeria Data Protection Act (NDPA) 2023 recommendations

create extension if not exists "pgcrypto";

create type user_role as enum ('owner', 'enforcement_officer', 'registration_officer', 'admin');
create type reg_status as enum ('PENDING_PAYMENT', 'PAYMENT_CONFIRMED', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'REJECTED');

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text not null,
  role user_role not null default 'owner',
  department text,
  is_active boolean not null default true,
  reset_token_hash text,
  reset_token_expires timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists registrations (
  id uuid primary key default gen_random_uuid(),
  reg_ref text not null unique,
  driver_code text not null unique,
  owner_user_id uuid references profiles(id) on delete set null,
  full_name text not null,
  gender text not null,
  nin_encrypted text not null, -- AES-256-GCM ciphertext stored only server-side
  nin_last4 text not null,
  nin_hash text not null,      -- HMAC-SHA256 blind index for deduplication
  nin_verified boolean not null default false,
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
  year_of_manufacture int not null check (year_of_manufacture >= 1960 and year_of_manufacture <= 2030),
  plate_number text not null,
  plate_normalized text not null unique,
  chassis_number text not null,
  driving_route text not null,
  ownership_status text not null,
  status reg_status not null default 'PENDING_PAYMENT',
  fee_amount integer not null,
  qr_payload text,
  issued_at timestamptz,
  expires_at timestamptz,
  approved_by uuid references profiles(id) on delete set null,
  approved_at timestamptz,
  status_note text,
  accuracy_confirmed boolean not null default true,
  ndpa_consent boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null references registrations(id) on delete cascade,
  doc_type text not null,
  original_name text not null,
  storage_path text not null,
  mime_type text not null,
  file_size bigint not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  payment_ref text not null unique,
  registration_id uuid not null references registrations(id) on delete cascade,
  user_id uuid references profiles(id) on delete set null,
  purpose text not null default 'REGISTRATION',
  gateway text not null default 'paystack',
  gateway_ref text,
  method text,
  amount integer not null,
  fee_breakdown jsonb not null,
  status text not null default 'INITIALIZED',
  receipt_number text unique,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id bigserial primary key,
  actor_user_id uuid references profiles(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb,
  ip_address inet,
  created_at timestamptz not null default now()
);

create table if not exists notifications (
  id bigserial primary key,
  user_id uuid references profiles(id) on delete set null,
  registration_id uuid references registrations(id) on delete set null,
  channel text not null default 'SMS',
  recipient text not null,
  event_type text not null,
  message text not null,
  status text not null default 'QUEUED_OUTBOX',
  created_at timestamptz not null default now()
);

-- Enable Row Level Security (Supabase)
alter table registrations enable row level security;
alter table payments enable row level security;
alter table documents enable row level security;
alter table audit_logs enable row level security;

create policy "owners_read_own_registrations" on registrations
  for select using (
    auth.uid() = owner_user_id
    or exists (
      select 1 from profiles p
      where p.id = auth.uid() and p.role in ('admin', 'registration_officer', 'enforcement_officer')
    )
  );

create policy "admins_view_audit_logs" on audit_logs
  for select using (
    exists (
      select 1 from profiles p where p.id = auth.uid() and p.role in ('admin', 'registration_officer')
    )
  );
