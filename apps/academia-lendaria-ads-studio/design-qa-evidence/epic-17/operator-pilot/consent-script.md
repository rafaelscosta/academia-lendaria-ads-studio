# Script de consentimento para observação

Leia este texto sem acrescentar promessas:

> Esta é uma observação de uso do Ads Studio. Queremos entender se a jornada
> pode ser concluída usando apenas o material apresentado. Sua participação é
> voluntária. Você pode pausar, encerrar ou retirar o consentimento antes da
> sanitização, sem precisar justificar. Não registraremos seu nome, contato,
> gravação, credenciais ou conteúdo privado no repositório. Serão preservados
> somente um identificador opaco, tempos por etapa, pedidos de ajuda, resultado
> e observações literais sanitizadas. O observador não poderá orientar durante a
> tentativa independente. Você concorda em participar nessas condições?

## Registro fora do Git

- A resposta deve ser explícita; silêncio não é consentimento.
- Se a resposta não for afirmativa, não iniciar a sessão.
- O responsável humano cria um `consentRef` opaco somente depois da resposta.
- Não versionar assinatura, nome, contato, áudio, vídeo ou captura de documento.
- Se houver retirada antes da sanitização, descartar notas identificáveis e
  manter os JSONs deste pacote em `pending`.
