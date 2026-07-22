-- ============================================================================
-- 0005 — RLS de listas, membros, itens e historico
--
-- Toda a autorizacao de lista passa pela funcao eh_membro_da_lista, que le
-- membros_lista fora do RLS (SECURITY DEFINER) e por isso nao gera recursao.
--
-- Papeis: leitor le, editor mexe nos itens, dono manda na lista e nos membros.
-- ============================================================================

alter table public.listas             enable row level security;
alter table public.membros_lista      enable row level security;
alter table public.itens_lista        enable row level security;
alter table public.historico_compras  enable row level security;

revoke all on public.listas            from anon;
revoke all on public.membros_lista     from anon;
revoke all on public.itens_lista       from anon;
revoke all on public.historico_compras from anon;

grant select, insert, update, delete on public.listas            to authenticated;
grant select, insert, update, delete on public.membros_lista     to authenticated;
grant select, insert, update, delete on public.itens_lista       to authenticated;
grant select, insert, delete         on public.historico_compras to authenticated;

-- ----------------------------------------------------------------------------
-- listas
-- ----------------------------------------------------------------------------
-- O dono le a propria lista direto por id_dono, alem do caminho por membro.
-- Isto nao e so conveniencia: no INSERT com RETURNING, o RLS de SELECT e
-- avaliado ANTES do gatilho registrar_dono_como_membro rodar, entao sem este
-- atalho a criacao da lista falharia ao tentar devolver a linha recem-criada.
create policy listas_ler_se_membro
  on public.listas for select
  to authenticated
  using (id_dono = (select auth.uid()) or public.eh_membro_da_lista(id, 'leitor'));

-- Criar: so em nome proprio. O gatilho registrar_dono_como_membro cuida da
-- linha em membros_lista logo depois.
create policy listas_criar_propria
  on public.listas for insert
  to authenticated
  with check (id_dono = (select auth.uid()));

-- Editar a lista (nome, cor, data, orcamento, status): editor ou dono.
create policy listas_editar_se_editor
  on public.listas for update
  to authenticated
  using (public.eh_membro_da_lista(id, 'editor'))
  -- Sem este with check, um editor poderia transferir a lista para outra
  -- pessoa reescrevendo id_dono. Trava o dono no valor atual.
  with check (public.eh_membro_da_lista(id, 'editor') and id_dono = (select auth.uid())
              or public.eh_membro_da_lista(id, 'dono'));

-- Apagar a lista inteira: so o dono.
create policy listas_apagar_se_dono
  on public.listas for delete
  to authenticated
  using (id_dono = (select auth.uid()));

-- ----------------------------------------------------------------------------
-- membros_lista
-- ----------------------------------------------------------------------------
-- Um membro ve os demais membros da mesma lista (para saber com quem divide).
create policy membros_ler_se_membro
  on public.membros_lista for select
  to authenticated
  using (public.eh_membro_da_lista(id_lista, 'leitor'));

-- Incluir membros: so o dono. Excecao no INSERT — quando a pessoa cria a
-- lista, o gatilho (SECURITY DEFINER) insere o proprio dono contornando isto.
create policy membros_incluir_se_dono
  on public.membros_lista for insert
  to authenticated
  with check (public.eh_membro_da_lista(id_lista, 'dono'));

-- Trocar papel de um membro: so o dono.
create policy membros_atualizar_se_dono
  on public.membros_lista for update
  to authenticated
  using (public.eh_membro_da_lista(id_lista, 'dono'))
  with check (public.eh_membro_da_lista(id_lista, 'dono'));

-- Remover membro: o dono remove qualquer um; a pessoa pode remover a si mesma
-- (sair da lista). O dono nao consegue se remover enquanto for o unico dono —
-- garantido pelo gatilho abaixo, nao pela politica.
create policy membros_remover_dono_ou_a_si_mesmo
  on public.membros_lista for delete
  to authenticated
  using (
    public.eh_membro_da_lista(id_lista, 'dono')
    or id_usuario = (select auth.uid())
  );

-- Impede a lista de ficar orfa: o ultimo dono nao pode sair.
create or replace function public.impedir_remocao_do_ultimo_dono()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.papel = 'dono' then
    if (select count(*) from public.membros_lista
        where id_lista = old.id_lista and papel = 'dono') <= 1 then
      raise exception 'Nao e possivel remover o unico dono da lista.'
        using errcode = 'check_violation';
    end if;
  end if;
  return old;
end;
$$;

create trigger membros_lista_proteger_ultimo_dono
  before delete on public.membros_lista
  for each row execute function public.impedir_remocao_do_ultimo_dono();

-- ----------------------------------------------------------------------------
-- itens_lista — leitura para membros, escrita para editor/dono
-- ----------------------------------------------------------------------------
create policy itens_ler_se_membro
  on public.itens_lista for select
  to authenticated
  using (public.eh_membro_da_lista(id_lista, 'leitor'));

create policy itens_incluir_se_editor
  on public.itens_lista for insert
  to authenticated
  with check (public.eh_membro_da_lista(id_lista, 'editor'));

create policy itens_atualizar_se_editor
  on public.itens_lista for update
  to authenticated
  using (public.eh_membro_da_lista(id_lista, 'editor'))
  with check (public.eh_membro_da_lista(id_lista, 'editor'));

create policy itens_apagar_se_editor
  on public.itens_lista for delete
  to authenticated
  using (public.eh_membro_da_lista(id_lista, 'editor'));

-- ----------------------------------------------------------------------------
-- historico_compras — estritamente privado ao dono do historico
-- ----------------------------------------------------------------------------
create policy historico_ler_o_proprio
  on public.historico_compras for select
  to authenticated
  using (id_usuario = (select auth.uid()));

-- O gatilho arquivar_compra_no_historico (SECURITY DEFINER) e quem grava o
-- historico ao concluir a lista. Esta politica cobre so escrita manual
-- eventual, sempre em nome proprio.
create policy historico_inserir_o_proprio
  on public.historico_compras for insert
  to authenticated
  with check (id_usuario = (select auth.uid()));

create policy historico_apagar_o_proprio
  on public.historico_compras for delete
  to authenticated
  using (id_usuario = (select auth.uid()));
