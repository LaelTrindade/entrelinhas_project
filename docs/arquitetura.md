# Arquitetura do Entrelinhas

## Organização

O repositório reúne duas aplicações independentes:

- `apps/web`: apresentação e interação com alunos e professores, em React.
- `apps/api`: API principal em Python e Django, responsável pelas futuras regras de negócio, autenticação e persistência.

O frontend é um workspace npm. O backend é um projeto do workspace uv. Cada ecossistema tem um único lockfile na raiz. Os comandos npm da raiz facilitam o desenvolvimento conjunto; Django também pode ser executado diretamente com `uv run --package entrelinhas-api python apps/api/manage.py ...`.

## Comunicação

No desenvolvimento, o Vite encaminha `/api/*` para `127.0.0.1:8000`, mantendo as requisições do navegador na mesma origem. O endpoint `GET /api/health` permite testar essa conexão. Não há integração de dados de negócio neste estágio: os contextos React continuam usando armazenamento local.

Em produção, o frontend compilado e a aplicação WSGI/ASGI precisam de hospedagem e roteamento próprios. O proxy do Vite e o servidor `runserver` são ferramentas de desenvolvimento. A publicação ainda não foi configurada.

## Evolução dos módulos Django

Crie apps de domínio quando a implementação começar, por exemplo: contas/turmas, acervo/leituras, redações/avaliações e comunicação. O módulo `core` permanece responsável pelas funções gerais da aplicação, como a rota de saúde.

Mantenha validação de entrada, autorização e regras de negócio no backend. Os tipos existentes em `apps/web/src/types` descrevem o MVP e ajudam a planejar os contratos, mas não devem ser copiados integralmente para respostas públicas: o modelo demonstrativo de usuário inclui senha em texto, que não pode ser exposta pela API real.

A primeira entrega de negócio será o percurso de redação entre aluno e professor em dispositivos diferentes. Ela deve incluir autenticação Django, relação com turmas, rascunho, envio, bloqueio de edição, avaliação e notificações. Depois, migre biblioteca, resenhas e comunicação. A integração com IA permanece posterior a essa base.

## Qualidade

`npm run check` verifica ESLint, Ruff, formato Python, build web, configuração Django, testes da API e testes Playwright. O teste de integração usa o proxy real do Vite. A mesma sequência está configurada no GitHub Actions.

Variáveis locais, bancos SQLite, ambientes virtuais, builds e resultados de teste são ignorados pelo Git. Os arquivos `.env.example` documentam o ambiente sem conter credenciais reais.

## Referências técnicas

- [Estrutura de projetos Django](https://docs.djangoproject.com/en/5.2/intro/tutorial01/)
- [Workspaces uv](https://docs.astral.sh/uv/concepts/projects/workspaces/)
