# Deploy — Cloudflare Pages + domínio próprio

O site é estático (Vite gera a pasta `dist/`). Ele é publicado no **Cloudflare Pages**
(plano gratuito), com deploy automático a cada push no `main`. A única parte que roda no
servidor é a função `functions/api/instagram.ts`, que esconde o token do Instagram.

```
GitHub (main) ──push──► Cloudflare Pages ──► https://seudominio.org.br
                          ├─ build: npm run build → dist/
                          ├─ public/_headers (cache e segurança)
                          └─ functions/api/instagram.ts  →  GET /api/instagram
```

**Custo:** R$ 0 de hospedagem + o domínio no Registro.br (cerca de R$ 40/ano).

---

## 1. Criar o projeto no Cloudflare Pages (uma vez)

1. Crie uma conta gratuita em <https://dash.cloudflare.com/sign-up>.
2. Vá em **Workers & Pages → Create → Pages → Connect to Git**, autorize o GitHub e escolha
   o repositório `ufrpe-aprimora-rede`.
3. Configure o build:

   | Campo | Valor |
   |---|---|
   | Production branch | `main` |
   | Framework preset | `Vite` |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Root directory | *(vazio)* |

   A versão do Node vem do arquivo `.node-version` (22).
4. Em **Environment variables**, adicione as variáveis de produção (e também de *Preview*,
   se quiser):

   | Nome | Tipo | Valor |
   |---|---|---|
   | `VITE_ASSESSORIA_WEBHOOK_URL` | Text | URL do Apps Script / webhook do formulário (opcional) |
   | `INSTAGRAM_ACCESS_TOKEN` | **Secret** (Encrypt) | Token de longa duração do Instagram (opcional) |

   > `VITE_*` entra no JavaScript público durante o build. Só o `INSTAGRAM_ACCESS_TOKEN` é
   > secreto, porque ele é lido apenas pela Function, no servidor.
5. Clique em **Save and Deploy**. Em ~1 minuto o site estará em
   `https://<nome-do-projeto>.pages.dev`.

A partir daí:

- **push no `main`** → deploy de produção automático;
- **push em outra branch / PR** → deploy de *preview* com URL própria (comentada no PR);
- **rollback**: em *Deployments*, escolha um deploy antigo → *Rollback to this deployment*.

Os endereços `*.pages.dev` recebem `X-Robots-Tag: noindex` (ver `public/_headers`), então só
o domínio próprio aparece no Google.

## 2. Domínio próprio

### 2a. Domínio `.br` (Registro.br)

1. Registre o domínio em <https://registro.br> (`.org.br` pede CNPJ da instituição;
   `.com.br` aceita CPF).
2. No Cloudflare: **Add a domain** → digite o domínio → plano **Free**. O Cloudflare mostra
   dois *nameservers* (ex.: `xxx.ns.cloudflare.com`).
3. No Registro.br: **Domínio → DNS → Alterar servidores DNS** e cole os dois nameservers.
   A propagação leva de minutos a algumas horas.
4. No projeto do Pages: **Custom domains → Set up a custom domain** → adicione
   `seudominio.org.br` e depois `www.seudominio.org.br`. Os registros DNS e o certificado
   HTTPS são criados automaticamente.
5. (Opcional) Redirecionar `www` → domínio raiz: **Rules → Redirect Rules → Create rule**,
   template *Redirect from WWW to root*.

### 2b. Subdomínio da UFRPE (ex.: `aprimorarede.ufrpe.br`)

Se a STD aceitar apontar um subdomínio para o Cloudflare:

1. No Pages: **Custom domains** → adicione `aprimorarede.ufrpe.br`.
2. Peça à STD um registro DNS **CNAME** `aprimorarede` → `<nome-do-projeto>.pages.dev`.
   O Cloudflare valida e emite o HTTPS sozinho.

## 3. Feed do Instagram

1. A conta `@aprimorarede.ufrpe` precisa ser **Business ou Creator**.
2. Em <https://developers.facebook.com>, crie um app com o produto **Instagram** (*API with
   Instagram Login*) e gere um **token de longa duração** (vale 60 dias).
3. Salve o token como secret `INSTAGRAM_ACCESS_TOKEN` no Pages (passo 1.4) e faça um novo
   deploy (*Deployments → Retry deployment*), porque variáveis só valem a partir do próximo
   deploy.
4. **Renovação:** o token expira em 60 dias. Antes disso, renove-o com
   `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<TOKEN>`
   e atualize o secret. Se o token expirar, o site volta a mostrar os cards de fallback.
   Nada quebra.

A Function guarda a resposta em cache por 1 hora. Sem token, ela responde `204` e o site
mostra os cards de fallback.

## 4. Testar localmente com a Function

`npm run dev` não executa as Functions, então o feed aparece sempre em modo fallback. Para
testar o ambiente igual ao de produção:

```bash
npm run build
echo "INSTAGRAM_ACCESS_TOKEN=<token>" > .dev.vars   # ignorado pelo git
npx wrangler pages dev dist
```

## 5. Deploy manual (sem integração com GitHub)

```bash
npx wrangler login
npm run build
npx wrangler pages deploy dist --project-name <nome-do-projeto>
```

## Arquivos relacionados

| Arquivo | Função |
|---|---|
| `public/_headers` | Headers de segurança (CSP, HSTS etc.) e cache longo para `/assets/*` |
| `functions/api/instagram.ts` | Proxy do Instagram com cache (roda no Cloudflare) |
| `.node-version` | Versão do Node usada no build |
| `.env.example` | Variáveis de build |
