import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { ServicoAutenticacao } from '../servicos/servico-autenticacao';

/**
 * Protege as rotas internas.
 *
 * Espera a sessao inicial carregar antes de decidir — caso contrario um F5
 * numa rota protegida chuta a pessoa para o login enquanto o Supabase ainda
 * esta lendo a sessao do storage.
 *
 * Isto e conveniencia de navegacao, nao seguranca: quem barra acesso a dado e
 * o RLS. Mesmo que alguem force a rota, o banco nao devolve linha alguma.
 */
export const guardaAutenticacao: CanActivateFn = async (_rota, estado): Promise<boolean | UrlTree> => {
  const autenticacao = inject(ServicoAutenticacao);
  const router = inject(Router);

  await autenticacao.prontidao;

  if (autenticacao.autenticado()) {
    return true;
  }

  // Guarda o destino para devolver a pessoa ao lugar certo depois do login.
  return router.createUrlTree(['/entrar'], {
    queryParams: { destino: estado.url },
  });
};

/** Mantem quem ja esta logado longe da tela de login. */
export const guardaVisitante: CanActivateFn = async (): Promise<boolean | UrlTree> => {
  const autenticacao = inject(ServicoAutenticacao);
  const router = inject(Router);

  await autenticacao.prontidao;

  return autenticacao.autenticado() ? router.createUrlTree(['/listas']) : true;
};
