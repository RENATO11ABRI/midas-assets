# Remoção dos dados da candidata do histórico — plano (não executado)

Estado: a versão actual de todos os ramos já não tem o nome nem o telefone. Ficam em 2 commits antigos, que continuam acessíveis a quem
souber procurar no histórico de um repositório público.

Reescrever o histórico não tem volta e muda os identificadores de todos os commits. Só se executa com autorização expressa do Director.

## Opção recomendada
1. Criar uma cópia de segurança completa do repositório (`git clone --mirror`) e guardá-la fora do GitHub.
2. Numa cópia limpa, correr `git filter-repo --replace-text substituicoes.txt`, com o nome e o telefone substituídos por texto fictício
   em todos os ramos. O trabalho legítimo mantém-se; só mudam essas duas cadeias de texto.
3. Correr os testes em `main` e no ramo de integração.
4. Publicar com `git push --force --all` (precisa de permissão que a ferramenta não tem: só o dono).
5. Pedir ao apoio do GitHub a limpeza das cópias em cache dos commits antigos.
6. As pré-visualizações antigas do Vercel que contêm o ficheiro devem ser apagadas no painel do Vercel.

## Alternativa mais simples
Passar o repositório a privado. O histórico deixa de ser público de imediato, mas o site em `github.io` deixa de funcionar no plano
gratuito; o sistema teria de ser servido pelo Vercel (que já o publica).
