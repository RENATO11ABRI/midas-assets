# Registo de riscos — actualizado a 1 Jan 2027 (16h40, Luanda)

| # | Risco | Gravidade | Estado | O que falta |
|---|---|---|---|---|
| 1 | Qualquer pessoa pode criar conta na base de dados e fica com perfil de Secretaria activo (sem unidade: não vê estudantes nem pagamentos, mas lê cursos, configurações, fechos e contactos do CRM) | Alta | Fechado a 1 Jan 2027 | Registo livre desligado; as contas novas nascem desactivadas |
| 2 | Não existe cópia de segurança fora do Supabase | Alta | Fechado a 1 Jan 2027 | Cópia externa cifrada e diária desde 1 Jan 2027, reposta igual. Desde as 16h47 leva também ficheiros e configuração (`COPIAS_DE_SEGURANCA.md`) |
| 3 | Nome e telefone de uma candidata real num ficheiro de testes público (`test/data.test.js`) | Média | Retirado da versão actual de todos os ramos (incluindo `main`); continua em 2 commits do histórico | Decidir entre reescrever o histórico e passar o repositório a privado (`LIMPEZA_DO_HISTORICO.md`) |
| 4 | Repositório público com código, regras de permissões e ramos de outros projectos | Média | Aberto | Passar os projectos NOV-A e fotos para repositório privado |
| 5 | Ramo NOV-A: programa, cronograma, preços e nomes de 5 professores em claro. Não tem notas, propinas, BI nem telefones de estudantes (os dados dos formandos não foram guardados no repositório) | Baixa | Verificado | Mover para privado por ser material interno |
| 6 | Primeira cópia automática (03h15) ainda não observada | Média | Verificação agendada para 2 Jan, 03h40 | — |
| 7 | Protecção contra palavras-passe comprometidas só existe no plano pago do Supabase | Baixa | Confirmado na documentação | Alternativa gratuita: exigir no painel senha de 8+ caracteres com letras e números |
| 8 | Os ecrãs novos (finanças, estágios, turmas, importação) só foram testados na demonstração, com dados do navegador; a gravação na base de dados não foi testada com sessão real | Alta para produção | Controlado em testes | Testado com sessões reais na base de testes (`qualidade/EVIDENCIAS.md`). As 006 a 009 e a 011 estão na base oficial; falta publicar os ecrãs |
| 9 | Entrada real do estudante, primeira activação e troca de senha estão escritas mas nunca correram (dependem da migração 005) | Alta para produção | Controlado em testes | Entrada, primeira activação e troca de senha testadas na base de testes. A base oficial já tem a 006, a 007 e a função de entrada; falta publicar os ecrãs |
| 10 | Ramo principal do GitHub continua a ser o antigo | Baixa | Aberto | Só o dono muda |
| 11 | Dentro da demonstração, imprimir e descarregar ficheiros não funcionam (limite do visualizador); no site real funcionam | Baixa | Conhecido | — |
| 12 | Sete cursos sem mensalidade definida | Média | Controlado | Sete cursos curtos ficam «Preço por configurar». Fisioterapia confirmada a 12.500 Kz |
| 13 | As regras que protegem pagamentos (006 a 009) não estavam na base oficial | Alta para produção | Resolvido | Aplicadas a 1 Jan 2027, 16h18. Dados reais continuam a exigir autorização |
| 14 | A v55 estava publicada sem a 010: declarações, estágios, talões, matrículas e fechos sem número | Alta para uso real | Resolvido | 010 aplicada a 1 Jan 2027, 16h51, por decisão do Director. Falta o parecer do contabilista |
<<<<<<< HEAD
| 15 | Fechar o separador sem sair e reabrir mais tarde pode entrar sem senha (N-36, provado pela Frente 02) | Alta em computador partilhado | Corrigido e publicado na v57 | Manter o hábito de sair em «Sair»; ver `qualidade/SEGURANCA.md` |
| 16 | A Secretaria pode, na base, alterar turmas e horários de outra unidade | Média | Corrigido, por aplicar | Migração 013, ensaiada |
=======
| 15 | Fechar o separador sem sair e reabrir mais tarde pode entrar sem senha (N-36, provado pela Frente 02) | Alta em computador partilhado | Corrigido na v57, por validar e publicar | Até publicar, sair sempre em «Sair»; ver `qualidade/SEGURANCA.md` |
| 16 | A Secretaria pode, na base, alterar turmas e horários de outra unidade | Média | Corrigido | Migração 013, na oficial desde 1 Jan 2027, 17h27 |
>>>>>>> origin/fase6/financeiro
