import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  addOutline,
  arrowBackOutline,
  checkmarkDoneOutline,
  createOutline,
  trashOutline,
  cartOutline,
  bagCheckOutline,
} from 'ionicons/icons';
import {
  ActionSheetController,
  AlertController,
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemGroup,
  IonItemDivider,
  IonLabel,
  IonCheckbox,
  IonFab,
  IonFabButton,
  IonProgressBar,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';

import { Categoria } from '../../../nucleo/modelos/categoria';
import { GrupoCategoria, Lista } from '../../../nucleo/modelos/lista';
import { ItemLista } from '../../../nucleo/modelos/item-lista';
import { ROTULO_UNIDADE } from '../../../nucleo/modelos/entidade';
import { ServicoAutenticacao } from '../../../nucleo/servicos/servico-autenticacao';
import { RepositorioListas } from '../../../nucleo/repositorios/repositorio-listas';
import { RepositorioItens } from '../../../nucleo/repositorios/repositorio-itens';
import { RepositorioCatalogo } from '../../../nucleo/repositorios/repositorio-catalogo';
import { formatarReais, formatarQuantidade } from '../../../nucleo/servicos/formato';
import { ModalItem, ResultadoItem } from '../modal-item/modal-item';

/**
 * Detalhe da lista — a tela onde o problema do arroz se resolve.
 *
 * Itens agrupados por categoria na ordem do mercado, cada um com quantidade,
 * unidade e preco; um toque marca como comprado; o rodape mostra o total e
 * avisa se passou do orcamento ANTES de chegar ao caixa. Concluir a lista
 * arquiva a compra no historico (gatilho no banco).
 *
 * Atualizacao otimista: a interface muda na hora e so desfaz se o banco
 * recusar. No corredor do mercado, esperar o servidor a cada item e inaceitavel.
 */
@Component({
  selector: 'app-pagina-detalhe-lista',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonBackButton,
    IonButton,
    IonIcon,
    IonContent,
    IonFooter,
    IonItemGroup,
    IonItemDivider,
    IonItem,
    IonLabel,
    IonCheckbox,
    IonFab,
    IonFabButton,
    IonProgressBar,
    IonSpinner,
    RouterLink,
  ],
  templateUrl: './pagina-detalhe-lista.html',
  styleUrl: './pagina-detalhe-lista.scss',
})
export class PaginaDetalheLista implements OnInit {
  private readonly repoListas = inject(RepositorioListas);
  private readonly repoItens = inject(RepositorioItens);
  private readonly catalogo = inject(RepositorioCatalogo);
  private readonly autenticacao = inject(ServicoAutenticacao);
  private readonly modalCtrl = inject(ModalController);
  private readonly alertCtrl = inject(AlertController);
  private readonly actionSheetCtrl = inject(ActionSheetController);
  private readonly router = inject(Router);

  /** Vem da rota (withComponentInputBinding liga :id a esta entrada). */
  readonly id = signal<string>('');

  protected readonly lista = signal<Lista | null>(null);
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal('');

  protected readonly formatarReais = formatarReais;
  protected readonly formatarQuantidade = formatarQuantidade;
  protected readonly rotuloUnidade = ROTULO_UNIDADE;

  /** Grupos por categoria, recalculados pelo modelo sempre que a lista muda. */
  protected readonly grupos = computed<GrupoCategoria[]>(() => {
    const l = this.lista();
    if (!l) return [];
    return l.agruparPorCategoria(this.categorias());
  });

  constructor() {
    addIcons({
      addOutline,
      arrowBackOutline,
      checkmarkDoneOutline,
      createOutline,
      trashOutline,
      cartOutline,
      bagCheckOutline,
    });
  }

  ngOnInit(): void {
    void this.carregar();
  }

  // Angular liga o parametro de rota `id` a esta propriedade via input binding.
  // Como usamos signal, definimos por setter de rota manualmente no carregar.
  private async carregar(): Promise<void> {
    const idRota = this.router.url.split('/').pop() ?? '';
    this.id.set(idRota);

    const usuario = this.autenticacao.usuarioAtual();
    if (!usuario) return;

    this.erro.set('');
    this.carregando.set(true);
    try {
      const [lista, categorias] = await Promise.all([
        this.repoListas.obterComItens(idRota, usuario.id),
        this.categorias().length ? Promise.resolve(this.categorias()) : this.catalogo.listarCategorias(),
      ]);

      if (!lista) {
        this.erro.set('Lista não encontrada ou você não tem mais acesso a ela.');
        return;
      }
      this.categorias.set(categorias);
      this.lista.set(lista);
    } catch {
      this.erro.set('Não consegui abrir a lista. Verifique a conexão.');
    } finally {
      this.carregando.set(false);
    }
  }

