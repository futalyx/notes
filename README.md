# Gestão de Notas

Aplicação de prova de conceito para criar, consultar, pesquisar, editar, fixar e
apagar notas. A interface usa Express e EJS; os dados são guardados apenas numa
base de dados PostgreSQL, sem ORM.

## Requisitos

- Node.js 20 ou superior;
- npm;
- PostgreSQL.

## Executar em local

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Copie o ficheiro de exemplo:

   ```bash
   cp .env.example .env
   ```

   No Windows PowerShell, pode usar:

   ```powershell
   Copy-Item .env.example .env
   ```

3. Crie uma base de dados PostgreSQL vazia, seguindo os passos abaixo, e ajuste
   `DATABASE_URL` no `.env`. Em alternativa, pode definir `DB_HOST`, `DB_PORT`,
   `DB_NAME`, `DB_USER` e `DB_PASSWORD`.

4. Configure `CSRF_SECRET` e `SESSION_SECRET` com valores distintos, longos e
   aleatórios. Em produção, cada um deve ter pelo menos 32 caracteres.

5. Arranque:

   ```bash
   npm start
   ```

6. Abra `http://localhost:3000` e crie uma conta.

No arranque, a aplicação executa `CREATE TABLE IF NOT EXISTS`. Não é necessário
um script manual de migração. São criadas as tabelas de utilizadores e sessões
e acrescentado o proprietário às notas existentes. Se o PostgreSQL estiver temporariamente
indisponível, o servidor continua a arrancar e tenta preparar novamente a
esquema a cada 30 segundos.

**Importante ao atualizar uma instalação existente:** as notas que ainda não
têm proprietário são atribuídas ao primeiro utilizador registado. Faça uma
cópia de segurança e, antes de disponibilizar o registo publicamente,
registe imediatamente a conta que deverá receber essas notas. Qualquer pessoa
que se registe primeiro poderá recebê-las. As notas criadas depois são
privadas da respetiva conta. A aplicação não inclui recuperação de
palavra-passe nem verificação de email.

### Criar a base de dados local

Com o PostgreSQL a correr e o comando `psql` instalado, execute no PowerShell,
na raiz do projeto:

```powershell
psql -h localhost -p 5432 -U postgres -d postgres -f .\scripts\criar-base-dados.sql
```

O comando pede a palavra-passe do administrador PostgreSQL, se necessária, e
depois pede duas vezes uma nova palavra-passe para `notas_app`. O administrador
precisa de privilégios `CREATEROLE` e `CREATEDB`. O script cria o utilizador
`notas_app` e a base de dados `notas`, pertencente a esse utilizador.

O script destina-se a uma instalação inicial: se o utilizador ou a base de
dados já existirem, termina com erro e não os altera nem apaga. Se for
interrompido, confirme quais os objetos que foram criados antes de repetir.
Não é necessário criar a tabela manualmente: a aplicação cria-a ao arrancar.

Para configurar a ligação no `.env`, pode comentar `DATABASE_URL` e usar os
parâmetros separados:

```dotenv
DB_HOST=localhost
DB_PORT=5432
DB_NAME=notas
DB_USER=notas_app
DB_PASSWORD=coloque_a_palavra_passe_escolhida
```

Substitua o valor de `DB_PASSWORD` pela palavra-passe escolhida e nunca
partilhe nem versione o ficheiro `.env`. Se preferir `DATABASE_URL`, codifique
os caracteres especiais do utilizador e da palavra-passe para utilização em URL.

## Rotas principais

- Autenticação: `/entrar`, `/registar` e `POST /sair`;
- Interface: `/`, `/notas/nova` e `/notas/:id` (requer sessão);
- API: `GET|POST /api/notas` e `GET|PUT|DELETE /api/notas/:id`;
- Diagnóstico: `GET /health`.

Ao criar uma nota na interface, a aplicação regressa à lista e apresenta uma
confirmação com uma ligação para a nota criada.

A API usa a mesma sessão da interface. Um cliente deve obter o formulário em
`GET /entrar`, conservar o cookie CSRF, enviar o formulário com o respetivo
campo `_csrf` e manter o cookie de sessão recebido. Após autenticação,
`GET /api/csrf` devolve `{ "csrfToken": "..." }`. Em pedidos `POST`, `PUT` e
`DELETE` da API, envie esse valor no cabeçalho `X-CSRF-Token` e conserve ambos
os cookies. Pedidos sem sessão recebem HTTP 401; pedidos de escrita sem token
CSRF válido recebem HTTP 403. Os cookies são credenciais: não os partilhe.

## Deploy no SiteGround

### 1. Criar a base de dados

1. No Site Tools, abra a área de ferramentas de desenvolvimento e crie uma base
   de dados PostgreSQL.
2. Crie um utilizador, atribua-lhe acesso à base de dados e guarde os dados
   ligados por uma password segura.
