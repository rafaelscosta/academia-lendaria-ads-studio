# Evidência - STORY-17.W4.2

## Achado do piloto

- A Jornada exibiu `name · role · status` literalmente.
- `anyOf` foi apresentado como várias faltas independentes.
- Captura inicial: `design-qa-evidence/epic-17/w4-pilot-findings/01-journey-raw-requirements.png`.

## Gates

- Implementação: concluída sem alteração no snapshot, hashes ou contrato do backend.
- Testes: helper, links, ausência de tokens internos, `anyOf` pendente e
  `anyOf` satisfeito cobertos; suíte completa com 826 testes passando e 5
  skips declarados.
- Typecheck, build client, build server e pgTAP completo: PASS.
- Design QA no runtime real: PASS. A Jornada mostra hierarquia amigável,
  labels do schema, links corretos e a ação `Gerenciar` ao lado do seletor.
- Captura final: `design-qa-evidence/epic-17/w4-pilot-findings/03-journey-friendly-requirements.png`.
