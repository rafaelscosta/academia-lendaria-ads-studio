# marketing-studio

CLI de instalação e operação do Marketing Studio.

## Uso

```bash
npm install --save-dev marketing-studio
npx marketing-studio init
npx marketing-studio doctor
npx marketing-studio start
```

Nesta versão alfa, `init`, `doctor`, `status` e `stop` já têm contrato
executável. O runtime portátil do `start` será entregue nas stories 21.W2.1 e
21.W2.2; até lá o comando falha de forma explícita e segura, sem iniciar uma
aplicação parcial nem recorrer ao monorepo de desenvolvimento.

O pacote exige Node 22.x. O `postinstall` não inicia processos e não cria
`.env`.
