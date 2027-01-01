# Painel por níveis — 1 Jan 2027 (13h30, Luanda)

Níveis: 1 código desenvolvido · 2 funciona na demonstração · 3 integrado com a base de dados · 4 testado com sessões e perfis diferentes · 5 validado para produção.
Nenhuma funcionalidade está no nível 4 ou 5: ainda não existem contas de teste reais (ver `REGISTO_DE_ERROS.md`, E-01).

| Funcionalidade | Nível | Evidência e o que falta para subir |
|---|---|---|
| Matrículas, estudantes, cursos, configurações | 3 | Fluxo completo testado na base a 10 Dez com a conta da Direcção. Não foi repetido depois das alterações de segurança |
| Pagamentos e recibos (registo e emissão) | 3 | Idem |
| Fecho de caixa obrigatório | 3 | Idem. A recusa de fecho com talões por confirmar está no nível 2 |
| Permissões por perfil e por unidade | 3 | Validadas na base com 7 contas fictícias numa operação desfeita; falta repetir com sessões reais |
| Confirmação de pagamentos pela Direcção | 3 | A base recusa a confirmação por quem não é da Direcção (testado). Ecrã no nível 2 |
| Talão provisório → recibo definitivo | 2 | Demonstração |
| Pagamento repetido recusado (duplo clique, comprovativo repetido) | 2 | Demonstração + simulação de 5.000 pagamentos. Falta uma regra igual na base |
| Anulação com motivo | 2 | Demonstração |
| Devoluções autorizadas | 2 | Demonstração |
| Despesas | 2 | Demonstração |
| Caixa por período e unidade, reconciliação | 2 | Demonstração, diferença 0 Kz |
| Preço por configurar (7 cursos curtos; Fisioterapia confirmada a 1 Jan 2027) | 2 | Demonstração e testes |
| Tabela de preços (curso, módulo, geração, unidade, excepções, vigência, histórico) | 2 | Criar, confirmar, simular e recusar percorridos na demonstração; regras da base testadas numa réplica PostgreSQL. Falta aplicar a migração 008 |
| Programa de indicação | 2 | Registo visto na demonstração; pagar o bónus não foi percorrido |
| Controlo de stock | 2 | Saldo visto na demonstração; movimento novo não foi percorrido |
| Reimpressão numerada | 1 | O recibo mostra a reimpressão, mas a contagem ainda não é incrementada ao imprimir |
| Anexar comprovativos (ficheiro) | 0 | Só existe o número do comprovativo. Precisa de armazenamento de ficheiros na base |
| Histórico individual de pagamentos | 3 | Existe na ficha do estudante (sistema anterior); não revisto nesta fase |
| Turmas | 2 | Criada na demonstração |
| Notas e publicação | 2 | Demonstração (sessão anterior) |
| Presenças | 2 | Demonstração (sessão anterior) |
| Estágios, escalas, aulas práticas | 2 | Demonstração (sessão anterior) |
| Documentos e avisos | 2 | Demonstração (sessão anterior) |
| Professores e funcionários | 2 | Só por importação; não há ecrã próprio |
| Disciplinas | 0 | Por fazer |
| Calendário académico | 1 | Só o calendário de provas |
| Mudança de módulo, trancar, reactivar | 2 | Por importação de matrículas (com reversão); não há botão próprio na ficha |
| Transferência entre unidades | 1 | A importação de matrículas muda a unidade; falta o fluxo com histórico e aprovação |
| Suspensão automática aos 2 meses | 2 | Testes e demonstração |
| Portal do estudante (consulta) | 2 | Demonstração em telemóvel. Faltam horários, professores, recibos e indicações |
| Entrada real do estudante, primeira activação | 1 | Escritas; dependem da 5.ª alteração |
| Entrada da equipa por telefone | 1 | O sistema aceita um nome de utilizador sem e-mail; usar o telefone como nome não foi testado |
| Recuperação de acesso | 1 | A Direcção redefine a senha (existe para a equipa); fluxo do estudante por testar |
| Fim de sessão aos 15 minutos | 2 | Testado na demonstração: aos 14 minutos continua, aos 16 sai e fica registado |
| Histórico de acessos | 2 | Demonstração |
| Gestão de contas: perfis novos e unidade por conta | 1 | Ecrã alterado; não testado com a base |
| Importação de Excel (10 categorias) | 2 | As dez percorridas na demonstração, uma com ficheiro .xlsx verdadeiro; reversão testada |
| Modelos .xlsx (10) | 2 | Gerados com cabeçalho, obrigatórios, listas de validação, exemplo e instruções; lidos pelo importador |
| Resumo automático de segunda-feira | 0 | Por fazer |
| Relatórios financeiros em PDF, listas em Word, exportação .xlsx | 0 | Existem CSV e os PDF do sistema anterior; os novos estão por fazer |
| Alertas para a Direcção | 0 | Por fazer |
| Impressão e downloads | 0 | Por testar na versão privada (fora do visualizador) |
| Cópia interna e recuperação | 3 | Criada e recuperada na base; a execução automática ainda não foi observada |
| Cópia externa | 0 | Depende de repositório privado e segredos |
| Cores e tipografia MIDAS | 2 | Aplicadas; espaço do logótipo mantido |
