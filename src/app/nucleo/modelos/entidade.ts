/**
 * Raiz de todo modelo de dominio.
 *
 * Duas garantias para o resto do app poder confiar em qualquer entidade:
 *  - tem `id` e `criadoEm`;
 *  - sabe se serializar para o formato do banco (`paraJson`).
 *
 * As regras de negocio (somar, agrupar, decidir se estourou o orcamento) moram
 * nas subclasses — nunca nos componentes. O template so exibe o que o modelo
 * ja calculou.
 */
export abstract class Entidade {
  constructor(
    readonly id: string,
    readonly criadoEm: Date,
  ) {}

  /** Representacao para gravar no Supabase (snake_case, tipos do banco). */
  abstract paraJson(): Record<string, unknown>;
}

/** Unidades aceitas em todo o app. Espelha o CHECK das tabelas. */
export type Unidade = 'un' | 'kg' | 'g' | 'l' | 'ml' | 'pct' | 'cx' | 'dz';

export const UNIDADES: readonly Unidade[] = ['un', 'kg', 'g', 'l', 'ml', 'pct', 'cx', 'dz'];

/** Rotulos legiveis das unidades, para exibir na interface. */
export const ROTULO_UNIDADE: Record<Unidade, string> = {
  un: 'un',
  kg: 'kg',
  g: 'g',
  l: 'L',
  ml: 'mL',
  pct: 'pct',
  cx: 'cx',
  dz: 'dz',
};
