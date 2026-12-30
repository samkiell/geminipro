-- Apply manually after review, not run live by build.
create table if not exists web_accounts(id uuid primary key default gen_random_uuid(),email text unique not null,username text unique not null,password_hash text,telegram_id bigint unique,created_at timestamptz default now());
create table if not exists web_products(slug text primary key,name text,price_ngn int,kind text,available boolean,hidden boolean default false,supplier text);
create table if not exists subs_ledger(id bigserial primary key,account_id uuid,amount int,type text,status text,expires_at timestamptz,reason text,created_at timestamptz default now());
create table if not exists analytics_events(id bigserial primary key,event text,source text,ip_hash text,payload jsonb,created_at timestamptz default now());
create table if not exists abuse_signals(id bigserial primary key,account_id uuid,ip_hash text,device_hash text,reason text,created_at timestamptz default now());
