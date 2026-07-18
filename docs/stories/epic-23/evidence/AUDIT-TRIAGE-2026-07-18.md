# AUDIT TRIAGE — Ads Studio · 2026-07-18

**Fonte:** relatório `1-relatorio-auditoria-ads-studio-v2.md` (2026-07-18)
**HEAD verificado:** `dd325495802e0608f21d0d529321908aae0513f3`
**Epic de remediação:** 23 (Audit Hardening pré-canário)
**Classificador:** @po (Pax) — classificações independentes preservadas; confirmação pontual no código sem inventar evidência.

## Regras de classificação

| Classe | Significado |
|---|---|
| CONFIRMADO | Reproduzível no HEAD; exige remediação em story |
| PARCIAL | Parte do claim verdadeira, parte falsa/out-of-scope neste HEAD |
| RESOLVIDO | Já não se manifesta na árvore atual; pode restar gate humano |
| FALSO_POSITIVO | Claim não se aplica a este HEAD/layout; **não vira código** |
| BLOQUEIO_HUMANO | Fora do epic ou exige ADR/ação humana; sem implementação inventada |

## Decisões de produto preservadas

- **Meta Ads (Epic 20):** publicação manual / fail-closed. Achado **4.8** → correção de copy/estado (23.W4.5), **não** mutação real da Marketing API.
- **4.9** fora do Epic 23 até ADR (spokes/hospedagem credenciais).
- **Sem reabrir Epic 20.** Epic 23 = integridade operacional pré-piloto/canário.
- **9.1:** árvore limpa; rotação de token histórico + ZIPs = gate humano (HB-APIFY-TOKEN-ROTATION).
- Extensões CF não críticas (carrossel 5.4, rich fields 5.6, mechanisms 5.7) marcadas **POST_PILOTO**.

## Contagem por classe

- **CONFIRMADO:** 77
- **PARCIAL:** 1
- **RESOLVIDO:** 2
- **FALSO_POSITIVO:** 3
- **BLOQUEIO_HUMANO:** 1
- **Total achados:** 84

## Matriz completa 1.1–9.7

