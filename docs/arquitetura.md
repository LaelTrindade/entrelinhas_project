# Arquitetura do Entrelinhas

## Organização

O repositório reúne duas aplicações independentes:

- `apps/web`: apresentação e interação com alunos e professores, em React.
- `apps/api`: API principal em Python e Django, responsável pelas contas, turmas, autenticação, permissões e persistência, com expansão futura para os demais domínios.

O frontend é um workspace npm. O backend é um projeto do workspace uv. Cada ecossistema tem um único lockfile na raiz. Os comandos npm da raiz facilitam o desenvolvimento conjunto; Django também pode ser executado diretamente com `uv run --package entrelinhas-api python apps/api/manage.py ...`.

## Comunicação

No desenvolvimento, o Vite encaminha `/api/*` para `127.0.0.1:8000`, mantendo as requisições do navegador na mesma origem. O endpoint `GET /api/health` permite testar essa conexão. O contexto de autenticação e o diretório de usuários já consomem a API. Biblioteca, redações e mensagens ainda usam dados demonstrativos locais.

Em produção, o frontend compilado e a aplicação WSGI/ASGI precisam de hospedagem e roteamento próprios. O proxy do Vite e o servidor `runserver` são ferramentas de desenvolvimento. A publicação ainda não foi configurada.

## Evolução dos módulos Django

Contas, turmas e sessões podem ser persistidas no PostgreSQL do Supabase, no schema privado `entrelinhas`. A autenticação e a autorização permanecem no Django. `DATABASE_URL` seleciona PostgreSQL; sem essa variável, o ambiente usa SQLite. Credenciais ficam no backend, fora do Git. Consulte [configuração e verificação do banco](supabase.md).

O app `accounts` contém contas, turmas e vínculos. Acrescente os próximos apps por domínio: acervo/leituras, redações/avaliações e comunicação. O módulo `core` permanece responsável pelas funções gerais da aplicação, como a rota de saúde.

Mantenha validação de entrada, autorização e regras de negócio no backend. Os tipos em `apps/web/src/types` descrevem o frontend; o contrato HTTP de contas está em `docs/api-contas.openapi.json`. O modelo público de usuário não inclui senha ou hash.

A próxima entrega será o percurso de redação entre aluno e professor em dispositivos diferentes, usando a autenticação e os vínculos de turma já implementados: rascunho, envio, bloqueio de edição, avaliação e notificações. Depois, migre biblioteca, resenhas e comunicação. A integração com IA permanece posterior a essa base.

## Qualidade

`npm run check` verifica ESLint, Ruff, formato Python, build web, configuração Django, testes da API, persistência após reinício do servidor e testes Playwright. Os testes usam SQLite temporário, independentemente do banco configurado para desenvolvimento. O teste de integração usa o proxy real do Vite. O GitHub Actions executa essa sequência e uma suíte adicional em PostgreSQL 17 descartável, incluindo preparação do schema privado e migrations.

Variáveis locais, bancos SQLite, ambientes virtuais, builds e resultados de teste são ignorados pelo Git. Os arquivos `.env.example` documentam o ambiente sem conter credenciais reais.

## Referências técnicas

- [Estrutura de projetos Django](https://docs.djangoproject.com/en/5.2/intro/tutorial01/)
- [Workspaces uv](https://docs.astral.sh/uv/concepts/projects/workspaces/)
