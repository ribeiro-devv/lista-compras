import { Component, computed, inject, input, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { addIcons } from 'ionicons';
import { closeOutline, searchOutline, addOutline, removeOutline } from 'ionicons/icons';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';

import { ItemLista } from '../../../nucleo/modelos/item-lista';
import { Produto } from '../../../nucleo/modelos/produto';
import { Unidade, UNIDADES, ROTULO_UNIDADE } from '../../../nucleo/modelos/entidade';
import { RepositorioCatalogo } from '../../../nucleo/repositorios/repositorio-catalogo';
import { formatarReais } from '../../../nucleo/servicos/formato';

/** Dados que o modal devolve para a pagina gravar. */
export interface ResultadoItem {
  idProduto: string | null;
  nomeLivre: string | null;
  quantidade: number;
  unidade: Unidade;
  precoUnitario: number | null;
}

/**
 * Modal de adicionar/editar item.
 *
 * Fluxo pensado para leigo e para pressa: digita, ve sugestoes do catalogo (com
 * tolerancia a erro de digitacao), toca no produto, ajusta quantidade e preco,
 * confirma. Se o que digitou nao existe no catalogo, vira item de texto livre
 * sem cerimonia.
 */
@Component({
  selector: 'app-modal-item',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonInput,
    IonSegment,
    IonSegmentButton,
    IonText,
    IonSpinner,
  ],
  templateUrl: './modal-item.html',
  styleUrl: './modal-item.scss',
})
export class ModalItem implements OnInit {
  private readonly modalCtrl = inject(ModalController);
  private readonly catalogo = inject(RepositorioCatalogo);

  /** Item existente para editar; ausente = adicionar novo. */
  readonly item = input<ItemLista | null>(null);

  protected readonly unidades = UNIDADES;
  protected readonly rotuloUnidade = ROTULO_UNIDADE;
  protected readonly formatarReais = formatarReais;

  protected readonly termo = signal('');
  protected readonly sugestoes = signal<Produto[]>([]);
  protected readonly buscando = signal(false);

  // Item em construcao:
  protected readonly produtoEscolhido = signal<Produto | null>(null);
  protected readonly nomeLivre = signal('');
  protected readonly quantidade = signal(1);
  protected readonly unidade = signal<Unidade>('un');
  protected readonly preco = signal('');

  private tempoBusca?: ReturnType<typeof setTimeout>;

  protected readonly editando = computed(() => this.item() !== null);
  /** Ja escolheu um produto ou digitou um nome livre? So entao mostra o editor. */
  protected readonly temItem = computed(
    () => this.produtoEscolhido() !== null || this.nomeLivre().trim().length > 0,
  );

  protected readonly descricaoAtual = computed(
    () => this.produtoEscolhido()?.nome ?? this.nomeLivre().trim(),
  );

  protected readonly subtotalPrevisto = computed(() => {
    const p = this.preco().trim() ? Number(this.preco().replace(',', '.')) : 0;
    return Math.round(this.quantidade() * (Number.isNaN(p) ? 0 : p) * 100) / 100;
  });

  constructor() {
    addIcons({ closeOutline, searchOutline, addOutline, removeOutline });
  }

  ngOnInit(): void {
    const it = this.item();
    if (it) {
      this.produtoEscolhido.set(it.produto ?? null);
      this.nomeLivre.set(it.produto ? '' : (it.nomeLivre ?? ''));
      this.quantidade.set(it.quantidade);
      this.unidade.set(it.unidade);
      this.preco.set(it.precoUnitario !== null ? String(it.precoUnitario) : '');
      this.termo.set(it.descricao);
    }
  }

  protected aoDigitar(valor: string): void {
    this.termo.set(valor);
    this.produtoEscolhido.set(null);
    this.nomeLivre.set(valor);

    clearTimeout(this.tempoBusca);
    // Debounce: nao consulta o banco a cada tecla.
    this.tempoBusca = setTimeout(() => void this.buscar(valor), 250);
  }

  private async buscar(valor: string): Promise<void> {
    if (valor.trim().length < 2) {
      this.sugestoes.set([]);
      return;
    }
    this.buscando.set(true);
    try {
      this.sugestoes.set(await this.catalogo.buscarProdutos(valor));
    } catch {
      this.sugestoes.set([]);
    } finally {
      this.buscando.set(false);
    }
  }

  protected escolher(produto: Produto): void {
    this.produtoEscolhido.set(produto);
    this.nomeLivre.set('');
    this.termo.set(produto.nome);
    this.unidade.set(produto.unidadePadrao);
    this.sugestoes.set([]);
  }

  protected ajustarQuantidade(delta: number): void {
    const nova = Math.round((this.quantidade() + delta) * 1000) / 1000;
    this.quantidade.set(nova > 0 ? nova : this.quantidade());
  }

  protected fechar(): void {
    this.modalCtrl.dismiss(null, 'cancel');
  }

  protected confirmar(): void {
    if (!this.temItem()) return;
    const precoNum = this.preco().trim() ? Number(this.preco().replace(',', '.')) : null;

    const resultado: ResultadoItem = {
      idProduto: this.produtoEscolhido()?.id ?? null,
      nomeLivre: this.produtoEscolhido() ? null : this.nomeLivre().trim(),
      quantidade: this.quantidade(),
      unidade: this.unidade(),
      precoUnitario: precoNum !== null && !Number.isNaN(precoNum) && precoNum >= 0 ? precoNum : null,
    };
    this.modalCtrl.dismiss(resultado, 'confirm');
  }
}
