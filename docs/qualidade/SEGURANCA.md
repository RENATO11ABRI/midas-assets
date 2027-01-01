# Evidências de segurança (MIDAS-SEG-010) — 1 Jan 2027

«Oficial» quer dizer lido hoje na base `escola-gestao`, sem alterar nada. «Réplica» quer dizer testado numa base isolada com a mesma estrutura da oficial (001 a 011 e preços) e dados fictícios. A oficial tem 0 estudantes e 0 pagamentos, por isso as provas de escrita fazem-se na réplica.

| Ponto da directiva | Resultado | Evidência |
|---|---|---|
| Registo livre desligado | Confirmado na oficial | Trabalho «Registo livre de contas», 16h43, execução 53160621326; a cópia diária guarda e confere a mesma definição |
| Sessões de 15 minutos | **Não passa ainda** | A página aberta e parada fecha aos 15 minutos. Mas fechar o separador sem sair e reabrir 20 minutos depois entra sem senha, e com dois separadores o parado termina a sessão dos dois. Provado pela Frente 02 na v56 (N-36 e N-37); a corrigir pela Frente 01 |
| Isolamento entre unidades | Confirmado na réplica, com uma correcção por aplicar | Turmas e horários: a Secretaria podia alterar os de outra unidade; a 013 impede (21 verificações). O resto: 006, 009, 011 e 012: outra unidade não vê nem altera estudante, pagamento, comprovativo, documento nem fecho |
| Protecção dos pagamentos | Confirmado na réplica | 006: não se altera valor nem se apaga depois de registado, anula-se com motivo; quem regista não confirma |
| Permissões dos utilizadores | Confirmado na réplica | 006 (57 verificações), 008 (36), 009 (29), 011 (33), 007 (5). Oficial: todas as tabelas com regras de acesso ligadas, nenhuma função aberta a quem não entrou |
| Contas desactivadas | Confirmado na réplica | 012: com a sessão ainda aberta, a conta desactivada deixa logo de ler estudantes, pagamentos e comprovativos, não regista nada e não se reactiva |
| Integridade da auditoria | Confirmado, com um reforço por aplicar | 012: cada alteração deixa quem, quando e o conteúdo; nenhum perfil escreve, altera ou apaga. Falta a migração 012 na oficial (abaixo) |
| Cópias externas automáticas | Programa confirmado; 1.ª execução automática por observar | Execução manual com ficheiros e configuração às 16h47 (53160746277): 19 tabelas e 202 linhas iguais |

Verificações, na réplica com a 010, a 012 e a 013: 006 57, 007 5, 008 36, 009 29, 010 56, 011 34, 012 23, 013 21. Todas passam.

## Por resolver
1. **Sessão** (N-36 e N-37, `js/perfis.js`). Num computador partilhado da secretaria, a pessoa seguinte pode entrar com a conta da anterior. Até à correcção, sair sempre em «Sair».
2. **Migração 012**. As regras já impedem escrever na auditoria, mas a permissão de origem do Supabase para esvaziar tabelas não passa por essas regras. A aplicação e a API não têm forma de a usar; retirar é defesa adicional. Não mexe em dados, é reversível e os testes 006, 008 e 009 passam com ela.
   **Migração 013**: turmas e horários só da própria unidade. As disciplinas são do curso, iguais em todas as unidades, e continuam como estavam.
3. **Senhas comprometidas**: a verificação do Supabase contra listas públicas de senhas só existe no plano pago.
4. **Uma só conta** na oficial, a da Direcção. A senha inicial que constava da documentação antiga não está em uso (conferido sem a ver). Faltam as contas individuais da equipa.
5. **Senha da base**: o Director disse que a ia trocar. Ao trocá-la, actualizar o segredo `LIGACAO_BASE` no `midas-copias`, senão a cópia seguinte falha.
