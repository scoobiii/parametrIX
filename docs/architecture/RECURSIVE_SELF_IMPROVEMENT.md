# AAR — execução e governança no GitHub Actions

O AAR é executado em runner hospedado do GitHub Actions. O runner recebe o objetivo, chama um endpoint OpenAI-compatible configurado pelo repositório, valida o diff, cria branch evolution/aar-*, publica um PR e solicita automerge.

## Configuração do repositório

- Secret AAR_API_KEY: chave do endpoint de inferência.
- Secret AAR_GH_TOKEN: fine-grained PAT ou token de GitHub App com Contents: read/write, Pull requests: read/write e Checks: read; é usado no checkout, push e criação do PR para que os workflows de CI sejam disparados. O GITHUB_TOKEN padrão não é usado para essa finalidade porque eventos originados por ele não iniciam novos workflows.
- Variable AAR_BASE_URL: base HTTPS OpenAI-compatible, sem /chat/completions.
- Variable AAR_MODEL: identificador exato do modelo.
- Checkout, validação do diff, branch, commit, PR e CI são executados no runner GitHub.

## Segurança

- Disparo manual inicial: não há loop ilimitado após merge.
- Token com permissões mínimas contents:write e pull-requests:write, restrito ao job de publicação.
- A IA só pode propor alterações em src/, tests/, packages/ e docs/.
- Bloqueados: workflows, package manifests, lockfiles, segredos, credenciais, binários e artefatos gerados.
- O job de geração não executa código candidato com token privilegiado.
- O PR recebe CI separado; o runner aguarda todos os checks com gh pr checks --watch --fail-fast e só então solicita automerge. Branch protection e regras do repositório continuam prevalecendo.
- Não inserir segredos em prompt, contexto, patch ou logs.
- O script scripts/apply_main_branch_protection.sh atualiza o ruleset protect-main sem criar duplicatas; exige 1 aprovação, resolução de threads, histórico linear e os sete checks: ci-gate, k6, toolchain óptica, dependency-audit, CodeQL, architecture-contract e static-quality.
- O runner aceita exclusivamente main como destino e falha fechado se qualquer check obrigatório estiver ausente ou não estiver SUCCESS. Isso evita merge em branch sem proteção ou PR sem CI associado.

## Gates de promoção

O CI existente executa lint/typecheck, Vitest com thresholds de 100% configurados, auditoria CAD, build, VUC e k6 real (sem fallback no CI). Quality Matrix e Security Gate ampliam a validação. O merge depende de todos os checks exigidos pela proteção de branch.

## Limites

- O modelo de inferência é configurável e externo ao runner; execução de engenharia/CI e criação do PR ocorrem no runner GitHub.
- Sem AAR_API_KEY, AAR_BASE_URL, AAR_MODEL ou AAR_GH_TOKEN, o workflow falha fechado.
- A primeira versão cria um candidato por dispatch para impedir ciclos ilimitados e gastos descontrolados.
- Cobertura de 100% é uma condição de gate, não prova suficiente de correção. Testes de propriedade, integração, contratos, segurança, k6 e revisão de engenharia continuam necessários.
