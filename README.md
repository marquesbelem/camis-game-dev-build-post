![RepoPost </dev> — Do Repositório para o LinkedIn com SEO](./public/brand/repopost-banner.jpg)

# RepoPost `</dev>` — Do Repositório para o LinkedIn com SEO

Aplicação web **mobile-first** em **Next.js** para desenvolvedores transformarem qualquer repositório público do **GitHub** ou **GitLab** em **duas opções de publicação para o LinkedIn** (Curta e Completa) com **SEO configurado** — **100% determinística e sem chaves de API ou modelos de IA externos**.

---

## ✨ Principais Recursos

- **100% Sem Chave de API (Sem IA externa)**: Todas as informações da publicação são extraídas diretamente dos dados reais do repositório público (`README*`, até 2 documentos Markdown suplementares como `ARCHITECTURE.md`, `ROADMAP.md`, `CHANGELOG.md`, `CONTRIBUTING.md` e `docs/*.md`, manifestos, linguagens, árvore de arquivos e alterações recentes).
- **Preservação de Tom de Voz e Linguagem Original**: O motor analisa os documentos e arquivos do repositório para manter o registro (`Técnico & Formal`, `Direto & Objetivo` ou `Criativo & Conversacional`), a pessoa narrativa (`1ª pessoa singular`, `1ª pessoa plural` ou `impessoal`), a densidade de emojis (omitindo emojis decorativos em documentações sóbrias), os títulos de seção originais e o idioma predominante dos arquivos (com opção de alternância manual PT-BR/EN no cabeçalho).
- **Suporte a GitHub e GitLab Públicos**:
  - Inspeciona manifestos de software web/backend (`package.json`, `pyproject.toml`, `requirements.txt`, `Cargo.toml`, `go.mod`) e **manifestos de jogos** (**Unity** `ProjectSettings/ProjectVersion.txt` e `Packages/manifest.json`, **Godot** `project.godot`, **Roblox Studio / Luau** `default.project.json`, **Phaser**, **Three.js**, **Scratch**).
  - **Modo alternativo automático contra limite de requisições** do GitHub: caso a API pública anônima atinja o limite, o backend consulta a página pública e arquivos brutos (`raw.githubusercontent.com`) sem precisar de chave.
- **2 Opções Prontas para o LinkedIn**:
  - **Opção 1 — Publicação Curta**: direta ao ponto, ideal para leitura rápida no celular.
  - **Opção 2 — Publicação Completa**: narrativa detalhada com contexto, entregas reais, tecnologias e chamada para ação.
  - **Pré-visualização com corte `"…ver mais"`**: mostra exatamente o que aparece antes da dobra no feed do LinkedIn (~180 caracteres).
  - **3 Focos instantâneos**: `Apresentação`, `Diário de Dev` e `Arquitetura Técnica`.
  - **Edição rápida e atalhos de cópia**: botões de 1 toque + atalhos de teclado **`Alt + 1`** (Publicação Curta) e **`Alt + 2`** (Publicação Completa), além de botão direto para abrir o LinkedIn.
  - **Mídia do README pronta para colar**: extração de imagens reais do `README` com cópia direta para a área de transferência ou download para anexar na publicação do LinkedIn.
- **Auditoria de SEO (0–100%)**: Avalia abertura, descrição, palavras-chave técnicas, evidências reais, tópicos/demonstração e etiquetas (hashtags), oferecendo dicas práticas para melhorar o repositório.
- **Identidade Visual, Gamificação & Idiomas**:
  - **Progressão em 6 Tiers & Conquistas**: ganhe XP ao analisar repositórios, alternar focos e copiar publicações ou mídias, desbloqueando camadas visuais, paletas e cosméticos no Hub do Jogador.
  - **Tema Scratch Orange** com **Tema Claro** como padrão e alternador para **Tema Escuro**.
  - **Bilíngue PT-BR + EN** completo (interface, rodapé e geração das publicações).
  - **Efeitos sonoros opcionais** (kit suave desligado por padrão, com botão `🔊/🔇` persistido).

---

## 🛠️ Tecnologias & Arquitetura

- **Frontend & Backend**: Next.js (App Router), React, TypeScript, Tailwind CSS
- **Motor de Extração, Voz e SEO**: Módulos puros em `src/lib/repo-extractor/` e `src/lib/post-generator/` (incluindo `voice-profiler.ts`), documentados em `.agent/skills/repo-linkedin-seo/SKILL.md`
- **Identidade da Marca**: Submódulo oficial em `.agent/skills/cami-brand-identity`
- **Testes**: Vitest

---

## 📦 Como Clonar e Executar Localmente

### 1. Clonar com submódulos
```bash
git clone --recurse-submodules https://github.com/marquesbelem/camis-game-dev-build-post.git
cd camis-game-dev-build-post
```

*(Caso já tenha clonado sem `--recurse-submodules`, execute:)*
```bash
git submodule update --init --recursive
```

### 2. Instalar dependências
```bash
npm install
```

### 3. Executar em desenvolvimento
```bash
npm run dev
```
Acesse `http://localhost:3000` no navegador.

### 4. Testes, Lint e Build de Produção
```bash
npm test
npm run lint
npm run build
npm start
```

---

## ⌨️ Atalhos de Teclado

| Atalho | Ação |
| --- | --- |
| `Alt + 1` | Copia a **Publicação Curta** (incluindo edições manuais) |
| `Alt + 2` | Copia a **Publicação Completa** (incluindo edições manuais) |

---

Desenvolvido por [Camis GameDev](http://cmbelem.vercel.app/)
