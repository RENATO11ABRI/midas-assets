# Registo de riscos — actualizado a 1 Jan 2027 (12h40, Luanda)

| # | Risco | Gravidade | Estado | O que falta |
|---|---|---|---|---|
| 1 | Qualquer pessoa pode criar conta na base de dados e fica com perfil de Secretaria activo (sem unidade: não vê estudantes nem pagamentos, mas lê cursos, configurações, fechos e contactos do CRM) | Alta | Aberto | Aplicar a migração 005 (contas novas nascem desactivadas) e desligar «Allow new users to sign up» no painel do Supabase |
| 2 | Não existe cópia de segurança fora do Supabase | Alta | Aberto | Repositório privado + segredos (só o dono): ver `COPIAS_DE_SEGURANCA.md` |
| 3 | Nome e telefone de uma candidata real num ficheiro de testes público (`test/data.test.js`) | Média | Retirado da versão actual de todos os ramos (incluindo `main`); continua em 2 commits do histórico | Decidir entre reescrever o histórico e passar o repositório a privado (`LIMPEZA_DO_HISTORICO.md`) |
| 4 | Repositório público com código, regras de permissões e ramos de outros projectos | Média | Aberto | Passar os projectos NOV-A e fotos para repositório privado |
| 5 | Ramo NOV-A: programa, cronograma, preços e nomes de 5 professores em claro. Não tem notas, propinas, BI nem telefones de estudantes (os dados dos formandos não foram guardados no repositório) | Baixa | Verificado | Mover para privado por ser material interno |
| 6 | Primeira cópia automática (03h15) ainda não observada | Média | Verificação agendada para 2 Jan, 03h40 | — |
| 7 | Protecção contra palavras-passe comprometidas só existe no plano pago do Supabase | Baixa | Confirmado na documentação | Alternativa gratuita: exigir no painel senha de 8+ caracteres com letras e números |
| 8 | Os ecrãs novos (finanças, estágios, turmas, importação) só foram testados na demonstração, com dados do navegador; a gravação na base de dados não foi testada com sessão real | Alta para produção | Aberto | Contas de teste reais e teste de sincronização |
| 9 | Entrada real do estudante, primeira activação e troca de senha estão escritas mas nunca correram (dependem da migração 005) | Alta para produção | Aberto | Aplicar 005 e testar com estudante fictício |
| 10 | Ramo principal do GitHub continua a ser o antigo | Baixa | Aberto | Só o dono muda |
| 11 | Dentro da demonstração, imprimir e descarregar ficheiros não funcionam (limite do visualizador); no site real funcionam | Baixa | Conhecido | — |
| 12 | Oito cursos sem mensalidade definida | Média | Controlado: ficam «Preço por configurar» e não aceitam mensalidades | A Direcção define os preços |
