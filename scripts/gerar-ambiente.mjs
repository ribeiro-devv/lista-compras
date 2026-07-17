/**
 * Gera src/environments/environment.ts a partir das variaveis de ambiente.
 *
 * Roda no prebuild/prestart. Falha o build se faltar variavel obrigatoria —
 * melhor quebrar aqui do que subir para a Vercel um app que nao conecta.
 *
 * Nenhuma chave secreta passa por aqui: apenas valores publicos que podem
 * viver no bundle (URL do Supabase, anon key, chave VAPID publica).
 * A service_role key e a VAPID privada ficam nos secrets das Edge Functions.
 */
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const raizProjeto = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const caminhoSaida = resolve(raizProjeto, 'src/environments/environment.ts');
const caminhoEnv = resolve(raizProjeto, '.env');

const OBRIGATORIAS = ['NG_APP_SUPABASE_URL', 'NG_APP_SUPABASE_ANON_KEY'];
const OPCIONAIS = ['NG_APP_VAPID_PUBLIC_KEY'];

/** Le o .env local sem dependencia externa. Na Vercel o arquivo nao existe: as variaveis vem do painel. */
function carregarArquivoEnv(caminho) {
  if (!existsSync(caminho)) return {};
  const valores = {};
  for (const linha of readFileSync(caminho, 'utf8').split('\n')) {
    const conteudo = linha.trim();
    if (!conteudo || conteudo.startsWith('#')) continue;
    const separador = conteudo.indexOf('=');
    if (separador === -1) continue;
    const chave = conteudo.slice(0, separador).trim();
    const valor = conteudo
      .slice(separador + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    valores[chave] = valor;
  }
  return valores;
}

const doArquivo = carregarArquivoEnv(caminhoEnv);
const ler = (chave) => process.env[chave] ?? doArquivo[chave] ?? '';

const faltando = OBRIGATORIAS.filter((chave) => !ler(chave));
if (faltando.length > 0) {
  console.error(
    [
      '',
      'ERRO: variaveis de ambiente obrigatorias nao definidas:',
      ...faltando.map((chave) => `  - ${chave}`),
      '',
      'Local:  copie .env.example para .env e preencha com os dados do seu projeto Supabase.',
      'Vercel: cadastre em Settings > Environment Variables.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

const producao = process.env['NODE_ENV'] === 'production' || process.argv.includes('--producao');

const conteudo = `// ARQUIVO GERADO POR scripts/gerar-ambiente.mjs — NAO EDITE E NAO VERSIONE.
// Regenere com: npm run ambiente
export const ambiente = {
  producao: ${producao},
  supabaseUrl: ${JSON.stringify(ler('NG_APP_SUPABASE_URL'))},
  supabaseAnonKey: ${JSON.stringify(ler('NG_APP_SUPABASE_ANON_KEY'))},
  vapidPublicKey: ${JSON.stringify(ler('NG_APP_VAPID_PUBLIC_KEY'))},
} as const;
`;

mkdirSync(dirname(caminhoSaida), { recursive: true });
writeFileSync(caminhoSaida, conteudo, 'utf8');

const ausentesOpcionais = OPCIONAIS.filter((chave) => !ler(chave));
console.log(
  `environment.ts gerado (producao=${producao})` +
    (ausentesOpcionais.length ? ` — sem: ${ausentesOpcionais.join(', ')}` : ''),
);
