import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import {
  addOutline,
  basketOutline,
  logOutOutline,
  cartOutline,
  calendarOutline,
  ellipsisVertical,
  createOutline,
  trashOutline,
  archiveOutline,
} from 'ionicons/icons';
import {
  ActionSheetController,
  AlertController,
  IonButton,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonSpinner,
  IonTitle,
  IonToolbar,
  ModalController,
} from '@ionic/angular/standalone';

import { Lista } from '../../../nucleo/modelos/lista';
import { ServicoAutenticacao } from '../../../nucleo/servicos/servico-autenticacao';
import { RepositorioListas } from '../../../nucleo/repositorios/repositorio-listas';
import { formatarData, formatarReais } from '../../../nucleo/servicos/formato';
import { ModalEditarLista } from '../modal-editar-lista/modal-editar-lista';

/**
 * Tela inicial: os cards das listas da pessoa.
 *
 * A logica de calculo mora no modelo Lista; aqui so orquestramos carregar,
 * criar, editar e abrir. Estado em signals, sem store externo — o volume de
 * dados de um app de lista de compras nao justifica mais que isso.
 */
@Component({
  selector: 'app-pagina-listas',
  imports: [
    IonHeader,
    IonToolbar,
    IonTitle,
    IonButtons,
    IonButton,
    IonIcon,
    IonContent,
    IonFab,
    IonFabButton,
    IonSpinner,
    IonProgressBar,
    IonRefresher,
    IonRefresherContent,
  ],
  templateUrl: './pagina-listas.html',
  styleUrl: './pagina-listas.scss',
})
export class PaginaListas implements OnInit {
  private readonly autenticacao = inject(ServicoAutenticacao);
  private readonly repositorio = inject(RepositorioListas);
  private readonly modalCtrl = inject(ModalController);
  private readonly actionSheetCtrl = inject(ActionSheetController);
  private readonly alertCtrl = inject(AlertController);
  private readonly router = inject(Router);

  protected readonly listas = signal<Lista[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal('');

  protected readonly temListas = computed(() => this.listas().length > 0);
  protected readonly formatarReais = formatarReais;
  protected readonly formatarData = formatarData;

  constructor() {
    addIcons({
      addOutline,
      basketOutline,
      logOutOutline,
      cartOutline,
      calendarOutline,
      ellipsisVertical,
      createOutline,
      trashOutline,
      archiveOutline,
    });
  }

  ngOnInit(): void {
    void this.carregar();
  }

  protected nomeDaPessoa(): string {
    const usuario = this.autenticacao.usuarioAtual();
    return (usuario?.user_metadata?.['nome_exibicao'] as string) ?? usuario?.email ?? '';
  }

  private async carregar(): Promise<void> {
    const usuario = this.autenticacao.usuarioAtual();
    if (!usuario) return;

    this.erro.set('');
    try {
      this.listas.set(await this.repositorio.listarMinhas(usuario.id));
    } catch {
      this.erro.set('Não consegui carregar suas listas. Verifique a conexão.');
    } finally {
      this.carregando.set(false);
    }
  }

  protected async recarregar(evento: CustomEvent): Promise<void> {
    await this.carregar();
    (evento.target as HTMLIonRefresherElement).complete();
  }

  protected abrir(lista: Lista): void {
    void this.router.navigate(['/listas', lista.id]);
  }

  protected async novaLista(): Promise<void> {
    const modal = await this.modalCtrl.create({ component: ModalEditarLista });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role !== 'confirm' || !data) return;

    const usuario = this.autenticacao.usuarioAtual();
    if (!usuario) return;

    const nova = new Lista(
      crypto.randomUUID(),
      new Date(),
      data.nome,
      usuario.id,
      data.cor,
      data.icone,
      data.dataPrevistaCompra,
      'ativa',
      data.orcamento,
    );

    try {
      const criada = await this.repositorio.criar(nova);
      void this.router.navigate(['/listas', criada.id]);
    } catch {
      await this.mostrarErro('Não consegui criar a lista. Tente novamente.');
    }
  }

  protected async abrirOpcoes(lista: Lista, evento: Event): Promise<void> {
    evento.stopPropagation();
    if (lista.papel !== 'dono' && lista.papel !== 'editor') return;

    const sheet = await this.actionSheetCtrl.create({
      header: lista.nome,
      buttons: [
        {
          text: 'Editar',
          icon: 'create-outline',
          handler: () => void this.editar(lista),
        },
        ...(lista.papel === 'dono'
          ? [
              {
                text: 'Excluir',
                icon: 'trash-outline',
                role: 'destructive',
                handler: () => void this.excluir(lista),
              },
            ]
          : []),
        { text: 'Cancelar', role: 'cancel' },
      ],
    });
    await sheet.present();
  }

  private async editar(lista: Lista): Promise<void> {
    const modal = await this.modalCtrl.create({
      component: ModalEditarLista,
      componentProps: { lista },
    });
    await modal.present();
    const { data, role } = await modal.onWillDismiss();
    if (role !== 'confirm' || !data) return;

    lista.nome = data.nome;
    lista.cor = data.cor;
    lista.icone = data.icone;
    lista.dataPrevistaCompra = data.dataPrevistaCompra;
    lista.orcamento = data.orcamento;

    try {
      await this.repositorio.atualizar(lista);
      this.listas.set([...this.listas()]);
    } catch {
      await this.mostrarErro('Não consegui salvar as alterações.');
    }
  }

  private async excluir(lista: Lista): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: 'Excluir lista',
      message: `Apagar "${lista.nome}" e todos os seus itens? Isso não pode ser desfeito.`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Excluir',
          role: 'destructive',
          handler: () => void this.confirmarExclusao(lista),
        },
      ],
    });
    await alerta.present();
  }

  private async confirmarExclusao(lista: Lista): Promise<void> {
    try {
      await this.repositorio.remover(lista.id);
      this.listas.set(this.listas().filter((l) => l.id !== lista.id));
    } catch {
      await this.mostrarErro('Não consegui excluir a lista.');
    }
  }

  private async mostrarErro(mensagem: string): Promise<void> {
    const alerta = await this.alertCtrl.create({
      header: 'Ops',
      message: mensagem,
      buttons: ['Entendi'],
    });
    await alerta.present();
  }

  protected async sair(): Promise<void> {
    await this.autenticacao.sair();
    await this.router.navigateByUrl('/entrar');
  }
}
