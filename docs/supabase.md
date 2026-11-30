# PostgreSQL no Supabase

O Django acessa o PostgreSQL diretamente com `psycopg`. Cadastro, sessões, perfis e permissões continuam no Django. O frontend acessa `/api` e não recebe credenciais do banco ou chaves administrativas do Supabase.

## Configurar a conexão

1. Instale as dependências com `npm run setup:api`.
2. No projeto Supabase, abra **Connect → Session pooler**, na porta **5432**, e copie a URI. Esse modo funciona em redes IPv4 e preserva a sessão necessária para migrations. O Transaction pooler, na porta 6543, não é usado nesta configuração.
3. No terminal, execute:

   ```bash
   npm run db:configure
   ```

4. Cole a URI e informe a senha PostgreSQL quando solicitado. As entradas ficam ocultas. O comando codifica os caracteres especiais da senha e salva `DATABASE_URL` e `DJANGO_DB_SCHEMA` em `apps/api/.env`, ignorado pelo Git e com permissão `600`. As outras configurações do arquivo são preservadas.
5. Prepare o schema, aplique as migrations e confira o resultado:

   ```bash
   npm run db:prepare
   npm run db:migrate
   npm run db:check
   npm run dev
   ```

O resultado esperado de `db:check` é `PostgreSQL: conexão válida e migrations atualizadas.` Reinicie o Django se ele já estava aberto ao alterar o `.env`.

A senha solicitada é a do banco, não a senha de login no painel nem uma chave de API. Ela não é exibida novamente pelo Supabase depois da criação do projeto. Solicite-a ao responsável pelo projeto; redefini-la invalida as conexões que usam a senha anterior. Não envie a URI preenchida por chat, pull request ou commit.

Também é possível preencher manualmente o arquivo a partir de `apps/api/.env.example`, usando percent-encoding na senha da URI. Variáveis exportadas no processo têm precedência sobre o `.env`.

## Isolamento das tabelas

O schema padrão é `entrelinhas`. `db:prepare` cria esse schema e revoga acesso de `PUBLIC` e dos papéis `anon`, `authenticated` e `service_role`, quando existem. As migrations criam nele as tabelas do Django e de todos os módulos pedagógicos. Os schemas gerenciados pelo Supabase, como `auth` e `storage`, permanecem sob responsabilidade da plataforma.

O `search_path` contém somente o schema da aplicação: se ele estiver ausente, a execução não cria tabelas silenciosamente em `public`. Para visualizar as tabelas no painel, selecione `entrelinhas` no seletor de schema do Table Editor. Mantenha esse schema fora dos schemas expostos pela Data API; o acesso dos alunos e professores ocorre pelos endpoints Django.

`db:prepare` é idempotente e não apaga dados. `db:check` somente consulta o banco: verifica conexão, schema ativo, TLS em conexões remotas e migrations pendentes. `GET /api/health` continua sendo uma verificação HTTP simples, sem consultar o banco.

## Limite de conexões e falha ao verificar sessão

O Django reutiliza um pool local de até quatro conexões PostgreSQL por processo, configurável por `DJANGO_DB_POOL_MAX_SIZE`. Cada requisição devolve sua conexão ao pool; requisições excedentes aguardam até cinco segundos por uma vaga. O pool não mantém um mínimo de conexões abertas e libera conexões ociosas após 30 segundos. Isso evita que cada requisição HTTP mantenha uma conexão própria durante toda a vida do socket.

O limite é por processo, não por repositório nem por usuário. Ao executar várias instâncias ou compartilhar o Supabase com outros desenvolvedores, some os limites e reserve conexões para migrations e administração. Um erro `EMAXCONNSESSION` indica esgotamento de conexões do Session pooler; não significa que houve esse número de pessoas usando a aplicação. Reinicie as APIs após atualizar as dependências e a configuração; conexões de processos antigos continuam contando até serem fechadas.

Se a tela informar falha ao verificar a sessão, execute `npm run db:check` no computador afetado. Falha de resolução do endereço direto pede conferir a conectividade IPv6 ou configurar a URI do Session pooler copiada do painel. Timeout pede verificar rede e restrições de acesso. A API responde com HTTP 503 quando o banco fica indisponível durante a consulta de sessão; a interface preserva a sessão e permite tentar novamente.

Conexões remotas exigem TLS (`sslmode=require` por padrão). Para verificar também o certificado e o hostname, configure `sslmode=verify-full` e `sslrootcert` na URI conforme os certificados disponibilizados pelo Supabase. A configuração não aceita `sslmode=disable` em hosts remotos.

## Dados locais e contas

Com `DATABASE_URL` ausente ou vazia, o projeto usa `apps/api/db.sqlite3`; `DJANGO_DB_PATH` pode apontar para outro SQLite local. Configurar PostgreSQL não transfere os registros do SQLite. O arquivo anterior continua preservado. Uma importação de dados deve ser planejada separadamente, caso existam contas reais a manter.

Após as migrations, crie as contas pelo cadastro e use `npm run createsuperuser` para criar o administrador e organizar os vínculos de turma. O comando `seed:demo` é exclusivo de bancos locais e é recusado para bancos remotos, mesmo com `DEBUG=true`.

As migrations incluem contas, turmas, sessões, acervo, leituras, resenhas, redações, análises de texto, avaliações, comunicação e notificações. O cadastro de dados iniciais no banco remoto deve ser feito pelas interfaces da aplicação ou pelo administrador; contas de demonstração ficam restritas ao desenvolvimento local.

## Testes

`npm run check` usa SQLite temporário nos testes da API, do navegador e de reinício, mesmo com Supabase configurado no `.env`. Nenhum desses comandos semeia dados ou cria bancos no projeto remoto.

O GitHub Actions também inicia um PostgreSQL 17 descartável. Nesse serviço, prepara o schema privado, aplica migrations, verifica a conexão e executa os testes da API. Para reproduzir a suíte PostgreSQL localmente, use uma instância descartável em `127.0.0.1`, com banco `entrelinhas_test`, defina a URI de teste com `?sslmode=disable` e execute `npm run test:api:postgres`. Esse comando recusa hosts remotos e outros nomes de banco. O usuário dessa instância precisa poder criar o banco temporário utilizado pelo Django.

## Referências

- [Conexões PostgreSQL e Session pooler no Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [Schemas e controles de acesso da Data API](https://supabase.com/docs/guides/api/securing-your-api)
- [PostgreSQL no Django 5.2](https://docs.djangoproject.com/en/5.2/ref/databases/#postgresql-notes)

## Inteligência artificial

A chave Gemini fica nos Secrets da Edge Function; não nas tabelas PostgreSQL. Veja [configuração, permissões e testes da IA](inteligencia-artificial.md).
