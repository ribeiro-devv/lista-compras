import { Entidade } from './entidade';

/**
 * Setor do mercado (Hortifruti, Limpeza...).
 *
 * `ordem` e o que faz a lista seguir o trajeto fisico da loja: menor primeiro.
 * `idUsuario` nulo indica categoria global do catalogo.
 */
export class Categoria extends Entidade {
  constructor(
    id: string,
    criadoEm: Date,
    readonly nome: string,
    readonly icone: string,
    readonly cor: string,
    readonly ordem: number,
    readonly idUsuario: string | null,
  ) {
    super(id, criadoEm);
  }

  get ehGlobal(): boolean {
    return this.idUsuario === null;
  }

  static daLinha(linha: LinhaCategoria): Categoria {
    return new Categoria(
      linha.id,
      new Date(linha.criado_em),
      linha.nome,
      linha.icone,
      linha.cor,
      linha.ordem,
      linha.id_usuario,
    );
  }

  paraJson(): Record<string, unknown> {
    return {
      id: this.id,
      nome: this.nome,
      icone: this.icone,
      cor: this.cor,
      ordem: this.ordem,
      id_usuario: this.idUsuario,
    };
  }
}

export interface LinhaCategoria {
  id: string;
  criado_em: string;
  nome: string;
  icone: string;
  cor: string;
  ordem: number;
  id_usuario: string | null;
}

/**
 * Categoria de fallback para itens sem categoria resolvida (texto livre puro).
 * Vai por ultimo na lista (ordem alta).
 */
export const CATEGORIA_OUTROS = new Categoria(
  'outros',
  new Date(0),
  'Outros',
  'ellipsis-horizontal-outline',
  '#92949c',
  9999,
  null,
);
