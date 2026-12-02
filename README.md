# Entrelinhas

> **Ler, escrever e transformar histórias.**

O **Entrelinhas** é uma plataforma educacional web desenvolvida para apoiar o incentivo à leitura, o desenvolvimento da escrita e o acompanhamento pedagógico na **Educação de Jovens e Adultos (EJA)**.

---

## 1. Problemática e Justificativa

Estudantes da EJA frequentemente conciliam jornadas intensas de trabalho, responsabilidades familiares e estudos no período noturno. Esse contexto gera barreiras reais no processo de letramento e produção textual:

* **Falta de tempo e acesso a acervos:** Dificuldade em encontrar obras literárias e materiais de leitura gratuitos, organizados e adequados ao ritmo de estudo fora da sala de aula.
* **Insegurança na produção escrita:** Muitos alunos sentem receio de escrever redações por não saberem como estruturar parágrafos, conectar ideias ou revisar pontos básicos antes de entregar o texto ao professor.
* **Distanciamento no acompanhamento:** A comunicação entre aluno e docente costuma ficar restrita ao horário presencial de aula, dificultando o esclarecimento rápido de dúvidas e o retorno contínuo sobre a evolução individual.
* **Sobrecarga docente:** Professores da EJA lidam com turmas heterogêneas e precisam acompanhar tanto o hábito de leitura quanto a evolução textual de cada estudante, despendendo grande parte do tempo em triagens iniciais de ortografia e estrutura.

### Como o Entrelinhas resolve esse cenário
A plataforma integra **leitura, escrita e mediação docente** em um único ambiente acolhedor e intuitivo:
1. **Acervo acessível e gestão de leitura:** Reúne obras de domínio público com acompanhamento visual de progresso e espaço privado para registro de resenhas pessoais.
2. **Escrita assistida com diagnóstico preliminar:** Antes de enviar a redação ao professor, o aluno recebe uma análise orientativa em 7 critérios textuais, ganhando autonomia e confiança para revisar o próprio texto.
3. **Painel pedagógico para o docente:** Consolida o histórico de leituras, resenhas e redações de cada estudante, além de oferecer uma interface de correção lado a lado com apoio do diagnóstico preliminar.
4. **Comunicação assíncrona:** Mantém o vínculo entre turma e professor ativo por meio de comunicados, dúvidas e notificações internas.

---

## 2. Funcionalidades da Plataforma

### Autenticação e Controle de Acesso
* Login real no Django com perfil de aluno ou professor. *Lembrar de mim* mantém a sessão por até 14 dias; desmarcado, o cookie dura a sessão do navegador e é compartilhado entre abas. Sair revoga a sessão no servidor.
* Cadastro persistido no banco, com código de turma opcional para alunos e área de atuação obrigatória para professores. O administrador vincula professores às turmas pelo Django Admin.
* Proteção de rotas por perfil e verificação de sessão pela API. Senhas usam hashing Django; cookies são HTTP-only e mutações exigem CSRF. Botões demonstrativos aparecem apenas no ambiente de desenvolvimento.

### Jornada do Aluno (`/aluno/*`)
* **Dashboard:** Indicadores de livros em andamento, concluídos, redações enviadas e pendentes, atalho *Continue lendo*, avisos recentes e recomendações do acervo.
* **Acervo de Livros:** Catálogo filtrável por título, autor, categoria e gênero literário, com modal de sinopse e licença de domínio público.
* **Minha Biblioteca:** Organização em abas (*Quero ler*, *Em andamento*, *Concluídos*) com controle de porcentagem de leitura e transição automática para concluído ao atingir 100%.
* **Minhas Resenhas:** Registro de leitura, visível ao aluno e aos professores de suas turmas ativas, para avaliar obras concluídas (nota de 1 a 5 estrelas, opinião, parte favorita e recomendação).
* **Minhas Redações & Editor:** Contador em tempo real de palavras e caracteres, salvamento de rascunho, **Análise orientativa com Gemini** (avaliando *Ortografia, Gramática, Coesão, Coerência, Estrutura, Argumentação e Clareza*), bloqueio automático de edição após o envio e visualização detalhada da nota e feedback do professor.
* **Assistente de estudos:** Conversa de apoio à leitura e à escrita, exclusiva para alunos, com histórico individual. O acesso é restrito pelo menu, pelas rotas e pela API Django; as respostas dependem da configuração do serviço Gemini no backend.
* **Talk Back:** Mural persistente por turma para acompanhar comunicados docentes e enviar dúvidas privadas aos professores, com respostas e notificações.

