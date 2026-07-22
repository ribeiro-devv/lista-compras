import { Entidade, Unidade } from './entidade';

/**
 * Item do catalogo. Global (idUsuario nulo) ou criado pela propria pessoa.
 * Serve de fonte para o autocomplete e para agrupar itens por categoria.
 */
export class Produto extends Entidade {
  constructor(
    id: string,
    criadoEm: Date,
    readonly nome: string,
    readonly idCategoria: string,
    readonly unidadePadrao: Unidade,
    readonly idUsuario: string | null,
  ) {
    super(id, criadoEm);
  }

  get ehGlobal(): boolean {
    return this.idUsuario === null;
  }

  static daLinha(linha: LinhaProduto): Produto {
    return new Produto(
      linha.id,
      new Date(linha.criado_em),
      linha.nome,
      linha.id_categoria,
      linha.unidade_padrao,
      linha.id_usuario,
    );
  }

  paraJson(): Record<string, unknown> {
    return {
      id: this.id,
      nome: this.nome,
      id_categoria: this.idCategoria,
      unidade_padrao: this.unidadePadrao,
      id_usuario: this.idUsuario,
    };
  }
}

export interface LinhaProduto {
  id: string;
  criado_em: string;
  nome: string;
  id_categoria: string;
  unidade_padrao: Unidade;
  id_usuario: string | null;
}
