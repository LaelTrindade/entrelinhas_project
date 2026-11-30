# Fluxo de colaboração

`main` é a base de integração. Cada funcionalidade ou correção usa uma branch curta e um pull request para `main`.

```bash
git switch main
git pull --ff-only origin main
git switch -c feat/nome-da-funcionalidade
```

Use `feat/` para funcionalidades, `fix/` para correções e `docs/` para documentação. Mensagens de commit devem explicar a mudança em português, por exemplo `feat: implementa autenticação e permissões por turma`.

Antes de abrir o pull request, execute `npm run check`. O PR deve explicar problema, resultado, validação e limites relevantes. Faça o merge depois da revisão e dos checks; não use force push na `main`. A branch anterior `feat/frontend-mvp` fica preservada como referência histórica.

O proprietário do repositório deve definir `main` como branch padrão nas configurações do GitHub e proteger essa branch com pull request obrigatório e check `Qualidade, build e testes`. A conta usada nesta entrega tem permissão de escrita, mas não de administração; essas duas configurações ainda precisam da ação do proprietário.
