import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

import { ambiente } from '../../../environments/environment';

/**
 * Dono do unico cliente Supabase da aplicacao.
 *
 * Um cliente so: criar varios duplica o socket de Realtime e quebra a
 * renovacao automatica do token de sessao.
 *
 * Este cliente usa exclusivamente a anon key. Ela viaja no bundle e isso
 * e esperado — e uma chave publica. Quem decide o que cada pessoa pode ler
 * ou escrever e o RLS do Postgres, nao o segredo desta chave.
 * A service_role key jamais entra neste projeto Angular.
 */
@Injectable({ providedIn: 'root' })
export class ServicoSupabase {
  readonly cliente: SupabaseClient = createClient(
    ambiente.supabaseUrl,
    ambiente.supabaseAnonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // PKCE em vez do fluxo implicito: o link de e-mail traz um `code`
        // de uso unico, trocado por sessao com um verificador que so este
        // navegador tem. No fluxo implicito o token de acesso viaja inteiro
        // no fragmento da URL, onde vaza por historico e extensao.
        flowType: 'pkce',
        // Precisa ficar ligado para o PKCE trocar o `code` dos links de
        // confirmacao de e-mail e recuperacao de senha.
        detectSessionInUrl: true,
        storageKey: 'minha-lista-auth',
      },
    },
  );
}
