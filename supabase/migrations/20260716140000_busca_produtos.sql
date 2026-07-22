-- ============================================================================
-- 0006 — Busca de produtos tolerante a erro de digitacao
--
-- `ilike %termo%` so acha trecho exato: digitar "assucar" nunca encontraria
-- "Acucar". Para um app usado por gente com pressa e sem preocupacao com
-- grafia, isso e busca quebrada.
--
-- Esta funcao usa similaridade de trigramas (pg_trgm): ela mede o quanto duas
-- palavras compartilham sequencias de 3 letras, entao "assucar", "acucar" e
-- "açucar" caem todas perto de "Acucar". Combinamos com prefixo/trecho para
-- que o comeco da palavra ("arro" -> "Arroz") continue vindo primeiro.
--
-- SECURITY INVOKER (padrao): roda como quem chamou, entao o RLS de `produtos`
-- continua valendo — cada pessoa ve globais + os proprios, nada alem.
-- ============================================================================

create or replace function public.buscar_produtos(termo text, limite integer default 12)
returns setof public.produtos
language sql
stable
set search_path = public, pg_temp
as $$
  select p.*
  from public.produtos p
  where length(btrim(termo)) >= 2
    and (
      p.nome ilike '%' || btrim(termo) || '%'          -- trecho exato
      or public.similarity(p.nome, btrim(termo)) > 0.2  -- ou parecido o bastante
    )
  order by
    -- Prefixo primeiro (comeca com o que a pessoa digitou),
    (p.nome ilike btrim(termo) || '%') desc,
    -- depois por semelhanca,
    public.similarity(p.nome, btrim(termo)) desc,
    -- e por fim alfabetico para estabilidade.
    p.nome asc
  limit greatest(1, least(limite, 30));
$$;

-- Precisa ser chamavel pelo cliente logado. anon nao — app fica atras do login.
revoke all on function public.buscar_produtos(text, integer) from anon;
grant execute on function public.buscar_produtos(text, integer) to authenticated;
