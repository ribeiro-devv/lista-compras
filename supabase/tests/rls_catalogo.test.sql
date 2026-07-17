-- ============================================================================
-- Testes de RLS — perfis, categorias e produtos
--
-- Estes testes existem para provar, e nao supor, que o vizinho nao le o seu
-- dado. Toda a seguranca do app esta no RLS (a anon key e publica), entao
-- uma politica larga que passe despercebida e um vazamento em producao.
--
-- Rodar com:  npx supabase test db     (exige Docker Desktop ligado)
-- ============================================================================

begin;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- ----------------------------------------------------------------------------
-- Dois usuarios de teste. Inserimos direto em auth.users: o gatilho
-- criar_perfil_para_novo_usuario cria o perfil de cada um.
-- ----------------------------------------------------------------------------
insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'ana@teste.local',  '', now(), '{"nome_exibicao":"Ana"}',  now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'bruno@teste.local', '', now(), '{"nome_exibicao":"Bruno"}', now(), now());

select is(
  (select count(*)::int from public.perfis where id in (
    '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222')),
  2,
  'o gatilho cria um perfil para cada usuario novo'
);

select is(
  (select nome_exibicao from public.perfis where id = '11111111-1111-1111-1111-111111111111'),
  'Ana',
  'o perfil usa o nome_exibicao enviado no cadastro'
);

-- Categoria e produto proprios da Ana, criados antes de trocar de papel.
insert into public.categorias (id, nome, id_usuario)
values ('aaaaaaaa-0000-0000-0000-000000000001', 'Feira da Ana', '11111111-1111-1111-1111-111111111111');

insert into public.produtos (id, nome, id_categoria, id_usuario)
values ('bbbbbbbb-0000-0000-0000-000000000001', 'Cafe especial da Ana',
        'aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111');

-- ----------------------------------------------------------------------------
-- Anonimo: o app inteiro fica atras do login.
-- ----------------------------------------------------------------------------
set local role anon;

select throws_ok(
  'select * from public.produtos',
  '42501',
  null,
  'anonimo nao le produtos'
);

select throws_ok(
  'select * from public.perfis',
  '42501',
  null,
  'anonimo nao le perfis'
);

-- ----------------------------------------------------------------------------
-- Bruno logado: nao pode ver nada da Ana.
-- ----------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is(
  (select count(*)::int from public.perfis),
  1,
  'Bruno enxerga apenas o proprio perfil'
);

select is(
  (select count(*)::int from public.perfis where id = '11111111-1111-1111-1111-111111111111'),
  0,
  'Bruno NAO le o perfil da Ana'
);

select is(
  (select count(*)::int from public.categorias where id_usuario = '11111111-1111-1111-1111-111111111111'),
  0,
  'Bruno NAO le categorias da Ana'
);

select is(
  (select count(*)::int from public.produtos where id_usuario = '11111111-1111-1111-1111-111111111111'),
  0,
  'Bruno NAO le produtos da Ana'
);

select ok(
  (select count(*) from public.categorias where id_usuario is null) > 0,
  'Bruno le o catalogo global de categorias'
);

select ok(
  (select count(*) from public.produtos where id_usuario is null) > 0,
  'Bruno le o catalogo global de produtos'
);

-- Update sem erro, mas sem efeito: o RLS filtra as linhas do USING,
-- entao a atualizacao simplesmente nao alcanca nenhuma linha da Ana.
update public.perfis set nome_exibicao = 'Invadido'
where id = '11111111-1111-1111-1111-111111111111';

select is(
  (select count(*)::int from public.perfis where nome_exibicao = 'Invadido'),
  0,
  'Bruno NAO consegue renomear o perfil da Ana'
);

update public.produtos set nome = 'Sequestrado'
where id = 'bbbbbbbb-0000-0000-0000-000000000001';

select is(
  (select count(*)::int from public.produtos where nome = 'Sequestrado'),
  0,
  'Bruno NAO consegue editar produto da Ana'
);

delete from public.categorias where id = 'aaaaaaaa-0000-0000-0000-000000000001';

reset role;
select is(
  (select count(*)::int from public.categorias where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  1,
  'Bruno NAO consegue apagar categoria da Ana'
);

-- Bruno nao pode criar dado em nome de outra pessoa (with check do insert).
set local role authenticated;
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select throws_ok(
  $$insert into public.categorias (nome, id_usuario)
    values ('Plantada', '11111111-1111-1111-1111-111111111111')$$,
  '42501',
  null,
  'Bruno NAO cria categoria em nome da Ana'
);

-- Ninguem escreve no catalogo global: as politicas exigem
-- id_usuario = auth.uid(), e nulo nunca casa com isso.
select throws_ok(
  $$insert into public.categorias (nome, id_usuario) values ('Global falsa', null)$$,
  '42501',
  null,
  'usuario comum NAO cria categoria global'
);

-- ----------------------------------------------------------------------------
-- Ana logada: enxerga o proprio dado.
-- ----------------------------------------------------------------------------
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select is(
  (select count(*)::int from public.categorias where id = 'aaaaaaaa-0000-0000-0000-000000000001'),
  1,
  'Ana le a propria categoria'
);

select is(
  (select nome_exibicao from public.perfis where id = '11111111-1111-1111-1111-111111111111'),
  'Ana',
  'o perfil da Ana continua intacto depois das tentativas do Bruno'
);

select * from finish();
rollback;
