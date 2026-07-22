import { inject } from '@angular/core';
import { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import { Entidade } from '../modelos/entidade';
import { ServicoSupabase } from '../servicos/servico-supabase';

/**
 * Erro de dominio do repositorio: embrulha o PostgrestError cru numa mensagem
 * em portugues, e preserva o codigo para quem quiser tratar caso a caso
 * (ex.: 23505 = violacao de unicidade).
 */
export class ErroRepositorio extends Error {
  constructor(
    mensagem: string,
    readonly codigo?: string,
    readonly causa?: PostgrestError,
  ) {
    super(mensagem);
    this.name = 'ErroRepositorio';
  }
}

/**
 * Base de todo repositorio.
 *
 * Regra de arquitetura: NENHUM componente fala com o Supabase direto. Todo
 * acesso a dado passa por um repositorio, que devolve instancias das classes
 * de dominio (nao linhas cruas). Assim, se a forma do banco mudar, muda um
 * lugar so — o `mapear` da subclasse — e o resto do app nem percebe.
 */
export abstract class RepositorioSupabase<T extends Entidade> {
  protected readonly supabase: SupabaseClient = inject(ServicoSupabase).cliente;

  /** Nome da tabela no Postgres. */
  protected abstract get tabela(): string;

  /** Converte uma linha do banco na instancia de dominio correspondente. */
  protected abstract mapear(linha: Record<string, unknown>): T;

  /** Traduz o erro do PostgREST e o lanca como ErroRepositorio. */
  protected lancar(erro: PostgrestError, acao: string): never {
    throw new ErroRepositorio(
      `Nao foi possivel ${acao}. Tente novamente.`,
      erro.code,
      erro,
    );
  }
}
