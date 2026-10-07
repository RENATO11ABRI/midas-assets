# Fascículos de estudo — III.º Módulo

Fascículos de estudo, em Word, para os cursos de Enfermagem Geral, Farmácia e Análises
Clínicas do Centro de Formação Técnica em Saúde. Um fascículo por curso; cada um reúne as
disciplinas do módulo, com unidades de estudo, procedimentos passo a passo, pontos-chave,
actividades, auto-avaliação com chave de correcção, glossário e bibliografia.

| Curso | Ficheiro | Base |
|---|---|---|
| Enfermagem Geral (NOV-A) | `../Fasciculo-Enfermagem-Geral-III-Modulo.docx` | Programa de formação aprovado da turma NOV-A: mesmas 6 disciplinas e mesmas unidades |
| Farmácia (NOV-C e MAR-B) | `../Fasciculo-Farmacia-III-Modulo.docx` | Plano de 4 disciplinas proposto, a confirmar pela Direcção |
| Análises Clínicas (NOV-B) | `../Fasciculo-Analises-Clinicas-III-Modulo.docx` | Plano de 4 disciplinas proposto, a confirmar pela Direcção |

## Como regenerar

```bash
cd docs/formacao/fasciculos/gerador
npm install docx            # uma vez
node build_fasciculo.js enfermagem
node build_fasciculo.js farmacia
node build_fasciculo.js analises
```

O logótipo é lido de `assets/logo-midas26.png` na raiz do repositório (ou do caminho em
`MIDAS_LOGO`). Os documentos são escritos na pasta `docs/formacao/fasciculos/`.

## Ficheiros

- `cursos.json` — metadados de cada curso (turmas, apresentação, convenções do fascículo).
- `enf_1.json`, `enf_2.json`, `enf_3.json` — conteúdo das 6 disciplinas de Enfermagem
  (EMC e UEPS; SMON e EPSC; GEN e PT).
- `farm.json` — conteúdo das 4 disciplinas de Farmácia.
- `ac.json` — conteúdo das 4 disciplinas de Análises Clínicas.
- `build_fasciculo.js` — gerador Word (docx-js).
- `ESPECIFICACAO.md` — regras de redacção e esquema do JSON, para quem acrescentar ou rever
  conteúdo.

## Regras de conteúdo

Ortografia anterior ao Acordo de 1990; sem legislação, decretos ou números de diploma;
referências por confirmar marcadas «[a confirmar]»; nenhum acto fora do perfil do técnico
apresentado como competência autónoma; sem preços nem comunicação comercial.
