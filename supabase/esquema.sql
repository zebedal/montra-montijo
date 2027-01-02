-- Estrutura da base de dados de produção em 02/01/2027, sem dados.
-- Inclui todas as migrações até 20270102132732_add_store_subscriptions.
--
-- Serve para criar uma base de dados vazia, como a dos testes no browser.
-- NÃO a corras em produção. As migrações mais recentes correm por cima:
-- ver docs/testes-no-browser.md.

set check_function_bodies = off;
set search_path = public, extensions;

create extension if not exists unaccent with schema extensions;

-- Tabelas

create table public.business_campaigns (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  type text not null,
  title text,
  description text,
  image_path text not null,
  starts_on date not null,
  ends_on date not null,
  cta_type text,
  cta_destination text,
  cta_url text,
  cta_message text,
  is_active boolean default true not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.business_campaigns enable row level security;

create table public.business_claims (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  claimant_user_id uuid not null,
  current_owner_user_id uuid,
  full_name text not null,
  role_in_business text not null,
  phone text,
  message text,
  status text default 'pending'::text not null,
  reviewed_at timestamp with time zone,
  rejection_reason text,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.business_claims enable row level security;

create table public.business_draft_images (
  id uuid default gen_random_uuid() not null,
  draft_id uuid not null,
  path text not null,
  created_at timestamp with time zone default now(),
  user_id uuid,
  finalized_at timestamp with time zone
);
alter table public.business_draft_images enable row level security;

create table public.business_drafts (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  data jsonb not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  published boolean default false not null
);
alter table public.business_drafts enable row level security;

create table public.business_events (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  event_type text not null,
  created_at timestamp with time zone default now() not null,
  metadata jsonb default '{}'::jsonb not null
);
alter table public.business_events enable row level security;

create table public.business_faqs (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  question text not null,
  answer text not null,
  "position" smallint default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table public.business_faqs enable row level security;

create table public.business_hours (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  day text not null,
  open_time time without time zone,
  close_time time without time zone,
  is_closed boolean default false,
  period_order smallint default 0 not null
);
alter table public.business_hours enable row level security;

create table public.business_images (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  url text not null,
  "position" integer default 0,
  created_at timestamp with time zone default now()
);
alter table public.business_images enable row level security;

create table public.business_quote_requests (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  owner_user_id uuid not null,
  requester_name text not null,
  requester_phone text,
  requester_email text,
  service text,
  description text not null,
  locality text not null,
  timing text not null,
  status text default 'new'::text not null,
  requester_ip_hash text,
  notification_sent_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.business_quote_requests enable row level security;

create table public.business_sectors (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  description text not null,
  "position" smallint default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table public.business_sectors enable row level security;

create table public.business_service_areas (
  business_id uuid not null,
  area_slug text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.business_service_areas enable row level security;

create table public.business_services (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  name text not null,
  description text,
  price_type text not null,
  price numeric(10,2),
  "position" smallint default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table public.business_services enable row level security;

create table public.business_specialties (
  business_id uuid not null,
  specialty_id uuid not null,
  created_at timestamp with time zone default now() not null
);
alter table public.business_specialties enable row level security;

create table public.businesses (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  category_id uuid,
  name text not null,
  description text not null,
  phone text not null,
  email text,
  website text,
  facebook text,
  instagram text,
  street text,
  postal_code text,
  city text,
  logo_url text,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  plan text default 'free'::text not null,
  latitude double precision,
  longitude double precision,
  number text,
  stripe_subscription_id text,
  subscription_status text,
  cancel_at_period_end boolean default false not null,
  current_period_end timestamp with time zone,
  is_visible boolean default true not null,
  slug text not null,
  whatsapp_phone text,
  is_24_hours boolean default false not null,
  primary_cta_enabled boolean default false not null,
  primary_cta_type text,
  primary_cta_destination text,
  primary_cta_url text,
  primary_cta_message text
);
alter table public.businesses enable row level security;

create table public.categories (
  id uuid default gen_random_uuid() not null,
  name text not null,
  slug text not null,
  icon text,
  created_at timestamp without time zone default now(),
  search_terms text[] default '{}'::text[] not null,
  schema_org_type text,
  sector_id uuid
);
alter table public.categories enable row level security;

create table public.category_specialties (
  category_id uuid not null,
  specialty_id uuid not null,
  "position" smallint default 0 not null
);
alter table public.category_specialties enable row level security;

create table public.customer_invoices (
  stripe_invoice_id text not null,
  document_id bigint,
  claimed_at timestamp with time zone,
  issued_at timestamp with time zone,
  emailed_at timestamp with time zone,
  completed_at timestamp with time zone,
  failure_notified_at timestamp with time zone,
  last_error text,
  created_at timestamp with time zone default now() not null
);
alter table public.customer_invoices enable row level security;

create table public.events (
  id uuid default gen_random_uuid() not null,
  title text not null,
  slug text not null,
  description_html text,
  description_text text,
  event_date timestamp with time zone not null,
  categories text[] default '{}'::text[] not null,
  image_url text,
  source_url text not null,
  source_guid text not null,
  source_name text not null,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  event_end_date timestamp with time zone not null
);
alter table public.events enable row level security;

create table public.favorites (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  business_id uuid not null,
  created_at timestamp with time zone default now() not null
);
alter table public.favorites enable row level security;

create table public.profiles (
  id uuid not null,
  email text,
  full_name text,
  created_at timestamp without time zone default now(),
  phone text,
  alternative_email text,
  welcome_email_sent_at timestamp with time zone
);
alter table public.profiles enable row level security;

create table public.service_areas (
  slug text not null,
  name text not null,
  "position" smallint default 0 not null,
  created_at timestamp with time zone default now() not null
);
alter table public.service_areas enable row level security;

create table public.service_request_photos (
  request_id uuid not null,
  image bytea not null
);
alter table public.service_request_photos enable row level security;

create table public.service_request_recipients (
  id uuid default gen_random_uuid() not null,
  request_id uuid not null,
  business_id uuid not null,
  token_hash text not null,
  seen_at timestamp with time zone,
  response text,
  message text default ''::text not null,
  responded_at timestamp with time zone,
  chosen_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
alter table public.service_request_recipients enable row level security;

create table public.service_requests (
  id uuid default gen_random_uuid() not null,
  token_hash text not null,
  is_test boolean not null,
  service text not null,
  description text default ''::text not null,
  details text default ''::text not null,
  locality text not null,
  timing text not null,
  contact_mode text not null,
  call_time text not null,
  requester_name text not null,
  requester_phone text not null,
  requester_email text,
  requester_ip_hash text not null,
  closed_at timestamp with time zone,
  expires_at timestamp with time zone not null,
  created_at timestamp with time zone default now() not null
);
alter table public.service_requests enable row level security;

create table public.specialties (
  id uuid default gen_random_uuid() not null,
  slug text not null,
  name text not null,
  created_at timestamp with time zone default now() not null
);
alter table public.specialties enable row level security;

create table public.store_subscriptions (
  user_id uuid not null,
  product_id text not null,
  business_id uuid,
  status text not null,
  store text,
  transaction_id text,
  cancel_at_period_end boolean default false not null,
  expires_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.store_subscriptions enable row level security;

create table public.stripe_checkouts (
  session_id text not null,
  draft_id uuid not null,
  business_id uuid,
  status text default 'processing'::text not null,
  error text,
  created_at timestamp with time zone default now(),
  processed_at timestamp with time zone
);
alter table public.stripe_checkouts enable row level security;

create table public.stripe_events (
  id text not null,
  type text not null,
  processed_at timestamp with time zone default now() not null
);
alter table public.stripe_events enable row level security;

create table public.subscriptions (
  id uuid default gen_random_uuid() not null,
  business_id uuid not null,
  stripe_customer_id text not null,
  stripe_subscription_id text not null,
  stripe_price_id text not null,
  status text not null,
  current_period_start timestamp with time zone,
  current_period_end timestamp with time zone,
  cancel_at_period_end boolean default false not null,
  canceled_at timestamp with time zone,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null
);
alter table public.subscriptions enable row level security;

create table public.transactional_email_deliveries (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  business_id uuid,
  email_type text not null,
  recipient_email text not null,
  sent_at timestamp with time zone,
  created_at timestamp with time zone default now() not null
);
alter table public.transactional_email_deliveries enable row level security;

-- Chaves, restrições e índices

alter table public.business_campaigns add constraint business_campaigns_pkey PRIMARY KEY (id);
alter table public.business_claims add constraint business_claims_pkey PRIMARY KEY (id);
alter table public.business_draft_images add constraint business_draft_images_pkey PRIMARY KEY (id);
alter table public.business_drafts add constraint business_drafts_pkey PRIMARY KEY (id);
alter table public.business_events add constraint business_events_pkey PRIMARY KEY (id);
alter table public.business_faqs add constraint business_faqs_pkey PRIMARY KEY (id);
alter table public.business_hours add constraint business_hours_pkey PRIMARY KEY (id);
alter table public.business_images add constraint business_images_pkey PRIMARY KEY (id);
alter table public.business_quote_requests add constraint business_quote_requests_pkey PRIMARY KEY (id);
alter table public.business_sectors add constraint business_sectors_pkey PRIMARY KEY (id);
alter table public.business_service_areas add constraint business_service_areas_pkey PRIMARY KEY (business_id, area_slug);
alter table public.business_services add constraint business_services_pkey PRIMARY KEY (id);
alter table public.business_specialties add constraint business_specialties_pkey PRIMARY KEY (business_id, specialty_id);
alter table public.businesses add constraint businesses_pkey PRIMARY KEY (id);
alter table public.categories add constraint categories_pkey PRIMARY KEY (id);
alter table public.category_specialties add constraint category_specialties_pkey PRIMARY KEY (category_id, specialty_id);
alter table public.customer_invoices add constraint customer_invoices_pkey PRIMARY KEY (stripe_invoice_id);
alter table public.events add constraint events_pkey PRIMARY KEY (id);
alter table public.favorites add constraint favorites_pkey PRIMARY KEY (id);
alter table public.profiles add constraint profiles_pkey PRIMARY KEY (id);
alter table public.service_areas add constraint service_areas_pkey PRIMARY KEY (slug);
alter table public.service_request_photos add constraint service_request_photos_pkey PRIMARY KEY (request_id);
alter table public.service_request_recipients add constraint service_request_recipients_pkey PRIMARY KEY (id);
alter table public.service_requests add constraint service_requests_pkey PRIMARY KEY (id);
alter table public.specialties add constraint specialties_pkey PRIMARY KEY (id);
alter table public.store_subscriptions add constraint store_subscriptions_pkey PRIMARY KEY (user_id, product_id);
alter table public.stripe_checkouts add constraint stripe_checkouts_pkey PRIMARY KEY (session_id);
alter table public.stripe_events add constraint stripe_events_pkey PRIMARY KEY (id);
alter table public.subscriptions add constraint subscriptions_pkey PRIMARY KEY (id);
alter table public.transactional_email_deliveries add constraint transactional_email_deliveries_pkey PRIMARY KEY (id);
alter table public.business_faqs add constraint business_faqs_business_id_position_key UNIQUE (business_id, "position");
alter table public.business_sectors add constraint business_sectors_name_key UNIQUE (name);
alter table public.business_sectors add constraint business_sectors_slug_key UNIQUE (slug);
alter table public.business_services add constraint business_services_business_id_position_key UNIQUE (business_id, "position");
alter table public.categories add constraint categories_slug_key UNIQUE (slug);
alter table public.customer_invoices add constraint customer_invoices_document_id_key UNIQUE (document_id);
alter table public.events add constraint events_slug_key UNIQUE (slug);
alter table public.events add constraint events_source_guid_key UNIQUE (source_guid);
alter table public.favorites add constraint favorites_user_business_unique UNIQUE (user_id, business_id);
alter table public.service_areas add constraint service_areas_name_key UNIQUE (name);
alter table public.service_request_recipients add constraint service_request_recipients_request_id_business_id_key UNIQUE (request_id, business_id);
alter table public.service_request_recipients add constraint service_request_recipients_token_hash_key UNIQUE (token_hash);
alter table public.service_requests add constraint service_requests_token_hash_key UNIQUE (token_hash);
alter table public.specialties add constraint specialties_name_key UNIQUE (name);
alter table public.specialties add constraint specialties_slug_key UNIQUE (slug);
alter table public.store_subscriptions add constraint store_subscriptions_business_id_key UNIQUE (business_id);
alter table public.subscriptions add constraint subscriptions_stripe_subscription_id_key UNIQUE (stripe_subscription_id);
alter table public.transactional_email_deliveries add constraint transactional_email_deliveries_business_id_email_type_key UNIQUE (business_id, email_type);
alter table public.business_campaigns add constraint business_campaigns_check1 CHECK ((((cta_destination = 'url'::text) AND (cta_url IS NOT NULL)) OR (cta_destination = 'whatsapp'::text)));
alter table public.business_campaigns add constraint business_campaigns_cta_consistency_check CHECK ((((cta_type IS NULL) AND (cta_destination IS NULL) AND (cta_url IS NULL) AND (cta_message IS NULL)) OR ((cta_type IS NOT NULL) AND (cta_destination = 'url'::text) AND (cta_url IS NOT NULL)) OR ((cta_type IS NOT NULL) AND (cta_destination = 'whatsapp'::text) AND (cta_url IS NULL))));
alter table public.business_campaigns add constraint business_campaigns_cta_destination_check CHECK (((cta_destination IS NULL) OR (cta_destination = ANY (ARRAY['url'::text, 'whatsapp'::text]))));
alter table public.business_campaigns add constraint business_campaigns_cta_type_check CHECK (((cta_type IS NULL) OR (cta_type = ANY (ARRAY['claim_offer'::text, 'learn_more'::text, 'reserve'::text, 'book'::text, 'buy'::text, 'order'::text, 'register'::text, 'view_menu'::text, 'buy_ticket'::text, 'check_availability'::text]))));
alter table public.business_campaigns add constraint business_campaigns_dates_check CHECK ((ends_on >= starts_on));
alter table public.business_campaigns add constraint business_campaigns_description_check CHECK (((description IS NULL) OR ((char_length(description) >= 10) AND (char_length(description) <= 300))));
alter table public.business_campaigns add constraint business_campaigns_path_check CHECK (starts_with(image_path, (('businesses/'::text || (business_id)::text) || '/'::text)));
alter table public.business_campaigns add constraint business_campaigns_title_check CHECK (((title IS NULL) OR ((char_length(title) >= 3) AND (char_length(title) <= 90))));
alter table public.business_campaigns add constraint business_campaigns_type_check CHECK ((type = ANY (ARRAY['offer'::text, 'promotion'::text, 'news'::text, 'event'::text, 'special_menu'::text, 'registration'::text])));
alter table public.business_claims add constraint business_claims_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text])));
alter table public.business_draft_images add constraint business_draft_images_path_check CHECK (starts_with(path, (('drafts/'::text || (draft_id)::text) || '/'::text)));
alter table public.business_faqs add constraint business_faqs_answer_check CHECK (((char_length(answer) >= 5) AND (char_length(answer) <= 1000)));
alter table public.business_faqs add constraint business_faqs_position_check CHECK ((("position" >= 0) AND ("position" <= 4)));
alter table public.business_faqs add constraint business_faqs_question_check CHECK (((char_length(question) >= 5) AND (char_length(question) <= 160)));
alter table public.business_images add constraint business_images_path_check CHECK (starts_with(url, (('businesses/'::text || (business_id)::text) || '/'::text)));
alter table public.business_quote_requests add constraint business_quote_requests_description_check CHECK (((char_length(description) >= 10) AND (char_length(description) <= 1200)));
alter table public.business_quote_requests add constraint business_quote_requests_locality_check CHECK (((char_length(locality) >= 2) AND (char_length(locality) <= 120)));
alter table public.business_quote_requests add constraint business_quote_requests_requester_email_check CHECK (((requester_email IS NULL) OR (char_length(requester_email) <= 160)));
alter table public.business_quote_requests add constraint business_quote_requests_requester_name_check CHECK (((char_length(requester_name) >= 2) AND (char_length(requester_name) <= 120)));
alter table public.business_quote_requests add constraint business_quote_requests_requester_phone_check CHECK (((requester_phone IS NULL) OR (char_length(requester_phone) <= 30)));
alter table public.business_quote_requests add constraint business_quote_requests_service_check CHECK (((char_length(service) >= 2) AND (char_length(service) <= 160)));
alter table public.business_quote_requests add constraint business_quote_requests_status_check CHECK ((status = ANY (ARRAY['new'::text, 'contacted'::text, 'quoted'::text, 'completed'::text, 'archived'::text])));
alter table public.business_quote_requests add constraint business_quote_requests_timing_check CHECK ((timing = ANY (ARRAY['as_soon_as_possible'::text, 'this_week'::text, 'this_month'::text, 'flexible'::text])));
alter table public.business_services add constraint business_services_description_check CHECK (((description IS NULL) OR (char_length(description) <= 300)));
alter table public.business_services add constraint business_services_name_check CHECK (((char_length(name) >= 2) AND (char_length(name) <= 100)));
alter table public.business_services add constraint business_services_position_check CHECK ((("position" >= 0) AND ("position" <= 7)));
alter table public.business_services add constraint business_services_price_check CHECK (((price IS NULL) OR (price >= (0)::numeric)));
alter table public.business_services add constraint business_services_price_consistency_check CHECK ((((price_type = ANY (ARRAY['none'::text, 'quote'::text])) AND (price IS NULL)) OR ((price_type = ANY (ARRAY['fixed'::text, 'from'::text])) AND (price IS NOT NULL))));
alter table public.business_services add constraint business_services_price_type_check CHECK ((price_type = ANY (ARRAY['none'::text, 'fixed'::text, 'from'::text, 'quote'::text])));
alter table public.businesses add constraint businesses_logo_path_check CHECK (((logo_url IS NULL) OR starts_with(logo_url, (('businesses/'::text || (id)::text) || '/'::text))));
alter table public.businesses add constraint businesses_plan_check CHECK ((plan = ANY (ARRAY['free'::text, 'featured'::text, 'premium'::text])));
alter table public.businesses add constraint businesses_primary_cta_destination_check CHECK (((primary_cta_destination IS NULL) OR (primary_cta_destination = ANY (ARRAY['url'::text, 'whatsapp'::text]))));
alter table public.businesses add constraint businesses_primary_cta_type_check CHECK (((primary_cta_type IS NULL) OR (primary_cta_type = ANY (ARRAY['book_table'::text, 'book_service'::text, 'book_consultation'::text, 'request_quote'::text, 'view_menu'::text, 'order_online'::text, 'buy_ticket'::text, 'buy_online'::text, 'book_visit'::text, 'check_availability'::text, 'register'::text, 'request_information'::text]))));
alter table public.events add constraint events_end_after_start CHECK ((event_end_date >= event_date));
alter table public.service_request_photos add constraint service_request_photos_image_check CHECK ((((octet_length(image) >= 100) AND (octet_length(image) <= 1200000)) AND (SUBSTRING(image FROM 1 FOR 3) = '\xffd8ff'::bytea)));
alter table public.service_request_recipients add constraint service_request_recipients_message_check CHECK ((char_length(message) <= 160));
alter table public.service_request_recipients add constraint service_request_recipients_response_check CHECK ((response = ANY (ARRAY['will_contact'::text, 'interested'::text, 'declined'::text])));
alter table public.service_request_recipients add constraint service_request_recipients_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text));
alter table public.service_requests add constraint service_requests_call_time_check CHECK ((call_time = ANY (ARRAY['any'::text, 'morning'::text, 'afternoon'::text, 'evening'::text])));
alter table public.service_requests add constraint service_requests_check CHECK (((contact_mode = 'call'::text) OR (requester_email IS NOT NULL)));
alter table public.service_requests add constraint service_requests_contact_mode_check CHECK ((contact_mode = ANY (ARRAY['call'::text, 'choose'::text])));
alter table public.service_requests add constraint service_requests_description_check CHECK ((char_length(description) <= 600));
alter table public.service_requests add constraint service_requests_details_check CHECK ((char_length(details) <= 300));
alter table public.service_requests add constraint service_requests_locality_check CHECK (((char_length(locality) >= 2) AND (char_length(locality) <= 120)));
alter table public.service_requests add constraint service_requests_requester_email_check CHECK (((char_length(requester_email) >= 3) AND (char_length(requester_email) <= 160)));
alter table public.service_requests add constraint service_requests_requester_ip_hash_check CHECK ((requester_ip_hash ~ '^[0-9a-f]{64}$'::text));
alter table public.service_requests add constraint service_requests_requester_name_check CHECK (((char_length(requester_name) >= 2) AND (char_length(requester_name) <= 120)));
alter table public.service_requests add constraint service_requests_requester_phone_check CHECK ((requester_phone ~ '^[239][0-9]{8}$'::text));
alter table public.service_requests add constraint service_requests_service_check CHECK ((service ~ '^[a-z0-9-]{2,60}$'::text));
alter table public.service_requests add constraint service_requests_timing_check CHECK ((timing = ANY (ARRAY['as_soon_as_possible'::text, 'this_week'::text, 'this_month'::text, 'flexible'::text])));
alter table public.service_requests add constraint service_requests_token_hash_check CHECK ((token_hash ~ '^[0-9a-f]{64}$'::text));
alter table public.store_subscriptions add constraint store_subscriptions_check CHECK (((status = 'reserved'::text) OR ((store IS NOT NULL) AND (expires_at IS NOT NULL))));
alter table public.store_subscriptions add constraint store_subscriptions_status_check CHECK ((status = ANY (ARRAY['reserved'::text, 'active'::text, 'past_due'::text, 'canceled'::text])));
alter table public.store_subscriptions add constraint store_subscriptions_store_check CHECK ((store = ANY (ARRAY['app_store'::text, 'play_store'::text, 'test_store'::text])));
CREATE INDEX business_campaigns_business_id_index ON public.business_campaigns USING btree (business_id);
CREATE INDEX business_campaigns_public_index ON public.business_campaigns USING btree (is_active, starts_on, ends_on);
CREATE INDEX business_claims_business_id_idx ON public.business_claims USING btree (business_id);
CREATE INDEX business_claims_claimant_user_id_idx ON public.business_claims USING btree (claimant_user_id);
CREATE INDEX business_claims_status_idx ON public.business_claims USING btree (status);
CREATE INDEX business_draft_images_finalized_at_idx ON public.business_draft_images USING btree (finalized_at);
CREATE INDEX business_draft_images_user_created_idx ON public.business_draft_images USING btree (user_id, created_at);
CREATE INDEX business_events_business_id_created_at_idx ON public.business_events USING btree (business_id, created_at DESC);
CREATE INDEX business_quote_requests_business_created_idx ON public.business_quote_requests USING btree (business_id, created_at DESC);
CREATE INDEX business_quote_requests_owner_created_idx ON public.business_quote_requests USING btree (owner_user_id, created_at DESC);
CREATE INDEX business_quote_requests_rate_limit_idx ON public.business_quote_requests USING btree (business_id, requester_ip_hash, created_at DESC);
CREATE INDEX categories_search_terms_idx ON public.categories USING gin (search_terms);
CREATE INDEX categories_sector_id_idx ON public.categories USING btree (sector_id);
CREATE INDEX favorites_business_id_idx ON public.favorites USING btree (business_id);
CREATE INDEX favorites_user_id_idx ON public.favorites USING btree (user_id);
CREATE INDEX service_request_recipients_business_idx ON public.service_request_recipients USING btree (business_id, created_at DESC);
CREATE INDEX service_requests_created_idx ON public.service_requests USING btree (created_at DESC);
CREATE INDEX service_requests_email_idx ON public.service_requests USING btree (requester_email, created_at DESC);
CREATE INDEX service_requests_ip_idx ON public.service_requests USING btree (requester_ip_hash, created_at DESC);
CREATE INDEX service_requests_phone_idx ON public.service_requests USING btree (requester_phone, created_at DESC);
CREATE INDEX subscriptions_business_idx ON public.subscriptions USING btree (business_id);
CREATE INDEX subscriptions_customer_idx ON public.subscriptions USING btree (stripe_customer_id);
CREATE INDEX subscriptions_status_idx ON public.subscriptions USING btree (status);
CREATE UNIQUE INDEX business_claims_pending_unique ON public.business_claims USING btree (business_id, claimant_user_id) WHERE (status = 'pending'::text);
CREATE UNIQUE INDEX business_hours_business_day_period_idx ON public.business_hours USING btree (business_id, day, period_order);
CREATE UNIQUE INDEX businesses_slug_unique_idx ON public.businesses USING btree (slug) WHERE (slug IS NOT NULL);
CREATE UNIQUE INDEX unique_business_name_per_category ON public.businesses USING btree (lower(TRIM(BOTH FROM name)), category_id);
alter table public.business_campaigns add constraint business_campaigns_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_claims add constraint business_claims_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_claims add constraint business_claims_claimant_user_id_fkey FOREIGN KEY (claimant_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.business_claims add constraint business_claims_current_owner_user_id_fkey FOREIGN KEY (current_owner_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;
alter table public.business_draft_images add constraint business_draft_images_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.business_drafts add constraint business_drafts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.business_events add constraint business_events_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_faqs add constraint business_faqs_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_hours add constraint business_hours_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_images add constraint business_images_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_quote_requests add constraint business_quote_requests_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_quote_requests add constraint business_quote_requests_owner_user_id_fkey FOREIGN KEY (owner_user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.business_service_areas add constraint business_service_areas_area_slug_fkey FOREIGN KEY (area_slug) REFERENCES service_areas(slug) ON DELETE RESTRICT;
alter table public.business_service_areas add constraint business_service_areas_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_services add constraint business_services_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_specialties add constraint business_specialties_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.business_specialties add constraint business_specialties_specialty_id_fkey FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE RESTRICT;
alter table public.businesses add constraint businesses_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id);
alter table public.businesses add constraint businesses_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.categories add constraint categories_sector_id_fkey FOREIGN KEY (sector_id) REFERENCES business_sectors(id) ON DELETE RESTRICT;
alter table public.category_specialties add constraint category_specialties_category_id_fkey FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE;
alter table public.category_specialties add constraint category_specialties_specialty_id_fkey FOREIGN KEY (specialty_id) REFERENCES specialties(id) ON DELETE CASCADE;
alter table public.favorites add constraint favorites_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.favorites add constraint favorites_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.profiles add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.service_request_photos add constraint service_request_photos_request_id_fkey FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE;
alter table public.service_request_recipients add constraint service_request_recipients_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.service_request_recipients add constraint service_request_recipients_request_id_fkey FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE;
alter table public.store_subscriptions add constraint store_subscriptions_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE SET NULL;
alter table public.store_subscriptions add constraint store_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
alter table public.stripe_checkouts add constraint stripe_checkouts_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id);
alter table public.stripe_checkouts add constraint stripe_checkouts_draft_id_fkey FOREIGN KEY (draft_id) REFERENCES business_drafts(id);
alter table public.subscriptions add constraint subscriptions_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.transactional_email_deliveries add constraint transactional_email_deliveries_business_id_fkey FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE;
alter table public.transactional_email_deliveries add constraint transactional_email_deliveries_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Funções

CREATE OR REPLACE FUNCTION public.create_service_request(p_request jsonb, p_photo text, p_recipients jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_test boolean := (p_request->>'is_test')::boolean;
  v_phone text := p_request->>'requester_phone';
  v_email text := nullif(lower(p_request->>'requester_email'), '');
  v_ip text := p_request->>'requester_ip_hash';
  v_id uuid;
begin
  if jsonb_typeof(p_recipients) is distinct from 'array'
    or jsonb_array_length(p_recipients) not between 1 and 200 then
    raise exception 'invalid_recipients';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtext('create_service_request')
  );

  if (
    select count(*) filter (
        where requester_ip_hash = v_ip and created_at > now() - interval '1 hour'
      ) >= 5
      or count(*) filter (where requester_ip_hash = v_ip) >= 15
      or count(*) filter (where requester_phone = v_phone) >= 5
      or count(*) filter (where requester_email = v_email) >= 5
      or count(*) >= 200
    from public.service_requests
    where created_at > now() - interval '1 day' and is_test = v_test
  ) then
    raise exception 'rate_limited';
  end if;

  insert into public.service_requests (
    token_hash, is_test, service, description, details, locality, timing,
    contact_mode, call_time, requester_name, requester_phone, requester_email,
    requester_ip_hash, expires_at
  )
  values (
    p_request->>'token_hash', v_test, p_request->>'service',
    p_request->>'description', p_request->>'details', p_request->>'locality',
    p_request->>'timing', p_request->>'contact_mode', p_request->>'call_time',
    p_request->>'requester_name', v_phone, v_email, v_ip,
    now() + case when v_test then interval '7 days' else interval '60 days' end
  )
  returning id into v_id;

  if p_photo is not null then
    insert into public.service_request_photos (request_id, image)
    values (v_id, pg_catalog.decode(p_photo, 'base64'));
  end if;

  insert into public.service_request_recipients (request_id, business_id, token_hash)
  select v_id, (item->>'business_id')::uuid, item->>'token_hash'
  from pg_catalog.jsonb_array_elements(p_recipients) as item;

  return v_id;
end;
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  insert into public.profiles (id)
  values (new.id);

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.purge_service_requests()
 RETURNS integer
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  with deleted as (
    delete from public.service_requests
    where expires_at < now() or closed_at < now() - interval '30 days'
    returning 1
  )
  select count(*)::integer from deleted;
$function$;

CREATE OR REPLACE FUNCTION public.search_businesses(p_query text, p_limit integer DEFAULT 30, p_offset integer DEFAULT 0)
 RETURNS TABLE(id uuid, slug text, name text, description text, logo_url text, city text, plan text, category_id uuid, category_name text, category_slug text, relevance integer, match_type text)
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  normalized_query text;
  safe_limit integer;
  safe_offset integer;
BEGIN
  normalized_query :=
    lower(
      extensions.unaccent(
        trim(coalesce(p_query, ''))
      )
    );

  safe_limit := least(
    greatest(coalesce(p_limit, 30), 1),
    100
  );

  safe_offset := greatest(
    coalesce(p_offset, 0),
    0
  );

  IF normalized_query = '' THEN
    RETURN;
  END IF;

  RETURN QUERY

  WITH matched_category AS (
    SELECT
      c.id
    FROM public.categories AS c
    WHERE lower(
      extensions.unaccent(
        trim(coalesce(c.name, ''))
      )
    ) = normalized_query
    LIMIT 1
  ),

  searchable_businesses AS (
    SELECT
      b.id,
      b.slug,
      b.name,
      b.description,
      b.logo_url,
      b.city,
      b.plan::text AS plan,

      c.id AS category_id,
      c.name AS category_name,
      c.slug AS category_slug,

      lower(
        extensions.unaccent(
          coalesce(b.name, '')
        )
      ) AS normalized_name,

      lower(
        extensions.unaccent(
          coalesce(b.description, '')
        )
      ) AS normalized_description,

      lower(
        extensions.unaccent(
          coalesce(b.city, '')
        )
      ) AS normalized_city,

      lower(
        extensions.unaccent(
          coalesce(c.name, '')
        )
      ) AS normalized_category,

      coalesce(
        ARRAY(
          SELECT
            lower(
              extensions.unaccent(term)
            )
          FROM unnest(
            coalesce(
              c.search_terms,
              '{}'::text[]
            )
          ) AS terms(term)
          WHERE term IS NOT NULL
        ),
        '{}'::text[]
      ) AS normalized_terms

    FROM public.businesses AS b

    LEFT JOIN public.categories AS c
      ON c.id = b.category_id

    WHERE b.is_visible = true
  ),

  scored_businesses AS (
    SELECT
      sb.*,

      (
        CASE
          WHEN sb.normalized_name = normalized_query
            THEN 140

          WHEN sb.normalized_name LIKE normalized_query || '%'
            THEN 110

          WHEN sb.normalized_name LIKE '%' || normalized_query || '%'
            THEN 90

          ELSE 0
        END

        +

        CASE
          WHEN sb.normalized_category = normalized_query
            THEN 120

          WHEN sb.normalized_category LIKE '%' || normalized_query || '%'
            THEN 90

          ELSE 0
        END

        +

        CASE
          WHEN normalized_query = ANY(sb.normalized_terms)
            THEN 110

          WHEN EXISTS (
            SELECT 1
            FROM unnest(sb.normalized_terms) AS terms(term)
            WHERE term LIKE '%' || normalized_query || '%'
          )
            THEN 75

          ELSE 0
        END

        +

        CASE
          WHEN sb.normalized_description
            LIKE '%' || normalized_query || '%'
            THEN 45

          ELSE 0
        END

        +

        CASE
          WHEN sb.normalized_city = normalized_query
            THEN 35

          WHEN sb.normalized_city LIKE '%' || normalized_query || '%'
            THEN 20

          ELSE 0
        END

        +

        coalesce(
          (
            SELECT
              sum(
                CASE
                  WHEN sb.normalized_name
                    LIKE '%' || tokens.token || '%'
                    THEN 20

                  ELSE 0
                END

                +

                CASE
                  WHEN sb.normalized_category
                    LIKE '%' || tokens.token || '%'
                    THEN 16

                  ELSE 0
                END

                +

                CASE
                  WHEN EXISTS (
                    SELECT 1
                    FROM unnest(sb.normalized_terms) AS terms(term)
                    WHERE term LIKE '%' || tokens.token || '%'
                  )
                    THEN 14

                  ELSE 0
                END

                +

                CASE
                  WHEN sb.normalized_description
                    LIKE '%' || tokens.token || '%'
                    THEN 5

                  ELSE 0
                END

                +

                CASE
                  WHEN sb.normalized_city
                    LIKE '%' || tokens.token || '%'
                    THEN 4

                  ELSE 0
                END
              )

            FROM regexp_split_to_table(
              normalized_query,
              '\s+'
            ) AS tokens(token)

            WHERE length(tokens.token) > 1
              AND tokens.token NOT IN (
                'a',
                'o',
                'as',
                'os',
                'um',
                'uma',
                'uns',
                'umas',
                'de',
                'da',
                'do',
                'das',
                'dos',
                'e',
                'em',
                'na',
                'no',
                'nas',
                'nos',
                'ao',
                'aos',
                'para',
                'por',
                'com'
              )
          ),
          0
        )
      )::integer AS relevance,

      CASE
        WHEN sb.normalized_name = normalized_query
          OR sb.normalized_name LIKE normalized_query || '%'
          OR sb.normalized_name LIKE '%' || normalized_query || '%'
          THEN 'business_name'

        WHEN sb.normalized_category = normalized_query
          OR sb.normalized_category
            LIKE '%' || normalized_query || '%'
          THEN 'category'

        WHEN normalized_query = ANY(sb.normalized_terms)
          OR EXISTS (
            SELECT 1
            FROM unnest(sb.normalized_terms) AS terms(term)
            WHERE term LIKE '%' || normalized_query || '%'
          )
          THEN 'category_term'

        WHEN sb.normalized_description
          LIKE '%' || normalized_query || '%'
          THEN 'description'

        WHEN sb.normalized_city
          LIKE '%' || normalized_query || '%'
          THEN 'city'

        ELSE 'partial'
      END AS match_type

    FROM searchable_businesses AS sb
  )

  SELECT
    scored.id,
    scored.slug,
    scored.name,
    scored.description,
    scored.logo_url,
    scored.city,
    scored.plan,
    scored.category_id,
    scored.category_name,
    scored.category_slug,
    scored.relevance,
    scored.match_type

  FROM scored_businesses AS scored

  WHERE scored.relevance > 0
    AND (
      NOT EXISTS (
        SELECT 1
        FROM matched_category
      )
      OR scored.category_id IN (
        SELECT matched.id
        FROM matched_category AS matched
      )
    )

  ORDER BY
    scored.relevance DESC,

    CASE
      WHEN scored.plan = 'premium' THEN 0
      ELSE 1
    END,

    scored.name ASC

  LIMIT safe_limit
  OFFSET safe_offset;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_event_end_date()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  new.event_end_date := greatest(new.event_end_date, new.event_date);
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
begin
  new.updated_at = now();
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.validate_business_specialty()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
declare
  selected_category_id uuid;
  selected_count integer;
begin
  select category_id into selected_category_id
  from public.businesses
  where id = new.business_id;

  if not exists (
    select 1 from public.category_specialties
    where category_id = selected_category_id
      and specialty_id = new.specialty_id
  ) then
    raise exception 'A especialidade não pertence à categoria do negócio.';
  end if;

  select count(*) into selected_count
  from public.business_specialties
  where business_id = new.business_id;

  if selected_count >= 4 then
    raise exception 'Cada negócio pode ter no máximo quatro especialidades.';
  end if;

  return new;
end;
$function$;

revoke execute on function
  public.create_service_request(jsonb, text, jsonb),
  public.handle_new_user(),
  public.purge_service_requests()
from public, anon, authenticated;

-- Triggers

CREATE TRIGGER events_set_end_date BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION set_event_end_date();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();
CREATE TRIGGER set_business_claims_updated_at BEFORE UPDATE ON public.business_claims FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER validate_business_specialty_trigger BEFORE INSERT ON public.business_specialties FOR EACH ROW EXECUTE FUNCTION validate_business_specialty();

-- Permissões

revoke all on all tables in schema public from anon, authenticated, service_role;
grant references, select, trigger on public.business_campaigns to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_campaigns to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_campaigns to service_role;
grant references, select, trigger on public.business_claims to anon;
grant delete, insert, references, select, trigger, truncate on public.business_claims to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_claims to service_role;
grant references, select, trigger on public.business_draft_images to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_draft_images to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_draft_images to service_role;
grant references, select, trigger on public.business_drafts to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_drafts to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_drafts to service_role;
grant references, select, trigger on public.business_events to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_events to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_events to service_role;
grant references, select, trigger on public.business_faqs to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_faqs to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_faqs to service_role;
grant references, select, trigger on public.business_hours to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_hours to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_hours to service_role;
grant references, select, trigger on public.business_images to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_images to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_images to service_role;
grant references, select, trigger on public.business_quote_requests to anon;
grant delete, insert, references, select, trigger, truncate on public.business_quote_requests to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_quote_requests to service_role;
grant references, select, trigger on public.business_sectors to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_sectors to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_sectors to service_role;
grant references, select, trigger on public.business_service_areas to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_service_areas to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_service_areas to service_role;
grant references, select, trigger on public.business_services to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_services to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_services to service_role;
grant references, select, trigger on public.business_specialties to anon;
grant delete, insert, references, select, trigger, truncate, update on public.business_specialties to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.business_specialties to service_role;
grant references, trigger on public.businesses to anon;
grant references, trigger, truncate on public.businesses to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.businesses to service_role;
grant references, select, trigger on public.categories to anon;
grant delete, insert, references, select, trigger, truncate, update on public.categories to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.categories to service_role;
grant references, select, trigger on public.category_specialties to anon;
grant delete, insert, references, select, trigger, truncate, update on public.category_specialties to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.category_specialties to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.customer_invoices to service_role;
grant references, select, trigger on public.events to anon;
grant delete, insert, references, select, trigger, truncate, update on public.events to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.events to service_role;
grant references, select, trigger on public.favorites to anon;
grant delete, insert, references, select, trigger, truncate, update on public.favorites to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.favorites to service_role;
grant references, select, trigger on public.profiles to anon;
grant delete, insert, references, select, trigger, truncate, update on public.profiles to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.profiles to service_role;
grant references, select, trigger on public.service_areas to anon;
grant delete, insert, references, select, trigger, truncate, update on public.service_areas to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.service_areas to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.service_request_photos to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.service_request_recipients to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.service_requests to service_role;
grant references, select, trigger on public.specialties to anon;
grant delete, insert, references, select, trigger, truncate, update on public.specialties to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.specialties to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.store_subscriptions to service_role;
grant references, select, trigger on public.stripe_checkouts to anon;
grant delete, insert, references, select, trigger, truncate, update on public.stripe_checkouts to authenticated;
grant delete, insert, references, select, trigger, truncate, update on public.stripe_checkouts to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.stripe_events to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.subscriptions to service_role;
grant delete, insert, references, select, trigger, truncate, update on public.transactional_email_deliveries to service_role;
grant update (status, updated_at) on public.business_claims to authenticated;
grant update (status, updated_at) on public.business_quote_requests to authenticated;
grant select (category_id, city, created_at, description, email, facebook, id, instagram, is_24_hours, is_visible, latitude, logo_url, longitude, name, number, phone, plan, postal_code, primary_cta_destination, primary_cta_enabled, primary_cta_message, primary_cta_type, primary_cta_url, slug, street, updated_at, user_id, website, whatsapp_phone) on public.businesses to anon;
grant select (category_id, city, created_at, description, email, facebook, id, instagram, is_24_hours, is_visible, latitude, logo_url, longitude, name, number, phone, plan, postal_code, primary_cta_destination, primary_cta_enabled, primary_cta_message, primary_cta_type, primary_cta_url, slug, street, updated_at, user_id, website, whatsapp_phone) on public.businesses to authenticated;
grant update (category_id, city, description, email, facebook, instagram, is_24_hours, latitude, logo_url, longitude, name, number, phone, postal_code, primary_cta_destination, primary_cta_enabled, primary_cta_message, primary_cta_type, primary_cta_url, street, updated_at, website, whatsapp_phone) on public.businesses to authenticated;

-- Ficheiros

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('business-media', 'business-media', true, 5242880, '{image/webp,image/jpeg,image/png}'),
  ('category-hero', 'category-hero', true, null, null)
on conflict (id) do nothing;

-- Regras de acesso

create policy "Owners can view campaigns" on public.business_campaigns for select to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_campaigns.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Public can view active campaigns" on public.business_campaigns for select to public using (((is_active = true) AND (starts_on <= CURRENT_DATE) AND (ends_on >= CURRENT_DATE) AND (EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_campaigns.business_id) AND (businesses.is_visible = true) AND (businesses.plan = 'premium'::text))))));
create policy "Users can create their own business claims" on public.business_claims for insert to authenticated with check (((( SELECT auth.uid() AS uid) = claimant_user_id) AND (status = 'pending'::text) AND (reviewed_at IS NULL) AND (rejection_reason IS NULL)));
create policy "Users can update their pending business claims" on public.business_claims for update to authenticated using (((auth.uid() = claimant_user_id) AND (status = 'pending'::text))) with check (((auth.uid() = claimant_user_id) AND (status = ANY (ARRAY['pending'::text, 'cancelled'::text]))));
create policy "Users can view their own business claims" on public.business_claims for select to authenticated using ((auth.uid() = claimant_user_id));
create policy "Utilizadores consultam as suas imagens temporárias" on public.business_draft_images for select to authenticated using ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Utilizadores registam as suas imagens temporárias" on public.business_draft_images for insert to authenticated with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Utilizadores gerem os seus rascunhos" on public.business_drafts for all to authenticated using ((user_id = ( SELECT auth.uid() AS uid))) with check ((user_id = ( SELECT auth.uid() AS uid)));
create policy "Proprietários podem consultar estatísticas" on public.business_events for select to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_events.business_id) AND (businesses.user_id = ( SELECT auth.uid() AS uid))))));
create policy "Perguntas frequentes são públicas" on public.business_faqs for select to public using (true);
create policy "Proprietários podem adicionar perguntas frequentes" on public.business_faqs for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_faqs.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem atualizar perguntas frequentes" on public.business_faqs for update to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_faqs.business_id) AND (businesses.user_id = auth.uid()))))) with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_faqs.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem remover perguntas frequentes" on public.business_faqs for delete to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_faqs.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Horários de negócios visíveis são públicos" on public.business_hours for select to public using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_hours.business_id) AND (businesses.is_visible = true)))));
create policy "users manage own business hours" on public.business_hours for all to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_hours.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Public can view images of visible businesses" on public.business_images for select to anon, authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_images.business_id) AND (businesses.is_visible = true)))));
create policy "users manage own business images" on public.business_images for all to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_images.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem atualizar pedidos de orçamento" on public.business_quote_requests for update to authenticated using ((owner_user_id = auth.uid())) with check ((owner_user_id = auth.uid()));
create policy "Proprietários podem consultar pedidos de orçamento" on public.business_quote_requests for select to authenticated using ((owner_user_id = auth.uid()));
create policy "Setores são públicos" on public.business_sectors for select to public using (true);
create policy "Cobertura dos negócios é pública" on public.business_service_areas for select to public using (true);
create policy "Proprietários podem adicionar áreas" on public.business_service_areas for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_service_areas.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem remover áreas" on public.business_service_areas for delete to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_service_areas.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem adicionar serviços" on public.business_services for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_services.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem atualizar serviços" on public.business_services for update to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_services.business_id) AND (businesses.user_id = auth.uid()))))) with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_services.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem remover serviços" on public.business_services for delete to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_services.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Serviços são públicos" on public.business_services for select to public using (true);
create policy "Especialidades dos negócios são públicas" on public.business_specialties for select to public using (true);
create policy "Proprietários podem adicionar especialidades" on public.business_specialties for insert to authenticated with check ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_specialties.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Proprietários podem remover especialidades" on public.business_specialties for delete to authenticated using ((EXISTS ( SELECT 1
   FROM businesses
  WHERE ((businesses.id = business_specialties.business_id) AND (businesses.user_id = auth.uid())))));
