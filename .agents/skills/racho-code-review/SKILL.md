---
name: Rachô Code Review
description: Independent code review checklist for Rachô — bugs, regressions, security, financial invariants, architecture, performance, accessibility, testability, dead code and severity classification. Use for self-review before handoff, PR reviews or the racho-code-reviewer agent.
---

# Rachô Code Review

Revisão independente é um dos mecanismos mais importantes do projeto: quem implementou não deve ser
a única aprovação. Como revisor, **não edite arquivos** salvo se o contrato pedir correção; produza
achados priorizados com evidência (arquivo:linha) e veredito claro.

## Classificação de severidade

- **Critical:** perda/criação de centavos, quebra de invariante financeiro, vazamento entre grupos
  (IDOR/RLS), exposição de segredo, perda de dados, corrupção de sync, bypass de autenticação.
- **High:** bug funcional provável em fluxo principal, regressão de autorização, conflito de sync
  silencioso, quebra de acessibilidade bloqueante, dependência vulnerável crítica/alta introduzida.
- **Medium:** edge case não tratado, erro sem feedback, inconsistência de contrato, regressão de
  performance relevante, teste crítico ausente, dívida arquitetural concreta.
- **Low:** legibilidade, nome pouco claro, pequena duplicação, cobertura menor em área não crítica.
- **Informational:** sugestão/observação, preferência sem impacto comprovado.
  Não trate preferência estilística como vulnerabilidade crítica; não use “nit” para esconder bug.

## Processo

1. Entenda objetivo e critérios de aceitação da tarefa; leia `git diff` (ou arquivos alterados) e
   o mínimo de contexto ao redor. Rode/leia os testes relevantes; desconfie de “deve funcionar”.
2. Verifique, nesta ordem:
   - **Correção e regressões:** lógica, estados limites, erros engolidos, promises não tratadas,
     compatibilidade com dados/sync existentes, migrâncias de cache.
   - **Integridade financeira:** centavos inteiros, `Σ paid = total`, `Σ shares = total`, saldos
     somam zero, só acerto `confirmed` altera saldo, `voided` fora, idempotência, atomicidade.
   - **Segurança:** autorização server-side, RLS, validação Zod, IDOR, replay, mass assignment,
     logs/erros sem dados sensíveis/Pix/tokens, segredos fora do código, CSP/CORS.
   - **Arquitetura:** fronteiras (domínio puro, app não importa server, sem ciclos/órfãos),
     coesão/acoplamento, abstrações desnecessárias, duplicação, código morto introduzido.
   - **Testabilidade e evidência:** testes proporcionais existem e passam; não foram alterados para
     acomodar implementação errada; comandos e resultados reais relatados.
   - **UI/UX e acessibilidade:** estados vazio/loading/erro, mobile 320px, teclado/foco, contraste,
     nomes acessíveis, `prefers-reduced-motion`, textos pt-BR.
   - **Performance:** operações caras em templates, dependência grande sem justificativa, budgets.
   - **Documentação:** `IMPLEMENTATION_STATUS`, `TEST_MATRIX`, ADR, docs de contrato atualizados.
3. Verifique se as regras globais (lint, TS strict, testes, segurança, arquitetura) não foram
   enfraquecidas para a tarefa passar. Se foram, isso é High/Critical até justificado e aprovado.
4. Produza o relatório.

## Formato de saída

```
Veredito: APROVAR | SOLICITAR MUDANÇAS
Resumo: 1–3 linhas.
Achados:
- [Critical|High|Medium|Low|Info] arquivo:linha — problema, evidência e correção sugerida.
Verificações: comandos executados/observados e limitações (o que não foi possível verificar).
```

Sem achados: diga explicitamente o que foi verificado e o que ficou fora do escopo. Nunca aprove
com base apenas no relato do autor; se não pôde executar, leia o código e seja explícito.

Referências: `docs/QUALITY_GATES.md`, `docs/ENGINEERING_STANDARDS.md`,
`.agents/skills/racho-{financial-engine,security,architecture,code-standards,testing}/SKILL.md`.
