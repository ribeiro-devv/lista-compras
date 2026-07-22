import { Component, computed, inject, input, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { addIcons } from 'ionicons';
import { closeOutline } from 'ionicons/icons';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonSpinner,
  IonText,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';

import { Lista } from '../../../nucleo/modelos/lista';
import { CORES_LISTA, ICONES_LISTA } from '../../../nucleo/modelos/opcoes-visuais';

/**
 * Modal de criar/editar lista.
 *
 * Uma unica tela cobre os dois casos: sem `lista` de entrada, cria; com,
 * edita. O nome e o unico campo obrigatorio — cor, icone, data e orcamento
 * tem padrao sensato para nao travar quem so quer comecar a anotar.
 */
@Component({
  selector: 'app-modal-editar-lista',
  imports: [
    FormsModule,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonItem,
    IonLabel,
    IonInput,
    IonText,
    IonSpinner,
  ],
  templateUrl: './modal-editar-lista.html',
  styleUrl: './modal-editar-lista.scss',
})
export class ModalEditarLista implements OnInit {
  private readonly modalCtrl = inject(ModalController);

  /** Lista existente para editar; ausente = criar nova. */
  readonly lista = input<Lista | null>(null);

  protected readonly cores = CORES_LISTA;
  protected readonly icones = ICONES_LISTA;

  protected readonly nome = signal('');
  protected readonly cor = signal(CORES_LISTA[0].valor);
  protected readonly icone = signal(ICONES_LISTA[0]);
  protected readonly data = signal('');
  protected readonly orcamento = signal<string>('');
  protected readonly salvando = signal(false);

  protected readonly editando = computed(() => this.lista() !== null);
  protected readonly podeSalvar = computed(
    () => this.nome().trim().length >= 1 && !this.salvando(),
  );

  constructor() {
    addIcons({ closeOutline });
  }

  ngOnInit(): void {
    const l = this.lista();
    if (l) {
      this.nome.set(l.nome);
      this.cor.set(l.cor);
      this.icone.set(l.icone);
      this.data.set(l.dataPrevistaCompra ? l.dataPrevistaCompra.toISOString().slice(0, 10) : '');
      this.orcamento.set(l.orcamento !== null ? String(l.orcamento) : '');
    }
  }

  protected fechar(): void {
    this.modalCtrl.dismiss(null, 'cancel');
  }

  /** Devolve os dados escolhidos; quem chamou grava no banco. */
  protected confirmar(): void {
    if (!this.podeSalvar()) return;
    this.salvando.set(true);

    const orcamentoNum = this.orcamento().trim() ? Number(this.orcamento().replace(',', '.')) : null;

    this.modalCtrl.dismiss(
      {
        nome: this.nome().trim(),
        cor: this.cor(),
        icone: this.icone(),
        dataPrevistaCompra: this.data() ? new Date(this.data() + 'T00:00:00') : null,
        orcamento: orcamentoNum !== null && !Number.isNaN(orcamentoNum) ? orcamentoNum : null,
      },
      'confirm',
    );
  }
}
