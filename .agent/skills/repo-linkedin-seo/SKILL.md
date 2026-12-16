---
name: repo-linkedin-seo
description: Protocolo determinístico e zero-key para extrair dados reais de repositórios públicos (GitHub e GitLab) e gerar posts otimizados para SEO no LinkedIn (Curto e Elaborado, nos ângulos Showcase, Devlog e Técnico, em PT-BR e EN), preservando o tom de voz e a linguagem dos documentos e arquivos do repositório.
---

# Skill: Repo-to-LinkedIn SEO Engine (Zero-Key & Determinístico)

Esta skill define a arquitetura, heurísticas e regras de copywriting técnico usadas pelo backend do **Camis GameDev Build Post** para transformar qualquer repositório público (GitHub ou GitLab) em duas opções de post para LinkedIn — **sem modelos de IA externos e sem chaves de API**, mantendo o tom de voz e a linguagem empregados nos documentos e arquivos do repositório original.

---

## 1. Princípios Inegociáveis (Zero-Key & Veracidade)

1. **Zero API Keys / Zero LLMs**: Todo o processamento ocorre via HTTP público + parsers determinísticos em TypeScript (`url-parser`, `readme-parser`, `stack-detector`, `generator`, `seo-scorer`).
2. **Apenas Repositórios Públicos**:
   - Se a API retornar `401`, `403` (sem ser rate-limit público no GitHub), `404` ou `visibility !== 'public'` (no GitLab), o sistema falha de forma segura com `REPO_NOT_FOUND_OR_PRIVATE`.
3. **Fidelidade aos Dados Reais**:
   - Nunca inventar funcionalidades, métricas ou tecnologias que não estejam presentes no `README`, nos manifestos, na árvore de arquivos, nos tópicos ou nos commits recentes.
   - Se o repositório não possuir `README.md`, o motor extrai evidências reais da árvore de diretórios, manifestos, linguagens e últimos commits.
   - Se o repositório estiver completamente vazio ou sem sinais mínimos suficientes (`hasSufficientContentForPosts` = `false`), o backend retorna `insufficientContent: true` (`initialPosts: null`) com dicas acionáveis de melhoria (`getInsufficientContentTips`) em vez de gerar posts genéricos.
4. **Preservação do Tom de Voz e Linguagem dos Documentos**:
   - Os posts gerados devem espelhar o registro/tom (`technical_formal`, `direct_pragmatic` ou `casual_expressive`), a pessoa narrativa (`1ª pessoa singular`, `1ª pessoa plural` ou `impessoal/institucional`), a densidade de marcadores visuais/emojis (sóbrio sem emojis vs. moderado/expressivo), o vocabulário autoral (títulos de seção e terminologia de domínio) e o idioma predominante nos documentos e arquivos do repositório (`README*`, documentos `.md` suplementares, descrições de manifestos e histórico de commits).
   - Nunca sobrescrever repositórios sóbrios e técnicos com clichês informais, nem remover a energia e personalidade de devlogs criativos ou indies.
5. **Segurança Anti-Injection & Zero Execução**:
   - O RepoPost nunca executa arquivos, scripts ou comandos lidos de repositórios (`child_process`, `eval`, `Function` não são utilizados).
   - O `url-parser.ts` bloqueia tentativas de injeção de comandos/código/prompt no input, esquemas perigosos (`javascript:`, `data:`, `file:`), metacaracteres de shell, hosts de arquivos crus (`raw.githubusercontent.com`, `gist.github.com`, `codeload.github.com`) e links diretos para scripts, blobs ou downloads (`/blob/...`, `/raw/...`, `/-/blob/...`, `/-/raw/...`, extensões `.sh`, `.ps1`, `.py`, `.js`, `.exe`), retornando `SUSPICIOUS_INPUT` ou `FILE_LINK_NOT_ALLOWED`.
   - O módulo `content-safety.ts` + `sanitize-analysis.ts` remove todos os blocos de código, comandos de terminal, scripts inline/em bloco, HTML ativo e tentativas de prompt injection (PT/EN) de `README`, documentos suplementares, descrições, manifestos e commits para que nunca apareçam nos posts gerados.