create policy "Public can read visible businesses" on public.businesses for select to anon, authenticated using ((is_visible = true));
create policy "Users can update own businesses" on public.businesses for update to authenticated using ((auth.uid() = user_id)) with check ((auth.uid() = user_id));
create policy "Users can view own businesses" on public.businesses for select to authenticated using ((auth.uid() = user_id));
create policy "Public can read categories" on public.categories for select to anon, authenticated using (true);
create policy "Especialidades das categorias são públicas" on public.category_specialties for select to public using (true);
create policy "Eventos são públicos" on public.events for select to public using (true);
create policy "Users can create their own favorites" on public.favorites for insert to authenticated with check ((( SELECT auth.uid() AS uid) = user_id));
create policy "Users can delete their own favorites" on public.favorites for delete to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy "Users can view their own favorites" on public.favorites for select to authenticated using ((( SELECT auth.uid() AS uid) = user_id));
create policy "Users can insert their own profile" on public.profiles for insert to authenticated with check ((auth.uid() = id));
create policy "Users can update their own profile" on public.profiles for update to authenticated using ((auth.uid() = id)) with check ((auth.uid() = id));
create policy "Users can view their own profile" on public.profiles for select to authenticated using ((auth.uid() = id));
create policy "Áreas de serviço são públicas" on public.service_areas for select to public using (true);
create policy "Especialidades são públicas" on public.specialties for select to public using (true);
create policy "Utilizadores consultam os seus pagamentos" on public.stripe_checkouts for select to authenticated using ((EXISTS ( SELECT 1
   FROM business_drafts
  WHERE ((business_drafts.id = stripe_checkouts.draft_id) AND (business_drafts.user_id = ( SELECT auth.uid() AS uid))))));
