-- ============================================================================
-- 0002 — Seed do catalogo global
--
-- Um app de lista que abre vazio e um app que ninguem usa: a pessoa digita
-- "arroz" e nao acontece nada. Este seed garante que o autocomplete funciona
-- desde o primeiro segundo, com nomes de mercado brasileiro.
--
-- Tudo aqui tem id_usuario nulo (= global, visivel para todos, editavel por
-- ninguem). Idempotente: `on conflict do nothing` deixa rodar de novo sem erro.
-- A ordem das categorias segue o trajeto fisico do mercado.
-- ============================================================================

insert into public.categorias (nome, icone, cor, ordem, id_usuario) values
  ('Hortifruti',           'leaf-outline',      '#2dd36f', 10,  null),
  ('Padaria',              'pizza-outline',     '#e8a33d', 20,  null),
  ('Acougue e Peixaria',   'nutrition-outline', '#eb445a', 30,  null),
  ('Frios e Laticinios',   'egg-outline',       '#ffc409', 40,  null),
  ('Mercearia',            'basket-outline',    '#a67c52', 50,  null),
  ('Matinais e Doces',     'cafe-outline',      '#c76b98', 60,  null),
  ('Bebidas',              'beer-outline',      '#3dc2ff', 70,  null),
  ('Congelados',           'snow-outline',      '#7abaff', 80,  null),
  ('Limpeza',              'sparkles-outline',  '#5260ff', 90,  null),
  ('Higiene e Beleza',     'water-outline',     '#9d7bd8', 100, null),
  ('Casa e Utilidades',    'home-outline',      '#92949c', 110, null),
  ('Pet',                  'paw-outline',       '#f4a261', 120, null)
on conflict do nothing;

