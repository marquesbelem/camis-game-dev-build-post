import { describe, expect, it } from 'vitest';
import { enDictionary } from '@/i18n/en';
import { ptDictionary } from '@/i18n/pt';
import { buildPostsFromAnalysis } from '@/lib/post-generator/generator';
import {
  evaluateSeo,
  getInsufficientContentTips,
  hasSufficientContentForPosts,
} from '@/lib/post-generator/seo-scorer';
import { pickBestRepoSummary } from '@/lib/post-generator/text-locale';
import { analyzeRepoVoice } from '@/lib/post-generator/voice-profiler';
import {
  parseReadmeContent,
  selectSupplementaryDocPaths,
} from '@/lib/repo-extractor/readme-parser';
import { detectStackAndEngine } from '@/lib/repo-extractor/stack-detector';
import { parseRepoUrl } from '@/lib/repo-extractor/url-parser';
import type { RepoAnalysis } from '@/types/repo';

function collectKeys(obj: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...collectKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

describe('parseRepoUrl', () => {
  it('normalizes GitHub URLs with .git and tree paths', () => {
    const res = parseRepoUrl('https://github.com/marquesbelem/cami-brand-identity-skill.git/tree/main');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.platform).toBe('github');
      expect(res.owner).toBe('marquesbelem');
      expect(res.repo).toBe('cami-brand-identity-skill');
      expect(res.canonicalUrl).toBe('https://github.com/marquesbelem/cami-brand-identity-skill');
    }
  });

  it('normalizes GitLab URLs with nested groups', () => {
    const res = parseRepoUrl('gitlab.com/group/subgroup/my-game/-/tree/main');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.platform).toBe('gitlab');
      expect(res.namespacePath).toBe('group/subgroup/my-game');
      expect(res.canonicalUrl).toBe('https://gitlab.com/group/subgroup/my-game');
    }
  });

  it('rejects unsupported hosts and empty input', () => {
    expect(parseRepoUrl('')).toEqual({ ok: false, errorCode: 'EMPTY_URL' });
    expect(parseRepoUrl('https://bitbucket.org/user/repo')).toEqual({
      ok: false,
      errorCode: 'UNSUPPORTED_HOST',
    });
  });
});

describe('parseReadmeContent & detectStackAndEngine', () => {
  it('strips badges and extracts clean title, summary, features, and demo URL', () => {
    const md = `
# Awesome Platformer
[![Build](https://img.shields.io/badge/build-passing-green)](https://example.com)

A fast-paced 2D platformer built to demonstrate responsive physics and level progression.

Play the live build at https://awesome-game.vercel.app

## Features
- Coyote time and jump buffering for crisp platforming controls
- Modular state machine for enemy AI patrols
- Persistent save slots with JSON serialization
`;
    const parsed = parseReadmeContent(md, 'awesome-platformer');
    expect(parsed.cleanTitle).toBe('Awesome Platformer');
    expect(parsed.summaryParagraphs[0]).toContain('2D platformer');
    expect(parsed.features.length).toBe(3);
    expect(parsed.detectedDemoUrl).toBe('https://awesome-game.vercel.app');
  });

  it('extracts and resolves README images while filtering badges', () => {
    const md = `
# My Game
[![CI](https://img.shields.io/badge/ci-ok-green)](https://example.com)

![Gameplay](./docs/gameplay.png)
![Architecture](https://github.com/camis/my-game/blob/main/assets/arch%20diagram.png)
<img src="assets/banner.jpg" alt="Game Banner" width="600" />
<img src="assets/tiny-icon.png" alt="Tiny" width="24" />
`;
    const parsed = parseReadmeContent(md, 'my-game', {
      platform: 'github',
      namespacePath: 'camis/my-game',
      branch: 'main',
      readmePath: 'README.md',
    });

    expect(parsed.images).toEqual([
      {
        url: 'https://raw.githubusercontent.com/camis/my-game/main/docs/gameplay.png',
        alt: 'Gameplay',
      },
      {
        url: 'https://raw.githubusercontent.com/camis/my-game/main/assets/arch%20diagram.png',
        alt: 'Architecture',
      },
      {
        url: 'https://raw.githubusercontent.com/camis/my-game/main/assets/banner.jpg',
        alt: 'Game Banner',
      },
    ]);
  });

  it('detects Unity GameDev manifests accurately', () => {
    const result = detectStackAndEngine({
      languages: ['C#'],
      treePaths: ['ProjectSettings/ProjectVersion.txt', 'Packages/manifest.json', 'Assets/Scripts/Player.cs'],
      topics: ['unity', 'gamedev'],
      unityProjectVersionRaw: 'm_EditorVersion: 2022.3.18f1\n',
      unityManifestRaw: '{"dependencies":{"com.unity.render-pipelines.universal":"14.0.9"}}',
    });

    expect(result.projectCategory).toBe('gamedev');
    expect(result.gameEngine).toBe('Unity 2022.3.18f1');
    expect(result.techStack).toContain('C#');
    expect(result.techStack).toContain('URP');
  });
});

