# Arquitetura do Entrelinhas

## Organização

O repositório reúne duas aplicações independentes:

- `apps/web`: apresentação e interação com alunos e professores, em React.
- `apps/api`: API principal em Python e Django, responsável pelas contas, turmas, autenticação, permissões e persistência dos módulos pedagógicos.

O frontend é um workspace npm. O backend é um projeto do workspace uv. Cada ecossistema tem um único lockfile na raiz. Os comandos npm da raiz facilitam o desenvolvimento conjunto; Django também pode ser executado diretamente com `uv run --package entrelinhas-api python apps/api/manage.py ...`.

## Comunicação

No desenvolvimento, o Vite encaminha `/api/*` para `127.0.0.1:8000`, mantendo as requisições do navegador na mesma origem. O endpoint `GET /api/health` permite testar essa conexão. Os contextos de autenticação e de dados consomem a API. Cada sessão carrega apenas os registros autorizados pelo servidor e atualiza as listas ao recuperar o foco e periodicamente enquanto a página está ativa. Formulários só confirmam gravações após a resposta da API.

Em produção, o frontend compilado e a aplicação WSGI/ASGI precisam de hospedagem e roteamento próprios. O proxy do Vite e o servidor `runserver` são ferramentas de desenvolvimento. A publicação ainda não foi configurada.

## Evolução dos módulos Django

Contas, turmas, sessões e dados pedagógicos podem ser persistidos no PostgreSQL do Supabase, no schema privado `entrelinhas`. A autenticação e a autorização permanecem no Django. `DATABASE_URL` seleciona PostgreSQL; sem essa variável, o ambiente usa SQLite. Credenciais ficam no backend, fora do Git. Consulte [configuração e verificação do banco](supabase.md).

O app `accounts` contém contas, turmas e vínculos. `library` reúne acervo, leituras e resenhas; `essays`, rascunhos, análise com Gemini, envio e avaliação; `communication`, comunicados, dúvidas e respostas por turma; `notifications`, avisos por destinatário. O módulo `core` mantém funções gerais como saúde e verificação do banco. Cada domínio separa modelos, consultas, serviços e contrato HTTP.

Mantenha validação de entrada, autorização e regras de negócio no backend. Os tipos em `apps/web/src/types` descrevem o frontend; o contrato HTTP de contas está em `docs/api-contas.openapi.json`. O modelo público de usuário não inclui senha ou hash.

O percurso de redação já funciona entre sessões independentes: rascunhos privados, envio ao professor vinculado, bloqueio de edição, avaliação e notificações. Mudanças de estado e seus avisos são gravados na mesma transação. O mural protege dúvidas entre autor e professores da turma; comunicados são visíveis aos membros. A análise de texto e o assistente usam Gemini pela Edge Function do Supabase, com a chave nos Secrets e autenticação privada entre Django e função. A API valida a resposta estruturada, preserva o rascunho em falhas e recusa resultados de versões alteradas durante a chamada. A espera externa ocorre fora de transações e libera a conexão PostgreSQL. Recuperação de senha e publicação permanecem próximas etapas.

O navegador conserva somente preferências de interface. Dados de versões antigas no localStorage não são importados nem apagados automaticamente; as telas usam exclusivamente a API como fonte de verdade. Veja [o contrato dos módulos](api-modulos.md).

## Qualidade

`npm run check` verifica ESLint, Ruff, formato Python, build web, configuração Django, testes da API, persistência após reinício do servidor e testes Playwright. Os testes usam SQLite temporário, independentemente do banco configurado para desenvolvimento. O teste de integração usa o proxy real do Vite. O GitHub Actions executa essa sequência e uma suíte adicional em PostgreSQL 17 descartável, incluindo preparação do schema privado e migrations.

O SQLite usa transações `IMMEDIATE` para aguardar a liberação da escrita desde o início da transação, evitando falhas ao converter uma leitura em gravação concorrente. As transações são curtas; a espera pela IA ocorre fora delas. Essa configuração segue as [orientações do Django para SQLite](https://docs.djangoproject.com/en/5.2/ref/databases/#transactions-behavior) e não altera o PostgreSQL.

Variáveis locais, bancos SQLite, ambientes virtuais, builds e resultados de teste são ignorados pelo Git. Os arquivos `.env.example` documentam o ambiente sem conter credenciais reais.

## Referências técnicas

- [Estrutura de projetos Django](https://docs.djangoproject.com/en/5.2/intro/tutorial01/)
- [Workspaces uv](https://docs.astral.sh/uv/concepts/projects/workspaces/)
