import { Injectable, computed, inject, signal } from '@angular/core';
import { Session, User } from '@supabase/supabase-js';

import { ServicoSupabase } from './servico-supabase';
import { traduzirErroAuth } from './traduzir-erro-auth';

/** Resultado de uma operacao de autenticacao, ja com a mensagem pronta para a tela. */
export interface ResultadoAuth {
  readonly ok: boolean;
  readonly mensagem?: string;
}

/**
 * Sessao da pessoa logada, exposta como signals.
 *
 * A sessao vem do Supabase e e renovada sozinha. Nada aqui decide permissao:
 * quem autoriza leitura e escrita e o RLS do Postgres. Este servico apenas
 * responde "quem esta logado" para a interface e para a guarda de rota.
 */
@Injectable({ providedIn: 'root' })
export class ServicoAutenticacao {
  private readonly supabase = inject(ServicoSupabase).cliente;

  private readonly _sessao = signal<Session | null>(null);
  private readonly _carregando = signal(true);

  readonly sessao = this._sessao.asReadonly();
  readonly carregando = this._carregando.asReadonly();
  readonly usuarioAtual = computed<User | null>(() => this._sessao()?.user ?? null);
  readonly autenticado = computed(() => this._sessao() !== null);

  /**
   * Resolve quando a sessao inicial terminou de carregar.
   *
   * A guarda de rota espera por isso. Sem essa espera, um F5 numa rota
   * protegida joga a pessoa para o login antes do Supabase ler a sessao
   * do storage — ela e deslogada visualmente sem nunca ter saido.
   */
  readonly prontidao: Promise<void>;

  constructor() {
    this.prontidao = this.supabase.auth.getSession().then(({ data }) => {
      this._sessao.set(data.session);
      this._carregando.set(false);
    });

    // Cobre login, logout, renovacao de token e a troca do `code` do PKCE
    // quando a pessoa chega por um link de e-mail.
    this.supabase.auth.onAuthStateChange((_evento, sessao) => {
      this._sessao.set(sessao);
      this._carregando.set(false);
    });
  }

  async cadastrar(email: string, senha: string, nomeExibicao: string): Promise<ResultadoAuth> {
    const { error } = await this.supabase.auth.signUp({
      email,
      password: senha,
      options: {
        // Lido pelo gatilho criar_perfil_para_novo_usuario no banco.
        // aceitou_termos: o botao de cadastro so habilita com o aceite marcado,
        // entao todo cadastro que chega aqui consentiu. O gatilho transforma
        // essa intencao no carimbo aceitou_termos_em — a prova exigida pela LGPD.
        data: { nome_exibicao: nomeExibicao, aceitou_termos: true },
        emailRedirectTo: `${window.location.origin}/listas`,
      },
    });

    if (error) {
      return { ok: false, mensagem: traduzirErroAuth(error) };
    }
    return {
      ok: true,
      mensagem: 'Conta criada. Confirme o e-mail que enviamos para poder entrar.',
    };
  }

  async entrar(email: string, senha: string): Promise<ResultadoAuth> {
    const { error } = await this.supabase.auth.signInWithPassword({ email, password: senha });
    if (error) {
      return { ok: false, mensagem: traduzirErroAuth(error) };
    }
    return { ok: true };
  }

  async sair(): Promise<void> {
    await this.supabase.auth.signOut();
    this._sessao.set(null);
  }

  /**
   * Dispara o e-mail de recuperacao.
   *
   * Sempre responde sucesso, mesmo se o e-mail nao existir: a resposta nao pode
   * servir de consulta para descobrir quem tem conta no app.
   */
  async enviarRecuperacaoSenha(email: string): Promise<ResultadoAuth> {
    await this.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/nova-senha`,
    });
    return {
      ok: true,
      mensagem: 'Se houver uma conta com este e-mail, o link de recuperacao chega em instantes.',
    };
  }

  async definirNovaSenha(senha: string): Promise<ResultadoAuth> {
    const { error } = await this.supabase.auth.updateUser({ password: senha });
    if (error) {
      return { ok: false, mensagem: traduzirErroAuth(error) };
    }
    return { ok: true, mensagem: 'Senha atualizada.' };
  }
}
