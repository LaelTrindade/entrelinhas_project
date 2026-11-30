# API Entrelinhas

Backend em Python 3.12 e Django 5.2 LTS. A base oferece `GET /api/health`, com resposta `{"status":"ok","service":"entrelinhas-api"}`, e a estrutura padrão de administração, autenticação e sessões do Django. O módulo `accounts` oferece cadastro, login, logout, perfil, turmas e diretório de usuários com permissões por vínculo. Consulte [o contrato](../../docs/api-contas.openapi.json) e [a autenticação](../../docs/autenticacao.md).

Execute a partir da raiz do monorepo, após instalar as dependências com `uv sync --frozen --all-packages`:

```bash
uv run --frozen --package entrelinhas-api python apps/api/manage.py check
uv run --frozen --package entrelinhas-api python apps/api/manage.py migrate
uv run --frozen --package entrelinhas-api python apps/api/manage.py runserver 127.0.0.1:8000
uv run --frozen --package entrelinhas-api python apps/api/manage.py test core accounts
```

Para usar `/admin/`, crie uma conta administrativa com `uv run --frozen --package entrelinhas-api python apps/api/manage.py createsuperuser`. As migrações criam as tabelas internas do Django no SQLite local `apps/api/db.sqlite3`; também criam os perfis, turmas e vínculos do app `accounts`. Acervo, leituras e redações ainda não têm modelos no servidor.

O arquivo `apps/api/.env` é opcional. Copie `.env.example` para `.env` caso queira personalizar as configurações. Variáveis já definidas no ambiente têm precedência sobre o arquivo. A chave de exemplo é exclusiva de desenvolvimento: com `DJANGO_DEBUG=false`, é obrigatório fornecer uma chave privada e aleatória de pelo menos 50 caracteres e listar os hosts permitidos.

`config/` contém as configurações e entradas WSGI/ASGI; `core/` contém o endpoint de saúde e os testes; `accounts/` reúne modelos, serviços, consultas, serialização, views, migrações, admin e testes de contas. A rota de saúde verifica somente a resposta HTTP da aplicação, sem consultar banco ou serviços externos. CORS não é liberado; em desenvolvimento, o frontend encaminha `/api` pelo proxy do Vite.

O servidor `runserver` é somente para desenvolvimento. Antes de publicar, configure servidor WSGI/ASGI, HTTPS, arquivos estáticos e banco do ambiente e execute `manage.py check --deploy` com as configurações de produção.
