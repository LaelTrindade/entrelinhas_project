# Contas, sessões e turmas

A autenticação usa Django com sessão no banco e cookie `sessionid` HTTP-only. Não existem tokens ou senhas persistidos em JavaScript. O cliente busca `GET /api/auth/csrf` e envia o token recebido em `X-CSRFToken` antes das mutações. O proxy local preserva o Host, permitindo validar a origem sem liberar origens arbitrárias.

## Modelo

`accounts.Profile` complementa o usuário nativo do Django, preservando as migrações já existentes. O perfil tem ID público, nome, e-mail normalizado e único, papel de aluno/professor e área de atuação. `ClassGroup` representa turmas; `ClassMembership` relaciona perfis às turmas. O cadastro público nunca concede acesso administrativo.

O aluno pode informar um código de turma ativa ao se cadastrar; sem código, sua conta fica sem turma até o vínculo administrativo. O professor informa sua área de atuação e começa sem acesso aos alunos. O administrador atribui os vínculos em `/admin/`, após criar uma conta com `npm run createsuperuser`.

## Permissões

- Aluno consulta sua própria conta e os professores das suas turmas ativas.
- Professor consulta sua própria conta e os alunos das suas turmas ativas.
- Turmas fora desses vínculos, códigos de matrícula e contas inativas não são divulgados pelo diretório.
- Alteração de perfil permite nome, e-mail e área de atuação do professor. Papel, IDs, senha e privilégios não podem ser alterados por esse endpoint.

## Contrato

O contrato completo está em [api-contas.openapi.json](api-contas.openapi.json). As respostas de erro usam `{ "error": "mensagem", "fields": { "campo": ["detalhe"] } }`, com `fields` opcional. Os status distinguem dados inválidos (400), sessão/credenciais inválidas (401), CSRF (403), recurso fora do escopo (404), e-mail duplicado (409) e conteúdo não JSON (415).

Login e cadastro rotacionam o token CSRF. Com “Lembrar de mim”, a sessão dura até 14 dias. Sem essa opção, o cookie dura a sessão do navegador — não somente uma aba; a restauração de sessão do próprio navegador pode preservá-lo. Logout revoga a sessão no servidor. Em produção, os cookies de sessão e CSRF usam `Secure`; HTTPS e a configuração de deploy continuam necessários.

## Desenvolvimento e testes

`npm run db:migrate` aplica a migração de perfis e turmas sem apagar o banco. Para PostgreSQL, prepare primeiro o schema com `npm run db:prepare`; veja [o guia Supabase](supabase.md). `npm run seed:demo` cria as contas documentadas no README apenas em modo de desenvolvimento e em bancos locais. Reexecutar não redefine senhas ou substitui contas existentes.

Os testes Django verificam senhas protegidas, dados inválidos, CSRF real, cookies, revogação e isolamento entre alunos/professores/turmas. Playwright inicia uma API e um frontend exclusivos nas portas 8001/5174 com SQLite temporário. O teste `npm run test:restart` usa outro banco temporário e a porta 8002, reinicia a API e verifica a mesma sessão e um novo login. Nenhum desses testes deve usar o banco de desenvolvimento ou um banco remoto.

Os módulos pedagógicos também usam o banco e aplicam as permissões no servidor: propriedade de leituras e resenhas, professor atribuído nas avaliações e vínculo ativo nas publicações por turma. Veja [o contrato dos módulos](api-modulos.md). Recuperação de senha ainda não é enviada por e-mail e a interface informa essa limitação.

Referências: [autenticação Django](https://docs.djangoproject.com/en/5.2/topics/auth/default/), [proteção CSRF](https://docs.djangoproject.com/en/5.2/howto/csrf/) e [sessões](https://docs.djangoproject.com/en/5.2/topics/http/sessions/).
