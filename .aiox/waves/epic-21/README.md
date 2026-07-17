# Wave execution state — Epic 21

Este diretório materializa o plano determinístico equivalente ao
`sinkra-wave-execute` para este checkout, que não possui a skill instalada.

Ordem obrigatória:

`W1 → W2.1 → W2.2 → W3.1/W3.2 → W4.1 → W5.1`

Cada wave só avança depois de testes, revisão de escopo e atualização da
story anterior. Nenhum plano autoriza `git push`, publicação npm ou merge.
