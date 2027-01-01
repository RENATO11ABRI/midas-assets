# Evidências de segurança (MIDAS-SEG-010) — 1 Jan 2027

«Oficial» quer dizer lido hoje na base `escola-gestao`, sem alterar nada. «Réplica» quer dizer testado numa base isolada com a mesma estrutura da oficial (001 a 009, preços e 011) e dados fictícios. A oficial tem 0 estudantes e 0 pagamentos, por isso as provas de escrita fazem-se na réplica.

| Ponto da directiva | Resultado | Evidência |
|---|---|---|
| Registo livre desligado | Confirmado na oficial | Trabalho «Registo livre de contas», 16h43, execução 53160621326; a cópia diária guarda e confere a mesma definição |
| Sessões de 15 minutos | **Confirmado com uma falha aberta** | SES-01 a 05: fecha aos 15 minutos com a página aberta. Lido no código e por provar: fechar o separador sem sair e voltar horas depois entra sem senha, porque a hora da última actividade se perde com o separador e a sessão fica guardada |
| Isolamento entre unidades | Confirmado na réplica | 006, 009, 011 e 012: outra unidade não vê nem altera estudante, pagamento, comprovativo, documento nem fecho |
| Protecção dos pagamentos | Confirmado na réplica | 006: não se altera valor nem se apaga depois de registado, anula-se com motivo; quem regista não confirma |
| Permissões dos utilizadores | Confirmado na réplica | 006 (57 verificações), 008 (36), 009 (29), 011 (33), 007 (5). Oficial: todas as tabelas com regras de acesso ligadas, nenhuma função aberta a quem não entrou |
| Contas desactivadas | Confirmado na réplica | 012: com a sessão ainda aberta, a conta desactivada deixa logo de ler estudantes, pagamentos e comprovativos, não regista nada e não se reactiva |
| Integridade da auditoria | Confirmado, com um reforço por aplicar | 012: cada alteração deixa quem, quando e o conteúdo; nenhum perfil escreve, altera ou apaga. Falta a migração 012 na oficial (abaixo) |
| Cópias externas automáticas | Programa confirmado; 1.ª execução automática por observar | Execução manual com ficheiros e configuração às 16h47 (53160746277): 19 tabelas e 202 linhas iguais |

Verificações: 006 57, 007 5, 008 36, 009 29, 011 33, 012 23 (com a migração 012). Todas passam, excepto a da numeração de declarações na 011, que depende da 010 e por isso não se aplica ainda à oficial.

## Por resolver
1. **Sessão depois de fechar o separador** (`js/perfis.js`, `js/supabase-data.js`). Num computador partilhado da secretaria, a pessoa seguinte pode entrar com a conta da anterior.
2. **Migração 012**. As regras já impedem escrever na auditoria, mas a permissão de origem do Supabase para esvaziar tabelas não passa por essas regras. A aplicação e a API não têm forma de a usar; retirar é defesa adicional. Não mexe em dados, é reversível e os testes 006, 008 e 009 passam com ela.
3. **Senhas comprometidas**: a verificação do Supabase contra listas públicas de senhas só existe no plano pago.
4. **Uma só conta** na oficial, a da Direcção. A senha inicial que constava da documentação antiga não está em uso (conferido sem a ver). Faltam as contas individuais da equipa.
5. **Senha da base**: o Director disse que a ia trocar. Ao trocá-la, actualizar o segredo `LIGACAO_BASE` no `midas-copias`, senão a cópia seguinte falha.
