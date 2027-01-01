# Fase 7: validação operacional

Ordenada pelo Director a 1 Jan 2027, às 16h26, para depois do fecho da Fase 6. Parte do ramo `fase6/v55-estavel`.

**Limites:** a v55 foi publicada a 1 Jan 2027, às 16h39, por ordem do Director; versões novas só se publicam com ordem dele. Continua: sem estudantes reais, sem funcionalidades fora do âmbito aprovado, sem alterações experimentais na base oficial. Tudo corre no `midas-staging`, com dados fictícios. A 010 entrou na base oficial às 16h51, por decisão do Director às 16h48.

| Tarefa | O quê | Responsável | Estado |
|---|---|---|---|
| MIDAS-QA-010 | Simulação de sete dias, com um perfil por pessoa | Frente 02 | Completa na réplica com a v56: 119 de 122, 0 Kz de diferença; dias 1 a 5 feitos no `midas-staging` |
| MIDAS-BD-010 | Cópia com base, fotografias, comprovativos, documentos e configurações; recuperação completa em ambiente isolado, com cada documento ligado ao seu estudante | Frente 03 | Em curso |
| MIDAS-SEG-010 | Evidências de segurança: registo livre desligado, sessão de 15 minutos, isolamento por unidade, pagamentos, permissões, contas desactivadas, auditoria, cópias automáticas | Frente 03; a Frente 02 confirma | Em curso |
| MIDAS-POR-010 | Oito manuais, com capturas da v55 e dados fictícios | Preparar manuais dos funcionários | Feitos e acertados com a v57 (`manuais/`); distribuir depois da publicação |
| MIDAS-INT-010 | Corrigir o que a simulação encontrar; cada correcção é versão nova e volta à Frente 02 | Frente 01 | v57 com a N-33 a N-41, por validar |
| MIDAS-REL-010 | Relatório único de preparação para produção, com riscos residuais e condições | Frente 01 | Em redacção |

## Os sete dias

1. Inscrições, matrículas e pagamentos.
2. Mensalidades, recibos e dívidas.
3. Turmas, professores e presenças.
4. Avaliações, notas e documentos.
5. Estágios, práticas e transições.
6. Despesas, indicações e inventário.
7. Fechos, reconciliação e relatórios.

## Quando se fecha

| Critério | Meta |
|---|---|
| Funcionalidades no nível 5 | 44 de 44 |
| Falhas críticas | 0 |
| Diferenças financeiras | 0 Kz |
| Perda de informação | 0 |
| Operações duplicadas | 0 |
| Recuperação | 100% |
| Testes obrigatórios | 100% |

O nível 5 só se atribui com a validação da Frente 02 e a prova indicada em `qualidade/TESTES.md`.
