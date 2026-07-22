import { Categoria } from './categoria';
import { ItemLista } from './item-lista';
import { Lista } from './lista';
import { Produto } from './produto';

/** Fabrica curta de item para os testes ficarem legiveis. */
function item(
  descricao: string,
  quantidade: number,
  preco: number | null,
  comprado = false,
  produto?: Produto,
): ItemLista {
  return new ItemLista(
    crypto.randomUUID(),
    new Date(),
    'lista-1',
    produto?.id ?? null,
    produto ? null : descricao,
    quantidade,
    'un',
    preco,
    comprado,
    null,
    null,
    produto,
  );
}

function lista(itens: ItemLista[], orcamento: number | null = null): Lista {
  return new Lista(
    'lista-1',
    new Date(),
    'Compras',
    'dono-1',
    '#2dd36f',
    'basket-outline',
    null,
    'ativa',
    orcamento,
    itens,
  );
}

describe('ItemLista.subtotal', () => {
  it('multiplica quantidade por preco', () => {
    expect(item('Arroz', 5, 6.5).subtotal).toBe(32.5);
  });

  it('vale zero quando nao ha preco', () => {
    expect(item('Arroz', 3, null).subtotal).toBe(0);
  });

  it('arredonda para centavos (sem sobra de ponto flutuante)', () => {
    // 0.1 * 3 = 0.30000000000000004 em float; deve virar 0.3
    expect(item('Tempero', 3, 0.1).subtotal).toBe(0.3);
  });

  it('usa o nome do produto do catalogo quando presente', () => {
    const p = new Produto('p1', new Date(), 'Feijao', 'cat-merc', 'kg', null);
    expect(item('', 1, 8, false, p).descricao).toBe('Feijao');
  });
});

describe('Lista — total e carrinho', () => {
  it('soma o total de todos os itens', () => {
    const l = lista([item('Arroz', 5, 6.5), item('Feijao', 2, 8), item('Sal', 1, null)]);
    expect(l.total).toBe(48.5);
  });

  it('soma no carrinho apenas os itens comprados', () => {
    const l = lista([item('Arroz', 5, 6.5, true), item('Feijao', 2, 8, false)]);
    expect(l.totalComprado).toBe(32.5);
    expect(l.total).toBe(48.5);
  });

  it('progresso e a fracao de itens comprados', () => {
    const l = lista([item('A', 1, 1, true), item('B', 1, 1, false), item('C', 1, 1, false)]);
    expect(l.progresso).toBeCloseTo(1 / 3, 5);
    expect(l.quantidadeComprada).toBe(1);
  });

  it('progresso e zero quando a lista esta vazia (sem divisao por zero)', () => {
    expect(lista([]).progresso).toBe(0);
  });
});

describe('Lista — orcamento', () => {
  it('sem orcamento definido, nunca estoura', () => {
    const l = lista([item('Caro', 1, 999)], null);
    expect(l.temOrcamento).toBe(false);
    expect(l.estourouOrcamento).toBe(false);
    expect(l.saldoOrcamento).toBeNull();
  });

  it('detecta quando o total passa do orcamento', () => {
    const l = lista([item('Arroz', 10, 6.5)], 50); // total 65
    expect(l.estourouOrcamento).toBe(true);
    expect(l.saldoOrcamento).toBe(-15);
  });

  it('mostra saldo positivo quando ainda cabe', () => {
    const l = lista([item('Arroz', 2, 6.5)], 50); // total 13
    expect(l.estourouOrcamento).toBe(false);
    expect(l.saldoOrcamento).toBe(37);
  });

  it('nao estoura quando o total bate exatamente o orcamento', () => {
    const l = lista([item('Arroz', 1, 50)], 50);
    expect(l.estourouOrcamento).toBe(false);
    expect(l.saldoOrcamento).toBe(0);
  });
});

