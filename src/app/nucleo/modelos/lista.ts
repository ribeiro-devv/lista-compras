import { Categoria, CATEGORIA_OUTROS } from './categoria';
import { Entidade } from './entidade';
import { ItemLista } from './item-lista';

export type StatusLista = 'ativa' | 'concluida' | 'arquivada';
export type PapelLista = 'dono' | 'editor' | 'leitor';

/** Um grupo de itens sob uma categoria, ja pronto para o template. */
export interface GrupoCategoria {
  categoria: Categoria;
  itens: ItemLista[];
  subtotal: number;
}

/**
 * A lista de compras.
 *
 * Concentra as regras que o app promete: somar o carrinho antes do caixa,
 * avisar quando passou do orcamento, e organizar os itens na ordem do mercado.
 * O componente le essas propriedades prontas; nao recalcula nada.
 */
export class Lista extends Entidade {
  nome: string;
  cor: string;
  icone: string;
  dataPrevistaCompra: Date | null;
  status: StatusLista;
  orcamento: number | null;

  private _itens: ItemLista[];
  /** Totais agregados pela view resumo_listas, quando a lista veio da home. */
  private _resumo?: ResumoLista;

  constructor(
    id: string,
    criadoEm: Date,
    nome: string,
    readonly idDono: string,
    cor: string,
    icone: string,
    dataPrevistaCompra: Date | null,
    status: StatusLista,
    orcamento: number | null,
    itens: ItemLista[] = [],
    /** Papel de quem esta vendo a lista. Governa o que a UI deixa fazer. */
    readonly papel: PapelLista = 'dono',
  ) {
    super(id, criadoEm);
    this.nome = nome;
    this.cor = cor;
    this.icone = icone;
    this.dataPrevistaCompra = dataPrevistaCompra;
    this.status = status;
    this.orcamento = orcamento;
    this._itens = itens;
  }

  get itens(): readonly ItemLista[] {
    return this._itens;
  }

  get quantidadeItens(): number {
    return this._resumo?.qtdItens ?? this._itens.length;
  }

  /** Total de tudo na lista, comprado ou nao. E o "quanto vai custar a compra". */
  get total(): number {
    if (this._resumo) return this.arredondar(this._resumo.total);
    return this.arredondar(this._itens.reduce((soma, item) => soma + item.subtotal, 0));
  }

  /** Total do que ja foi para o carrinho. Cresce enquanto a pessoa anda pelo mercado. */
  get totalComprado(): number {
    if (this._resumo) return this.arredondar(this._resumo.totalComprado);
    return this.arredondar(
      this._itens.filter((i) => i.comprado).reduce((soma, item) => soma + item.subtotal, 0),
    );
  }

  get quantidadeComprada(): number {
    return this._resumo?.qtdComprados ?? this._itens.filter((i) => i.comprado).length;
  }

  /** Fracao 0..1 de itens marcados como comprados. Alimenta a barra de progresso. */
  get progresso(): number {
    const total = this.quantidadeItens;
    if (total === 0) return 0;
    return this.quantidadeComprada / total;
  }

  get temOrcamento(): boolean {
    return this.orcamento !== null && this.orcamento > 0;
  }

  /** Passou do orcamento? So faz sentido quando ha orcamento definido. */
  get estourouOrcamento(): boolean {
    return this.temOrcamento && this.total > (this.orcamento as number);
  }

  /** Quanto ainda cabe no orcamento (negativo se estourou). Null sem orcamento. */
  get saldoOrcamento(): number | null {
    if (!this.temOrcamento) return null;
    return this.arredondar((this.orcamento as number) - this.total);
  }

  get concluida(): boolean {
    return this.status === 'concluida';
  }

  /** Somente leitura na interface quando a pessoa e leitora ou a lista fechou. */
  get somenteLeitura(): boolean {
    return this.papel === 'leitor' || this.status !== 'ativa';
  }