### Jornada do Professor (`/professor/*`)
* **Painel Inicial:** Visão geral da turma, redações aguardando avaliação, atividades recentes e últimos comunicados.
* **Avaliação de Redações:** Fila filtrável por status/aluno e tela de correção lado a lado (texto integral do aluno + diagnóstico preliminar da IA + formulário de nota, comentários gerais, pontos positivos, pontos a melhorar e recomendações).
* **Gerenciamento de Alunos:** Busca por nome/turma e modal com dossiê pedagógico completo (progresso médio de leitura, livros concluídos, redações enviadas e resenhas).
* **Gerenciamento do Acervo:** Cadastro de obras literárias, edição e remoção pelo responsável, com capa ilustrada quando nenhuma URL é informada. Obras com leituras ou resenhas vinculadas não são excluídas.
* **Perfil & Talk Back:** Edição de dados profissionais, publicação de avisos para as turmas e resposta às dúvidas dos alunos.

---

## 3. Design e Experiência do Usuário (UI/UX)

* **Identidade Visual:** Paleta sóbria e acolhedora pensada para leitura prolongada sem fadiga visual (`#174A68` azul profundo institucional, `#286C8B` azul de apoio, `#F7F9FC` fundo claro suave e `#263746` tipografia de alto contraste).
* **Tipografia e Legibilidade:** Fonte **Inter** com hierarquia clara e espaçamento confortável.
* **Acessibilidade assistiva:** Painel disponível em todas as telas, com fonte de 100% a 150%, alto contraste e preferências salvas no navegador. Leitura em voz alta em português nos navegadores compatíveis com Web Speech API, com opção de parar; a leitura é interrompida ao navegar ou fechar o painel.
* **Usabilidade e Responsividade:** Áreas de clique amplas (`min-h-[44px]`/`48px`), navegação via barra lateral fixa em desktop e menu drawer retrátil em dispositivos móveis, além de indicadores visuais de foco (`focus-visible`) para navegação por teclado.

---

## 4. Tecnologias Utilizadas

| Camada | Tecnologia | Papel no Projeto |
| :--- | :--- | :--- |
| **Monorepo** | **npm workspaces + uv workspace** | Frontend e backend no mesmo repositório, com dependências e lockfiles próprios de cada ecossistema. |
| **Backend** | **Python 3.12 + Django 5.2** | API de contas, turmas, acervo, leituras, resenhas, redações, avaliações, comunicação e notificações. |
| **Banco de dados** | **PostgreSQL (Supabase) / SQLite local** | Contas e dados pedagógicos persistidos pelo Django. PostgreSQL é configurado por ambiente; SQLite permite desenvolvimento sem conexão externa. |
| **Qualidade** | **ESLint, Ruff, Django TestCase e Playwright** | Verificações de código, testes da API e fluxos no navegador. |
| **Core & Tipagem** | **React 19 + TypeScript** | Construção de interfaces reativas com segurança de tipos estáticos em todos os modelos de dados. |
| **Build & Dev Server** | **Vite** | Empacotamento rápido e servidor de desenvolvimento com *Hot Module Replacement* (HMR). |
| **Estilização** | **Tailwind CSS** | Estilização utilitária responsiva com tokens de cores customizados para a identidade do Entrelinhas. |
| **Roteamento** | **React Router DOM** | Navegação SPA com layouts aninhados (`Outlet`) e guarda de rotas por papel de usuário. |
| **Iconografia** | **Lucide React** | Biblioteca de ícones leves e consistentes para apoio visual à navegação. |
| **Estado & Persistência** | **Context API + API Django + `localStorage`** | Sessão e dados pedagógicos pela API; somente preferências de interface no navegador. |