---

## 2. Pipeline de Extração (GitHub & GitLab)

### 2.1 Validação e Normalização (`url-parser.ts`)
- Aceita URLs completas ou parciais de repositórios com/sem `https://`, `.git` ou `/tree/{branch}`, normalizando para `canonicalUrl`, `platform` (`github` | `gitlab`), `owner`, `repo` e `namespacePath`.
- Rejeita links diretos para arquivos, scripts, blobs ou downloads (`/blob/...`, `/raw/...`, `/archive/...`, `/releases/download/...`, `/-/blob/...`, `/-/raw/...`, `raw.githubusercontent.com`, `gist.github.com`) com `FILE_LINK_NOT_ALLOWED`, e rejeita payloads com comandos, código, metacaracteres ou esquemas perigosos com `SUSPICIOUS_INPUT`.

### 2.2 Coleta de Dados (`github-provider.ts` / `gitlab-provider.ts`)
- **GitHub (Caminho Principal)**:
  1. `GET /repos/{owner}/{repo}` (metadados, `default_branch`, `topics`, `stargazers_count`, `forks_count`, `license`, `homepage`).
  2. `GET /repos/{owner}/{repo}/languages`.
  3. `GET /repos/{owner}/{repo}/commits?per_page=5`.
  4. `GET /repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1` (até 250 caminhos relevantes para detectar manifestos e estrutura).
  5. `GET https://raw.githubusercontent.com/{owner}/{repo}/{branch}/README.md` (com fallback para `readme.md`, `README.pt-BR.md`, etc.) + até 4 documentos Markdown suplementares relevantes (`README.*`, `ARCHITECTURE.md`, `OVERVIEW.md`, `DESIGN.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md` ou `docs/*.md`, ignorando `LICENSE*`, `CODE_OF_CONDUCT*` e `SECURITY*`, com deduplicação semântica de trechos parecidos) + manifestos detectados (`package.json`, `pyproject.toml`, `Cargo.toml`, etc., aproveitando também o campo `description` como fallback).
- **GitHub (Fallback Automático contra Rate-Limit `403`/`429`)**:
  1. Busca a página HTML pública `https://github.com/{owner}/{repo}` para confirmar visibilidade pública, extrair `<meta property="og:description">`, tópicos e título.
  2. Tenta baixar `README.md` e manifestos comuns (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `ProjectSettings/ProjectVersion.txt`, `project.godot`, `default.project.json`) diretamente via `raw.githubusercontent.com` nas branches `main` e `master`.
  3. Sinaliza `fetchedViaFallback: true` para transparência na UI.
- **GitLab**:
  1. `GET /api/v4/projects/{encodedPath}` (valida `visibility === 'public'`).
  2. `/languages`, `/repository/tree?recursive=true&per_page=100`, `/repository/commits?per_page=5` e `raw` de `README.md`, até 4 documentos `.md` suplementares (deduplicando trechos parecidos) e manifestos.

### 2.3 Limpeza do README e Documentos (`readme-parser.ts`)
- Remove badges (`shields.io`, links com imagem), tags HTML decorativas e blocos de código extensos.
- Converte links Markdown `[texto](url)` em `texto`.
- Extrai:
  - `cleanTitle`: título principal limpo (preservando termos decorativos seguros como `</dev>`).
  - `summaryParagraphs`: até 6 parágrafos reais de resumo (combinando `README` e documentos suplementares sem duplicação, preservando parágrafos em `<p>`/`<div>` HTML e termos seguros entre crases), ignorando linhas de boilerplate ("clone the repo", "npm install", tabelas Markdown, índices).
  - `features`: até 8 itens reais de listas de funcionalidades/recursos (contextualizando sub-itens aninhados sob grupos terminados em `:`).
  - `sectionHeadings`: até 8 cabeçalhos H2–H4 autênticos do documento (ignorando seções de instalação/licença/boilerplate).
  - `proseSample`: amostra de prosa limpa preservando pontuação (`!`) e emojis reais para análise de voz.
  - `detectedDemoUrl`: URL de produção/demo encontrada quando não há `homepage` configurada.