describe('Lista.agruparPorCategoria', () => {
  const hortifruti = new Categoria('cat-hf', new Date(), 'Hortifruti', 'leaf', '#2dd36f', 10, null);
  const limpeza = new Categoria('cat-limp', new Date(), 'Limpeza', 'sparkles', '#5260ff', 90, null);

  const banana = new Produto('p-banana', new Date(), 'Banana', 'cat-hf', 'kg', null);
  const detergente = new Produto('p-det', new Date(), 'Detergente', 'cat-limp', 'un', null);

  it('respeita a ordem do mercado (hortifruti antes de limpeza)', () => {
    const l = lista([item('', 1, 5, false, detergente), item('', 1, 4, false, banana)]);
    const grupos = l.agruparPorCategoria([limpeza, hortifruti]);
    expect(grupos.map((g) => g.categoria.nome)).toEqual(['Hortifruti', 'Limpeza']);
  });

  it('calcula o subtotal de cada grupo', () => {
    const l = lista([
      item('', 2, 4, false, banana), // 8
      item('', 3, 5, false, detergente), // 15
    ]);
    const grupos = l.agruparPorCategoria([hortifruti, limpeza]);
    expect(grupos.find((g) => g.categoria.nome === 'Hortifruti')!.subtotal).toBe(8);
    expect(grupos.find((g) => g.categoria.nome === 'Limpeza')!.subtotal).toBe(15);
  });

  it('joga itens de texto livre no grupo Outros, por ultimo', () => {
    const l = lista([item('Coisa da feira', 1, 3), item('', 1, 4, false, banana)]);
    const grupos = l.agruparPorCategoria([hortifruti]);
    expect(grupos[grupos.length - 1].categoria.nome).toBe('Outros');
  });

  it('dentro do grupo, nao-comprados vem antes dos comprados', () => {
    const l = lista([
      item('', 1, 4, true, banana), // comprado
      item('', 1, 4, false, banana), // pendente
    ]);
    const grupo = l.agruparPorCategoria([hortifruti])[0];
    expect(grupo.itens[0].comprado).toBe(false);
    expect(grupo.itens[1].comprado).toBe(true);
  });
});

describe('Lista.doResumo (cards da home)', () => {
  const linhaResumo = {
    id: 'l1',
    criado_em: new Date().toISOString(),
    nome: 'Feira',
    id_dono: 'd1',
    cor: '#2dd36f',
    icone: 'basket-outline',
    data_prevista_compra: null,
    status: 'ativa' as const,
    orcamento: 50,
    qtd_itens: 3,
    total: 52.5,
    total_comprado: 8,
    qtd_comprados: 1,
  };

  it('usa os totais agregados do banco, sem itens carregados', () => {
    const l = Lista.doResumo(linhaResumo, 'dono');
    expect(l.quantidadeItens).toBe(3);
    expect(l.total).toBe(52.5);
    expect(l.totalComprado).toBe(8);
    expect(l.progresso).toBeCloseTo(1 / 3, 5);
    expect(l.estourouOrcamento).toBe(true); // 52.5 > 50
    expect(l.itens.length).toBe(0); // nenhum item carregado
  });

  it('ao receber itens reais, passa a calcular por eles (ignora o resumo)', () => {
    const l = Lista.doResumo(linhaResumo, 'dono');
    l.definirItens([item('Arroz', 1, 10)]);
    expect(l.quantidadeItens).toBe(1);
    expect(l.total).toBe(10);
  });
});

describe('Lista.somenteLeitura', () => {
  function comPapelEStatus(papel: 'dono' | 'editor' | 'leitor', status: 'ativa' | 'concluida') {
    return new Lista('l', new Date(), 'L', 'd', '#2dd36f', 'basket', null, status, null, [], papel);
  }

  it('editor em lista ativa pode editar', () => {
    expect(comPapelEStatus('editor', 'ativa').somenteLeitura).toBe(false);
  });

  it('leitor nunca edita', () => {
    expect(comPapelEStatus('leitor', 'ativa').somenteLeitura).toBe(true);
  });

  it('lista concluida fica travada mesmo para o dono', () => {
    expect(comPapelEStatus('dono', 'concluida').somenteLeitura).toBe(true);
  });
});
