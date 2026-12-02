---
name: repo-linkedin-seo
description: Protocolo determinístico e zero-key para extrair dados reais de repositórios públicos (GitHub e GitLab) e gerar posts otimizados para SEO no LinkedIn (Curto e Elaborado, nos ângulos Showcase, Devlog e Técnico, em PT-BR e EN).
---

# Skill: Repo-to-LinkedIn SEO Engine (Zero-Key & Determinístico)

Esta skill define a arquitetura, heurísticas e regras de copywriting técnico usadas pelo backend do **Camis GameDev Build Post** para transformar qualquer repositório público (GitHub ou GitLab) em duas opções de post para LinkedIn — **sem modelos de IA externos e sem chaves de API**.

---

## 1. Princípios Inegociáveis (Zero-Key & Veracidade)

1. **Zero API Keys / Zero LLMs**: Todo o processamento ocorre via HTTP público + parsers determinísticos em TypeScript (`url-parser`, `readme-parser`, `stack-detector`, `generator`, `seo-scorer`).
2. **Apenas Repositórios Públicos**:
   - Se a API retornar `401`, `403` (sem ser rate-limit público no GitHub), `404` ou `visibility !== 'public'` (no GitLab), o sistema falha de forma segura com `REPO_NOT_FOUND_OR_PRIVATE`.
3. **Fidelidade aos Dados Reais**:
   - Nunca inventar funcionalidades, métricas ou tecnologias que não estejam presentes no `README`, nos manifestos, na árvore de arquivos, nos tópicos ou nos commits recentes.
   - Se o repositório não possuir `README.md`, o motor extrai evidências reais da árvore de diretórios, manifestos, linguagens e últimos commits.

---

## 2. Pipeline de Extração (GitHub & GitLab)

### 2.1 Validação e Normalização (`url-parser.ts`)
- Aceita URLs completas ou parciais com/sem `https://`, `.git`, `/tree/{branch}`, `/blob/...`, `/-/...`, query strings ou hashes.
- Normaliza para `canonicalUrl`, `platform` (`github` | `gitlab`), `owner`, `repo` e `namespacePath`.

### 2.2 Coleta de Dados (`github-provider.ts` / `gitlab-provider.ts`)
- **GitHub (Caminho Principal)**:
  1. `GET /repos/{owner}/{repo}` (metadados, `default_branch`, `topics`, `stargazers_count`, `forks_count`, `license`, `homepage`).
  2. `GET /repos/{owner}/{repo}/languages`.
  3. `GET /repos/{owner}/{repo}/commits?per_page=5`.
  4. `GET /repos/{owner}/{repo}/git/trees/{default_branch}?recursive=1` (até 250 caminhos relevantes para detectar manifestos e estrutura).
  5. `GET https://raw.githubusercontent.com/{owner}/{repo}/{branch}/README.md` (com fallback para `readme.md`, `README.pt-BR.md`, etc.) + manifestos detectados.
- **GitHub (Fallback Automático contra Rate-Limit `403`/`429`)**:
  1. Busca a página HTML pública `https://github.com/{owner}/{repo}` para confirmar visibilidade pública, extrair `<meta property="og:description">`, tópicos e título.
  2. Tenta baixar `README.md` e manifestos comuns (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `ProjectSettings/ProjectVersion.txt`, `project.godot`, `default.project.json`) diretamente via `raw.githubusercontent.com` nas branches `main` e `master`.
  3. Sinaliza `fetchedViaFallback: true` para transparência na UI.
- **GitLab**:
  1. `GET /api/v4/projects/{encodedPath}` (valida `visibility === 'public'`).
  2. `/languages`, `/repository/tree?recursive=true&per_page=100`, `/repository/commits?per_page=5` e `raw` de `README.md` e manifestos.

### 2.3 Limpeza do README (`readme-parser.ts`)
- Remove badges (`shields.io`, links com imagem), tags HTML decorativas e blocos de código extensos.
- Converte links Markdown `[texto](url)` em `texto`.
- Extrai:
  - `cleanTitle`: título principal limpo.
  - `summaryParagraphs`: até 2 parágrafos reais de resumo, ignorando linhas de boilerplate ("clone the repo", "npm install", índices).
  - `features`: até 6 itens reais de listas de funcionalidades/recursos.
  - `detectedDemoUrl`: URL de produção/demo encontrada quando não há `homepage` configurada.

### 2.4 Detecção de Stack & Engines GameDev (`stack-detector.ts`)
- **Web / Backend / CLI / AI**: `package.json` (Next.js, React, Vue, Svelte, Angular, Tailwind CSS, TypeScript, Express, NestJS, Prisma, Phaser, Three.js, PixiJS, Vitest, Playwright), `pyproject.toml` / `requirements.txt` (Python, FastAPI, Django, Flask, PyTorch, Pygame), `Cargo.toml` (Rust, Bevy, Actix), `go.mod` (Go), `composer.json` (PHP/Laravel).
- **GameDev**:
  - **Unity**: `ProjectSettings/ProjectVersion.txt` (extrai versão do Editor) + `Packages/manifest.json` (URP, Input System, Cinemachine, Netcode).
  - **Godot**: `project.godot` (extrai nome do projeto/versão/GDScript).
  - **Roblox / Luau**: `default.project.json` (Rojo) ou arquivos `.luau` / `.lua`.
  - **Scratch**: arquivos `.sb3`.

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

### 3.2 As 2 Opções Obrigatórias + 3 Ângulos
- **Opção 1 — Post Curto (380 a 700 caracteres)**: Direto ao ponto, ideal para atualizações rápidas, sprints e leitura veloz no feed mobile.
- **Opção 2 — Post Elaborado (1.000 a 2.100 caracteres)**: Storytelling estruturado (Hook -> Contexto/Problema -> O que foi construído com evidências reais -> Stack & Arquitetura -> Link + CTA + Hashtags).
- **Ângulos**:
  - `showcase`: Foco em produto final, valor entregue e portfólio real.
  - `devlog`: Foco em jornada de construção, evolução recente (commits) e aprendizados práticos.
  - `technical`: Foco em arquitetura, escolhas de stack, manifestos e engenharia aplicada.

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
