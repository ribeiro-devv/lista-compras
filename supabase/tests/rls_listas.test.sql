-- ============================================================================
-- Testes de RLS — listas, membros, itens, historico
--
-- Prova, e nao supoe, que: quem nao e membro nao ve a lista; leitor nao edita;
-- editor edita; so o dono apaga e gerencia membros; o subtotal vem do banco;
-- e concluir a lista alimenta o historico do dono.
--
-- Rodar:  npx supabase test db   (Docker Desktop ligado)
-- ============================================================================

begin;
create extension if not exists pgtap with schema extensions;

select plan(21);

-- Tres pessoas: Ana (dona), Bruno (leitor), Carla (editora).
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@teste.local',   '', now(), '{"nome_exibicao":"Ana"}',   now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bruno@teste.local', '', now(), '{"nome_exibicao":"Bruno"}', now(), now()),
  ('33333333-3333-3333-3333-333333333333', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'carla@teste.local', '', now(), '{"nome_exibicao":"Carla"}', now(), now());

-- Helper para trocar de usuario logado no meio do teste.
create or replace function _logar(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end;
$$;

-- ----------------------------------------------------------------------------
-- Ana cria a lista. O gatilho deve registra-la como membro 'dono'.
-- ----------------------------------------------------------------------------
select _logar('11111111-1111-1111-1111-111111111111');

insert into public.listas (id, nome, id_dono)
values ('a0000000-0000-0000-0000-000000000001', 'Compras da casa', '11111111-1111-1111-1111-111111111111');

select is(
  (select papel from public.membros_lista
   where id_lista = 'a0000000-0000-0000-0000-000000000001'
     and id_usuario = '11111111-1111-1111-1111-111111111111'),
  'dono',
  'gatilho registra o criador como membro dono'
);

-- Ana adiciona um item do catalogo com preco. O subtotal deve ser calculado.
insert into public.itens_lista (id, id_lista, nome_livre, quantidade, unidade, preco_unitario, id_adicionado_por)
values ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
        'Arroz', 5, 'kg', 6.50, '11111111-1111-1111-1111-111111111111');

select is(
  (select subtotal from public.itens_lista where id = 'c0000000-0000-0000-0000-000000000001'),
  32.50::numeric,
  'subtotal e calculado pelo banco (5 x 6.50 = 32.50)'
);

-- ----------------------------------------------------------------------------
-- Bruno, sem ser membro, nao ve nada da lista da Ana.
-- ----------------------------------------------------------------------------
select _logar('22222222-2222-2222-2222-222222222222');

select is(
  (select count(*)::int from public.listas where id = 'a0000000-0000-0000-0000-000000000001'),
  0,
  'nao-membro NAO le a lista'
);

