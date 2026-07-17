import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { addIcons } from 'ionicons';
import { basketOutline } from 'ionicons/icons';
import {
  IonButton,
  IonContent,
  IonIcon,
  IonInput,
  IonLabel,
  IonNote,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonText,
} from '@ionic/angular/standalone';

import { ServicoAutenticacao } from '../../../nucleo/servicos/servico-autenticacao';

type Aba = 'entrar' | 'cadastrar';

/**
 * Porta de entrada do app.
 *
 * Uma tela so, com duas abas: quem ja tem conta entra, quem nao tem cria.
 * Mandar uma pessoa leiga procurar o link de cadastro em outra pagina e o
 * jeito mais facil de perde-la.
 */
@Component({
  selector: 'app-pagina-entrar',
  imports: [
    FormsModule,
    IonContent,
    IonSegment,
    IonSegmentButton,
    IonInput,
    IonButton,
    IonText,
    IonNote,
    IonIcon,
    IonLabel,
    IonSpinner,
  ],
  templateUrl: './pagina-entrar.html',
  styleUrl: './pagina-entrar.scss',
})
export class PaginaEntrar {
  private readonly autenticacao = inject(ServicoAutenticacao);
  private readonly router = inject(Router);

  protected readonly aba = signal<Aba>('entrar');
  protected readonly email = signal('');
  protected readonly senha = signal('');
  protected readonly nome = signal('');
  protected readonly aceitouTermos = signal(false);

  protected readonly enviando = signal(false);
  protected readonly erro = signal('');
  protected readonly aviso = signal('');

  protected readonly emailValido = computed(() => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(this.email()));
  protected readonly senhaValida = computed(
    () => this.senha().length >= 8 && /[a-zA-Z]/.test(this.senha()) && /\d/.test(this.senha()),
  );

  protected readonly podeEnviar = computed(() => {
    if (this.enviando() || !this.emailValido() || !this.senhaValida()) return false;
    if (this.aba() === 'cadastrar') {
      return this.nome().trim().length >= 2 && this.aceitouTermos();
    }
    return true;
  });

  constructor() {
    addIcons({ basketOutline });
  }

  protected trocarAba(aba: Aba): void {
    this.aba.set(aba);
    this.erro.set('');
    this.aviso.set('');
  }

  protected async enviar(): Promise<void> {
    if (!this.podeEnviar()) return;

    this.enviando.set(true);
    this.erro.set('');
    this.aviso.set('');

    const resultado =
      this.aba() === 'entrar'
        ? await this.autenticacao.entrar(this.email().trim(), this.senha())
        : await this.autenticacao.cadastrar(this.email().trim(), this.senha(), this.nome().trim());

    this.enviando.set(false);

    if (!resultado.ok) {
      this.erro.set(resultado.mensagem ?? 'Nao consegui completar a acao.');
      return;
    }

    if (this.aba() === 'cadastrar') {
      this.aviso.set(resultado.mensagem ?? '');
      this.senha.set('');
      return;
    }

    await this.router.navigateByUrl('/listas');
  }

  protected async recuperarSenha(): Promise<void> {
    if (!this.emailValido()) {
      this.erro.set('Digite seu e-mail acima para receber o link de recuperacao.');
      return;
    }
    this.enviando.set(true);
    const resultado = await this.autenticacao.enviarRecuperacaoSenha(this.email().trim());
    this.enviando.set(false);
    this.erro.set('');
    this.aviso.set(resultado.mensagem ?? '');
  }
}
