-- ============================================================================
-- 0004 — Listas, membros, itens e historico de compras
--
-- Aqui vive o problema que o app resolve: a lista da casa, com quem pode mexer
-- nela, os itens organizados por categoria, e o total calculado antes do caixa.
--
-- Decisao central de seguranca: toda permissao de lista passa por UMA tabela,
-- membros_lista. Ate o dono e um membro (papel 'dono'), inserido por gatilho.
-- Assim nenhuma politica precisa perguntar "e o dono OU e membro?" — pergunta
-- so "e membro com papel suficiente?".
-- ============================================================================

-- ----------------------------------------------------------------------------
-- listas
-- ----------------------------------------------------------------------------
create table public.listas (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  id_dono uuid not null references auth.users (id) on delete cascade,
  cor text not null default '#2dd36f' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  icone text not null default 'basket-outline' check (length(icone) <= 60),
  data_prevista_compra date,
  status text not null default 'ativa' check (status in ('ativa', 'concluida', 'arquivada')),
  orcamento numeric(10, 2) check (orcamento is null or orcamento >= 0),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create index listas_id_dono on public.listas (id_dono);
create index listas_status on public.listas (status);

create trigger listas_atualizado_em
  before update on public.listas
  for each row execute function public.tocar_atualizado_em();

-- ----------------------------------------------------------------------------
-- membros_lista — a fonte unica de permissao
-- ----------------------------------------------------------------------------
create table public.membros_lista (
  id_lista uuid not null references public.listas (id) on delete cascade,
  id_usuario uuid not null references auth.users (id) on delete cascade,
  papel text not null default 'editor' check (papel in ('dono', 'editor', 'leitor')),
  criado_em timestamptz not null default now(),
  primary key (id_lista, id_usuario)
);

create index membros_lista_id_usuario on public.membros_lista (id_usuario);

-- O dono entra como membro no mesmo instante em que cria a lista.
-- SECURITY DEFINER: roda como dono do objeto, contornando o RLS de
-- membros_lista (que so o dono poderia inserir) durante a criacao.
create or replace function public.registrar_dono_como_membro()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.membros_lista (id_lista, id_usuario, papel)
  values (new.id, new.id_dono, 'dono')
  on conflict (id_lista, id_usuario) do nothing;
  return new;
end;
$$;

create trigger ao_criar_lista_registrar_dono
  after insert on public.listas
  for each row execute function public.registrar_dono_como_membro();

-- ----------------------------------------------------------------------------
-- Helper de permissao — o coracao do RLS de listas
--
-- Por que uma funcao SECURITY DEFINER em vez de subconsulta direta na politica:
-- a politica de `listas` precisa checar `membros_lista`, e a politica de
-- `membros_lista` precisa checar `listas`. Uma consultando a outra dentro do
-- RLS gera RECURSAO INFINITA (erro 42P17). A funcao roda com o dono do objeto,
-- fora do RLS, quebrando o ciclo. STABLE porque nao escreve.
-- ----------------------------------------------------------------------------
create or replace function public.eh_membro_da_lista(
  p_id_lista uuid,
  p_papel_minimo text default 'leitor'
)
returns boolean
language sql
security definer
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.membros_lista m
    where m.id_lista = p_id_lista
      and m.id_usuario = (select auth.uid())
      and case p_papel_minimo
            -- 'leitor' aceita qualquer papel; 'editor' aceita editor e dono;
            -- 'dono' so aceita dono. Ordem de privilegio explicita.
            when 'leitor' then true
            when 'editor' then m.papel in ('editor', 'dono')
            when 'dono'   then m.papel = 'dono'
            else false
          end
  );
$$;

-- Ninguem chama isso pela API REST; e ferramenta interna do RLS.
revoke all on function public.eh_membro_da_lista(uuid, text) from anon, authenticated;

-- ----------------------------------------------------------------------------
-- itens_lista
--
-- subtotal e coluna GERADA pelo banco: o cliente nunca manda o total, ele
-- apenas informa quantidade e preco. Impossivel a interface e o banco
-- discordarem do valor — o numero do rodape vem sempre da mesma fonte.
-- ----------------------------------------------------------------------------
create table public.itens_lista (
  id uuid primary key default gen_random_uuid(),
  id_lista uuid not null references public.listas (id) on delete cascade,
  id_produto uuid references public.produtos (id) on delete set null,
  -- Texto livre para quando o item nao esta no catalogo ("aquele tempero da feira").
  nome_livre text check (nome_livre is null or length(trim(nome_livre)) between 1 and 80),
  quantidade numeric(10, 3) not null default 1 check (quantidade > 0),
  unidade text not null default 'un'
    check (unidade in ('un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz')),
  preco_unitario numeric(10, 2) check (preco_unitario is null or preco_unitario >= 0),
  comprado boolean not null default false,
  observacao text check (observacao is null or length(observacao) <= 200),
  id_adicionado_por uuid references auth.users (id) on delete set null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  subtotal numeric(12, 2)
    generated always as (round(quantidade * coalesce(preco_unitario, 0), 2)) stored,
  -- Um item e um produto do catalogo OU um texto livre. Nunca vazio.
  constraint item_tem_produto_ou_nome check (id_produto is not null or nome_livre is not null)
);

create index itens_lista_id_lista on public.itens_lista (id_lista);
create index itens_lista_id_produto on public.itens_lista (id_produto);

create trigger itens_lista_atualizado_em
  before update on public.itens_lista
  for each row execute function public.tocar_atualizado_em();

-- ----------------------------------------------------------------------------
-- historico_compras — memoria de consumo que alimenta as sugestoes (Fase 4)
-- ----------------------------------------------------------------------------
create table public.historico_compras (
  id uuid primary key default gen_random_uuid(),
  id_usuario uuid not null references auth.users (id) on delete cascade,
  id_produto uuid references public.produtos (id) on delete set null,
  nome_item text not null,
  id_lista uuid references public.listas (id) on delete set null,
  quantidade numeric(10, 3) not null,
  unidade text not null,
  preco_unitario numeric(10, 2),
  data_compra timestamptz not null default now()
);

create index historico_compras_id_usuario on public.historico_compras (id_usuario);
create index historico_compras_id_produto on public.historico_compras (id_produto);

-- Quando a lista e concluida, cada item comprado vira uma linha de historico
-- para o dono. SECURITY DEFINER para escrever no historico independentemente
-- do RLS. Dispara so na transicao ativa/arquivada -> concluida, e nunca de
-- concluida para concluida (evita duplicar em updates repetidos).
create or replace function public.arquivar_compra_no_historico()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status = 'concluida' and old.status is distinct from 'concluida' then
    insert into public.historico_compras
      (id_usuario, id_produto, nome_item, id_lista, quantidade, unidade, preco_unitario, data_compra)
    select
      new.id_dono,
      i.id_produto,
      coalesce(p.nome, i.nome_livre, 'item'),
      new.id,
      i.quantidade,
      i.unidade,
      i.preco_unitario,
      now()
    from public.itens_lista i
    left join public.produtos p on p.id = i.id_produto
    where i.id_lista = new.id
      and i.comprado = true;
  end if;
  return new;
end;
$$;

create trigger ao_concluir_lista_arquivar_historico
  after update on public.listas
  for each row execute function public.arquivar_compra_no_historico();
