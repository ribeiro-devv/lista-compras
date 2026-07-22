-- ============================================================================
-- 0007 — Resumo das listas para a tela inicial
--
-- Os cards da home precisam de contagem de itens e total, mas carregar TODOS os
-- itens de TODAS as listas so para somar seria desperdicio. Esta view agrega no
-- banco: uma linha por lista, com contagem, total e total ja no carrinho.
--
-- security_invoker = true: a view roda com as permissoes de quem consulta, entao
-- o RLS de `listas` e `itens_lista` continua valendo. Sem isso, a view veria
-- tudo (bypass de RLS) — exatamente o que nao queremos.
-- ============================================================================

create or replace view public.resumo_listas
with (security_invoker = true) as
select
  l.id,
  l.nome,
  l.id_dono,
  l.cor,
  l.icone,
  l.data_prevista_compra,
  l.status,
  l.orcamento,
  l.criado_em,
  l.atualizado_em,
  coalesce(count(i.id), 0) as qtd_itens,
  coalesce(sum(i.subtotal), 0) as total,
  coalesce(sum(i.subtotal) filter (where i.comprado), 0) as total_comprado,
  coalesce(count(i.id) filter (where i.comprado), 0) as qtd_comprados
from public.listas l
left join public.itens_lista i on i.id_lista = l.id
group by l.id;

comment on view public.resumo_listas is
  'Uma linha por lista com contagem e totais agregados, para os cards da home. Respeita o RLS (security_invoker).';

grant select on public.resumo_listas to authenticated;
