-- ============================================================================
-- 0001 — Perfis, categorias e produtos (catalogo)
--
-- Fundacao do app: quem e a pessoa, como o mercado e organizado, e o que
-- existe para comprar. As tabelas de listas vem na migracao seguinte.
--
-- Convencoes: tudo em portugues, snake_case, uuid como chave, timestamptz.
-- O RLS desta migracao esta em 0003_rls.sql — aqui so a estrutura.
-- ============================================================================

create extension if not exists "pg_trgm";  -- busca de produto tolerante a erro de digitacao
create extension if not exists "citext";   -- e-mail sem diferenciar maiuscula/minuscula

-- ----------------------------------------------------------------------------
-- Gatilho generico de atualizado_em
-- ----------------------------------------------------------------------------
create or replace function public.tocar_atualizado_em()
returns trigger
language plpgsql
-- search_path fixo: sem isso, uma funcao SECURITY DEFINER (ou chamada em
-- contexto privilegiado) pode ser sequestrada por objetos plantados em outro
-- schema. Regra do projeto: TODA funcao define search_path.
set search_path = public, pg_temp
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- perfis — extensao de auth.users
--
-- auth.users nunca e exposto ao cliente. Tudo que a interface precisa saber
-- sobre uma pessoa mora aqui, e so o que e realmente necessario:
-- sem CPF, sem telefone, sem endereco, sem data de nascimento (LGPD: minimizacao).
-- ----------------------------------------------------------------------------
create table public.perfis (
  id uuid primary key references auth.users (id) on delete cascade,
  nome_exibicao text not null check (length(trim(nome_exibicao)) between 1 and 80),
  url_avatar text check (url_avatar is null or length(url_avatar) <= 500),
  cor_primaria text not null default '#2dd36f'
    check (cor_primaria ~ '^#[0-9a-fA-F]{6}$'),
  tema text not null default 'sistema'
    check (tema in ('claro', 'escuro', 'sistema')),
  aceitou_termos_em timestamptz,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

comment on table public.perfis is
  'Dados de exibicao do usuario. Espelha auth.users sem expor a tabela de autenticacao.';

create trigger perfis_atualizado_em
  before update on public.perfis
  for each row execute function public.tocar_atualizado_em();

-- Cria o perfil no mesmo instante do cadastro. SECURITY DEFINER porque o
-- gatilho roda no contexto do Auth, que nao tem permissao em public.perfis.
create or replace function public.criar_perfil_para_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.perfis (id, nome_exibicao, aceitou_termos_em)
  values (
    new.id,
    -- Nome vindo do cadastro; se ausente, usa a parte do e-mail antes do @.
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nome_exibicao'), ''),
      split_part(new.email, '@', 1)
    ),
    -- Carimba o consentimento no instante do cadastro quando o app sinaliza o
    -- aceite. Prova de "quando consentiu" para a LGPD. Cadastros sem a flag
    -- (ex.: criados direto no painel) ficam com nulo — sem consentimento fingido.
    case
      when (new.raw_user_meta_data ->> 'aceitou_termos') = 'true' then now()
      else null
    end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger ao_criar_usuario_criar_perfil
  after insert on auth.users
  for each row execute function public.criar_perfil_para_novo_usuario();

-- ----------------------------------------------------------------------------
-- categorias
--
-- `ordem` nao e decoracao: e a sequencia fisica do mercado (hortifruti na
-- entrada, congelados no fim). A lista se ordena por ela para a pessoa
-- percorrer o corredor uma vez so.
--
-- id_usuario nulo = categoria global do catalogo, visivel para todos.
-- ----------------------------------------------------------------------------
create table public.categorias (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 60),
  icone text not null default 'pricetag-outline' check (length(icone) <= 60),
  cor text not null default '#92949c' check (cor ~ '^#[0-9a-fA-F]{6}$'),
  ordem smallint not null default 100,
  id_usuario uuid references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);

comment on column public.categorias.id_usuario is
  'Nulo = categoria global do catalogo. Preenchido = categoria criada pela propria pessoa.';
comment on column public.categorias.ordem is
  'Sequencia dos setores do mercado. Menor vem primeiro.';

-- Duas categorias com o mesmo nome para a mesma pessoa nao fazem sentido.
-- Indices parciais porque UNIQUE comum trata cada NULL como distinto e
-- deixaria passar categorias globais duplicadas.
create unique index categorias_nome_por_usuario
  on public.categorias (id_usuario, lower(nome))
  where id_usuario is not null;

create unique index categorias_nome_global
  on public.categorias (lower(nome))
  where id_usuario is null;

create index categorias_id_usuario on public.categorias (id_usuario);

-- ----------------------------------------------------------------------------
-- produtos — o catalogo
--
-- id_usuario nulo = produto global (seed abaixo). A pessoa tambem cria os
-- proprios, que so ela enxerga.
-- ----------------------------------------------------------------------------
create table public.produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (length(trim(nome)) between 1 and 80),
  id_categoria uuid not null references public.categorias (id) on delete restrict,
  unidade_padrao text not null default 'un'
    check (unidade_padrao in ('un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz')),
  id_usuario uuid references auth.users (id) on delete cascade,
  codigo_barras text check (codigo_barras is null or codigo_barras ~ '^[0-9]{8,14}$'),
  criado_em timestamptz not null default now()
);

comment on column public.produtos.id_usuario is
  'Nulo = produto global do catalogo. Preenchido = produto criado pela propria pessoa.';

create unique index produtos_nome_por_usuario
  on public.produtos (id_usuario, lower(nome))
  where id_usuario is not null;

create unique index produtos_nome_global
  on public.produtos (lower(nome))
  where id_usuario is null;

create index produtos_id_categoria on public.produtos (id_categoria);
create index produtos_id_usuario on public.produtos (id_usuario);

-- Autocomplete que perdoa "açucar", "assucar" e "acucar".
create index produtos_nome_trgm on public.produtos using gin (nome gin_trgm_ops);