---

## 5. Como Executar o Projeto Localmente

### Pré-requisitos
* **Node.js 24** (versão indicada em `.nvmrc`) e **npm 10+**.
* **Python 3.12** (versão indicada em `.python-version`).
* **[uv](https://docs.astral.sh/uv/getting-started/installation/)** para instalar as dependências Python e criar o ambiente virtual.

### Passo a passo
Execute na raiz do repositório:

```bash
npm ci
npm run setup:api

# Opcional: personalize o ambiente local da API
cp apps/api/.env.example apps/api/.env

# Cria as tabelas internas do Django no SQLite local
npm run db:migrate

# Opcional: cria contas, turmas e oito livros demonstrativos em banco local
npm run seed:demo

# Inicia frontend e backend juntos; Ctrl+C encerra ambos
npm run dev
```

* Frontend: **http://127.0.0.1:5173**.
* API Django: **http://127.0.0.1:8000/api/health**.
* Proxy de desenvolvimento: **http://127.0.0.1:5173/api/health** encaminha para o Django.

O endpoint de saúde indica que a aplicação responde; não verifica o banco de dados. Cadastro, autenticação, perfis, acervo, biblioteca, resenhas, redações, avaliações, mensagens e notificações usam a API e o banco. A análise textual e o assistente usam Gemini por uma Edge Function do Supabase, com autenticação pelo Django. Veja [a configuração de IA](docs/inteligencia-artificial.md).

### Usar o Supabase

Siga [o guia PostgreSQL/Supabase](docs/supabase.md). Execute `npm run db:configure` para informar a URI e a senha com entrada oculta. Depois, use `npm run db:prepare`, `npm run db:migrate` e `npm run db:check`. As tabelas Django ficam no schema privado `entrelinhas`; o frontend continua acessando a API Django. O SQLite anterior é preservado e seus registros não são transferidos automaticamente.

### Ativar a IA

Siga [o guia de IA](docs/inteligencia-artificial.md). A chave Gemini fica nos Secrets do Supabase; cada API Django usa um token privado para chamar a função. Execute `npm run ai:configure`, `npm run ai:check` e reinicie a API.

### Publicar no Render

O `Dockerfile` compila o React e executa Django/Gunicorn no mesmo endereço HTTPS.
Crie um **Web Service**, selecione este repositório, a branch `main`, linguagem
**Docker**, raiz do repositório e plano **Free**. O `render.yaml` também permite
configurar o serviço por Blueprint, sem criar banco no Render.

No ambiente do serviço, configure `DJANGO_SETTINGS_MODULE=config.production`,
`DJANGO_DEBUG=false`, uma `DJANGO_SECRET_KEY` aleatória de pelo menos 50 caracteres,
`DATABASE_URL` com a conexão Session pooler do Supabase, `DJANGO_DB_SCHEMA=entrelinhas`,
`DJANGO_DB_POOL_MAX_SIZE=4`, `AI_GATEWAY_URL` e `CHAT_BACKEND_TOKEN`.
O hostname padrão é obtido automaticamente de `RENDER_EXTERNAL_HOSTNAME`.
Para domínio próprio, informe também `DJANGO_ALLOWED_HOSTS`, separado por vírgulas.
Use `/api/health` como health check.

O início do serviço valida as configurações, prepara o schema e aplica migrations
antes de aceitar requisições. SQLite é recusado em produção. Credenciais e bancos
locais são excluídos da imagem pelo `.dockerignore`; nunca coloque segredos no Git.
O plano Free pode suspender o servidor após inatividade e tem limites de uso.

Ao alterar dependências Python, regenere a lista fixa usada pelo Docker:

```bash
uv export --frozen --no-dev --all-packages --no-emit-workspace --format requirements-txt --output-file requirements-prod.txt
```

### Comandos na raiz

| Comando | Finalidade |
| --- | --- |
| `npm run dev` | Inicia React e Django juntos |
| `npm run dev:web` / `npm run dev:api` | Inicia uma aplicação separadamente |
| `npm run build` | Valida TypeScript e gera o frontend em `apps/web/dist` |
| `npm run check:api` | Executa as verificações de configuração do Django |
| `npm run lint` | Executa ESLint e Ruff, incluindo formato Python |
| `npm run format:api` | Formata os arquivos Python |
| `npm run test:api` | Executa os testes Django em SQLite temporário |
| `npm run test:api:postgres` | Executa os testes em PostgreSQL local descartável |
| `npm run test:restart` | Confirma a persistência de sessão e dados pedagógicos após reiniciar uma API temporária |
| `npm run seed:demo` | Cria contas, turmas e catálogo locais, preservando registros existentes |
| `npm run test:e2e` | Testa fluxos web e comunicação com a API |
| `npm run check` | Executa todas as verificações |
| `npm run db:configure` | Salva a conexão Supabase no `.env` local com entrada oculta |
| `npm run db:prepare` | Prepara o schema privado PostgreSQL antes das migrations |
| `npm run db:check` | Verifica conexão, schema, TLS remoto e migrations |
| `npm run db:migrate` | Aplica migrações Django no banco configurado |
| `npm run db:makemigrations` | Gera migrações após mudanças nos modelos |
| `npm run createsuperuser` | Cria acesso ao Django Admin no banco configurado |

`npm` apenas centraliza os comandos; o backend é executado por Python/Django. `package-lock.json` fixa as dependências JavaScript e `uv.lock` fixa as dependências Python. Não crie lockfiles dentro de cada aplicação.

### Contas Demonstrativas
Disponíveis somente após `npm run seed:demo`, com `DJANGO_DEBUG=true` e banco local. O comando recusa bancos remotos. Código da turma demonstrativa: **`EJA-DEMO`**. Os acessos não concedem privilégios administrativos.

* **Aluno:** `aluno@entrelinhas.com` | **Senha:** `EntrelinhasDemo2026!`
* **Professor:** `professor@entrelinhas.com` | **Senha:** `EntrelinhasDemo2026!`

> **Dica para testes:** Contas e dados pedagógicos ficam no banco. Limpar o `localStorage` não remove registros da API; somente preferências e eventuais dados legados do navegador. Não use o banco de desenvolvimento em testes: o Playwright cria um SQLite temporário e remove-o ao terminar.

---

## 6. Estrutura de Pastas

```text
entrelinhas_project/
├── apps/
│   ├── web/                     # React + TypeScript + Vite
│   │   ├── src/                 # Telas, contextos, componentes e cliente da API
│   │   ├── public/
│   │   ├── tests/               # Playwright e teste do proxy para a API
│   │   ├── package.json
│   │   └── vite.config.ts
│   └── api/                     # Python + Django
│       ├── config/              # Settings, URLs, WSGI e ASGI
│       ├── core/                # Saúde da API e testes
│       ├── accounts/            # Contas, turmas e permissões
│       ├── library/             # Acervo, leituras e resenhas
│       ├── essays/              # Redações, diagnóstico e avaliações
│       ├── communication/       # Comunicados, dúvidas e respostas
│       ├── notifications/       # Avisos persistentes por destinatário
│       ├── manage.py
│       ├── pyproject.toml
│       └── .env.example
├── docs/arquitetura.md          # Responsabilidades e próximos passos
├── .github/workflows/validacao.yml
├── package.json                # Workspaces e comandos de desenvolvimento
├── package-lock.json
├── pyproject.toml              # Workspace Python e ferramentas de qualidade
└── uv.lock
```

---

## 7. Passagem de Bastão (Handover para as Próximas Equipes)

Este repositório entrega o **frontend em formato de MVP interativo e uma base Django para evolução do backend**, organizados em monorepo. As interfaces e os fluxos visuais estão implementados e validados em build (`npm run build`). Contas, sessões e módulos pedagógicos usam a API Django e o banco, permitindo que aluno e professor trabalhem em navegadores ou dispositivos diferentes.

### O que já está pronto nesta entrega
* Todas as 16 telas previstas para os perfis de **Aluno**, **Professor** e **Autenticação**.
* Fluxo de negócio persistente via API: criação/envio de redação, bloqueio pós-envio, correção docente, progresso de leitura, resenhas, acervo, mural e notificações.
* Contratos de dados tipados em TypeScript (`apps/web/src/types/index.ts`).
* Contas e turmas persistentes, login/logout com sessão Django, diretório com escopo por turma e perfil editável.
* Contratos OpenAPI de [contas](docs/api-contas.openapi.json) e [módulos pedagógicos](docs/api-modulos.openapi.json).

### O que está pendente para as próximas equipes
1. **Publicação e operação:**
   * Configurar hospedagem, HTTPS, servidor WSGI/ASGI e arquivos estáticos. Ativar a conexão Supabase com a credencial do responsável e aplicar as migrations, conforme [o guia do banco](docs/supabase.md).
2. **Autenticação e Segurança:**
   * Implementar recuperação de senha por e-mail antes de disponibilizá-la na interface.
3. **Operação da IA:**
   * Manter os Secrets da função no Supabase, acompanhar as cotas do projeto Gemini e validar a qualidade das orientações com professores. Para múltiplas réplicas, adotar cache compartilhado para os limites de uso.
4. **QA e Testes com Usuários Reais:**
   * Realizar testes de usabilidade com alunos e professores da EJA para validar a clareza dos textos, o conforto visual e o fluxo de envio e correção de redações em dispositivos móveis e computadores.

## 8. Verificação do monorepo

```bash
npm exec --workspace=@entrelinhas/web -- playwright install chromium
npm run check
```

Os testes abrem o aplicativo em um navegador isolado e cobrem sessão temporária e persistente, cadastro, conclusão de leitura e resenha, envio/correção de redação com notificações, preferências de acessibilidade no celular e operação por teclado. O teste de voz simula a Web Speech API para verificar o texto enviado e o cancelamento; a qualidade da voz depende das vozes instaladas no dispositivo e precisa de conferência manual.

O Playwright inicia React e Django automaticamente. A validação completa também está configurada no GitHub Actions para pushes e pull requests, com um job adicional em PostgreSQL 17 descartável. Para usar um Chromium já instalado, informe seu executável em `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`.

### Roteiro para avaliação com usuários da EJA

1. Pedir ao aluno para entrar, ajustar o tamanho do texto e experimentar contraste e leitura em voz alta. Observar se encontra os controles e consegue voltar ao padrão.
2. Pedir para encontrar um livro, iniciar a leitura, atualizar o progresso e registrar uma resenha. Observar termos ou botões que geram dúvidas.
3. Pedir para criar uma redação, salvar, revisar a análise orientativa e enviar ao professor. Confirmar se entende quando o texto deixa de ser editável.
4. Pedir ao professor para localizar a redação e enviar nota e orientações; depois, pedir ao aluno para encontrar o retorno.
5. Repetir os passos relevantes em celular e computador; registrar tarefas concluídas, pontos de dificuldade, necessidade de ajuda e comentários sobre legibilidade.

Os testes automatizados não substituem essa avaliação com participantes. As contas funcionam em navegadores diferentes. Redações, avaliações e comunicação são verificadas com aluno e professor em sessões separadas, sem copiar armazenamento entre navegadores.

## 9. Colaboração

Use `main` como destino de integração e branches curtas por funcionalidade. Consulte [o fluxo de branches](docs/colaboracao.md), [a API de contas](docs/autenticacao.md) e [os módulos pedagógicos](docs/api-modulos.md).
