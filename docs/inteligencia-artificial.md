# IA com Gemini e Supabase

O fluxo é **React → Django → Edge Function do Supabase → Gemini**. O Django verifica
sessão, perfil de aluno, autoria da redação e CSRF. Ele persiste as conversas e análises
no PostgreSQL; a função `entrelinhas-chat` mantém a chave Gemini fora dos computadores
da equipe e do navegador.

## Configuração central, pelo responsável do Supabase

Em **Edge Functions → Secrets**, configure:

| Secret | Uso |
| --- | --- |
| `GEMINI_API_KEY` | Chave de um projeto Gemini com camada gratuita |
| `CHAT_BACKEND_TOKEN` | Token privado aleatório de pelo menos 32 caracteres, compartilhado somente com os servidores Django autorizados |
| `GEMINI_MODEL` | Opcional; padrão `gemini-3.5-flash-lite` |

O Supabase exige perfil Owner ou Administrator para alterar Secrets. Uma conta
Developer pode publicar a função, mas não cadastrar esses valores. A chave do Gemini
não deve ser gravada em tabelas, arquivos versionados ou variáveis `VITE_*`.

Publique o conteúdo de `supabase/functions/entrelinhas-chat/index.ts` na função
`entrelinhas-chat`. Com a CLI autenticada, a partir da raiz do repositório:

```bash
supabase functions deploy entrelinhas-chat --project-ref fvvmccpcgwwdqferxnfo
```

O `supabase/config.toml` mantém `verify_jwt=false` porque a autenticação da função é
feita pelo token privado do Django. A função valida esse token antes de chamar o Google;
requisições anônimas ou com token incorreto recebem 403. Não publique a função sem essa
validação e não distribua chaves administrativas do Supabase para o frontend.

O modelo padrão oferece uma camada gratuita, sujeita às cotas e à elegibilidade do
projeto Google. O código não habilita faturamento nem troca automaticamente para um
modelo pago. Se o projeto já tiver cobrança habilitada, o uso seguirá o plano desse
projeto. Consulte [preços](https://ai.google.dev/gemini-api/docs/pricing) e
[limites](https://ai.google.dev/gemini-api/docs/rate-limits) antes de alterar o modelo.

## Em cada computador da equipe

Receba o `CHAT_BACKEND_TOKEN` pelo canal privado combinado com o responsável e execute:

```bash
git switch main
git pull --ff-only
npm ci
npm run setup:api
npm run db:migrate
npm run ai:configure
npm run ai:check
npm run dev
```

`ai:configure` usa entrada oculta e preserva as demais configurações do `.env`.
A URL padrão já aponta para o projeto Entrelinhas. Para outro projeto, configure
`AI_GATEWAY_URL` no ambiente do Django. Para o banco Supabase, mantenha a conexão já
configurada; em uma instalação nova, siga [o guia do banco](supabase.md).

A chave Gemini fica somente nos Secrets da função. Quando ela for trocada, basta
atualizar o Secret no Supabase. Se o token do gateway for trocado, atualize também o
`.env` de cada API e reinicie o Django. `git pull` não distribui credenciais.

## Comportamento e falhas

- O assistente é exclusivo para alunos. Usa até seis turnos anteriores da própria conta.
- A análise exige título e 20 palavras. O Gemini devolve sete critérios de 0 a 100,
  pontos fortes, melhorias e sugestões. O Django valida os dados e calcula a média.
- O rascunho é salvo antes da chamada. Não há nota inventada quando o provedor falha.
- Reanalisar o mesmo texto reaproveita o resultado salvo. Alterar título ou conteúdo
  invalida a análise; resultados de uma versão modificada durante a chamada são recusados.
- A espera pela IA ocorre fora de transações e libera a conexão PostgreSQL. O limite
  de espera da função é 30 segundos; o Django espera até 35 e a interface, 50 segundos.
- HTTP 429 indica intervalo mínimo entre chamadas ou cota do Gemini. HTTP 503 pode
  indicar Secrets ausentes, token incorreto, rede ou indisponibilidade; consulte os logs
  da função e use `ai:check`. Os logs não registram textos, tokens ou respostas do Google.
- O título e o texto são enviados ao Gemini somente ao solicitar a análise. A interface
  informa esse envio. A análise pode errar e não substitui a avaliação do professor.
- Análises demonstrativas antigas continuam legíveis e identificadas como anteriores.

## Verificação

`npm run test:ai` testa a função, incluindo autenticação, tamanho, cota, timeout e erros.
Os testes de navegador e reinício passam pelo Django e pelo mesmo código da função,
com resposta Google simulada e bancos temporários. Não usam credenciais locais nem
consomem cota. `npm run ai:check` verifica o caminho real com uma pergunta sem dados pessoais.

O intervalo de chamadas usa o cache local do Django, por processo. Para publicação com
múltiplas réplicas, configure um cache compartilhado e limites globais de uso.