### 2.4 Detecção de Stack & Engines GameDev (`stack-detector.ts`)
- **Web / Backend / CLI / AI**: `package.json` (Next.js, React, Vue, Svelte, Angular, Tailwind CSS, TypeScript, Express, NestJS, Prisma, Phaser, Three.js, PixiJS, Vitest, Playwright), `pyproject.toml` / `requirements.txt` (Python, FastAPI, Django, Flask, PyTorch, Pygame), `Cargo.toml` (Rust, Bevy, Actix), `go.mod` (Go), `composer.json` (PHP/Laravel).
- **GameDev**:
  - **Unity**: `ProjectSettings/ProjectVersion.txt` (extrai versão do Editor) + `Packages/manifest.json` (URP, Input System, Cinemachine, Netcode).
  - **Godot**: `project.godot` (extrai nome do projeto/versão/GDScript).
  - **Roblox / Luau**: `default.project.json` (Rojo) ou arquivos `.luau` / `.lua`.
  - **Scratch**: arquivos `.sb3`.

### 2.5 Perfilamento de Tom de Voz e Linguagem (`voice-profiler.ts`)
Heurísticas determinísticas sobre `proseSamples`, `sectionHeadings`, `description` e `recentCommits` produzem um `RepoVoiceProfile`:
- `dominantLocale`: `'pt' | 'en' | 'unknown'` detectado a partir da prosa real dos documentos (com fallback para descrição e commits).
- `tone`:
  - `technical_formal`: presença de marcadores arquiteturais, científicos ou de engenharia formal (ex.: *arquitetura*, *protocolo*, *determinístico*, *pipeline*, *heurística*, *architecture*, *deterministic*, *specification*, *concurrency*).
  - `casual_expressive`: presença de marcadores conversacionais/criativos ou exclamações frequentes (ex.: *bora*, *incrível*, *jornada*, *awesome*, *fun*, *adventure*, múltiplas `!`).
  - `direct_pragmatic`: registro direto e objetivo quando não há predominância formal nem expressiva.
- `perspective`:
  - `first_singular` (`eu`, `meu`, `criei`, `I`, `my`, `I built`), `first_plural` (`nós`, `nosso`, `criamos`, `we`, `our`) ou `impersonal` (terceira pessoa / institucional).
- `emojiDensity` (`'none' | 'moderate' | 'rich'`) & `preferredEmojis`: se o repositório possui documentos e não usa emojis pictográficos (`\p{Extended_Pictographic}`), define `'none'` e omite emojis decorativos no post; caso contrário preserva densidade moderada ou rica com os emojis reais do repositório.
- **Cabeçalhos Autorais**: identifica `overviewHeading`, `featureHeading` e `architectureHeading` a partir dos títulos originais do repositório para reutilização direta no post elaborado quando compatíveis com o idioma efetivo.

---

## 3. Engenharia de SEO para LinkedIn

### 3.1 Regras de Estrutura e Algoritmo
1. **Hook antes da dobra ("…ver mais" / "…see more")**:
   - As primeiras 2 linhas (antes da primeira quebra dupla) devem ter no máximo **175 caracteres**, despertando curiosidade técnica e deixando claro o problema resolvido ou marco alcançado.
2. **Escaneabilidade Mobile-First**:
   - Parágrafos curtos (1 a 3 linhas), listas com marcadores limpos e espaçamento respirável.
3. **Palavras-chave Indexáveis**:
   - Inserção natural do nome do projeto, stack principal, categoria (`GameDev`, `Engenharia de Software`, `Build in Public`, etc.) e entregáveis reais.
