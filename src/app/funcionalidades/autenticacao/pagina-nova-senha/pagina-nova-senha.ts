import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonNote,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';

import { ServicoAutenticacao } from '../../../nucleo/servicos/servico-autenticacao';

/**
 * Destino do link de recuperacao de senha.
 *
 * Quando a pessoa chega aqui pelo e-mail, o supabase-js ja trocou o `code` do
 * PKCE por uma sessao temporaria — por isso updateUser funciona sem a senha
 * antiga. Se ela abriu a URL direto, sem sessao, nao ha o que atualizar.
 */
@Component({
  selector: 'app-pagina-nova-senha',
  imports: [
    FormsModule,
    RouterLink,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonInput,
    IonButton,
    IonText,
    IonNote,
  ],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title>Nova senha</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="ion-padding">
      <div class="moldura">
        @if (autenticacao.autenticado()) {
          <p class="explicacao">Escolha a senha que voce vai usar para entrar.</p>

          <form (ngSubmit)="salvar()">
            <ion-input
              label="Nova senha"
              labelPlacement="floating"
              fill="outline"
              type="password"
              autocomplete="new-password"
              [clearOnEdit]="false"
              [value]="senha()"
              (ionInput)="senha.set($any($event.target).value)"
            ></ion-input>
            <ion-note class="dica">Pelo menos 8 caracteres, com letras e numeros.</ion-note>

            @if (erro()) {
              <ion-text color="danger" role="alert"><p>{{ erro() }}</p></ion-text>
            }

            <ion-button
              type="submit"
              expand="block"
              size="large"
              [disabled]="!senhaValida() || salvando()"
              class="ion-margin-top"
            >
              Salvar senha
            </ion-button>
          </form>
        } @else {
          <ion-text color="danger" role="alert">
            <p>
              Este link de recuperacao expirou ou ja foi usado. Volte para a tela de entrada e peca
              um novo.
            </p>
          </ion-text>
          <ion-button expand="block" fill="outline" routerLink="/entrar">
            Voltar para a entrada
          </ion-button>
        }
      </div>
    </ion-content>
  `,
  styles: `
    .moldura {
      max-width: 420px;
      margin: 0 auto;
      padding-top: 2rem;
    }
    .explicacao {
      margin: 0 0 1.5rem;
      color: var(--ion-color-medium);
    }
    .dica {
      display: block;
      margin: 0.5rem 0.25rem 0;
      font-size: 0.8rem;
    }
  `,
})
export class PaginaNovaSenha {
  protected readonly autenticacao = inject(ServicoAutenticacao);
  private readonly router = inject(Router);

  protected readonly senha = signal('');
  protected readonly salvando = signal(false);
  protected readonly erro = signal('');

  protected readonly senhaValida = computed(
    () => this.senha().length >= 8 && /[a-zA-Z]/.test(this.senha()) && /\d/.test(this.senha()),
  );

  protected async salvar(): Promise<void> {
    if (!this.senhaValida() || this.salvando()) return;

    this.salvando.set(true);
    this.erro.set('');
    const resultado = await this.autenticacao.definirNovaSenha(this.senha());
    this.salvando.set(false);

    if (!resultado.ok) {
      this.erro.set(resultado.mensagem ?? 'Nao consegui salvar a senha.');
      return;
    }
    await this.router.navigateByUrl('/listas');
  }
}
