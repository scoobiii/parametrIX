# Matriz de regressão — VUC-001

| ID | Cenário | Resultado esperado |
|---|---|---|
| VUC-001-T01 | Certificado completo e assinatura Ed25519 válida | `valid: true` |
| VUC-001-T02 | Assinatura alterada | `valid: false` |
| VUC-001-T03 | `hash_input` alterado sem nova assinatura | `valid: false` |
| VUC-001-T04 | `hash_output` alterado sem nova assinatura | `valid: false` |
| VUC-001-T05 | Certificado ausente | Erro tipado; nunca PASS |
| VUC-001-T06 | Certificado sem `assinatura_ed25519` | Erro tipado; nunca PASS |
| VUC-001-T07 | `vuc_id` inexistente no lookup | Não encontrado; nenhum certificado novo gerado |
| VUC-001-T08 | `vuc_id` existente com payload íntegro | Certificado original recuperado e verificado |
| VUC-001-T09 | Reinício/reabertura do SQLite | Certificado continua recuperável |
| VUC-001-T10 | Payload original fornecido e divergente | Hash de entrada/saída divergente; FAIL |

## Regras da matriz

- Usar chaves Ed25519 reais geradas pelo runtime Node nos testes.
- Usar SQLite temporário para persistência; não abrir o banco de dados operacional do usuário.
- Não usar fixtures cujo status de validade esteja pré-programado sem passar pelo verificador criptográfico.
- Testar o contrato HTTP real da rota, além das funções unitárias.
- Capturar stdout/stderr e códigos de saída dos comandos.
- Relatar testes não executados como BLOCKED, nunca como PASS.