4. **Hashtags Estratégicas (3 a 5)**:
   - Combinar tags amplas de carreira/portfólio (`#BuildInPublic`, `#SoftwareEngineering` / `#GameDev`) com tags específicas da stack detectada (`#NextJS`, `#Unity3D`, `#GodotEngine`, `#RobloxDev`, `#TypeScript`). Nunca ultrapassar 5 hashtags para evitar penalização de spam.
5. **CTA de Engajamento**:
   - Pergunta aberta relevante ao final (convidando feedback técnico, troca de experiências ou code review), além do link direto para o repositório (e demo, se houver).

### 3.2 As 2 Opções Obrigatórias + 3 Ângulos (Diferenciação Real por Público)
- **Opção 1 — Post Curto**: Direto ao ponto, com hook completo sem corte de reticências (`<= 172` chars), parágrafo de abertura integral, chamada contextual por ângulo, 2 destaques selecionados para o público e CTA específico.
- **Opção 2 — Post Elaborado (até 2.850 caracteres)**: Narrativa completa com dados reais (Hook -> Contexto/Proposta -> Entregas ranqueadas para o público -> Seção profunda específica do ângulo -> Stack -> Links priorizados por público -> CTA -> Hashtags).
- **Ângulos**:
  - `showcase` (**Apresentação**): Foco em atrair atenção para conhecer e testar o produto (para devs que não são vendedores). Prioriza ganchos de valor e curiosidade (sem jargão frio mesmo em docs formais), ranqueia entregas de produto/UX primeiro, coloca o link da demo/produto antes do repositório e convida ao teste prático.
  - `devlog` (**Diário de Dev**): Meio-termo equilibrado (50/50) entre valor do produto e bastidores de código. Intercala entregas de produto e engenharia, traz marcos reais do Git em ambos os formatos e convida a comunidade para acompanhar a evolução.
  - `technical` (**Arquitetura Técnica**): Foco profundo em engenharia, arquitetura, diretórios modulares, linguagens, parsers/protocolos/performance, stack estendida (até 8 itens), link do código-fonte primeiro e CTA voltado a trade-offs e code review.

### 3.3 Adaptação de Copywriting ao Tom de Voz e Linguagem Original
1. **Idioma Efetivo**: Por padrão (`respectRepoLocale`), o idioma do post segue o idioma predominante dos documentos do repositório (`dominantLocale`), evitando posts bilíngues misturados; se o repositório for bilíngue (tiver conteúdo no idioma solicitado) ou o usuário alternar manualmente o idioma, o motor seleciona os parágrafos correspondentes.
2. **Hooks, Conectores e CTAs**: Adaptados à matriz `(tone, perspective, emojiDensity, dominantLocale)`:
   - Em repositórios `technical_formal` com `emojiDensity: 'none'`, hooks, subtítulos, linhas de stack, links e CTAs são gerados sem emojis decorativos e com vocabulário técnico preciso.
   - Em repositórios `first_plural` ou `first_singular`, os verbos de abertura e CTA acompanham a pessoa narrativa do autor.
   - Os subtítulos do post elaborado priorizam `overviewHeading`, `featureHeading` e `architectureHeading` extraídos dos documentos originais.
3. **Invariantes de SEO**: Independentemente do tom, todo post mantém o hook antes da dobra (`<= 175–180` caracteres), escaneabilidade mobile, 3 a 5 hashtags, link do repositório e CTA com ponto de interrogação (`?`).

---

## 4. Auditoria de Score SEO (0–100%)
O `seo-scorer.ts` avalia 6 pilares objetivos:
1. Hook otimizado dentro da dobra (`<= 180` chars) — **20 pts**
2. Proposta de valor / descrição clara no repositório — **20 pts**
3. Palavras-chave de stack técnica identificadas — **20 pts**
4. Evidências funcionais (features do README ou commits recentes) — **15 pts**
5. Tópicos e/ou Demo/Homepage configurados no repositório — **10 pts**
6. Hashtags estratégicas (3–5) + CTA + link no post — **15 pts**

Gera dicas acionáveis para o usuário melhorar tanto o post quanto o próprio repositório no GitHub/GitLab!