create policy "Utilizadores iniciam os seus pagamentos" on public.stripe_checkouts for insert to authenticated with check (((status = 'processing'::text) AND (business_id IS NULL) AND (EXISTS ( SELECT 1
   FROM business_drafts
  WHERE ((business_drafts.id = stripe_checkouts.draft_id) AND (business_drafts.user_id = ( SELECT auth.uid() AS uid)))))));
create policy "Users can delete own uploads" on storage.objects for delete to authenticated using (((bucket_id = 'business-media'::text) AND ((((storage.foldername(name))[1] = 'drafts'::text) AND (owner_id = (( SELECT auth.uid() AS uid))::text)) OR (((storage.foldername(name))[1] = 'businesses'::text) AND ((storage.foldername(name))[2] IN ( SELECT (b.id)::text AS id
   FROM businesses b
  WHERE (b.user_id = ( SELECT auth.uid() AS uid))))))));
create policy "Users can list own uploads" on storage.objects for select to authenticated using (((bucket_id = 'business-media'::text) AND ((owner_id = (( SELECT auth.uid() AS uid))::text) OR (((storage.foldername(name))[1] = 'businesses'::text) AND ((storage.foldername(name))[2] IN ( SELECT (b.id)::text AS id
   FROM businesses b
  WHERE (b.user_id = ( SELECT auth.uid() AS uid))))))));
create policy "Users can upload business media" on storage.objects for insert to authenticated with check (((bucket_id = 'business-media'::text) AND (((storage.foldername(name))[1] = 'drafts'::text) OR (((storage.foldername(name))[1] = 'businesses'::text) AND ((storage.foldername(name))[2] IN ( SELECT (b.id)::text AS id
   FROM businesses b
  WHERE (b.user_id = ( SELECT auth.uid() AS uid))))))));