| ID | Sev orig. | Sev atual | Classe | Story / no-action | Rationale (evidência) |
|---|---|---|---|---|---|
| 1.1 | CRÍTICO | BAIXO | FALSO_POSITIVO | — (no-action) | **projectsRoot aponta para pasta aninhada errada.** Neste HEAD o launcher resolve repoRoot = raiz do repositório (scripts/..) e COHORT_REPO_ROOT/projetos; não há studio/projetos aninhado como no layout do relatório. Claim de pasta aninhada errada não se aplica. Residual: override incondicional da env (1.2) e mkdir preflight (1.4) permanecem em W3. |
| 1.2 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W2.4+23.W3.1 | **Pasta de projetos não configurável — launcher sobrescreve COHORT_REPO_ROOT.** Object.assign em scripts/marketing-studio.mjs força COHORT_REPO_ROOT=repoRoot; sem UI/PROJECTS_ROOT/.env.example. Evidência HEAD: launcher l.524-528; runtime-composition.ts:185. |
| 1.3 | CRÍTICO | ALTO | CONFIRMADO | 23.W3.1 | **Projetos vêm do Supabase, não do disco.** listProjects/listProjectSummaries só consultam marketing_projects; sem descoberta de subpastas. |
| 1.4 | ALTO | ALTO | CONFIRMADO | 23.W3.1 | **Preflight cria projetos/ sem config explícita.** marketing-studio.mjs:264 mkdir projetos incondicional no preflight. |
| 1.5 | ALTO | ALTO | CONFIRMADO | 23.W3.3 | **Intake 100% manual, sem re-scan/watcher.** Sem fs.watch/chokidar; botão só re-lista pastas, não conteúdo importado. |
| 1.6 | ALTO | ALTO | CONFIRMADO | 23.W3.2 | **Pasta existente = conflito, não adoção.** project-provisioning root-ownership-conflict quando slug coincide com pasta. |
| 1.7 | ALTO | ALTO | CONFIRMADO | 23.W3.2 | **Arquivo fora da allowlist aborta preview inteiro.** collectFiles lança no primeiro arquivo inválido; .docx de offerbook trava pasta. |
| 1.8 | MÉDIO | MÉDIO | CONFIRMADO | 23.W3.3 | **Intake grava só metadados, sem vínculo pasta↔projeto.** content:null; slug banco ≠ slug pasta; bloqueia re-scan. |
| 1.9 | MÉDIO | MÉDIO | CONFIRMADO | 23.W3.1 | **Estado vazio sem caminho varrido.** UI não mostra absolute path varrido em empty state. |
| 1.10 | MÉDIO | MÉDIO | CONFIRMADO | 23.W3.4 | **Modo demo desliga intake sem aviso suficiente.** VITE_DEMO_AUTH desabilita intake; limitação pouco explícita na UI. |
| 2.1 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W1.2 | **deriveArtifactType gera tipos inexistentes.** project-intake.ts:221-232 deriva camelCase do nome completo; offerbook-{slug}.md ≠ offerbook. |
| 2.2 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W1.2 | **Artefato desconhecido nunca entra no índice.** service.ts descarta intake sem glob; público sem glob → invalid-artifact-index. |
| 2.3 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W1.3 | **14 skills com globs/catálogo desalinhados.** skill-unlock-rules: offerbook.md, emails/sequencia.md, bonus/index.md, backend globs errados; matriz MATCH/MISMATCH do relatório. |
| 2.4 | ALTO | ALTO | CONFIRMADO | 23.W1.4 | **Skills de tráfego: globs ≠ generated/squad-trafego.** App grava generated/squad-trafego/{campaignId}/…; globs esperam squad-trafego/*.json ou PAINEL-DA-SEMANA.yaml. |
| 2.5 | ALTO | — | FALSO_POSITIVO | — (no-action) | **Drift 4 cópias skills raiz×app.** Neste HEAD só há .claude/skills + espelho .agents/skills na raiz; sem cópia app nested. Diff 4-cópias do relatório não se aplica. Espelho deve permanecer idêntico (higiene W6). |
| 2.6 | MÉDIO | MÉDIO | CONFIRMADO | 23.W1.5 | **Sem validação cruzada outputs×globs no build.** generate-skill-catalog.mjs pina hashes mas não valida outputs×globs×SKILL. |
| 2.7 | MÉDIO | MÉDIO | CONFIRMADO | 23.W1.2 | **Derivação de tipo duplicada no cliente.** readiness.ts repete lógica; precisa shared/ único. |
| 2.8 | MÉDIO | MÉDIO | CONFIRMADO | 23.W1.3 | **Nomes canônicos divergem nas SKILL.md.** offerbook.md vs offerbook-{slug}.md; avatar.md vs relatorio-avatar. |
| 2.9 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.5 | **Dependência Apify não declarada por skill.** Só em /comecar; skills sem erro amigável. |
| 2.10 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **Inconsistências cosméticas catálogo/descrições.** swipe-file.md vs index; acentos; títulos slug vs nome. |
| 3.1 | ALTO | ALTO | CONFIRMADO | 23.W4.1 | **Etapa done aparece não iniciada.** Dominó de 2.x + fallback lifecycle ignora run bem-sucedida. |
| 3.2 | ALTO | ALTO | CONFIRMADO | 23.W4.1 | **Overview mistura duas fontes de verdade.** store local vs snapshot servidor. |
| 3.3 | ALTO | ALTO | CONFIRMADO | 23.W4.1 | **Só confirmed conta como feito.** status.ts filtra confirmationStatus===confirmed. |
| 3.4 | ALTO | ALTO | CONFIRMADO | 23.W4.1 | **Confirmação um-a-um sem lote.** project-artifacts sem batch/auto-hash. |
| 3.5 | ALTO | MÉDIO | CONFIRMADO | 23.W4.1 | **Timeline vazia em projetos importados.** Só human review outbox; intake sem eventos. |
| 3.6 | MÉDIO | ALTO | CONFIRMADO | 23.W1.5 | **Divergência de pin apaga jornada sem diagnóstico.** throw engolido → unavailable; precisa fail-soft. |
| 3.7 | BAIXO | BAIXO | CONFIRMADO | 23.W4.1 | **Race leve loadJourneySnapshot sem AbortSignal.** Mitigado por generation; AbortSignal desejável. |
| 4.1 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W4.2 | **Fixtures e2e vazam no Supabase da UI.** traffic-pilot fixture cria 'Validação A3 · fixture isolada' via service_role no mesmo DB. |
| 4.2 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W4.4 | **+ Nova semana sempre cria semana atual / sobrescreve.** createWeeklyPanel sem weekStart selector/confirm. |
| 4.3 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W4.3 | **Contexto painel mistura campanhas.** buildTrafficPanelContext sem campaignId; monitor-alerts já tem padrão. |
| 4.4 | CRÍTICO | ALTO | CONFIRMADO | 23.W4.4 | **Três listas de campanhas sem cache compartilhado.** queries diretas supabase em 3 componentes. |
| 4.5 | ALTO | ALTO | CONFIRMADO | 23.W4.4 | **Confirmar leitura literal com zero métricas.** confirmReader sem disabled; grava confirmed num clique. |
| 4.6 | ALTO | ALTO | CONFIRMADO | 23.W4.4 | **Confirmação cria artefato duplicado.** addArtifact em vez de upsertArtifact; sem onConflict estável. |
| 4.7 | ALTO | ALTO | CONFIRMADO | 23.W4.4 | **Selo Real sem fonte; CPA sem proteção ROAS.** Fonte opcional; CPA Real sem sampleSufficient. |
| 4.8 | ALTO | ALTO | CONFIRMADO | 23.W4.5 | **Publicação Meta Ads é stub apresentado como real.** NotImplementedInSkeleton em create*; decisão Epic20: manual/fail-closed. Remediação = copy/estado, NÃO mutação real. |
| 4.9 | ALTO | ALTO | BLOQUEIO_HUMANO | — (no-action) | **meta-ads inutilizável fora 6 spokes hardcoded.** FORA do Epic 23 até ADR. Não implementar mutação real nem destravar spokes sem decisão formal. Preservar fail-closed Epic20. |
| 4.10 | MÉDIO | MÉDIO | CONFIRMADO | 23.W4.4 | **Timezone weekStart vaza UTC.** mondayOf + toISOString em UTC-3. |
| 4.11 | MÉDIO | MÉDIO | CONFIRMADO | 23.W4.4 | **Decisão de alavanca reescrevível.** Aprovar/Rejeitar ficam habilitados; teste não cobre 2ª decisão. |
| 4.12 | MÉDIO | MÉDIO | CONFIRMADO | 23.W4.4 | **Import painel aceita campaignId órfão.** sem validação de campanha do projeto. |
| 4.13 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.2 | **Verba mínima/público default hardcoded duplicados.** R$20/dia em 3 pontos; política de produto ausente. |
| 4.14 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.5 | **Card campanha nunca mostra métricas do painel.** hasMetrics=false fixo apesar de weeklyPanels. |
| 4.15 | MÉDIO | BAIXO | CONFIRMADO | 23.W6.5 | **Código morto app-shell/campaigns-list.** não referenciado por rotas. |
| 4.16 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **Acabamentos UX campanhas.** placeholder fixture, UUID header, etc. |
| 5.1 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W2.3 | **python3 fixo derruba factory no Windows.** runner/catalog/brand-pack default python3; wiring não passa pythonPath/env. |
| 5.2 | ALTO | ALTO | CONFIRMADO | 23.W5.2 | **Deps longas não declaradas (ImageMagick/Codex).** requirements só numpy/Pillow/PyYAML. |
| 5.3 | ALTO | ALTO | CONFIRMADO | 23.W5.2 | **doctor só --pack-only.** pula checks de ambiente do doctor.py. |
| 5.4 | ALTO | MÉDIO | CONFIRMADO | 23.W5.5 | **Carrossel inalcançável pelo app.** POST_PILOTO: extensão não crítica para GO Windows; motor suporta, adapter não. |
| 5.5 | ALTO | ALTO | CONFIRMADO | 23.W5.3 | **person_authority/likeness inalcançável UI↔servidor.** UI envia personas/likeness vazios; server fail-closed correto. |
| 5.6 | ALTO | MÉDIO | CONFIRMADO | 23.W5.4 | **Campos ricos por espécie não trafegam.** POST_PILOTO: degradação silenciosa; defaults funcionam. |
| 5.7 | MÉDIO | MÉDIO | CONFIRMADO | 23.W5.4 | **Mecanismos fixos por índice.** POST_PILOTO: index%6; catálogo extensível não exposto. |
| 5.8 | MÉDIO | — | RESOLVIDO | — (no-action) | **Três versões do motor documentadas.** Classificação independente: resolvido no HEAD de trabalho do plano. SKILL.md canônico 2.2.1; UI usa versão dinâmica do CLI. Sem story de código. |
| 5.9 | MÉDIO | — | FALSO_POSITIVO | — (no-action) | **Catálogo app desconhece chat/tweet do 2.3.0.** Neste HEAD motor em 2.2.1; renderer modes hybrid/person/mockup/ugc/didactic coerentes com skill. Claim 2.3.0 chat/tweet não se aplica. |
| 5.10 | MÉDIO | MÉDIO | CONFIRMADO | 23.W5.6 | **onSave dentro de setState updater.** real-creative-factory.tsx updater impuro. |
| 5.11 | MÉDIO | MÉDIO | CONFIRMADO | 23.W5.6 | **Erros factory sem feedback adequado.** no-op silencioso <2 finalistas; catálogo divergente não desabilita gerar. |
| 5.12 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **Autoria catálogo CLI-only (fronteira).** Aceitável CLI-first; documentar fronteira, sem forçar UI. |
| 6.1 | ALTO | ALTO | CONFIRMADO | 23.W5.1 | **Sem fluxo esqueci minha senha.** Infra GoTrue/Inbucket pronta; gap 100% frontend. |
| 6.2 | ALTO | ALTO | CONFIRMADO | 23.W5.1 | **Primeiro acesso loop recriação conta.** catch genérico + retry bootstrap após LocalBootstrapClosedError. |
| 6.3 | MÉDIO | MÉDIO | CONFIRMADO | 23.W5.1 | **Erro login crua GoTrue.** sem CTA/reset. |
| 6.4 | BAIXO | BAIXO | CONFIRMADO | 23.W5.1 | **Senha demo hardcoded no bundle.** OK local; guard para não ir a produção. |
| 6.5 | BAIXO | BAIXO | CONFIRMADO | 23.W5.1 | **Sessão expira sem aviso.** sem SIGNED_OUT toast. |
| 7.1 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W1.1 | **Hashes pinados em 3 pontos sem re-pin atômico.** generate-skill-catalog.mjs + status.ts + project-status.ts literais iguais; sem contracts:release único importável. |
| 7.2 | CRÍTICO | MÉDIO | PARCIAL | 23.W6.5 | **4 cópias skills + 2 catálogos.** Parte FALSA neste HEAD: 1 árvore skills + espelho .agents e 1 data/catalog. Residual: garantir espelho e preflight de consistência; source-lock escopo limitado. |
| 7.3 | ALTO | ALTO | CONFIRMADO | 23.W6.1 | **Comportamento por listas de IDs no servidor.** external-research/local-skill-runner hardcodes. |
| 7.4 | ALTO | ALTO | CONFIRMADO | 23.W6.3 | **Etapas campanha fixas em arrays paralelos.** traffic-campaign-workspace + rotas hardcoded. |
| 7.5 | ALTO | ALTO | CONFIRMADO | 23.W6.2 | **Sem camada config de produto.** só envs de infra; verba/finalistas em literais. |
| 7.6 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.4 | **Verifier hardcoded academia-fit/6 skills.** verify-skill-contracts.mjs não genérico. |
| 8.1 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W2.1 | **O_NOFOLLOW inexistente no Windows.** 3 sítios: artifact-fs-worker, creative-factory/storage, external-research/media-intake. |
| 8.2 | CRÍTICO | CRÍTICO | CONFIRMADO | 23.W2.2 | **Checagem raiz skill com separador /.** local-skill-runner.ts:503-504 startsWith(`${canonicalRoot}/`). |
| 8.3 | ALTO | ALTO | CONFIRMADO | 23.W2.2 | **spawn codex sem shell falha .cmd.** local-skill-runner spawn sem resolução multi-OS. |
| 8.4 | ALTO | ALTO | CONFIRMADO | 23.W2.2 | **runtime-load-gate spawnSync npm/supabase sem shell.** gate dev/CI quebra Windows. |
| 8.5 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.4 | **LOCAL_SKILL_RUNNER_ENABLED pouco descobrível.** launcher seta em start, mas .env.example/dev path não documenta. |
| 8.6 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.4 | **Porta Supabase divergente exemplo×config.** 8100 vs 54321 em paths de exemplo vs config.toml. |
| 8.7 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.4 | **Stdout Codex truncado silencioso 16MiB.** erro genérico no parse. |
| 8.8 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.2 | **Comparações path estritas/casing/junctions.** realpath byte a byte; chdir global. |
| 8.9 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.4 | **Fallback /tmp inválido Windows.** TMPDIR ?? '/tmp' em vez de os.tmpdir(). |
| 8.10 | MÉDIO | MÉDIO | CONFIRMADO | 23.W2.4 | **Preflight sem Python/ImageMagick.** falso verde setup para CF. |
| 8.11 | BAIXO | BAIXO | CONFIRMADO | 23.W2.4 | **Mensagem Supabase CLI só macOS.** falta remediação Windows. |
| 9.1 | CRÍTICO | ALTO | RESOLVIDO | 23.W2.5 | **Token Apify em .env distribuído.** RESOLVIDO na árvore atual: nenhum .env com token versionado/presente no HEAD. Gate humano permanece: rotação do token histórico + ZIP/clones antigos (HB-APIFY-TOKEN-ROTATION). Story 23.W2.5 = guard de release + handoff humano, sem inventar outcome. |
| 9.2 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.5 | **README paths/versões desatualizados.** revisar paths reais do monorepo. |
| 9.3 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.5 | **mapa-skills.html file:// e contagem 25.** instrução HTTP + regenerar 31 skills. |
| 9.4 | MÉDIO | MÉDIO | CONFIRMADO | 23.W6.5 | **Scripts internos com paths autor/python3.** validate-mapa-* paths /var/folders. |
| 9.5 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **Resquícios branch pessoal no material aluno.** limpeza pré-distribuição. |
| 9.6 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **vercel.json frontend não-funcional.** remover ou documentar; ADR hospedagem separada Epic22 W6. |
| 9.7 | BAIXO | BAIXO | CONFIRMADO | 23.W6.5 | **Miudezas runner/CLI finalizeRejection/parseArgs.** pontuais. |

## Mapa achado → story

- `23.W1.1`: 7.1
- `23.W1.2`: 2.1, 2.2, 2.7
- `23.W1.3`: 2.3, 2.8
- `23.W1.4`: 2.4
- `23.W1.5`: 2.6, 3.6
- `23.W2.1`: 8.1
- `23.W2.2`: 8.2, 8.3, 8.4, 8.8
- `23.W2.3`: 5.1
- `23.W2.4`: 1.2, 8.5, 8.6, 8.7, 8.9, 8.10, 8.11
- `23.W2.5`: 9.1
- `23.W3.1`: 1.2, 1.3, 1.4, 1.9
- `23.W3.2`: 1.6, 1.7
- `23.W3.3`: 1.5, 1.8
- `23.W3.4`: 1.10
- `23.W4.1`: 3.1, 3.2, 3.3, 3.4, 3.5, 3.7
- `23.W4.2`: 4.1
- `23.W4.3`: 4.3
- `23.W4.4`: 4.2, 4.4, 4.5, 4.6, 4.7, 4.10, 4.11, 4.12
- `23.W4.5`: 4.8
- `23.W5.1`: 6.1, 6.2, 6.3, 6.4, 6.5
- `23.W5.2`: 5.2, 5.3
- `23.W5.3`: 5.5
- `23.W5.4`: 5.6, 5.7
- `23.W5.5`: 5.4
- `23.W5.6`: 5.10, 5.11
- `23.W6.1`: 7.3
- `23.W6.2`: 4.13, 7.5
- `23.W6.3`: 7.4
- `23.W6.4`: 7.6
- `23.W6.5`: 2.9, 2.10, 4.14, 4.15, 4.16, 5.12, 7.2, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7

## No-action (falsos positivos / resolvidos / bloqueio sem story de código)

- **1.1 [FALSO_POSITIVO]** projectsRoot aponta para pasta aninhada errada — Neste HEAD o launcher resolve repoRoot = raiz do repositório (scripts/..) e COHORT_REPO_ROOT/projetos; não há studio/projetos aninhado como no layout do relatório. Claim de pasta aninhada errada não se aplica. Residual: override incondicional da env (1.2) e mkdir preflight (1.4) permanecem em W3.
- **2.5 [FALSO_POSITIVO]** Drift 4 cópias skills raiz×app — Neste HEAD só há .claude/skills + espelho .agents/skills na raiz; sem cópia app nested. Diff 4-cópias do relatório não se aplica. Espelho deve permanecer idêntico (higiene W6).
- **4.9 [BLOQUEIO_HUMANO]** meta-ads inutilizável fora 6 spokes hardcoded — FORA do Epic 23 até ADR. Não implementar mutação real nem destravar spokes sem decisão formal. Preservar fail-closed Epic20.
- **5.8 [RESOLVIDO]** Três versões do motor documentadas — Classificação independente: resolvido no HEAD de trabalho do plano. SKILL.md canônico 2.2.1; UI usa versão dinâmica do CLI. Sem story de código.
- **5.9 [FALSO_POSITIVO]** Catálogo app desconhece chat/tweet do 2.3.0 — Neste HEAD motor em 2.2.1; renderer modes hybrid/person/mockup/ugc/didactic coerentes com skill. Claim 2.3.0 chat/tweet não se aplica.
- **9.1 [RESOLVIDO]** Token Apify em .env distribuído — árvore limpa; story 23.W2.5 só guard+handoff humano de rotação.

## Gates humanos reais (não inventar consentimento/outcome)

| ID | Bloqueador | Owner | Outcome inventável? |
|---|---|---|---|
| HB-APIFY-TOKEN-ROTATION | Rotacionar token Apify histórico e invalidar ZIPs antigos | Pedro / dono da conta Apify | **Não** |
| HB-WINDOWS-PILOT-PEDRO | Piloto Windows humano (23.W7.2) | Pedro Valério | **Não** |
| HB-META-ADS-ADR | Destino do serviço meta-ads / spokes (4.9) | @architect + @po | **Não** — fora do epic |
| HB-HOSTING-ADR | Topologia hospedagem (Epic 22 W6 / 9.6) | @architect + @po | **Não** — Epic 22 |

## Referências de confirmação no HEAD

- `scripts/marketing-studio.mjs` — repoRoot, COHORT_REPO_ROOT, mkdir projetos
- `apps/academia-lendaria-ads-studio/server/project-intake.ts` — deriveArtifactType
- `apps/academia-lendaria-ads-studio/server/artifact-fs-worker.ts` + `creative-factory/storage.ts` + `external-research/media-intake.ts` — O_NOFOLLOW
- `apps/academia-lendaria-ads-studio/server/local-skill-runner.ts:503-504` — path sep
- `apps/academia-lendaria-ads-studio/server/publisher/ad-publisher.ts` — NotImplementedInSkeleton
- `data/skill-unlock-rules.json` — globs offerbook/emails/bonus/backend
- `scripts/generate-skill-catalog.mjs` + pins em status.ts / project-status.ts
- Ausência de `.env` com APIFY no tree (9.1 resolvido na árvore)
