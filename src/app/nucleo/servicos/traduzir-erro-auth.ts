import { AuthError } from '@supabase/supabase-js';

/**
 * Traduz o erro do Supabase para uma frase que a pessoa entenda.
 *
 * "Invalid login credentials" nao ajuda ninguem no meio do corredor do mercado.
 *
 * Cuidado deliberado: as mensagens de login e de recuperacao NAO revelam se o
 * e-mail existe na base. Diferenciar "e-mail nao cadastrado" de "senha errada"
 * entrega ao atacante uma lista de quem tem conta no app.
 */
export function traduzirErroAuth(erro: unknown): string {
  if (!(erro instanceof AuthError)) {
    return 'Nao consegui completar a acao. Verifique sua conexao e tente de novo.';
  }

  const porCodigo: Record<string, string> = {
    invalid_credentials: 'E-mail ou senha incorretos.',
    email_not_confirmed:
      'Confirme seu e-mail antes de entrar. Procure a mensagem que enviamos (veja tambem o spam).',
    user_already_exists: 'Ja existe uma conta com este e-mail. Tente entrar.',
    email_exists: 'Ja existe uma conta com este e-mail. Tente entrar.',
    weak_password: 'Senha muito fraca. Use pelo menos 8 caracteres, com letras e numeros.',
    over_email_send_rate_limit:
      'Muitas tentativas seguidas. Espere alguns minutos antes de tentar de novo.',
    over_request_rate_limit:
      'Muitas tentativas seguidas. Espere alguns minutos antes de tentar de novo.',
    same_password: 'A nova senha precisa ser diferente da atual.',
    validation_failed: 'Confira os dados preenchidos.',
    otp_expired: 'Este link expirou. Peca um novo e-mail de recuperacao.',
  };

  if (erro.code && porCodigo[erro.code]) {
    return porCodigo[erro.code];
  }

  if (erro.status === 429) {
    return 'Muitas tentativas seguidas. Espere alguns minutos antes de tentar de novo.';
  }

  return 'Nao consegui completar a acao. Tente de novo em instantes.';
}
