# Guia de configuração — Supabase na nuvem + Vercel

Todos os comandos e cliques necessários para o app sair do zero e ir ao ar.
Siga na ordem. Onde aparecer `SEU-PROJETO`, troque pelos seus valores.

> **Regra que vale para o guia inteiro:** existem duas chaves com nomes parecidos e
> consequências opostas. A **anon key** é pública e pode ir para o navegador. A
> **service_role key** ignora todo o RLS e dá acesso total ao banco — ela nunca entra
> no Angular, nunca vai para a Vercel e nunca aparece num print de tela.

---

## 1. Criar o projeto Supabase

1. Entre em <https://supabase.com> e crie uma conta (ou faça login).
2. **New project**:
   - **Name:** `minha-lista`
   - **Database Password:** gere uma senha forte e **guarde num gerenciador de senhas**.
     Ela não é a sua senha de login — é a senha do Postgres, e o Supabase não a mostra de novo.
   - **Region:** `South America (São Paulo)` — é a mais perto, e mantém os dados no Brasil.
3. Espere terminar de provisionar (~2 minutos).

---

## 2. Pegar as chaves

No painel do projeto: **Project Settings → API**.

| O que copiar | Onde usar |
|---|---|
| **Project URL** (`https://xxxx.supabase.co`) | `NG_APP_SUPABASE_URL` |
| **anon / public key** | `NG_APP_SUPABASE_ANON_KEY` |
| **service_role key** | **Em lugar nenhum agora.** Só nas Edge Functions, na Fase 3. |

Anote também o **Reference ID** (em **Project Settings → General**) — é o `SEU-REF-ID` do passo 4.

---

## 3. Preencher o `.env` local

```bash
cp .env.example .env
```

Abra o `.env` e preencha:

```
NG_APP_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NG_APP_SUPABASE_ANON_KEY=cole_a_anon_key_aqui
NG_APP_VAPID_PUBLIC_KEY=
```

Deixe `NG_APP_VAPID_PUBLIC_KEY` vazio — ela só é usada na Fase 4 (notificações).

O `.env` está no `.gitignore`. Confira antes de qualquer commit:

```bash
git check-ignore -v .env
```

Se esse comando não imprimir nada, **pare**: o `.env` seria versionado.

---

## 4. Aplicar as migrações no banco

Faça login e ligue a pasta ao seu projeto:

```bash
npx supabase login
npx supabase link --project-ref SEU-REF-ID
```

O `link` pede a **Database Password** do passo 1.

Veja o que será aplicado antes de aplicar:

```bash
npx supabase db diff --linked
```

Aplique:

```bash
npx supabase db push
```

Isso roda, em ordem:

| Migração | O que faz |
|---|---|
| `20260716120000_perfis_categorias_produtos.sql` | Tabelas `perfis`, `categorias`, `produtos` + gatilho que cria o perfil no cadastro |
| `20260716120100_seed_catalogo.sql` | 12 categorias e ~170 produtos brasileiros no catálogo global |
| `20260716120200_rls_catalogo.sql` | **RLS** — as políticas que impedem uma pessoa de ler o dado da outra |

Confirme que o catálogo entrou (**SQL Editor** no painel):

```sql
select c.nome as categoria, count(p.id) as produtos
from public.categorias c
left join public.produtos p on p.id_categoria = c.id
where c.id_usuario is null
group by c.nome, c.ordem
order by c.ordem;
```

Confirme que **nenhuma tabela ficou sem RLS** — este resultado tem que vir **vazio**:

```sql
select tablename
from pg_tables
where schemaname = 'public' and rowsecurity = false;
```

---

## 5. Configurar a autenticação

**Authentication → URL Configuration:**

- **Site URL:** `http://localhost:4200` (troque para a URL da Vercel depois do passo 7)
- **Redirect URLs:** adicione **URLs exatas**, uma por linha:
  ```
  http://localhost:4200/listas
  http://localhost:4200/nova-senha
  ```
  Depois do deploy, acrescente as mesmas duas com o domínio da Vercel.

> Nunca use curinga (`https://*.vercel.app`) aqui. Um redirect aberto deixa um link
> malicioso devolver o token de sessão da pessoa para outro domínio.

**Authentication → Sign In / Providers → Email:**

- **Confirm email:** ligado.
- **Secure password change:** ligado.
- **Minimum password length:** `8`
- **Password Requirements:** `Letters and digits`

