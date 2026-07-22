import { Routes } from '@angular/router';

import { guardaAutenticacao, guardaVisitante } from './nucleo/guardas/guarda-autenticacao';

export const rotas: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'listas',
  },
  {
    path: 'entrar',
    title: 'Entrar — Minha Lista',
    canActivate: [guardaVisitante],
    loadComponent: () =>
      import('./funcionalidades/autenticacao/pagina-entrar/pagina-entrar').then(
        (m) => m.PaginaEntrar,
      ),
  },
  {
    // Destino do link de recuperacao de senha. Sem guarda: a pessoa chega aqui
    // justamente porque nao consegue entrar, com uma sessao temporaria criada
    // pelo link do e-mail.
    path: 'nova-senha',
    title: 'Nova senha — Minha Lista',
    loadComponent: () =>
      import('./funcionalidades/autenticacao/pagina-nova-senha/pagina-nova-senha').then(
        (m) => m.PaginaNovaSenha,
      ),
  },
  {
    path: 'listas',
    title: 'Minhas listas — Minha Lista',
    canActivate: [guardaAutenticacao],
    loadComponent: () =>
      import('./funcionalidades/listas/pagina-listas/pagina-listas').then((m) => m.PaginaListas),
  },
  {
    path: 'listas/:id',
    title: 'Lista — Minha Lista',
    canActivate: [guardaAutenticacao],
    loadComponent: () =>
      import('./funcionalidades/detalhe-lista/pagina-detalhe-lista/pagina-detalhe-lista').then(
        (m) => m.PaginaDetalheLista,
      ),
  },
  {
    path: '**',
    redirectTo: 'listas',
  },
];