describe('buildPostsFromAnalysis & evaluateSeo', () => {
  const sampleRepoNoReadme: RepoAnalysis = {
    platform: 'github',
    owner: 'dev',
    name: 'combat-prototype',
    fullName: 'dev/combat-prototype',
    url: 'https://github.com/dev/combat-prototype',
    defaultBranch: 'main',
    description: 'Prototype of a melee combat state machine in Godot.',
    cleanTitle: 'Combat Prototype',
    summaryParagraphs: [],
    features: [],
    techStack: ['Godot Engine', 'GDScript'],
    languages: ['GDScript'],
    gameEngine: 'Godot Engine',
    projectCategory: 'gamedev',
    topics: ['godot', 'gamedev'],
    stars: 4,
    forks: 1,
    license: 'MIT',
    homepageUrl: null,
    recentCommits: [{ sha: 'abc1234', message: 'Add parry window and hitstop feedback', date: '' }],
    topDirectories: ['scenes', 'scripts'],
    hasReadme: false,
    readmeLength: 0,
    readmeImages: [],
    fetchedViaFallback: false,
    updatedAt: null,
  };

  it('generates distinct short and elaborated posts even without README', () => {
    const ptBundle = buildPostsFromAnalysis(sampleRepoNoReadme, 'pt', 'devlog');
    const enBundle = buildPostsFromAnalysis(sampleRepoNoReadme, 'en', 'technical');

    expect(ptBundle.short.content).toContain(sampleRepoNoReadme.url);
    expect(ptBundle.short.content).toContain('Tecnologias:');
    expect(ptBundle.short.content).toContain('Diário de desenvolvimento:');
    expect(ptBundle.short.hashtags).toContain('#ComunidadeDev');
    expect(ptBundle.short.hashtags).toContain('#DesenvolvimentoDeJogos');
    expect(ptBundle.elaborated.content.length).toBeGreaterThan(ptBundle.short.content.length);
    expect(ptBundle.short.hookLength).toBeLessThanOrEqual(180);
    expect(ptBundle.elaborated.hookLength).toBeLessThanOrEqual(180);
    expect(ptBundle.short.hashtags.length).toBeGreaterThanOrEqual(3);
    expect(ptBundle.short.hashtags.length).toBeLessThanOrEqual(5);

    expect(enBundle.elaborated.content).toContain('Tech Stack');
    expect(enBundle.seo.score).toBeGreaterThan(0);

    const seo = evaluateSeo(sampleRepoNoReadme, ptBundle.short, ptBundle.elaborated);
    expect(seo.tips).toContain('add_readme');
  });

  it('prefers Portuguese README summary over English GitHub About when locale is pt', () => {
    const mixedRepo = {
      description: 'Visual identity and strategic gamification engine for Camis GameDev.',
      summaryParagraphs: [
        'Skill oficial de Identidade Visual e Motor de Gamificação Estratégica para desenvolvimento de jogos e aplicações.',
      ],
    };

    expect(pickBestRepoSummary(mixedRepo, 'pt')).toContain('Identidade Visual');
    expect(pickBestRepoSummary(mixedRepo, 'en')).toContain('Visual identity');
  });

  it('preserves formal/technical emoji-free tone and authorial headings', () => {
    const md = `
# Deterministic Engine

## Architecture Overview
This specification defines a deterministic pipeline with decoupled validation and modular abstraction layers.

## Core Capabilities
- Low-latency telemetry and concurrency control
- Strict protocol validation for incoming payloads
`;
    const parsed = parseReadmeContent(md, 'deterministic-engine');
    const voice = analyzeRepoVoice({
      proseSamples: [parsed.proseSample],
      sectionHeadings: parsed.sectionHeadings,
      hasDocs: true,
    });

    expect(voice.dominantLocale).toBe('en');
    expect(voice.tone).toBe('technical_formal');
    expect(voice.emojiDensity).toBe('none');
    expect(voice.perspective).toBe('impersonal');
    expect(voice.architectureHeading).toBe('Architecture Overview');
    expect(voice.featureHeading).toBe('Core Capabilities');

    const repo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      name: 'deterministic-engine',
      cleanTitle: parsed.cleanTitle,
      description: 'Deterministic validation pipeline and protocol engine.',
      summaryParagraphs: parsed.summaryParagraphs,
      features: parsed.features,
      sectionHeadings: parsed.sectionHeadings,
      hasReadme: true,
      readmeLength: md.length,
      voiceProfile: voice,
    };

    const bundle = buildPostsFromAnalysis(repo, 'en', 'technical');
    expect(bundle.short.content).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(bundle.elaborated.content).not.toMatch(/\p{Extended_Pictographic}/u);
    expect(bundle.elaborated.content).toContain('Architecture Overview:');
    expect(bundle.elaborated.content).toContain('?');
  });

  it('detects 1st-person plural casual tone and preserves document language with respectRepoLocale', () => {
    const ptMd = `
# Aventura na Floresta

## Sobre o jogo
Nós criamos esse jogo incrível com muito carinho para ser super divertido! Nossa jornada de desenvolvimento trouxe mecânicas leves.

## Funcionalidades
- Sistema de diálogo ramificado e divertido
- Trilha sonora dinâmica para cada fase
`;
    const parsedPt = parseReadmeContent(ptMd, 'aventura-na-floresta');
    const voicePt = analyzeRepoVoice({
      proseSamples: [parsedPt.proseSample],
      sectionHeadings: parsedPt.sectionHeadings,
      hasDocs: true,
    });

    expect(voicePt.dominantLocale).toBe('pt');
    expect(voicePt.tone).toBe('casual_expressive');
    expect(voicePt.perspective).toBe('first_plural');

    const ptRepo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      name: 'aventura-na-floresta',
      cleanTitle: parsedPt.cleanTitle,
      description: null,
      summaryParagraphs: parsedPt.summaryParagraphs,
      features: parsedPt.features,
      sectionHeadings: parsedPt.sectionHeadings,
      hasReadme: true,
      readmeLength: ptMd.length,
      voiceProfile: voicePt,
    };

    // Even when UI locale is 'en', respectRepoLocale keeps the post in Portuguese
    const ptPreserved = buildPostsFromAnalysis(ptRepo, 'en', 'showcase', {
      respectRepoLocale: true,
    });
    expect(ptPreserved.locale).toBe('pt');
    expect(ptPreserved.short.content).toContain('Tecnologias:');
    expect(ptPreserved.elaborated.content).toContain('Sobre o jogo:');

    // And an English-only repo analyzed while UI locale is 'pt' stays in English
    const enRepo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      description: 'We built this fast CLI tool for automated project scaffolding and testing.',
      summaryParagraphs: [
        'We built this fast CLI tool for automated project scaffolding and testing across repositories.',
      ],
      hasReadme: true,
      voiceProfile: analyzeRepoVoice({
        proseSamples: [
          'We built this fast CLI tool for automated project scaffolding and testing across repositories.',
        ],
        sectionHeadings: [],
        hasDocs: true,
      }),
    };
    const enPreserved = buildPostsFromAnalysis(enRepo, 'pt', 'showcase', {
      respectRepoLocale: true,
    });
    expect(enPreserved.locale).toBe('en');
    expect(enPreserved.short.content).toContain('Stack:');
  });

  it('selects up to 4 relevant supplementary docs and excludes license/conduct boilerplate', () => {
    const selected = selectSupplementaryDocPaths(
      [
        'README.md',
        'LICENSE.md',
        'CODE_OF_CONDUCT.md',
        'docs/architecture.md',
        'docs/gameplay.md',
        'ROADMAP.md',
        'CONTRIBUTING.md',
        'README.pt-BR.md',
        'node_modules/pkg/README.md',
      ],
      'README.md'
    );
    expect(selected).toEqual([
      'README.pt-BR.md',
      'ROADMAP.md',
      'docs/gameplay.md',
      'docs/architecture.md',
    ]);
  });

  it('deduplicates near-duplicate paragraphs and features across multiple supplementary docs', () => {
    const repoWithNearDuplicates: RepoAnalysis = {
      ...sampleRepoNoReadme,
      hasReadme: true,
      description: null,
      summaryParagraphs: [
        'Aplicação web para transformar repositórios públicos em publicações prontas para o LinkedIn sem chaves de API.',
        'Aplicação web para transformar repositórios públicos em publicações prontas para o LinkedIn sem chaves de API e modelos externos.',
        'O motor preserva a voz original do projeto e extrai imagens reais da documentação.',
      ],
      features: [
        'Cópia em 1 toque e visualização clara da dobra para publicar rápido no celular.',
        'Cópia em 1 toque e visualização clara da dobra para publicar rápido no celular via atalhos.',
        'Suporte bilíngue PT-BR e EN com auditoria de SEO integrada.',
      ],
    };

    const bundle = buildPostsFromAnalysis(repoWithNearDuplicates, 'pt', 'showcase');
    const occurrences =
      bundle.elaborated.content.match(/Cópia em 1 toque e visualização clara da dobra/g) ?? [];
    expect(occurrences).toHaveLength(1);
    const summaryOccurrences =
      bundle.elaborated.content.match(/transformar repositórios públicos em publicações prontas/g) ?? [];
    expect(summaryOccurrences).toHaveLength(1);
  });

  it('flags completely empty or initial-commit-only repos as insufficient and returns actionable tips', () => {
    const emptyRepo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      description: null,
      summaryParagraphs: [],
      features: [],
      techStack: [],
      languages: [],
      gameEngine: null,
      projectCategory: 'software',
      topics: [],
      stars: 0,
      forks: 0,
      license: null,
      homepageUrl: null,
      recentCommits: [],
      topDirectories: [],
      hasReadme: false,
      readmeLength: 0,
    };

    expect(hasSufficientContentForPosts(emptyRepo)).toBe(false);
    const tips = getInsufficientContentTips(emptyRepo);
    expect(tips).toContain('add_readme');
    expect(tips).toContain('add_description');
    expect(tips).toContain('add_initial_code');
    expect(tips).toContain('add_features_list');
    expect(tips).toContain('add_topics');

    const initialCommitOnlyRepo: RepoAnalysis = {
      ...emptyRepo,
      recentCommits: [{ sha: '0000001', message: 'Initial commit', date: '' }],
    };
    expect(hasSufficientContentForPosts(initialCommitOnlyRepo)).toBe(false);
  });

  it('accepts repos with real README or stack/commits without README', () => {
    expect(hasSufficientContentForPosts(sampleRepoNoReadme)).toBe(true);

    const fallbackReadmeOnlyRepo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      description: null,
      techStack: [],
      languages: [],
      gameEngine: null,
      recentCommits: [],
      topDirectories: [],
      hasReadme: true,
      readmeLength: 160,
      summaryParagraphs: ['A lightweight puzzle game prototype built to explore tile-based mechanics.'],
      fetchedViaFallback: true,
    };
    expect(hasSufficientContentForPosts(fallbackReadmeOnlyRepo)).toBe(true);
  });

  it('never cuts off the opening paragraph mid-sentence and preserves safe inline backtick terms and HTML paragraphs', () => {
    const openingParagraph =
      'Aplicação web mobile-first em Next.js para desenvolvedores transformarem qualquer repositório público do GitHub ou GitLab em duas opções de publicação para o LinkedIn (Curta e Completa) com SEO configurado — 100% determinística e sem chaves de API ou modelos de IA externos.';

    const md = `
# RepoPost \`</dev>\` — Do Repositório para o LinkedIn com SEO

<p align="center">${openingParagraph}</p>

O motor analisa documentos usando registros como \`Técnico & Formal\`, atalhos \`Alt + 1\` e arquivos \`README*\` ou \`docs/*.md\`, mantendo o tema \`--accent\` e comandos \`/cami-init\`.

## Principais Recursos
- **2 Opções Prontas para o LinkedIn**:
  - Publicação Curta direta ao ponto para leitura rápida no celular
  - Publicação Completa com narrativa detalhada e frentes do produto
- **Auditoria de SEO (0–100%)**: Avalia abertura, descrição, palavras-chave técnicas e etiquetas.

## Tecnologias & Arquitetura
- Next.js (App Router), React, TypeScript e Tailwind CSS
`;
    const parsed = parseReadmeContent(md, 'camis-game-dev-build-post');
    expect(parsed.cleanTitle).toBe('RepoPost </dev> — Do Repositório para o LinkedIn com SEO');
    expect(parsed.summaryParagraphs[0]).toBe(openingParagraph);
    expect(parsed.summaryParagraphs[1]).toContain('Técnico & Formal');
    expect(parsed.summaryParagraphs[1]).toContain('Alt + 1');
    expect(parsed.summaryParagraphs[1]).toContain('--accent');
    expect(parsed.summaryParagraphs[1]).toContain('/cami-init');
    expect(parsed.features.some((f) => f.startsWith('2 Opções Prontas para o LinkedIn:'))).toBe(true);
    expect(parsed.features.some((f) => f === '2 Opções Prontas para o LinkedIn:')).toBe(false);

    const repo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      name: 'camis-game-dev-build-post',
      cleanTitle: parsed.cleanTitle,
      description: 'Transforme qualquer repositório público do GitHub ou GitLab em publicações...',
      summaryParagraphs: parsed.summaryParagraphs,
      features: parsed.features,
      sectionHeadings: parsed.sectionHeadings,
      techStack: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Vitest'],
      languages: ['TypeScript', 'CSS'],
      gameEngine: null,
      projectCategory: 'web',
      topics: ['nextjs', 'linkedin', 'seo', 'opensource'],
      homepageUrl: 'https://repopost.vercel.app',
      hasReadme: true,
      readmeLength: md.length,
    };

    const bundle = buildPostsFromAnalysis(repo, 'pt', 'showcase');
    expect(bundle.short.hookLength).toBeLessThanOrEqual(180);
    expect(bundle.short.hookPreview.endsWith('…')).toBe(false);
    expect(bundle.elaborated.hookLength).toBeLessThanOrEqual(180);
    expect(bundle.elaborated.hookPreview.endsWith('…')).toBe(false);
    expect(bundle.short.content).toContain(openingParagraph);
    expect(bundle.elaborated.content).toContain(openingParagraph);
    expect(bundle.elaborated.content).toContain('Técnico & Formal');
    expect(bundle.elaborated.content).toContain('Experimente / acesse o produto:');
    expect(bundle.elaborated.content).toContain('Frentes exploradas no produto:');
    expect(bundle.elaborated.charCount).toBeLessThanOrEqual(2800);
  });

  it('prefers complete README paragraph over truncated GitHub description in pickBestRepoSummary', () => {
    const repoWithTruncatedDesc = {
      description: 'A deterministic tool for transforming public repositories into SEO-ready...',
      summaryParagraphs: [
        'A deterministic tool for transforming public repositories into SEO-ready LinkedIn posts without external AI models or API keys.',
      ],
    };

    const best = pickBestRepoSummary(repoWithTruncatedDesc, 'en');
    expect(best).toBe(repoWithTruncatedDesc.summaryParagraphs[0]);
  });

  it('keeps long-title hooks free of mid-sentence truncation across angles and locales', () => {
    const longTitleRepo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      cleanTitle:
        'Atlas Studio Engine — Plataforma completa para automação de pipelines, telemetria e publicação contínua',
      summaryParagraphs: [
        'Plataforma modular projetada para unificar pipelines de compilação, validação de ativos e publicação automatizada para equipes de jogos.',
      ],
      hasReadme: true,
    };

    for (const locale of ['pt', 'en'] as const) {
      for (const angle of ['showcase', 'devlog', 'technical'] as const) {
        const bundle = buildPostsFromAnalysis(longTitleRepo, locale, angle);
        expect(bundle.short.hookLength).toBeLessThanOrEqual(180);
        expect(bundle.short.hookPreview.endsWith('…')).toBe(false);
        expect(bundle.elaborated.hookLength).toBeLessThanOrEqual(180);
        expect(bundle.elaborated.hookPreview.endsWith('…')).toBe(false);
      }
    }
  });

  it('excludes cloning, submodule, and local dev-server instructions from parsed README and generated posts', () => {
    const md = `
# RepoPost \`</dev>\`

Aplicação web mobile-first em Next.js para transformar repositórios públicos do GitHub ou GitLab em publicações otimizadas para o LinkedIn.

## ✨ Principais Recursos
- Suporte determinístico a GitHub e GitLab sem chaves de API

## 📦 Como Clonar e Executar Localmente

### 1. Clonar com submódulos
\`\`\`bash
git clone --recurse-submodules https://github.com/marquesbelem/camis-game-dev-build-post.git
\`\`\`

*(Caso já tenha clonado sem \`--recurse-submodules\`, execute:)*
\`\`\`bash
git submodule update --init --recursive
\`\`\`

### 3. Executar em desenvolvimento
Acesse \`http://localhost:3000\` no navegador.
`;
    const parsed = parseReadmeContent(md, 'camis-game-dev-build-post');
    const allParsedText = [
      ...parsed.summaryParagraphs,
      ...parsed.features,
      ...parsed.sectionHeadings,
    ].join('\n');

    expect(allParsedText).not.toMatch(/--recurse-submodules/i);
    expect(allParsedText).not.toMatch(/caso já tenha clonado/i);
    expect(allParsedText).not.toMatch(/clonar com submódulos/i);
    expect(allParsedText).not.toMatch(/executar em desenvolvimento/i);
    expect(allParsedText).not.toMatch(/localhost:3000/i);

    const repoWithInjectedSetup: RepoAnalysis = {
      ...sampleRepoNoReadme,
      cleanTitle: parsed.cleanTitle,
      summaryParagraphs: [
        ...parsed.summaryParagraphs,
        '(Caso já tenha clonado sem --recurse-submodules, execute:)',
      ],
      features: parsed.features,
      sectionHeadings: parsed.sectionHeadings,
      hasReadme: true,
    };

    const bundle = buildPostsFromAnalysis(repoWithInjectedSetup, 'pt', 'showcase');
    for (const content of [bundle.short.content, bundle.elaborated.content]) {
      expect(content).not.toMatch(/--recurse-submodules/i);
      expect(content).not.toMatch(/caso já tenha clonado/i);
      expect(content).not.toMatch(/localhost:3000/i);
    }
  });

  it('never emits ellipsis truncations and ends all paragraphs and bullets with proper terminal punctuation', () => {
    const longSingleSentenceIntro =
      'O grande diferencial desta plataforma é unir o rigor de engenharia de software determinística com mecânicas de engajamento inspiradas em game design para transformar repositórios técnicos em histórias claras, estruturadas e prontas para publicação profissional sem depender de chaves de API ou modelos externos de inteligência artificial.';
    const longSingleSentenceFeature =
      'Motor completo de preservação de tom de voz que analisa documentos Markdown, cabeçalhos autorais, densidade de marcadores visuais e histórico recente de alterações para manter a identidade original do projeto em português ou inglês sem clichês genéricos';
    const secondFeatureNoPeriod =
      'Extração automática de imagens reais do README com cópia direta para a área de transferência e download rápido em um clique';

    const md = `
# Cami Brand Identity & Gamification

${longSingleSentenceIntro}

## Recursos Principais
- ${longSingleSentenceFeature}
- ${secondFeatureNoPeriod}
`;
    const parsed = parseReadmeContent(md, 'cami-brand-identity-skill');
    expect(parsed.summaryParagraphs[0]).toBe(longSingleSentenceIntro);
    expect(parsed.features[0]).toBe(longSingleSentenceFeature);

    const repo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      cleanTitle: parsed.cleanTitle,
      description: 'Skill oficial de Identidade Visual e Motor de Gamificação Estratégica para...',
      summaryParagraphs: parsed.summaryParagraphs,
      features: parsed.features,
      sectionHeadings: parsed.sectionHeadings,
      topics: ['gamedev', 'gamification', 'design-system'],
      homepageUrl: 'https://marquesbelem.github.io/cami-brand-identity-skill/',
      hasReadme: true,
    };

    for (const angle of ['showcase', 'devlog', 'technical'] as const) {
      const bundle = buildPostsFromAnalysis(repo, 'pt', angle);
      for (const post of [bundle.short, bundle.elaborated]) {
        expect(post.content).not.toContain('...');
        expect(post.content).not.toContain('…');
        expect(post.charCount).toBeLessThanOrEqual(2850);

        const bulletLines = post.content
          .split('\n')
          .filter((line) => line.startsWith('• ') || line.startsWith('▸ '));
        for (const bullet of bulletLines) {
          expect(bullet).toMatch(/[.!?][)"'”’\]]*$/);
        }
      }
      expect(bundle.short.content).toContain(longSingleSentenceIntro);
      expect(bundle.elaborated.content).toContain(longSingleSentenceIntro);
      expect(bundle.elaborated.content).toContain(`${longSingleSentenceFeature}.`);
    }
  });

  it('produces genuinely distinct hooks, evidence ordering, sections, links, CTAs, and hashtags across showcase, devlog, and technical', () => {
    const md = `
# RepoPost

Aplicação web mobile-first para transformar repositórios públicos em publicações prontas para o LinkedIn sem chaves de API.

## Principais Recursos
- Cópia em 1 toque e visualização clara da dobra para publicar rápido no celular.
- Experiência visual intuitiva com temas claro e escuro e suporte bilíngue.

## Tecnologias & Arquitetura
- Arquitetura determinística com parser de Markdown, sanitização anti-injection e fallback de rate-limit em API.
- Pipeline modular em TypeScript com testes automatizados em Vitest e validação de schema.
`;
    const parsed = parseReadmeContent(md, 'repopost');
    const repo: RepoAnalysis = {
      ...sampleRepoNoReadme,
      name: 'repopost',
      cleanTitle: parsed.cleanTitle,
      description: null,
      summaryParagraphs: [
        ...parsed.summaryParagraphs,
        'Na prática, o usuário cola o link e já recebe opções prontas para publicar com foco em engajamento.',
        'A arquitetura separa extratores de provedores, módulos de segurança e gerador determinístico com cobertura de testes.',
      ],
      features: parsed.features,
      sectionHeadings: parsed.sectionHeadings,
      techStack: ['Next.js', 'React', 'TypeScript', 'Tailwind CSS', 'Vitest'],
      languages: ['TypeScript', 'CSS'],
      gameEngine: null,
      projectCategory: 'web',
      topics: ['linkedin', 'seo', 'opensource'],
      homepageUrl: 'https://repopost.vercel.app',
      topDirectories: ['src', 'public'],
      sourceDocuments: ['README.md', 'ARCHITECTURE.md'],
      hasReadme: true,
      voiceProfile: analyzeRepoVoice({
        proseSamples: [
          'Arquitetura determinística com parser modular e sanitização anti-injection.',
        ],
        sectionHeadings: parsed.sectionHeadings,
        hasDocs: true,
      }),
    };

    for (const locale of ['pt', 'en'] as const) {
      const showcase = buildPostsFromAnalysis(repo, locale, 'showcase');
      const devlog = buildPostsFromAnalysis(repo, locale, 'devlog');
      const technical = buildPostsFromAnalysis(repo, locale, 'technical');

      // Distinct hooks and full contents across all 3 angles in both short and elaborated
      expect(new Set([
        showcase.short.hookPreview,
        devlog.short.hookPreview,
        technical.short.hookPreview,
      ]).size).toBe(3);

      expect(new Set([
        showcase.elaborated.hookPreview,
        devlog.elaborated.hookPreview,
        technical.elaborated.hookPreview,
      ]).size).toBe(3);

      expect(new Set([
        showcase.short.content,
        devlog.short.content,
        technical.short.content,
      ]).size).toBe(3);

      expect(new Set([
        showcase.elaborated.content,
        devlog.elaborated.content,
        technical.elaborated.content,
      ]).size).toBe(3);

      // Showcase never uses dry "Apresentação técnica" / "Visão geral do projeto" even on formal voice
      expect(showcase.short.hookPreview).not.toMatch(/Apresentação técnica|Visão geral do projeto|Project overview:/i);
      expect(showcase.elaborated.hookPreview).not.toMatch(/Apresentação técnica|Project overview:/i);

      // Showcase puts live product URL before Git repo URL
      expect(showcase.elaborated.content.indexOf(repo.homepageUrl!)).toBeLessThan(
        showcase.elaborated.content.indexOf(repo.url)
      );

      // Technical ranks engineering/architecture bullet ahead of UX bullet and puts repo URL first
      const techIdx = technical.short.content.indexOf('Arquitetura determinística');
      const uxIdx = technical.short.content.indexOf('Cópia em 1 toque');
      if (uxIdx >= 0) {
        expect(techIdx).toBeLessThan(uxIdx);
      }
      expect(technical.elaborated.content.indexOf(repo.url)).toBeLessThan(
        technical.elaborated.content.indexOf(repo.homepageUrl!)
      );

      // Devlog blends product + git commit milestone in short and elaborated
      expect(devlog.short.content).toContain('Add parry window and hitstop feedback');
      expect(devlog.elaborated.content).toContain('Add parry window and hitstop feedback');

      // Zero ellipsis truncations
      for (const post of [
        showcase.short,
        showcase.elaborated,
        devlog.short,
        devlog.elaborated,
        technical.short,
        technical.elaborated,
      ]) {
        expect(post.content).not.toContain('...');
        expect(post.content).not.toContain('…');
      }
    }
  });
});

describe('i18n dictionary parity', () => {
  it('has 100% key parity between pt.ts and en.ts', () => {
    const ptKeys = collectKeys(ptDictionary as unknown as Record<string, unknown>);
    const enKeys = collectKeys(enDictionary as unknown as Record<string, unknown>);
    expect(ptKeys).toEqual(enKeys);
  });
});