**Authentication → Policies (ou Attack Protection):**

- **Leaked password protection:** ligado. Compara a senha com a base do Have I Been Pwned
  e barra senhas já vazadas. É de graça e evita a maior parte das invasões de conta.

---

## 6. Rodar localmente contra a nuvem

```bash
npm start
```

Abra <http://localhost:4200>. Teste o caminho completo:

1. **Criar conta** → preencha nome, e-mail e senha (8+ caracteres, com letra e número).
2. O botão só habilita depois de aceitar os termos — é o consentimento exigido pela LGPD.
3. Confirme o e-mail que chegou na sua caixa (veja o spam).
4. **Entrar** → você cai em "Minhas listas" com seu nome no topo.

Confira no painel (**Table Editor → perfis**) que o perfil foi criado sozinho, com o nome certo.

**Teste que o RLS está de pé** — o mais importante deste guia. No **SQL Editor**:

```sql
-- Deve retornar as suas linhas: o SQL Editor roda como service_role e ignora o RLS.
select id, nome_exibicao from public.perfis;
```

Agora prove pelo lado do cliente: crie uma **segunda conta** numa janela anônima e confirme
que ela **não** enxerga o perfil da primeira em "Minhas listas".

---

## 7. Publicar na Vercel

```bash
npm i -g vercel
vercel login
vercel link
```

Cadastre as variáveis (a Vercel pergunta o valor e não o mostra no log):

```bash
vercel env add NG_APP_SUPABASE_URL production
vercel env add NG_APP_SUPABASE_ANON_KEY production
```

Repita para `preview` se quiser testar branches:

```bash
vercel env add NG_APP_SUPABASE_URL preview
vercel env add NG_APP_SUPABASE_ANON_KEY preview
```

Publique:

```bash
vercel --prod
```

O `vercel.json` já cuida de:

- **`outputDirectory`** apontando para `dist/lista-compras/browser`
- **rewrite de SPA** (rota funda dá F5 sem 404)
- **CSP** travando `connect-src` só no seu Supabase
- **`Permissions-Policy`** liberando só o microfone (Fase 4), bloqueando câmera, GPS e pagamento
- **HSTS**, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`
- **`no-cache`** no `index.html` e no `ngsw.json`, para a atualização do PWA chegar na hora

**Depois do primeiro deploy**, volte ao passo 5 e acrescente o domínio da Vercel no
**Site URL** e nas **Redirect URLs**. Sem isso, o link de confirmação de e-mail leva a
pessoa para `localhost`.

---

## 8. Conferir a segurança antes de considerar pronto

No painel: **Advisors → Security Advisor**. Resolva tudo que aparecer.

```bash
npx supabase db lint --linked
```

E a checagem manual que nenhuma ferramenta faz por você:

```bash
# A service_role key não pode existir em lugar nenhum do frontend.
# Este comando tem que não achar nada:
grep -ri "service_role" src/
```

- [ ] Nenhuma tabela com `rowsecurity = false` (consulta do passo 4)
- [ ] `grep` acima sem resultado
- [ ] `.env` ignorado pelo git (`git check-ignore -v .env`)
- [ ] Redirect URLs sem curinga
- [ ] Leaked password protection ligado

---

## Comandos do dia a dia

| Comando | Para quê |
|---|---|
| `npm start` | Roda o app em <http://localhost:4200> |
| `npm run build` | Build de produção (gera o `environment.ts` antes) |
| `npm test` | Testes unitários |
| `npx supabase db push` | Aplica migrações novas no banco da nuvem |
| `npx supabase db diff --linked` | Mostra o que mudou antes de aplicar |
| `npx supabase test db` | Testes de RLS (**precisa do Docker Desktop ligado**) |
| `vercel --prod` | Publica |

### Rodar os testes de RLS

`supabase/tests/rls_catalogo.test.sql` prova que uma pessoa não lê nem edita o dado da
outra. Ele roda num banco local descartável, e por isso precisa do **Docker Desktop aberto**:

```bash
npx supabase start     # sobe o banco local (primeira vez baixa as imagens)
npx supabase test db   # roda os testes
npx supabase stop      # derruba quando terminar
```

Vale abrir o Docker só para isso: é a única coisa que separa "acho que o RLS está certo"
de "está provado que está".