select is(
  (select count(*)::int from public.itens_lista where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  0,
  'nao-membro NAO le os itens da lista'
);

-- Bruno nao consegue inserir item numa lista que nao e dele.
select throws_ok(
  $$insert into public.itens_lista (id_lista, nome_livre, quantidade, unidade)
    values ('a0000000-0000-0000-0000-000000000001', 'Intruso', 1, 'un')$$,
  '42501', null,
  'nao-membro NAO insere item na lista alheia'
);

-- Bruno nao pode se auto-adicionar como membro.
select throws_ok(
  $$insert into public.membros_lista (id_lista, id_usuario, papel)
    values ('a0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'editor')$$,
  '42501', null,
  'nao-membro NAO se adiciona sozinho a lista'
);

-- ----------------------------------------------------------------------------
-- Ana adiciona Bruno como leitor e Carla como editora.
-- ----------------------------------------------------------------------------
select _logar('11111111-1111-1111-1111-111111111111');

insert into public.membros_lista (id_lista, id_usuario, papel) values
  ('a0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'leitor'),
  ('a0000000-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', 'editor');

select is(
  (select count(*)::int from public.membros_lista where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  3,
  'dono adiciona membros (Ana, Bruno, Carla)'
);

-- ----------------------------------------------------------------------------
-- Bruno (leitor): le, mas nao edita.
-- ----------------------------------------------------------------------------
select _logar('22222222-2222-2222-2222-222222222222');

select is(
  (select count(*)::int from public.itens_lista where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  1,
  'leitor LE os itens da lista'
);

-- Update sem erro mas sem efeito: o USING filtra a linha para fora do alcance.
update public.itens_lista set comprado = true
where id = 'c0000000-0000-0000-0000-000000000001';

select is(
  (select comprado from public.itens_lista where id = 'c0000000-0000-0000-0000-000000000001'),
  false,
  'leitor NAO marca item como comprado'
);

select throws_ok(
  $$insert into public.itens_lista (id_lista, nome_livre, quantidade, unidade)
    values ('a0000000-0000-0000-0000-000000000001', 'Item do leitor', 1, 'un')$$,
  '42501', null,
  'leitor NAO adiciona item'
);

-- Bruno nao pode apagar a lista.
delete from public.listas where id = 'a0000000-0000-0000-0000-000000000001';
select _logar('11111111-1111-1111-1111-111111111111');
select is(
  (select count(*)::int from public.listas where id = 'a0000000-0000-0000-0000-000000000001'),
  1,
  'leitor NAO apaga a lista'
);

-- ----------------------------------------------------------------------------
-- Carla (editora): adiciona e marca itens.
-- ----------------------------------------------------------------------------
select _logar('33333333-3333-3333-3333-333333333333');

insert into public.itens_lista (id, id_lista, nome_livre, quantidade, unidade, preco_unitario, id_adicionado_por)
values ('c0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001',
        'Feijao', 2, 'kg', 8.00, '33333333-3333-3333-3333-333333333333');

select is(
  (select count(*)::int from public.itens_lista where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  2,
  'editor adiciona item'
);

update public.itens_lista set comprado = true where id_lista = 'a0000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.itens_lista
   where id_lista = 'a0000000-0000-0000-0000-000000000001' and comprado = true),
  2,
  'editor marca itens como comprados'
);

-- Carla (editora) nao gerencia membros.
select throws_ok(
  $$insert into public.membros_lista (id_lista, id_usuario, papel)
    values ('a0000000-0000-0000-0000-000000000001', '22222222-2222-2222-2222-222222222222', 'dono')$$,
  '42501', null,
  'editor NAO gerencia membros'
);

-- Carla nao pode apagar a lista (so o dono).
delete from public.listas where id = 'a0000000-0000-0000-0000-000000000001';
select _logar('11111111-1111-1111-1111-111111111111');
select is(
  (select count(*)::int from public.listas where id = 'a0000000-0000-0000-0000-000000000001'),
  1,
  'editor NAO apaga a lista'
);

-- ----------------------------------------------------------------------------
-- Concluir a lista alimenta o historico do dono com os itens comprados.
-- ----------------------------------------------------------------------------
update public.listas set status = 'concluida' where id = 'a0000000-0000-0000-0000-000000000001';

-- historico e SECURITY DEFINER; conferimos como service_role para ver tudo.
reset role;
select is(
  (select count(*)::int from public.historico_compras where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  2,
  'concluir a lista arquiva os 2 itens comprados no historico'
);

select is(
  (select id_usuario from public.historico_compras
   where id_lista = 'a0000000-0000-0000-0000-000000000001' limit 1),
  '11111111-1111-1111-1111-111111111111'::uuid,
  'o historico pertence ao dono da lista'
);

-- Concluir de novo nao deve duplicar (idempotencia da transicao de status).
update public.listas set status = 'concluida' where id = 'a0000000-0000-0000-0000-000000000001';
select is(
  (select count(*)::int from public.historico_compras where id_lista = 'a0000000-0000-0000-0000-000000000001'),
  2,
  'reconcluir NAO duplica o historico'
);

-- ----------------------------------------------------------------------------
-- Bruno (leitor) so ve o proprio historico, nunca o da Ana.
-- ----------------------------------------------------------------------------
select _logar('22222222-2222-2222-2222-222222222222');
select is(
  (select count(*)::int from public.historico_compras),
  0,
  'membro leitor NAO ve o historico do dono'
);

-- ----------------------------------------------------------------------------
-- O ultimo dono nao pode sair da lista (nao deixa orfa).
-- ----------------------------------------------------------------------------
select _logar('11111111-1111-1111-1111-111111111111');
select throws_ok(
  $$delete from public.membros_lista
    where id_lista = 'a0000000-0000-0000-0000-000000000001'
      and id_usuario = '11111111-1111-1111-1111-111111111111'$$,
  '23514', null,
  'o unico dono NAO consegue sair da lista'
);

-- Bruno pode sair sozinho (remover a si mesmo).
select _logar('22222222-2222-2222-2222-222222222222');
delete from public.membros_lista
where id_lista = 'a0000000-0000-0000-0000-000000000001'
  and id_usuario = '22222222-2222-2222-2222-222222222222';
select _logar('11111111-1111-1111-1111-111111111111');
select is(
  (select count(*)::int from public.membros_lista
   where id_lista = 'a0000000-0000-0000-0000-000000000001'
     and id_usuario = '22222222-2222-2222-2222-222222222222'),
  0,
  'um membro consegue sair da lista sozinho'
);

select * from finish();
rollback;
