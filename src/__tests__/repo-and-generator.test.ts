import { describe, expect, it } from 'vitest';
import { enDictionary } from '@/i18n/en';
import { ptDictionary } from '@/i18n/pt';
import { buildPostsFromAnalysis } from '@/lib/post-generator/generator';
import { evaluateSeo } from '@/lib/post-generator/seo-scorer';
import { pickBestRepoSummary } from '@/lib/post-generator/text-locale';
import { parseReadmeContent } from '@/lib/repo-extractor/readme-parser';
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
});

describe('i18n dictionary parity', () => {
  it('has 100% key parity between pt.ts and en.ts', () => {
    const ptKeys = collectKeys(ptDictionary as unknown as Record<string, unknown>);
    const enKeys = collectKeys(enDictionary as unknown as Record<string, unknown>);
    expect(ptKeys).toEqual(enKeys);
  });
});
