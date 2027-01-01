# Painel de progresso — 1 Jan 2027 (12h40, Luanda)

> **Documento histórico (fases 1 a 5).** Não descreve o estado actual. Estado actual: `MIDAS_CENTRAL.md`.

Contagem: requisitos validados / requisitos inventariados no mandato da Fase 2. "Validado" quer dizer testado com resultado
observado. O que foi validado só na demonstração (dados fictícios no navegador) está assinalado.

| Área | Validados | Estado |
|---|---|---|
| Segurança | 5 / 9 | NOV-A verificado, varrimento de ficheiros feito, protecção de senhas esclarecida, registo de riscos criado, histórico preservado. Falta: migrar NOV-A para privado, cópia externa, evidência da cópia das 03h15, fechar a criação livre de contas |
| Base de dados | 4 / 5 | Migrações 001–004 aplicadas e validadas. A 005 está escrita e não foi aplicada (confirmação do Supabase expirou duas vezes) |
| Cópias de segurança | 3 / 6 | Cópia criada, recuperação testada, cópia diária agendada. Falta: ver a primeira execução, cópia externa, cópia de documentos e fotografias |
| Autenticação | 9 / 16 | Na base: 6 perfis, contas desactivadas, permissões por unidade e função. Na demonstração: 8 perfis e histórico de acessos. Por testar: entrada por telefone, entrada do estudante, primeira activação, recuperação de senha, fecho aos 15 minutos (escrito) |
| Gestão financeira | 10 / 15 | Só na demonstração: registo, talão provisório, confirmação, recibo definitivo, anulação com motivo, devolução, fecho obrigatório, reconciliação, despesas, dívidas. Escritos e por testar: indicação (pagar bónus), stock, reimpressão numerada, histórico individual. Falta: anexar o comprovativo |
| Gestão académica | 10 / 13 | Só na demonstração: turmas, listas, assiduidade, notas, delegados, práticas, estágios, escalas, publicação, documentos. Falta: disciplinas, professores, calendário. Ligação à base por testar |
| Portal do estudante | 9 / 14 | Na demonstração: ficha, curso e módulo, turma, pagamentos, dívidas, faltas, notas, estágio, documentos, avisos. Falta: horários, professores, recibos, indicação. Entrada real por testar |
| Estágios | 5 / 5 regras | Colocação só com estágio pago, recusa por dívida, desconto do delegado, suspensão às 3 faltas, lista sem telefones (testadas antes). Ligação à base por testar |
| Importação Excel | 8 / 8 funções; 4 / 10 categorias testadas | Reconhecimento de colunas, pré-visualização, repetidos, validação, inconsistências, relatório de erros, conferência do valor, reversão por lote. Testadas: estudantes, pagamentos, notas, faltas. Escrita: professores e funcionários. Falta: estágios; as dívidas calculam-se, não se importam. Modelos em CSV (abrem no Excel), 5 categorias |
| Relatórios | 3 / 6 | Caixa por período e unidade, movimentos com origem, indicadores da Direcção. Falta: resumo de segunda-feira, PDF, alertas |
| Design institucional | 6 / 10 | Cores, Inter, menu azul-marinho, tabelas, indicadores, portal em telemóvel. Falta: logótipo original, verificação do painel em telemóvel, revisão ecrã a ecrã |
| Testes | 92 automáticos, 0 falhas | Simulação de 1.000 estudantes, 5.000 pagamentos, 40 turmas, 8 secretários, 4 unidades: 613 repetições tentadas e 613 recusadas, 151 anulados, 268 por confirmar, 85.962.500 Kz confirmados, diferença 0 Kz. Percurso de 18 meses testado. Por simular: mudança de módulo, transferência, utilização simultânea, 20 professores |
| Preparação para produção | 0 / 7 | Falta: 005 aplicada, criação livre de contas fechada, cópia externa validada, entrada real testada, gravação na base testada, ramo principal corrigido, aprovação da Direcção |
