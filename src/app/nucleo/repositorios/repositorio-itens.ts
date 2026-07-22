import { Injectable } from '@angular/core';

import { ItemLista, LinhaItemLista } from '../modelos/item-lista';
import { Produto, LinhaProduto } from '../modelos/produto';
import { RepositorioSupabase } from './repositorio-supabase';

/**
 * Repositorio dos itens de uma lista.
 *
 * Nunca envia `subtotal`: essa coluna e gerada pelo banco. O cliente manda
 * quantidade e preco; o valor autoritativo volta do Postgres.
 */
@Injectable({ providedIn: 'root' })
export class RepositorioItens extends RepositorioSupabase<ItemLista> {
  protected get tabela(): string {
    return 'itens_lista';
  }

  protected mapear(linha: Record<string, unknown>): ItemLista {
    const li = linha as unknown as LinhaItemLista & { produtos?: LinhaProduto };
    return ItemLista.daLinha(li, li.produtos ? Produto.daLinha(li.produtos) : undefined);
  }

  async adicionar(item: ItemLista): Promise<ItemLista> {
    const dados = item.paraJson();
    delete dados['id']; // deixa o banco gerar
    const { data, error } = await this.supabase
      .from('itens_lista')
      .insert(dados)
      .select('*, produtos(*)')
      .single();

    if (error) this.lancar(error, 'adicionar o item');
    return this.mapear(data as Record<string, unknown>);
  }

  async atualizar(item: ItemLista): Promise<ItemLista> {
    const { data, error } = await this.supabase
      .from('itens_lista')
      .update({
        quantidade: item.quantidade,
        unidade: item.unidade,
        preco_unitario: item.precoUnitario,
        comprado: item.comprado,
        observacao: item.observacao,
      })
      .eq('id', item.id)
      .select('*, produtos(*)')
      .single();

    if (error) this.lancar(error, 'salvar o item');
    return this.mapear(data as Record<string, unknown>);
  }

  /** Alterna comprado. Volta o item atualizado (com subtotal recalculado pelo banco). */
  async definirComprado(idItem: string, comprado: boolean): Promise<void> {
    const { error } = await this.supabase
      .from('itens_lista')
      .update({ comprado })
      .eq('id', idItem);

    if (error) this.lancar(error, 'marcar o item');
  }

  async remover(idItem: string): Promise<void> {
    const { error } = await this.supabase.from('itens_lista').delete().eq('id', idItem);
    if (error) this.lancar(error, 'remover o item');
  }
}
