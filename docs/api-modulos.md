# Contrato dos módulos pedagógicos

O contrato completo está em [api-modulos.openapi.json](api-modulos.openapi.json), no formato OpenAPI 3.0.3. Todos os endpoints abaixo usam sessão Django e exigem autenticação. Respostas com corpo usam JSON; respostas 204 não têm corpo. Mutações exigem CSRF. Quando há corpo, envie `Content-Type: application/json` e somente os campos documentados; ações sem campos recebem `{}`. A exclusão de livro não exige corpo.

IDs, autoria, datas, estado do fluxo e destinatários de notificações são definidos pelo servidor. IDs de perfis e livros são strings opacas de até 64 caracteres; IDs de redações, leituras, resenhas, publicações, respostas, notificações e turmas são UUID. Campos opcionais de resposta são omitidos quando ausentes, não retornados como `null`. Erros seguem `{error, fields?}`, com 400/401/403/404/409 conforme validação, sessão, permissão, recurso ou conflito, além de 405 para método não permitido, 413 para corpo excessivo e 415 para formato diferente de JSON. As listagens não são paginadas nesta versão.

## Acervo e leitura

- `GET /api/books` → `{books: Book[]}`. `POST /api/books` → `{book}` (201), apenas professor. Campos obrigatórios: title, author, category, genre, synopsis e license. pages e coverUrl são opcionais. `PATCH /api/books/{bookId}` atualiza parcialmente os mesmos campos, apenas criador ou administrador com perfil; `DELETE` retorna 204, ou 409 se houver leituras/resenhas vinculadas. `Book.canManage` informa se o usuário pode gerenciar a obra. pages aceita inteiro de 1 a 100000 ou `null` para remoção; coverUrl aceita HTTP/HTTPS ou string vazia.
- `GET /api/library` → `{userBooks: UserBook[]}`. Aluno vê suas leituras; professor vê as dos alunos ativos das suas turmas ativas. `POST` recebe `{bookId, startImmediately?: boolean}` → `{userBook}` (200) e é idempotente por aluno/livro. Iniciar leitura define 5% apenas quando ainda está em `want_to_read`. `PATCH /api/library/{readingId}` recebe `{progress}` (inteiro de 0 a 100) → `{userBook}`. Só o aluno proprietário altera; status e datas são derivados no servidor. Reduzir o progresso abaixo de 100 remove completedAt.
- `GET /api/reviews` → `{reviews: BookReview[]}`, com o mesmo escopo de leitura. `PUT /api/reviews/{bookId}` recebe `{rating, opinion, favoritePart, wouldRecommend}` → `{review}` (200), todos os campos obrigatórios. rating é inteiro de 1 a 5; wouldRecommend é booleano. Só o aluno proprietário pode gravar e apenas enquanto a leitura está concluída. Uma resenha por aluno/livro; atualizar preserva ID e createdAt.

## Redações

- `GET /api/essays` → `{essays: Essay[]}`. Aluno vê seus textos; professor vê somente textos enviados e atribuídos a ele, de alunos ainda vinculados às suas turmas ativas. Rascunhos são privados.
- `GET /api/essays/{essayId}` → `{essay}`, com o mesmo escopo da listagem. Recurso inexistente ou não autorizado retorna 404.
- `POST /api/essays` recebe `{title?, content?, assignedTeacherId?}` → `{essay}` (201), exigindo título ou conteúdo não vazio. `PATCH /api/essays/{essayId}` atualiza parcialmente os mesmos campos → `{essay}`. Só o aluno autor altera rascunho/análise; mudanças no título ou texto invalidam o diagnóstico anterior. IDs e notas enviados pelo cliente são rejeitados. assignedTeacherId vazio remove a atribuição; quando informado, precisa identificar professor ativo de turma compartilhada.
- `POST /api/essays/{essayId}/analyze` recebe `{}` → `{essay}`. Exige título e pelo menos 20 palavras; gera e persiste análise orientativa com Gemini via Edge Function. Reutiliza o resultado se o texto não mudou; editar título ou conteúdo invalida a análise. Falhas do provedor não alteram o rascunho. Retorna 409 se a redação mudar durante a chamada, 429 por limite de uso, 422 para conteúdo recusado e 502/503/504 para indisponibilidade ou resposta inválida.
- `POST /api/essays/{essayId}/submit` recebe `{}` → `{essay}`. Exige título, pelo menos 20 palavras e professor ativo de uma turma compartilhada; bloqueia edição e cria a notificação do professor atomicamente. Reenvio de texto já enviado ou avaliado retorna o estado atual, sem duplicar notificação nem alterar submittedAt.
- `POST /api/essays/{essayId}/evaluation` recebe `{grade?, generalComments, strengths?, improvements?, recommendations?}` → `{essay}`. generalComments é obrigatório. grade aceita número de 0 a 100 com até duas casas decimais; omitir ou enviar `null` remove a nota. Listas omitidas viram `[]`; recommendations omitido vira string vazia. Apenas professor atribuído com vínculo ativo pode avaliar um texto enviado; autoria e data do feedback vêm do servidor. A avaliação e a notificação do aluno são persistidas juntas. Repetir feedback idêntico preserva a data e não duplica aviso; alterações reais substituem a avaliação anterior.

## Comunicação e notificações

- `GET /api/talk-back` → `{posts: TalkBackPost[]}`. `POST` recebe `{classId, subject, content}` → `{post}` (201). Professores publicam comunicados para uma turma ativa da qual participam; alunos publicam dúvidas para os professores dessa turma. Dúvidas ficam visíveis ao autor e professores da turma; comunicados, aos membros ativos. A resposta inclui classId e className. O tipo é derivado do perfil.
- `POST /api/talk-back/{postId}/replies` recebe `{content}` → `{post}` (200). Exige visibilidade e vínculo ativo com a turma. A resposta e as notificações são persistidas juntas. Uma nova resposta torna a publicação não lida para os demais destinatários.
- `POST /api/talk-back/{postId}/read` recebe `{}` → `{post}`. Registra leitura apenas do usuário autenticado, de forma idempotente; readBy expõe somente o próprio ID quando lido.
- `GET /api/notifications` → `{notifications: AppNotification[]}`, somente do destinatário autenticado. `POST /api/notifications/read` recebe `{}` → 204 e marca as notificações desse usuário como lidas.

Os formatos públicos seguem `apps/web/src/types/index.ts`. Valores não confiáveis do localStorage não são importados automaticamente. Preferências de acessibilidade podem continuar locais; contas e dados pedagógicos têm o banco como fonte de verdade.

## Limites de entrada

| Campo | Limite |
| --- | --- |
| Livro: title / author / category / genre / synopsis / license | 200 / 150 / 100 / 100 / 10000 / 200 caracteres |
| Livro: coverUrl | 2048 caracteres; HTTP/HTTPS ou vazio |
| Resenha: opinion / favoritePart | 5000 caracteres cada, não vazios |
| Redação: title / content | 200 / 50000 caracteres após remover espaços das bordas |
| Avaliação: generalComments / recommendations | 10000 caracteres cada; comentários obrigatórios |
| Avaliação: strengths / improvements | Até 20 textos não vazios de até 1000 caracteres por lista |
| Mural: subject / content / conteúdo de resposta | 200 / 10000 / 10000 caracteres, não vazios |

Textos são gravados com espaços das bordas removidos. Campos numéricos não aceitam booleanos nem strings numéricas. Conteúdo pedagógico e notas devem ser tratados como dados do usuário; a autorização é sempre aplicada no servidor.
