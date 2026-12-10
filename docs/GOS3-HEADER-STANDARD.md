<!--
GOS3
file: GOS3-HEADER-STANDARD.md
responsibility: canonical metadata header schema and validation rules for TURBIX engineering artifacts
owner: turbix-quality
version: 0.1.0
date: 2026-12-02
directory: docs
status: active
tests: schema-positive, schema-negative, path-validation, date-validation, version-validation
gates: gos3-header, header-auditor, vuc
consumers: all source, configuration, documentation, skill, test and evidence owners
-->

# GOS3 — Padrão de cabeçalho e metadados

**Versão:** 0.1.0 · **Data:** 2026-12-02 · **Status:** ACTIVE

## 1. Campos obrigatórios

| Campo | Regra |
|---|---|
| file | Nome exato do arquivo no repositório |
| responsibility | Responsabilidade específica, não genérica |
| owner | Equipe ou domínio responsável |
| version | SemVer válido |
| date | Data real de atualização em YYYY-MM-DD |
| directory | Caminho relativo real do diretório |
| status | experimental, planned, active, deprecated ou archived |
| tests | Tipos de teste associados; não declarar execução sem evidência |
| gates | Gates aplicáveis ao artefato |
| consumers | Sistemas, módulos ou equipes consumidoras |

## 2. Modelo para arquivos com comentários

```text
/**
 * GOS3
 * file: example.ts
 * responsibility: specific module responsibility
 * owner: turbix-<domain>
 * version: 0.1.0
 * date: 2026-12-02
 * directory: src/example
 * status: experimental
 * tests: unit,integration
 * gates: header,coverage,vuc
 * consumers: module-a,module-b
 */
```

A sintaxe do comentário deve ser adaptada à linguagem (Python, shell, SQL, TypeScript, CSS etc.), mantendo os mesmos campos e valores.

## 3. Formatos sem comentários

JSON, YAML puro, lockfiles, imagens, binários e formatos gerados não devem receber comentários inválidos. Para esses casos, usar manifesto lateral em `metadata/<path>.gos3.yaml` ou catálogo equivalente com:
- caminho do artefato;
- SHA-256 do conteúdo;
- todos os campos GOS3;
- versão do schema GOS3.

Arquivos gerados/dependências externas devem ser classificados em política própria; não podem ser silenciosamente omitidos nem editados para inserir comentários.

## 4. Validações obrigatórias

- `file` coincide com basename real.
- `directory` coincide com o diretório real.
- `responsibility` e `owner` não estão vazios.
- `version` passa validação SemVer.
- `date` é uma data ISO válida e não futura; deve refletir a última atualização efetiva.
- `status` pertence ao enum definido.
- `tests` e `gates` são listas válidas; não implicam aprovação por si.
- Cabeçalho duplicado, incompleto ou contraditório reprova o gate.
- Novos arquivos em PR são verificados; arquivos preexistentes entram em migração rastreável.

## 5. Política de honestidade

O header-auditor valida metadados, não prova que o teste foi executado. A execução é comprovada por logs/relatórios vinculados ao commit. O VUC valida integridade e proveniência desses relatórios. Nenhum campo `status: active`, `tests:` ou `gates:` pode ser interpretado como PASS sem evidência.

## 6. Testes do próprio auditor

O auditor deve ter casos positivos e negativos para:
- cabeçalho ausente;
- nome de arquivo divergente;
- diretório divergente;
- responsabilidade vazia/genérica;
- versão inválida;
- data impossível, inválida ou futura;
- status desconhecido;
- campos obrigatórios ausentes;
- comentário malformado;
- arquivo sem suporte a comentário sem manifesto lateral;
- falso positivo em fixtures e falsos negativos em casos adversariais.

O auditor deve ser executado sobre seu próprio código e testes, com evidência independente do resultado.