3. Confirme o hostname, a porta e o nome da base no painel. A aplicação não
   contém credenciais predefinidas.

### 2. Criar o Node.js Project

1. Em Site Tools, abra **Node.js Projects** e escolha **Criar aplicação**.
2. Selecione Node.js 20 ou superior.
3. Ligue a conta GitHub, selecione o repositório desta aplicação e o branch que
   pretende publicar.
4. Use a raiz do repositório como diretório da aplicação.
5. Configure `npm install` como instalação de dependências, caso o painel
   solicite um comando de build.
6. Use `npm start` como comando de arranque. A aplicação já espera por
   `process.env.PORT`.

### 3. Definir as variáveis de ambiente

Defina as variáveis no Node.js Project, nunca num ficheiro `.env` versionado:

| Variável | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `PORT` | Porta atribuída/solicitada pelo painel SiteGround |
| `DATABASE_URL` | URL de ligação completa do PostgreSQL criado |
| `CSRF_SECRET` | Segredo aleatório, com pelo menos 32 caracteres |
| `SESSION_SECRET` | Segredo aleatório diferente, com pelo menos 32 caracteres |

Em vez de `DATABASE_URL`, pode definir em separado `DB_HOST`, `DB_PORT`,
`DB_NAME`, `DB_USER` e `DB_PASSWORD`. Reinicie o serviço depois de alterar
estas variáveis.

Em produção, `trust proxy` é ativado para que a aplicação reconheça o pedido
HTTPS recebido através do proxy do SiteGround.

### 4. Publicar e verificar

1. Inicie o deploy pelo painel.
2. Consulte o log de instalação e de arranque. Deve aparecer:
   `[arranque] Gestão de Notas disponível...`.
3. Verifique também `[bd] Tabelas de notas, utilizadores e sessões disponíveis.`.
4. Abra `https://o-seu-dominio/health`.

Uma resposta saudável tem HTTP 200 e um corpo semelhante a:

```json
{
  "estado": "ok",
  "versao_node": "v20.18.0",
  "uptime_segundos": 42,
  "hora_servidor": "2026-01-01T12:00:00.000Z",
  "base_dados_ok": true
}
```

Se a base de dados não estiver acessível, a rota responde com HTTP 503 e
`"base_dados_ok": false`; consulte a mensagem de erro registada no log do
serviço.

## Testar o auto-deploy

1. Confirme que o repositório e o branch ligados estão corretos no Node.js
   Project.
2. Ative a opção de publicação automática do ramo, se o painel a disponibilizar.
3. Faça uma alteração pequena, por exemplo no texto do rodapé:

   ```bash
   git add .
   git commit -m "Testar deploy automático"
   git push
   ```

4. Acompanhe o log de build/deploy no SiteGround.
5. Quando a publicação terminar, atualize a página e confirme a alteração.
6. Volte a verificar `/health`.

## Lista de verificação pós-deploy

- [ ] A aplicação está a usar Node.js 20 ou superior.
- [ ] `NODE_ENV=production` está definido.
- [ ] `PORT` corresponde ao valor esperado pelo SiteGround.
- [ ] As credenciais PostgreSQL estão apenas nas variáveis de ambiente.
- [ ] `CSRF_SECRET` é longo, aleatório e diferente do exemplo.
- [ ] `SESSION_SECRET` é longo, aleatório e diferente de `CSRF_SECRET`.
- [ ] O log confirma que a tabela `notas` foi preparada.
- [ ] `/health` responde com HTTP 200 e `base_dados_ok: true`.
- [ ] A primeira conta pretendida foi registada e recebeu as notas existentes.
- [ ] Uma segunda conta não consegue consultar nem alterar notas da primeira.
- [ ] Criar, abrir, editar, fixar, pesquisar e apagar uma nota funciona.
- [ ] A API responde corretamente aos cinco endpoints pedidos.
- [ ] HTTPS está ativo e os recursos estáticos carregam sem erros de CSP.
- [ ] O auto-deploy está ligado ao branch pretendido.
- [ ] Um novo push gera um deploy concluído sem erros.

## Segurança e operação

As consultas usam parâmetros do `pg`, os inputs são validados e sanitizados, e
as palavras-passe são guardadas como hashes `scrypt` com sais aleatórios. As
sessões são guardadas no PostgreSQL; os cookies usam `HttpOnly`, `SameSite` e
`Secure` em produção. A interface e a API usam proteção CSRF e os cabeçalhos
de segurança são aplicados por Helmet. EJS escapa valores por predefinição.
Existem limites de pedidos para a API, autenticação e formulários. As respostas
dinâmicas usam `Cache-Control: no-store` para evitar que um proxy apresente
dados de outro utilizador ou respostas desatualizadas.

Não guarde ficheiros persistentes dentro da pasta da aplicação. Em cada deploy,
essa pasta pode ser recriada; apenas o PostgreSQL deve conter os dados.
