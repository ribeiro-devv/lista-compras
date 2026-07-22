import { Injectable } from '@angular/core';

import { Lista, LinhaLista, LinhaResumoLista, PapelLista, StatusLista } from '../modelos/lista';
import { ItemLista, LinhaItemLista } from '../modelos/item-lista';
import { Produto, LinhaProduto } from '../modelos/produto';
import { RepositorioSupabase } from './repositorio-supabase';

/** Linha de membros_lista limitada ao que a UI precisa. */
interface LinhaMembroSimples {
  id_lista: string;
  papel: PapelLista;
}

/**
 * Repositorio das listas e seus itens.
 *
 * O RLS decide o que a pessoa ve; o papel dela em cada lista vem de
 * membros_lista e e injetado no modelo, para a interface saber o que liberar.
 */
@Injectable({ providedIn: 'root' })
export class RepositorioListas extends RepositorioSupabase<Lista> {
  protected get tabela(): string {
    return 'listas';
  }

  protected mapear(linha: Record<string, unknown>): Lista {
    return Lista.daLinha(linha as unknown as LinhaLista);
  }

  /**
   * Lista os cards da tela inicial: todas as listas de que a pessoa participa,
   * com o papel dela e uma contagem de itens. Nao carrega os itens em si —
   * isso fica para a tela de detalhe.
   */
  async listarMinhas(idUsuario: string): Promise<Lista[]> {
    // Papel por lista, numa consulta so.
    const { data: membros, error: erroMembros } = await this.supabase
      .from('membros_lista')
      .select('id_lista, papel')
      .eq('id_usuario', idUsuario);

    if (erroMembros) this.lancar(erroMembros, 'carregar suas listas');

    const papelPorLista = new Map<string, PapelLista>(
      (membros ?? []).map((m) => {
        const linha = m as unknown as LinhaMembroSimples;
        return [linha.id_lista, linha.papel];
      }),
    );

    // Le da view resumo_listas: traz contagem e totais agregados pelo banco,
    // sem carregar os itens de cada lista.
    const { data, error } = await this.supabase
      .from('resumo_listas')
      .select('*')
      .in('status', ['ativa', 'concluida'])
      .order('atualizado_em', { ascending: false });

    if (error) this.lancar(error, 'carregar suas listas');

    return (data ?? []).map((l) => {
      const linha = l as unknown as LinhaResumoLista;
      return Lista.doResumo(linha, papelPorLista.get(linha.id) ?? 'leitor');
    });
  }

  /**
   * Carrega uma lista com todos os itens e o produto de catalogo de cada um
   * (para nome e categoria). Uma consulta com join aninhado do PostgREST.
   */
  async obterComItens(idLista: string, idUsuario: string): Promise<Lista | null> {
    const { data: membro } = await this.supabase
      .from('membros_lista')
      .select('papel')
      .eq('id_lista', idLista)
      .eq('id_usuario', idUsuario)
      .maybeSingle();

    const { data, error } = await this.supabase
      .from('listas')
      .select('*, itens_lista(*, produtos(*))')
      .eq('id', idLista)
      .maybeSingle();

    if (error) this.lancar(error, 'abrir a lista');
    if (!data) return null;

    const linha = data as Record<string, unknown> & { itens_lista?: unknown[] };
    const itens = ((linha.itens_lista as (LinhaItemLista & { produtos?: LinhaProduto })[]) ?? []).map(
      (li) => ItemLista.daLinha(li, li.produtos ? Produto.daLinha(li.produtos) : undefined),
    );

    const papel = (membro as { papel?: PapelLista } | null)?.papel ?? 'leitor';
    return Lista.daLinha(linha as unknown as LinhaLista, itens, papel);
  }

  async criar(lista: Lista): Promise<Lista> {
    const { data, error } = await this.supabase
      .from('listas')
      .insert(lista.paraJson())
      .select('*')
      .single();

    if (error) this.lancar(error, 'criar a lista');
    return this.mapear(data as Record<string, unknown>);
  }

  async atualizar(lista: Lista): Promise<void> {
    const { error } = await this.supabase
      .from('listas')
      .update(lista.paraJson())
      .eq('id', lista.id);

    if (error) this.lancar(error, 'salvar a lista');
  }

  async mudarStatus(idLista: string, status: StatusLista): Promise<void> {
    const { error } = await this.supabase
      .from('listas')
      .update({ status })
      .eq('id', idLista);

    if (error) this.lancar(error, 'atualizar a lista');
  }

  async remover(idLista: string): Promise<void> {
    const { error } = await this.supabase.from('listas').delete().eq('id', idLista);
    if (error) this.lancar(error, 'excluir a lista');
  }
}