  /**
   * Agrupa os itens por categoria, na ordem do mercado, com o subtotal de cada
   * grupo. Itens sem categoria (texto livre) caem em "Outros", por ultimo.
   * Dentro do grupo, nao-comprados vem antes dos ja pegos.
   */
  agruparPorCategoria(categorias: readonly Categoria[]): GrupoCategoria[] {
    const porId = new Map<string, Categoria>(categorias.map((c) => [c.id, c]));
    const grupos = new Map<string, GrupoCategoria>();

    for (const item of this._itens) {
      const categoria =
        (item.idCategoria ? porId.get(item.idCategoria) : undefined) ?? CATEGORIA_OUTROS;

      let grupo = grupos.get(categoria.id);
      if (!grupo) {
        grupo = { categoria, itens: [], subtotal: 0 };
        grupos.set(categoria.id, grupo);
      }
      grupo.itens.push(item);
      grupo.subtotal = this.arredondar(grupo.subtotal + item.subtotal);
    }

    for (const grupo of grupos.values()) {
      grupo.itens.sort((a, b) => {
        if (a.comprado !== b.comprado) return a.comprado ? 1 : -1;
        return a.descricao.localeCompare(b.descricao, 'pt-BR');
      });
    }

    return [...grupos.values()].sort((a, b) => a.categoria.ordem - b.categoria.ordem);
  }

  /** Substitui os itens (apos recarregar do banco ou aplicar mudanca do Realtime). */
  definirItens(itens: ItemLista[]): void {
    this._itens = itens;
    // A partir daqui os totais vem dos itens reais, nao do resumo agregado.
    this._resumo = undefined;
  }

  static daLinha(linha: LinhaLista, itens: ItemLista[] = [], papel: PapelLista = 'dono'): Lista {
    return new Lista(
      linha.id,
      new Date(linha.criado_em),
      linha.nome,
      linha.id_dono,
      linha.cor,
      linha.icone,
      linha.data_prevista_compra ? new Date(linha.data_prevista_compra + 'T00:00:00') : null,
      linha.status,
      linha.orcamento === null ? null : Number(linha.orcamento),
      itens,
      papel,
    );
  }

  /**
   * Cria a lista a partir da view resumo_listas: sem itens carregados, mas com
   * os totais ja agregados pelo banco. Usada nos cards da home, onde carregar
   * todos os itens seria desperdicio. Os getters de total/contagem passam a ler
   * o resumo em vez de somar itens (que aqui estao vazios).
   */
  static doResumo(linha: LinhaResumoLista, papel: PapelLista): Lista {
    const lista = Lista.daLinha(linha, [], papel);
    lista._resumo = {
      qtdItens: Number(linha.qtd_itens),
      total: Number(linha.total),
      totalComprado: Number(linha.total_comprado),
      qtdComprados: Number(linha.qtd_comprados),
    };
    return lista;
  }

  paraJson(): Record<string, unknown> {
    return {
      id: this.id,
      nome: this.nome,
      id_dono: this.idDono,
      cor: this.cor,
      icone: this.icone,
      // date puro (sem fuso) para a coluna `date` do banco.
      data_prevista_compra: this.dataPrevistaCompra
        ? this.dataPrevistaCompra.toISOString().slice(0, 10)
        : null,
      status: this.status,
      orcamento: this.orcamento,
    };
  }

  private arredondar(valor: number): number {
    return Math.round(valor * 100) / 100;
  }
}

export interface LinhaLista {
  id: string;
  criado_em: string;
  nome: string;
  id_dono: string;
  cor: string;
  icone: string;
  data_prevista_compra: string | null;
  status: StatusLista;
  orcamento: number | string | null;
}

/** Totais agregados que acompanham a lista quando ela vem da view resumo_listas. */
interface ResumoLista {
  qtdItens: number;
  total: number;
  totalComprado: number;
  qtdComprados: number;
}

/** Linha da view resumo_listas: campos da lista + agregados. */
export interface LinhaResumoLista extends LinhaLista {
  qtd_itens: number | string;
  total: number | string;
  total_comprado: number | string;
  qtd_comprados: number | string;
}
