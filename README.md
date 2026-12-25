# Minha Biblioteca

App pessoal para saber quais livros eu tenho, quais já li e qual vem agora.

## Como funciona

- `public/`: a tela do app (HTML, CSS e JavaScript, sem framework).
- `api/`: funções da Vercel. `sessao` faz o login, `dados` lê e grava, `capa` guarda as fotos de capa e `livros` busca capas em livrarias e bases abertas.
- Os dados ficam no Upstash Redis, em chaves que começam com `mb:`. Nenhum dado pessoal fica neste repositório.

## Variáveis na Vercel

| Nome | O que é |
| --- | --- |
| `APP_PASSWORD` | Senha do login |
| `KV_REST_API_URL` e `KV_REST_API_TOKEN` | Criadas pela Vercel ao conectar o banco Upstash |
| `GOOGLE_BOOKS_KEY` | Opcional, melhora a busca de capas |

## Primeiro uso

1. Entrar com a senha.
2. Tocar em "Escolher o arquivo" e escolher a cópia dos dados (`.json`).
