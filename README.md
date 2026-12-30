# Leituras do Thilfa

Site da estante do Thilfa: busca livre para qualquer visitante, seções, curtidas anônimas, área do administrador e painel de tráfego.
Roda no Cloudflare (Workers + banco D1). Sem framework: HTML, CSS e JavaScript.

## Publicar

1. Este repositório já está pronto.
2. Em https://dash.cloudflare.com, abra **Workers & Pages**, crie uma aplicação importando este repositório (`thilfa/leituras-thilfa`) e publique com o comando `npx wrangler deploy`. O banco é criado na primeira publicação e os 61 livros entram no primeiro acesso.
3. Na aplicação criada, em **Settings > Variables and Secrets**, adicione um segredo chamado `ADMIN_SENHA` com uma senha longa. Sem ele, a área do administrador fica fechada.
4. Entre em `seu-endereco/admin`. O endereço provisório é https://leituras-thilfa.thilfa.workers.dev
5. Para usar `leiturasdothilfa.com.br`, adicione o domínio em **Settings > Domains & Routes** (ele precisa estar com o DNS no Cloudflare) e desligue o GitHub Pages nas configurações do repositório.

Se o banco não for criado sozinho (o recurso é beta): `npx wrangler d1 create leituras-do-thilfa` e cole o `database_id` em `wrangler.jsonc`.

## Enquanto o Cloudflare não entra

O GitHub Pages mostra `public/` como vitrine: busca, seções e livros funcionam, mas sem curtidas, administrador ou tráfego. Os dados vêm de `public/livros.json`. O `index.html` da raiz só redireciona para lá.

## Rodar no computador

    npm install
    cp .dev.vars.exemplo .dev.vars
    npm run dev        # http://localhost:8787
    npm test           # em outro terminal

## Onde está cada coisa

- `public/index.html`, `public/app.js`: site público
- `public/admin.js`: livros, seções, tráfego, links de divulgação
- `src/worker.js`: API, login, medição de tráfego, prévia dos livros nas redes
- `src/livros.json`: carga inicial. Depois da primeira publicação, quem manda é o banco; edite pela área do administrador.

## Privacidade

O IP nunca é gravado. Ele vira um código embaralhado que muda todo dia, só para não contar a mesma pessoa duas vezes no dia. Cidade e estado vêm da conexão, de forma aproximada. As curtidas usam um número aleatório guardado no aparelho do visitante. As visitas do administrador conectado não são contadas.
