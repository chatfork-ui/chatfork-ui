-- ChatFork UI — reference persistence schema (PostgreSQL 15+ / Supabase)
--
-- The REST adapter stores one full ChatTreeState snapshot in `conversations.state`;
-- that single JSONB column is the canonical payload returned by
--   GET    /api/conversations/:id   -> ChatTreeState | 404
--   POST   /api/conversations/:id   <- ChatTreeState, upserts + mirrors rows below
--   DELETE /api/conversations/:id   -> 204 / 404
-- The normalized `chat_nodes` and `artifacts` tables mirror that snapshot so you
-- can query branches, search message text, or join artifacts without parsing JSON.
-- Nothing in the React package depends on this schema: it is a copy-paste blueprint.

begin;

create table if not exists conversations (
  id text primary key,
  -- Supabase: set owner_id = auth.uid() in your route. Nullable for generic Postgres.
  owner_id uuid,
  title text not null default 'Untitled conversation',
  -- Canonical normalized graph: { nodes, rootIds, activeLeafId, activeArtifactId }.
  state jsonb not null default '{"nodes":{},"rootIds":[],"activeLeafId":null,"activeArtifactId":null}'::jsonb,
  active_leaf_id text,
  active_artifact_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists chat_nodes (
  -- Node ids are UUIDs generated in the browser, so a global primary key is safe.
  id text primary key,
  conversation_id text not null references conversations (id) on delete cascade,
  -- Self-reference stays inside one conversation; SET NULL keeps orphans out of a tree query.
  parent_id text,
  -- Append order is significant: the last child is the newest branch.
  children_ids text[] not null default '{}',
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null default '',
  -- ChatNodeMetadata: { status, model?, tokensPerSecond? }.
  metadata jsonb not null default '{"status":"completed"}'::jsonb,
  -- Epoch milliseconds, matching ChatNode.createdAt in the TypeScript model.
  created_at_ms bigint not null,
  unique (conversation_id, id),
  foreign key (conversation_id, parent_id)
    references chat_nodes (conversation_id, id)
    on delete set null (parent_id)
);

create table if not exists artifacts (
  id text primary key,
  conversation_id text not null references conversations (id) on delete cascade,
  -- One artifact per node, matching ChatNode.artifact in the snapshot.
  node_id text not null unique references chat_nodes (id) on delete cascade,
  title text not null,
  type text not null check (type in ('code', 'html', 'markdown', 'svg')),
  language text,
  content text not null default '',
  -- Snapshot from the previous revision, used by the Diff tab.
  previous_content text,
  version integer not null default 1 check (version > 0),
  created_at_ms bigint not null,
  unique (conversation_id, id)
);

-- Tree traversal: all children of a parent inside a conversation.
create index if not exists chat_nodes_conversation_parent_idx
  on chat_nodes (conversation_id, parent_id);
-- Root nodes and chronological feeds.
create index if not exists chat_nodes_conversation_created_idx
  on chat_nodes (conversation_id, created_at_ms desc);
create index if not exists chat_nodes_conversation_role_idx
  on chat_nodes (conversation_id, role);
-- Artifact lookups by owning node / conversation.
create index if not exists artifacts_conversation_node_idx
  on artifacts (conversation_id, node_id);
-- Owner-scoped conversation lists.
create index if not exists conversations_owner_updated_idx
  on conversations (owner_id, updated_at desc);

create or replace function chatfork_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists conversations_touch_updated_at on conversations;
create trigger conversations_touch_updated_at
  before update on conversations
  for each row execute function chatfork_touch_updated_at();

commit;

-- ---------------------------------------------------------------------------
-- SUPABASE ONLY (optional): enable Row Level Security and scope rows to the
-- signed-in user. Uncomment, then set owner_id = auth.uid() in your route.
-- ---------------------------------------------------------------------------
-- alter table conversations enable row level security;
-- alter table chat_nodes enable row level security;
-- alter table artifacts enable row level security;
--
-- create policy "own conversations" on conversations
--   for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
-- create policy "own nodes" on chat_nodes
--   for all using (exists (
--     select 1 from conversations c where c.id = chat_nodes.conversation_id and c.owner_id = auth.uid()
--   )) with check (exists (
--     select 1 from conversations c where c.id = chat_nodes.conversation_id and c.owner_id = auth.uid()
--   ));
-- create policy "own artifacts" on artifacts
--   for all using (exists (
--     select 1 from conversations c where c.id = artifacts.conversation_id and c.owner_id = auth.uid()
--   )) with check (exists (
--     select 1 from conversations c where c.id = artifacts.conversation_id and c.owner_id = auth.uid()
--   ));

-- ---------------------------------------------------------------------------
-- SERVER ROUTE BLUEPRINT (Next.js App Router; same idea in FastAPI/Express)
-- app/api/conversations/[id]/route.ts
-- ---------------------------------------------------------------------------
-- import { NextResponse } from 'next/server';
-- import { isChatTreeState } from '@/components/chat';
-- import { sql } from '@/lib/db'; // your Postgres/Supabase client
--
-- type Ctx = { params: Promise<{ id: string }> };
--
-- export async function GET(_request: Request, { params }: Ctx) {
--   const { id } = await params;
--   const rows = await sql`select state from conversations where id = ${id}`;
--   if (rows.length === 0) return new NextResponse(null, { status: 404 });
--   return NextResponse.json(rows[0].state);
-- }
--
-- export async function POST(request: Request, { params }: Ctx) {
--   const { id } = await params;
--   const state: unknown = await request.json();
--   if (!isChatTreeState(state)) return new NextResponse('Invalid tree', { status: 400 });
--   await sql`insert into conversations (id, state, active_leaf_id, active_artifact_id)
--             values (${id}, ${sql.json(state)}, ${state.activeLeafId}, ${state.activeArtifactId})
--             on conflict (id) do update set
--               state = excluded.state,
--               active_leaf_id = excluded.active_leaf_id,
--               active_artifact_id = excluded.active_artifact_id`;
--   // Optional: upsert chat_nodes / artifacts rows here in the same transaction
--   // for `parent_id` queries and full-text search.
--   return NextResponse.json({ ok: true });
-- }
--
-- export async function DELETE(_request: Request, { params }: Ctx) {
--   const { id } = await params;
--   await sql`delete from conversations where id = ${id}`;
--   return new NextResponse(null, { status: 204 });
-- }
