# Pôr o MIDAS OS de pé noutro projecto

O que é preciso ter: a `PALAVRA_PASSE` das cópias (em papel) e acesso a este repositório privado.

1. Supabase: criar um projecto novo e vazio, PostgreSQL 17, e copiar a ligação «Session pooler».
2. GitHub: em **Actions › Cópia de segurança diária**, abrir a última execução verde e descarregar o `.tar.gpg` em Artifacts.
3. Repor a base e as contas: `DESTINO="<ligação>" PALAVRA_PASSE="..." JUNTOS=juntos ./repor.sh midas-AAAA-MM-DD-HHMM.tar.gpg`
   Na pasta `juntos` ficam o índice dos ficheiros, as versões do código, a configuração do site e este guia.
4. Repor os ficheiros: `DESTINO="<ligação>" DESTINO_URL="https://<projecto>.supabase.co" CHAVE_SERVICO="<chave de serviço do projecto novo>" PALAVRA_PASSE="..." INDICE=juntos/ficheiros.json python3 ficheiros.py repor`
   Cada ficheiro é lido de volta e comparado; no fim confirma-se que continua ligado ao mesmo pagamento e estudante.
5. Funções: instalar as pastas de `supabase/functions` (em `supabase-e-documentos.tar.gz`). `admin-users` e `midas-acesso` com verificação de sessão; `verificar`, `qr`, `lead-submit` e `copia-ficheiros` sem ela.
6. Authentication: registo livre **desligado**; comparar com `regras-de-entrada.json`.
7. Cópia interna e agendamentos: correr `supabase/migracoes/001_copias_de_seguranca_internas.sql`.
8. Site: mudar o endereço e a chave pública em `js/config.js` e publicar. Se o GitHub do site também se perder, o código está em Releases › `ficheiros-codigo`: abrir com `gpg --decrypt` e `git clone codigo.bundle`.
9. Entrar com uma conta da Direcção, abrir um estudante, um recibo e o seu comprovativo.
