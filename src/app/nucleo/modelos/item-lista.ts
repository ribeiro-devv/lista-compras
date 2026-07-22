import { Entidade, Unidade } from './entidade';
import { Produto } from './produto';

/**
 * Um item dentro de uma lista.
 *
 * Ponto de projeto: o subtotal NAO e digitado nem calculado no template. O
 * banco tem uma coluna gerada `subtotal`, e aqui o modelo repete a mesma conta
 * (quantidade x preco) apenas para exibir antes de gravar. As duas contas usam
 * a mesma formula, entao interface e banco nunca discordam do valor.
 */
export class ItemLista extends Entidade {
  quantidade: number;
  unidade: Unidade;
  precoUnitario: number | null;
  comprado: boolean;
  observacao: string | null;

  constructor(
    id: string,
    criadoEm: Date,
    readonly idLista: string,
    readonly idProduto: string | null,
    readonly nomeLivre: string | null,
    quantidade: number,
    unidade: Unidade,
    precoUnitario: number | null,
    comprado: boolean,
    observacao: string | null,
    readonly idAdicionadoPor: string | null,
    /** Produto do catalogo, quando carregado junto (para nome e categoria). */
    readonly produto?: Produto,
  ) {
    super(id, criadoEm);
    this.quantidade = quantidade;
    this.unidade = unidade;
    this.precoUnitario = precoUnitario;
    this.comprado = comprado;
    this.observacao = observacao;
  }

  /** Nome do produto do catalogo ou o texto livre. Nunca vazio (garantido por CHECK). */
  get descricao(): string {
    return this.produto?.nome ?? this.nomeLivre ?? 'Item';
  }

  /** Categoria do item, se veio de produto do catalogo. */
  get idCategoria(): string | null {
    return this.produto?.idCategoria ?? null;
  }

  /** Mesma formula da coluna gerada do banco. Item sem preco vale zero no total. */
  get subtotal(): number {
    return Math.round(this.quantidade * (this.precoUnitario ?? 0) * 100) / 100;
  }

  get temPreco(): boolean {
    return this.precoUnitario !== null && this.precoUnitario > 0;
  }

  static daLinha(linha: LinhaItemLista, produto?: Produto): ItemLista {
    return new ItemLista(
      linha.id,
      new Date(linha.criado_em),
      linha.id_lista,
      linha.id_produto,
      linha.nome_livre,
      Number(linha.quantidade),
      linha.unidade,
      linha.preco_unitario === null ? null : Number(linha.preco_unitario),
      linha.comprado,
      linha.observacao,
      linha.id_adicionado_por,
      produto,
    );
  }

  /** Campos gravaveis. `subtotal` fica de fora: quem calcula e o banco. */
  paraJson(): Record<string, unknown> {
    return {
      id: this.id,
      id_lista: this.idLista,
      id_produto: this.idProduto,
      nome_livre: this.nomeLivre,
      quantidade: this.quantidade,
      unidade: this.unidade,
      preco_unitario: this.precoUnitario,
      comprado: this.comprado,
      observacao: this.observacao,
      id_adicionado_por: this.idAdicionadoPor,
    };
  }
}

export interface LinhaItemLista {
  id: string;
  criado_em: string;
  id_lista: string;
  id_produto: string | null;
  nome_livre: string | null;
  quantidade: number | string;
  unidade: Unidade;
  preco_unitario: number | string | null;
  comprado: boolean;
  observacao: string | null;
  id_adicionado_por: string | null;
}