-- Produtos referenciam a categoria pelo nome para o seed ficar legivel.
insert into public.produtos (nome, id_categoria, unidade_padrao, id_usuario)
select p.nome, c.id, p.unidade, null
from (values
  -- Hortifruti
  ('Banana',              'Hortifruti', 'kg'),
  ('Maca',                'Hortifruti', 'kg'),
  ('Laranja',             'Hortifruti', 'kg'),
  ('Mamao',               'Hortifruti', 'un'),
  ('Melancia',            'Hortifruti', 'un'),
  ('Uva',                 'Hortifruti', 'kg'),
  ('Manga',               'Hortifruti', 'kg'),
  ('Abacaxi',             'Hortifruti', 'un'),
  ('Limao',               'Hortifruti', 'kg'),
  ('Morango',             'Hortifruti', 'pct'),
  ('Tomate',              'Hortifruti', 'kg'),
  ('Cebola',              'Hortifruti', 'kg'),
  ('Alho',                'Hortifruti', 'kg'),
  ('Batata',              'Hortifruti', 'kg'),
  ('Batata doce',         'Hortifruti', 'kg'),
  ('Cenoura',             'Hortifruti', 'kg'),
  ('Abobrinha',           'Hortifruti', 'kg'),
  ('Chuchu',              'Hortifruti', 'kg'),
  ('Pimentao',            'Hortifruti', 'kg'),
  ('Alface',              'Hortifruti', 'un'),
  ('Couve',               'Hortifruti', 'un'),
  ('Brocolis',            'Hortifruti', 'un'),
  ('Repolho',             'Hortifruti', 'un'),
  ('Cheiro verde',        'Hortifruti', 'un'),
  ('Mandioca',            'Hortifruti', 'kg'),
  ('Beterraba',           'Hortifruti', 'kg'),
  ('Pepino',              'Hortifruti', 'kg'),
  ('Abobora',             'Hortifruti', 'kg'),

  -- Padaria
  ('Pao frances',         'Padaria', 'kg'),
  ('Pao de forma',        'Padaria', 'pct'),
  ('Pao de queijo',       'Padaria', 'kg'),
  ('Bisnaguinha',         'Padaria', 'pct'),
  ('Bolo',                'Padaria', 'un'),
  ('Croissant',           'Padaria', 'un'),
  ('Rosca',               'Padaria', 'un'),
  ('Torrada',             'Padaria', 'pct'),

  -- Acougue e Peixaria
  ('Patinho',             'Acougue e Peixaria', 'kg'),
  ('Alcatra',             'Acougue e Peixaria', 'kg'),
  ('Coxao mole',          'Acougue e Peixaria', 'kg'),
  ('Picanha',             'Acougue e Peixaria', 'kg'),
  ('Carne moida',         'Acougue e Peixaria', 'kg'),
  ('Costela',             'Acougue e Peixaria', 'kg'),
  ('File de frango',      'Acougue e Peixaria', 'kg'),
  ('Coxa e sobrecoxa',    'Acougue e Peixaria', 'kg'),
  ('Frango inteiro',      'Acougue e Peixaria', 'un'),
  ('Asa de frango',       'Acougue e Peixaria', 'kg'),
  ('Linguica toscana',    'Acougue e Peixaria', 'kg'),
  ('Bacon',               'Acougue e Peixaria', 'kg'),
  ('Lombo suino',         'Acougue e Peixaria', 'kg'),
  ('Tilapia',             'Acougue e Peixaria', 'kg'),
  ('Salmao',              'Acougue e Peixaria', 'kg'),
  ('Sardinha',            'Acougue e Peixaria', 'kg'),
  ('Camarao',             'Acougue e Peixaria', 'kg'),

  -- Frios e Laticinios
  ('Leite integral',      'Frios e Laticinios', 'l'),
  ('Leite desnatado',     'Frios e Laticinios', 'l'),
  ('Queijo mussarela',    'Frios e Laticinios', 'kg'),
  ('Queijo prato',        'Frios e Laticinios', 'kg'),
  ('Queijo minas',        'Frios e Laticinios', 'kg'),
  ('Parmesao ralado',     'Frios e Laticinios', 'pct'),
  ('Requeijao',           'Frios e Laticinios', 'un'),
  ('Presunto',            'Frios e Laticinios', 'kg'),
  ('Mortadela',           'Frios e Laticinios', 'kg'),
  ('Salame',              'Frios e Laticinios', 'kg'),
  ('Iogurte',             'Frios e Laticinios', 'un'),
  ('Manteiga',            'Frios e Laticinios', 'un'),
  ('Margarina',           'Frios e Laticinios', 'un'),
  ('Creme de leite',      'Frios e Laticinios', 'un'),
  ('Leite condensado',    'Frios e Laticinios', 'un'),
  ('Ovos',                'Frios e Laticinios', 'dz'),
  ('Nata',                'Frios e Laticinios', 'un'),

  -- Mercearia
  ('Arroz',               'Mercearia', 'kg'),
  ('Arroz integral',      'Mercearia', 'kg'),
  ('Feijao carioca',      'Mercearia', 'kg'),
  ('Feijao preto',        'Mercearia', 'kg'),
  ('Macarrao',            'Mercearia', 'pct'),
  ('Macarrao instantaneo','Mercearia', 'pct'),
  ('Farinha de trigo',    'Mercearia', 'kg'),
  ('Farinha de mandioca', 'Mercearia', 'kg'),
  ('Fuba',                'Mercearia', 'kg'),
  ('Acucar',              'Mercearia', 'kg'),
  ('Sal',                 'Mercearia', 'kg'),
  ('Oleo de soja',        'Mercearia', 'un'),
  ('Azeite',              'Mercearia', 'un'),
  ('Vinagre',             'Mercearia', 'un'),
  ('Molho de tomate',     'Mercearia', 'un'),
  ('Extrato de tomate',   'Mercearia', 'un'),
  ('Milho em conserva',   'Mercearia', 'un'),
  ('Ervilha em conserva', 'Mercearia', 'un'),
  ('Atum em lata',        'Mercearia', 'un'),
  ('Sardinha em lata',    'Mercearia', 'un'),
  ('Lentilha',            'Mercearia', 'pct'),
  ('Grao de bico',        'Mercearia', 'pct'),
  ('Batata palha',        'Mercearia', 'pct'),
  ('Maionese',            'Mercearia', 'un'),
  ('Ketchup',             'Mercearia', 'un'),
  ('Mostarda',            'Mercearia', 'un'),
  ('Tempero pronto',      'Mercearia', 'un'),
  ('Caldo de galinha',    'Mercearia', 'cx'),
  ('Oregano',             'Mercearia', 'pct'),
  ('Pimenta do reino',    'Mercearia', 'pct'),
  ('Fermento em po',      'Mercearia', 'un'),
  ('Amido de milho',      'Mercearia', 'pct'),

  -- Matinais e Doces
  ('Cafe',                'Matinais e Doces', 'pct'),
  ('Cafe soluvel',        'Matinais e Doces', 'un'),
  ('Achocolatado em po',  'Matinais e Doces', 'un'),
  ('Leite em po',         'Matinais e Doces', 'un'),
  ('Cha',                 'Matinais e Doces', 'cx'),
  ('Aveia',               'Matinais e Doces', 'pct'),
  ('Granola',             'Matinais e Doces', 'pct'),
  ('Cereal matinal',      'Matinais e Doces', 'cx'),
  ('Biscoito recheado',   'Matinais e Doces', 'pct'),
  ('Biscoito cream cracker','Matinais e Doces', 'pct'),
  ('Bolacha maisena',     'Matinais e Doces', 'pct'),
  ('Chocolate',           'Matinais e Doces', 'un'),
  ('Geleia',              'Matinais e Doces', 'un'),
  ('Mel',                 'Matinais e Doces', 'un'),
  ('Doce de leite',       'Matinais e Doces', 'un'),
  ('Bala',                'Matinais e Doces', 'pct'),

  -- Bebidas
  ('Agua mineral',        'Bebidas', 'l'),
  ('Agua com gas',        'Bebidas', 'l'),
  ('Refrigerante',        'Bebidas', 'l'),
  ('Suco de caixinha',    'Bebidas', 'l'),
  ('Suco concentrado',    'Bebidas', 'un'),
  ('Cerveja',             'Bebidas', 'un'),
  ('Vinho',               'Bebidas', 'un'),
  ('Energetico',          'Bebidas', 'un'),
  ('Agua de coco',        'Bebidas', 'l'),
  ('Cha gelado',          'Bebidas', 'l'),

  -- Congelados
  ('Pizza congelada',     'Congelados', 'un'),
  ('Lasanha congelada',   'Congelados', 'un'),
  ('Nuggets',             'Congelados', 'pct'),
  ('Hamburguer congelado','Congelados', 'pct'),
  ('Batata frita congelada','Congelados', 'pct'),
  ('Sorvete',             'Congelados', 'un'),
  ('Acai',                'Congelados', 'kg'),
  ('Polpa de fruta',      'Congelados', 'pct'),
  ('Ervilha congelada',   'Congelados', 'pct'),

  -- Limpeza
  ('Detergente',          'Limpeza', 'un'),
  ('Sabao em po',         'Limpeza', 'kg'),
  ('Sabao liquido',       'Limpeza', 'l'),
  ('Amaciante',           'Limpeza', 'l'),
  ('Agua sanitaria',      'Limpeza', 'l'),
  ('Desinfetante',        'Limpeza', 'l'),
  ('Limpador multiuso',   'Limpeza', 'un'),
  ('Limpa vidros',        'Limpeza', 'un'),
  ('Esponja de louca',    'Limpeza', 'pct'),
  ('Pano de chao',        'Limpeza', 'un'),
  ('Saco de lixo',        'Limpeza', 'pct'),
  ('Papel toalha',        'Limpeza', 'pct'),
  ('Alcool',              'Limpeza', 'l'),
  ('Inseticida',          'Limpeza', 'un'),
  ('Sabao em barra',      'Limpeza', 'pct'),

  -- Higiene e Beleza
  ('Papel higienico',     'Higiene e Beleza', 'pct'),
  ('Sabonete',            'Higiene e Beleza', 'un'),
  ('Shampoo',             'Higiene e Beleza', 'un'),
  ('Condicionador',       'Higiene e Beleza', 'un'),
  ('Creme dental',        'Higiene e Beleza', 'un'),
  ('Escova de dente',     'Higiene e Beleza', 'un'),
  ('Fio dental',          'Higiene e Beleza', 'un'),
  ('Desodorante',         'Higiene e Beleza', 'un'),
  ('Absorvente',          'Higiene e Beleza', 'pct'),
  ('Fralda',              'Higiene e Beleza', 'pct'),
  ('Lenco umedecido',     'Higiene e Beleza', 'pct'),
  ('Aparelho de barbear', 'Higiene e Beleza', 'un'),
  ('Hidratante',          'Higiene e Beleza', 'un'),
  ('Protetor solar',      'Higiene e Beleza', 'un'),
  ('Cotonete',            'Higiene e Beleza', 'cx'),

  -- Casa e Utilidades
  ('Papel aluminio',      'Casa e Utilidades', 'un'),
  ('Filme plastico',      'Casa e Utilidades', 'un'),
  ('Guardanapo',          'Casa e Utilidades', 'pct'),
  ('Fosforo',             'Casa e Utilidades', 'cx'),
  ('Vela',                'Casa e Utilidades', 'un'),
  ('Pilha',               'Casa e Utilidades', 'pct'),
  ('Lampada',             'Casa e Utilidades', 'un'),
  ('Copo descartavel',    'Casa e Utilidades', 'pct'),

  -- Pet
  ('Racao para cachorro', 'Pet', 'kg'),
  ('Racao para gato',     'Pet', 'kg'),
  ('Areia sanitaria',     'Pet', 'kg'),
  ('Petisco para pet',    'Pet', 'pct'),
  ('Sache para pet',      'Pet', 'un')
) as p(nome, categoria, unidade)
join public.categorias c
  on c.nome = p.categoria and c.id_usuario is null
on conflict do nothing;