  /** Forca o computed a reavaliar apos mutar itens dentro do modelo. */
  private refletir(): void {
    const l = this.lista();
    if (l) this.lista.set(Object.assign(Object.create(Object.getPrototypeOf(l)), l));
  }

  protected async alternarComprado(item: ItemLista): Promise<void> {
    const l = this.lista();
    if (!l || l.somenteLeitura) return;

    const anterior = item.comprado;
    item.comprado = !anterior; // otimista
    this.refletir();

    try {
      await this.repoItens.definirComprado(item.id, item.comprado);
    } catch {
      item.comprado = anterior; // desfaz
      this.refletir();
      await this.avisar('Não consegui atualizar o item. Tente de novo.');
    }
  }

  protected async adicionarItem(): Promise<void> {
    const l = this.lista();
    if (!l || l.somenteLeitura) return;

    const modal = await this.modalCtrl.create({ component: ModalItem });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<ResultadoItem>();
    if (role !== 'confirm' || !data) return;

    const usuario = this.autenticacao.usuarioAtual();
    const novo = new ItemLista(
      crypto.randomUUID(),
      new Date(),
      l.id,
      data.idProduto,
      data.nomeLivre,
      data.quantidade,
      data.unidade,
      data.precoUnitario,
      false,
      null,
      usuario?.id ?? null,
    );

    try {
      const salvo = await this.repoItens.adicionar(novo);
      // Anexa o produto do catalogo carregado para agrupar corretamente.
      const salvoComProduto = await this.hidratarProduto(salvo, data.idProduto);
      l.definirItens([...l.itens, salvoComProduto]);
      this.refletir();
    } catch {
      await this.avisar('Não consegui adicionar o item.');
    }
  }

  /** Garante que o item recem-criado carregue o produto (para categoria/nome). */
  private async hidratarProduto(item: ItemLista, idProduto: string | null): Promise<ItemLista> {
    if (!idProduto || item.produto) return item;
    const jaCarregado = this.lista()?.itens.find((i) => i.produto?.id === idProduto)?.produto;
    const produto =
      jaCarregado ??
      (await this.catalogo.buscarProdutos('').catch(() => [])).find((p) => p.id === idProduto);
    return produto
      ? new ItemLista(
          item.id,
          item.criadoEm,
          item.idLista,
          item.idProduto,
          item.nomeLivre,
          item.quantidade,
          item.unidade,
          item.precoUnitario,
          item.comprado,
          item.observacao,
          item.idAdicionadoPor,
          produto,
        )
      : item;
  }

  protected async editarItem(item: ItemLista, evento: Event): Promise<void> {
    evento.stopPropagation();
    const l = this.lista();
    if (!l || l.somenteLeitura) return;

    const modal = await this.modalCtrl.create({
      component: ModalItem,
      componentProps: { item },
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss<ResultadoItem>();
    if (role !== 'confirm' || !data) return;

    item.quantidade = data.quantidade;
    item.unidade = data.unidade;
    item.precoUnitario = data.precoUnitario;
    this.refletir();

    try {
      await this.repoItens.atualizar(item);
    } catch {
      await this.avisar('Não consegui salvar o item.');
      void this.carregar();
    }
  }

  protected async removerItem(item: ItemLista, evento: Event): Promise<void> {
    evento.stopPropagation();
    const l = this.lista();
    if (!l || l.somenteLeitura) return;

    l.definirItens(l.itens.filter((i) => i.id !== item.id));
    this.refletir();

    try {
      await this.repoItens.remover(item.id);
    } catch {
      await this.avisar('Não consegui remover o item.');
      void this.carregar();
    }
  }

  protected async concluir(): Promise<void> {
    const l = this.lista();
    if (!l || l.papel === 'leitor') return;

    const alerta = await this.alertCtrl.create({
      header: 'Concluir compra',
      message:
        'Marcar esta lista como concluída? Os itens comprados vão para o seu histórico e a lista fica somente leitura.',
      buttons: [
        { text: 'Ainda não', role: 'cancel' },
        {
          text: 'Concluir',
          handler: () => void this.confirmarConclusao(l),
        },
      ],
    });
    await alerta.present();
  }

  private async confirmarConclusao(l: Lista): Promise<void> {
    try {
      await this.repoListas.mudarStatus(l.id, 'concluida');
      l.status = 'concluida';
      this.refletir();
    } catch {
      await this.avisar('Não consegui concluir a lista.');
    }
  }

  private async avisar(mensagem: string): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: 'Ops',
      message: mensagem,
      buttons: ['Entendi'],
    });
    await alerta.present();
  }
}
