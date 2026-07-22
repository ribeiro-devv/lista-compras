import { Injectable } from '@angular/core';

import { Categoria, LinhaCategoria } from '../modelos/categoria';
import { Produto, LinhaProduto } from '../modelos/produto';
import { RepositorioSupabase } from './repositorio-supabase';

/**
 * Acesso ao catalogo: categorias e produtos.
 *
 * O RLS ja devolve so o que a pessoa pode ver (globais + proprios), entao aqui
 * nao ha filtro de dono — o banco cuida disso. As consultas so ordenam e
 * buscam.
 */
@Injectable({ providedIn: 'root' })
export class RepositorioCatalogo extends RepositorioSupabase<Produto> {
  protected get tabela(): string {
    return 'produtos';
  }

  protected mapear(linha: Record<string, unknown>): Produto {
    return Produto.daLinha(linha as unknown as LinhaProduto);
  }

  /** Todas as categorias visiveis, na ordem do mercado. */
  async listarCategorias(): Promise<Categoria[]> {
    const { data, error } = await this.supabase
      .from('categorias')
      .select('*')
      .order('ordem', { ascending: true })
      .order('nome', { ascending: true });

    if (error) this.lancar(error, 'carregar as categorias');
    return (data ?? []).map((l) => Categoria.daLinha(l as unknown as LinhaCategoria));
  }

  /** Produtos de uma categoria (para navegar o catalogo). */
  async listarProdutosDaCategoria(idCategoria: string): Promise<Produto[]> {
    const { data, error } = await this.supabase
      .from('produtos')
      .select('*')
      .eq('id_categoria', idCategoria)
      .order('nome', { ascending: true });

    if (error) this.lancar(error, 'carregar os produtos');
    return (data ?? []).map((l) => this.mapear(l));
  }

  /**
   * Autocomplete tolerante a erro de digitacao.
   *
   * Chama a funcao buscar_produtos do banco, que combina trecho exato com
   * similaridade de trigramas: "assucar" acha "Acucar", "maionese" mal digitado
   * ainda acha "Maionese". Prefixos vem primeiro. Busca curta demais nem
   * consulta o banco.
   */
  async buscarProdutos(termo: string, limite = 12): Promise<Produto[]> {
    const limpo = termo.trim();
    if (limpo.length < 2) return [];

    const { data, error } = await this.supabase.rpc('buscar_produtos', {
      termo: limpo,
      limite,
    });

    if (error) this.lancar(error, 'buscar produtos');
    return ((data as Record<string, unknown>[]) ?? []).map((l) => this.mapear(l));
  }

  /**
   * Cria um produto pessoal (fora do catalogo global) e o devolve.
   * Usado quando a pessoa digita algo que nao existe e quer salvar para reusar.
   */
  async criarProdutoPessoal(
    idUsuario: string,
    nome: string,
    idCategoria: string,
    unidadePadrao: string,
  ): Promise<Produto> {
    const { data, error } = await this.supabase
      .from('produtos')
      .insert({
        nome: nome.trim(),
        id_categoria: idCategoria,
        unidade_padrao: unidadePadrao,
        id_usuario: idUsuario,
      })
      .select('*')
      .single();

    if (error) this.lancar(error, 'salvar o produto');
    return this.mapear(data as Record<string, unknown>);
  }
}
