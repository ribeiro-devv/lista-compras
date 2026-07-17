import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { logOutOutline } from 'ionicons/icons';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';

import { ServicoAutenticacao } from '../../../nucleo/servicos/servico-autenticacao';

/**
 * Tela inicial: as listas da pessoa.
 * Os cards de lista chegam na Fase 2, junto com modelos e repositorios.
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
    IonText,
  ],
  template: `
    <ion-header [translucent]="true">
      <ion-toolbar color="primary">
        <ion-title>Minhas listas</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="sair()" aria-label="Sair da conta">
            <ion-icon slot="icon-only" name="log-out-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content [fullscreen]="true" class="ion-padding">
      <ion-text>
        <p>Ola, {{ nomeDaPessoa() }}.</p>
        <p>Fundacao pronta. As listas aparecem aqui na proxima fase.</p>
      </ion-text>
    </ion-content>
  `,
})
export class PaginaListas {
  private readonly autenticacao = inject(ServicoAutenticacao);
  private readonly router = inject(Router);

  constructor() {
    addIcons({ logOutOutline });
  }

  protected nomeDaPessoa(): string {
    const usuario = this.autenticacao.usuarioAtual();
    return (usuario?.user_metadata?.['nome_exibicao'] as string) ?? usuario?.email ?? '';
  }

  protected async sair(): Promise<void> {
    await this.autenticacao.sair();
    await this.router.navigateByUrl('/entrar');
  }
}
