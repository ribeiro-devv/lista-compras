-- ============================================================================
-- 0003 — RLS de perfis, categorias e produtos
--
-- Modelo mental: o cliente Angular fala com o Postgres usando a anon key, que
-- e publica e esta no bundle. Portanto TODA a seguranca do app e o que esta
-- escrito neste arquivo. Se uma politica aqui estiver larga demais, qualquer
-- pessoa com o DevTools aberto le o dado.
--
-- Regras do projeto:
--   1. RLS ligado em toda tabela. Sem politica = ninguem acessa (deny by default).
--   2. Politicas sempre `to authenticated`. O papel `anon` nao le nada.
--   3. Uma politica por operacao — evita `for all` escondendo um caso.
-- ============================================================================

alter table public.perfis     enable row level security;
alter table public.categorias enable row level security;
alter table public.produtos   enable row level security;

-- Ninguem deslogado toca em nada. O app inteiro fica atras do login.
revoke all on public.perfis     from anon;
revoke all on public.categorias from anon;
revoke all on public.produtos   from anon;

-- GRANT de tabela + RLS sao duas camadas separadas e AMBAS obrigatorias:
-- o RLS decide QUAIS linhas, o GRANT decide se o papel pode tocar na tabela.
-- Sem estes grants, `authenticated` leva "permission denied" antes mesmo do
-- RLS ser avaliado. Concedemos so o verbo que cada tabela realmente usa —
-- perfis nao tem politica de insert/delete, entao nao ganha esses verbos.
grant select, update                 on public.perfis     to authenticated;
grant select, insert, update, delete on public.categorias to authenticated;
grant select, insert, update, delete on public.produtos   to authenticated;

-- ----------------------------------------------------------------------------
-- perfis
--
-- Por enquanto cada pessoa so enxerga o proprio perfil. Quando entrar o
-- compartilhamento (Fase 3), a politica de select cresce para incluir os
-- perfis de quem divide uma lista com voce — e nada alem disso.
-- ----------------------------------------------------------------------------
create policy perfis_ler_o_proprio
  on public.perfis for select
  to authenticated
  using (id = (select auth.uid()));

create policy perfis_atualizar_o_proprio
  on public.perfis for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Sem politica de insert: quem cria o perfil e o gatilho
-- criar_perfil_para_novo_usuario, no cadastro. Sem politica de delete: a
-- exclusao de conta passa pela RPC excluir_minha_conta (LGPD), que apaga a
-- linha de auth.users e deixa o cascade fazer o resto.

-- ----------------------------------------------------------------------------
-- categorias
--
-- Globais (id_usuario nulo) sao lidas por todos e escritas por ninguem:
-- as politicas de escrita exigem id_usuario = auth.uid(), e nulo nunca casa.
-- Alterar o catalogo global e trabalho de migracao, nao do cliente.
-- ----------------------------------------------------------------------------
create policy categorias_ler_globais_e_proprias
  on public.categorias for select
  to authenticated
  using (id_usuario is null or id_usuario = (select auth.uid()));

create policy categorias_criar_propria
  on public.categorias for insert
  to authenticated
  with check (id_usuario = (select auth.uid()));

create policy categorias_atualizar_propria
  on public.categorias for update
  to authenticated
  using (id_usuario = (select auth.uid()))
  -- Sem este with check, a pessoa poderia "doar" a propria categoria para
  -- outro usuario trocando o id_usuario no update.
  with check (id_usuario = (select auth.uid()));

create policy categorias_remover_propria
  on public.categorias for delete
  to authenticated
  using (id_usuario = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- produtos — mesma logica das categorias
-- ----------------------------------------------------------------------------
create policy produtos_ler_globais_e_proprios
  on public.produtos for select
  to authenticated
  using (id_usuario is null or id_usuario = (select auth.uid()));

create policy produtos_criar_proprio
  on public.produtos for insert
  to authenticated
  with check (
    id_usuario = (select auth.uid())
    -- Um produto so pode apontar para categoria global ou para uma categoria
    -- da propria pessoa. Sem isso, daria para inferir a existencia de
    -- categorias alheias por tentativa e erro de chave estrangeira.
    and exists (
      select 1 from public.categorias c
      where c.id = id_categoria
        and (c.id_usuario is null or c.id_usuario = (select auth.uid()))
    )
  );

create policy produtos_atualizar_proprio
  on public.produtos for update
  to authenticated
  using (id_usuario = (select auth.uid()))
  with check (
    id_usuario = (select auth.uid())
    and exists (
      select 1 from public.categorias c
      where c.id = id_categoria
        and (c.id_usuario is null or c.id_usuario = (select auth.uid()))
    )
  );

create policy produtos_remover_proprio
  on public.produtos for delete
  to authenticated
  using (id_usuario = (select auth.uid()));
