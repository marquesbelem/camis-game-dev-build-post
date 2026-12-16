import type {
  GeneratedPost,
  GeneratedPostPair,
  Locale,
  PostAngle,
  ProjectCategory,
  RepoAnalysis,
  RepoVoiceProfile,
} from '@/types/repo';
import {
  IGNORE_SECTION_HINTS,
  isSetupOrInstructionProse,
} from '@/lib/repo-extractor/readme-parser';
import { evaluateSeo } from './seo-scorer';
import { sanitizeRepoAnalysis } from '@/lib/security/sanitize-analysis';
import {
  ensureCompleteSentence,
  splitSentencesPreservingAbbreviations,
} from '@/lib/security/content-safety';
import {
  areNearDuplicateParagraphs,
  detectTextLocale,
  isTruncatedSnippet,
  pickRepoParagraphsForLocale,
  resolveEffectiveLocale,
} from './text-locale';
import { resolveVoiceProfile } from './voice-profiler';

const TECH_HASHTAG_MAP: Record<string, string> = {
  'next.js': '#NextJS',
  react: '#React',
  'vue.js': '#VueJS',
  svelte: '#Svelte',
  angular: '#Angular',
  typescript: '#TypeScript',
  javascript: '#JavaScript',
  'tailwind css': '#TailwindCSS',
  'node.js': '#NodeJS',
  python: '#Python',
  fastapi: '#FastAPI',
  django: '#Django',
  rust: '#RustLang',
  go: '#Golang',
  'c#': '#CSharp',
  unity: '#Unity3D',
  'godot engine': '#GodotEngine',
  gdscript: '#GodotEngine',
  'roblox studio': '#RobloxDev',
  luau: '#Luau',
  phaser: '#PhaserJS',
  'three.js': '#ThreeJS',
  scratch: '#Scratch',
  prisma: '#Prisma',
  pytorch: '#PyTorch',
};

const CATEGORY_HASHTAGS: Record<Locale, Record<ProjectCategory, string[]>> = {
  pt: {
    gamedev: ['#DesenvolvimentoDeJogos', '#JogosIndie', '#ProgramacaoDeJogos'],
    web: ['#DesenvolvimentoWeb', '#Programacao', '#EngenhariaDeSoftware'],
    backend: ['#DesenvolvimentoBackend', '#ArquiteturaDeSoftware', '#EngenhariaDeSoftware'],
    mobile: ['#DesenvolvimentoMobile', '#Aplicativos', '#Programacao'],
    ai_data: ['#InteligenciaArtificial', '#CienciaDeDados', '#AprendizadoDeMaquina'],
    cli_tool: ['#FerramentasDev', '#CodigoAberto', '#ProdutividadeDev'],
    software: ['#EngenhariaDeSoftware', '#Programacao', '#CodigoAberto'],
  },
  en: {
    gamedev: ['#GameDev', '#IndieGameDev', '#GameProgramming'],
    web: ['#WebDevelopment', '#Frontend', '#SoftwareEngineering'],
    backend: ['#Backend', '#SoftwareArchitecture', '#APIs'],
    mobile: ['#MobileDev', '#AppDevelopment', '#SoftwareEngineering'],
    ai_data: ['#AI', '#MachineLearning', '#DataScience'],
    cli_tool: ['#DevTools', '#OpenSource', '#DeveloperProductivity'],
    software: ['#SoftwareEngineering', '#CleanCode', '#OpenSource'],
  },
};

function selectCompleteSentences(text: string, preferredMaxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';

  const rawSentences = splitSentencesPreservingAbbreviations(clean);
  if (rawSentences.length === 0) return ensureCompleteSentence(clean);

  const nonFragmentSentences =
    rawSentences.length > 1 && isTruncatedSnippet(rawSentences[rawSentences.length - 1])
      ? rawSentences.slice(0, -1)
      : rawSentences;

  let acc = '';
  for (const sentence of nonFragmentSentences) {
    const candidate = acc ? `${acc} ${sentence}` : sentence;
    if (candidate.length <= preferredMaxLen) {
      acc = candidate;
    } else {
      break;
    }
  }

  const chosen = acc || nonFragmentSentences[0];
  return ensureCompleteSentence(chosen);
}

function humanizeRepoName(name: string): string {
  return name
    .replace(/[-_.]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

function getHookTitle(rawTitle: string, fallbackName: string, maxLen: number): string {
  const clean = rawTitle.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const parts = clean.split(/\s+(?:—|–|-|:|\|)\s+/);
  const lead = parts[0]?.trim() ?? '';
  if (lead.length >= 3 && lead.length <= maxLen) {
    return lead;
  }
  const humanized = humanizeRepoName(fallbackName);
  if (humanized.length >= 2 && humanized.length <= maxLen) {
    return humanized;
  }
  return lead || humanized || clean;
}

function pickHookCandidate(
  candidates: string[],
  emoji: string,
  voice: RepoVoiceProfile,
  fallbackShortTitle: string,
  maxLen = 172
): string {
  for (const raw of candidates) {
    const formatted = formatWithEmoji(emoji, raw, voice);
    if (formatted.length <= maxLen) {
      return formatted;
    }
  }
  return ensureCompleteSentence(formatWithEmoji(emoji, `${fallbackShortTitle}.`, voice));
}

function buildHashtags(analysis: RepoAnalysis, locale: Locale): string[] {
  const tags: string[] = [];
  const addTag = (tag: string) => {
    if (!tag || tags.length >= 5) return;
    if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      tags.push(tag);
    }
  };

  addTag(locale === 'pt' ? '#ComunidadeDev' : '#BuildInPublic');

  for (const tech of analysis.techStack) {
    const lower = tech.toLowerCase();
    const mapped =
      TECH_HASHTAG_MAP[lower] ??
      (lower.startsWith('unity') ? '#Unity3D' : undefined);
    if (mapped) addTag(mapped);
    if (tags.length >= 3) break;
  }

  for (const catTag of CATEGORY_HASHTAGS[locale][analysis.projectCategory]) {
    addTag(catTag);
  }

  for (const topic of analysis.topics) {
    if (tags.length >= 5) break;
    const cleanTopic = topic.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanTopic.length >= 2 && cleanTopic.length <= 18) {
      addTag(`#${cleanTopic.charAt(0).toUpperCase()}${cleanTopic.slice(1)}`);
    }
  }

  addTag(locale === 'pt' ? '#PortfolioDev' : '#TechPortfolio');

  return tags.slice(0, 5);
}

function formatWithEmoji(
  emoji: string,
  text: string,
  voice: RepoVoiceProfile
): string {
  if (voice.emojiDensity === 'none' || !emoji) return text;
  return `${emoji} ${text}`;
}

function isHeadingCompatibleWithLocale(heading: string | null, locale: Locale): heading is string {
  if (!heading) return false;
  const detected = detectTextLocale(heading);
  return detected === locale || detected === 'unknown';
}

function getCoreValueParagraph(
  analysis: RepoAnalysis,
  locale: Locale,
  voice: RepoVoiceProfile,
  paragraphs: string[],
  variant: 'short' | 'elaborated'
): string {
  if (paragraphs.length > 0) {
    return variant === 'short'
      ? selectCompleteSentences(paragraphs[0], 420)
      : selectCompleteSentences(paragraphs[0], 900);
  }
  const stackLabel =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 3).join(', ')
      : analysis.languages[0] ?? (locale === 'pt' ? 'código aberto' : 'open source');

  if (locale === 'pt') {
    if (voice.tone === 'technical_formal') {
      return analysis.gameEngine
        ? `Implementação estruturada em ${analysis.gameEngine} e ${stackLabel}, com foco em arquitetura modular e clareza técnica.`
        : `Sistema desenvolvido com ${stackLabel}, priorizando organização modular, consistência e entrega técnica.`;
    }
    if (voice.perspective === 'first_plural') {
      return analysis.gameEngine
        ? `Projeto que desenvolvemos com ${analysis.gameEngine} e ${stackLabel}, estruturado para aplicação prática.`
        : `Projeto que construímos com ${stackLabel}, focado em entrega prática e código limpo.`;
    }
    return analysis.gameEngine
      ? `Projeto prático desenvolvido com ${analysis.gameEngine} e ${stackLabel}, estruturado para portfólio real.`
      : `Projeto de software construído com ${stackLabel}, focado em entrega prática e arquitetura limpa.`;
  }

  if (voice.tone === 'technical_formal') {
    return analysis.gameEngine
      ? `Structured implementation using ${analysis.gameEngine} and ${stackLabel}, focused on modular architecture and technical rigor.`
      : `Software system engineered with ${stackLabel}, emphasizing modular design, consistency, and maintainability.`;
  }
  if (voice.perspective === 'first_plural') {
    return analysis.gameEngine
      ? `Project we built with ${analysis.gameEngine} and ${stackLabel}, structured for real-world gameplay and tooling.`
      : `Software project we built with ${stackLabel}, focused on practical delivery and clean architecture.`;
  }
  return analysis.gameEngine
    ? `Hands-on project built with ${analysis.gameEngine} and ${stackLabel}, structured for a real-world portfolio.`
    : `Software project built with ${stackLabel}, focused on practical delivery and clean architecture.`;
}

function buildHook(
  analysis: RepoAnalysis,
  angle: PostAngle,
  locale: Locale,
  variant: 'short' | 'elaborated',
  voice: RepoVoiceProfile
): string {
  const fullTitle = analysis.cleanTitle || analysis.name;
  const conciseTitle = getHookTitle(fullTitle, analysis.name, 52);
  const mainTech = analysis.gameEngine || analysis.techStack[0] || analysis.languages[0] || '';
  const techSuffix = mainTech ? ` (${mainTech})` : '';
  const accentEmoji = voice.preferredEmojis[0];
  const hook = (candidates: string[], emoji: string) =>
    pickHookCandidate(candidates, emoji, voice, conciseTitle);

  if (locale === 'pt') {
    if (angle === 'devlog') {
      const emoji = accentEmoji || '🛠️';
      if (voice.tone === 'technical_formal') {
        return hook(
          variant === 'short'
            ? [
                `Diário de desenvolvimento: evoluções técnicas em ${fullTitle}${techSuffix}.`,
                `Diário de desenvolvimento: evoluções técnicas em ${conciseTitle}${techSuffix}.`,
                `Diário de desenvolvimento: ${conciseTitle}.`,
              ]
            : [
                `Registro técnico de evolução: decisões recentes em ${fullTitle}${techSuffix} e aprendizados de arquitetura.`,
                `Registro técnico de evolução: decisões recentes em ${conciseTitle}${techSuffix}.`,
                `Registro técnico de evolução em ${conciseTitle}.`,
              ],
          emoji
        );
      }
      if (voice.tone === 'casual_expressive') {
        const prefix =
          voice.perspective === 'first_plural'
            ? 'Avançamos bastante'
            : voice.perspective === 'first_singular'
              ? 'Avancei bastante'
              : 'Novos avanços';
        return hook(
          variant === 'short'
            ? [
                `Diário de desenvolvimento: ${prefix.toLowerCase()} em ${fullTitle}${techSuffix}!`,
                `Diário de desenvolvimento: ${prefix.toLowerCase()} em ${conciseTitle}${techSuffix}!`,
                `Diário de desenvolvimento: ${conciseTitle}!`,
              ]
            : [
                `${prefix} no ${fullTitle}${techSuffix} — compartilhando o progresso real direto do repositório.`,
                `${prefix} no ${conciseTitle}${techSuffix} — progresso real direto do repositório.`,
                `${prefix} no ${conciseTitle}!`,
              ],
          emoji
        );
      }
      return hook(
        variant === 'short'
          ? [
              `Diário de desenvolvimento: avanços reais no projeto ${fullTitle}${techSuffix}.`,
              `Diário de desenvolvimento: avanços reais em ${conciseTitle}${techSuffix}.`,
              `Diário de desenvolvimento: ${conciseTitle}.`,
            ]
          : voice.perspective === 'first_plural'
            ? [
                `Diário de construção: o que evoluímos recentemente em ${fullTitle}${techSuffix} e aprendizados no código.`,
                `Diário de construção: o que evoluímos em ${conciseTitle}${techSuffix}.`,
                `Diário de construção: ${conciseTitle}.`,
              ]
            : [
                `Diário de construção: o que evoluí recentemente em ${fullTitle}${techSuffix} e o que aprendi no código.`,
                `Diário de construção: o que evoluí em ${conciseTitle}${techSuffix}.`,
                `Diário de construção: ${conciseTitle}.`,
              ],
        emoji
      );
    }

    if (angle === 'technical') {
      const emoji = accentEmoji || '⚙️';
      if (voice.tone === 'technical_formal') {
        return hook(
          variant === 'short'
            ? [
                `Arquitetura e decisões técnicas em ${fullTitle}${techSuffix}.`,
                `Arquitetura e decisões técnicas em ${conciseTitle}${techSuffix}.`,
                `Arquitetura técnica de ${conciseTitle}.`,
              ]
            : [
                `Especificação e estrutura técnica de ${fullTitle}${techSuffix} — análise direta do repositório.`,
                `Especificação e estrutura técnica de ${conciseTitle}${techSuffix}.`,
                `Estrutura técnica de ${conciseTitle}.`,
              ],
          emoji
        );
      }
      return hook(
        variant === 'short'
          ? [
              `Por dentro da arquitetura de ${fullTitle}${techSuffix}.`,
              `Por dentro da arquitetura de ${conciseTitle}${techSuffix}.`,
              `Arquitetura de ${conciseTitle}.`,
            ]
          : [
              `Decisões técnicas e estrutura por trás de ${fullTitle}${techSuffix} — direto do repositório.`,
              `Decisões técnicas por trás de ${conciseTitle}${techSuffix}.`,
              `Por dentro de ${conciseTitle}.`,
            ],
        emoji
      );
    }

    // showcase
    const emoji = accentEmoji || '🚀';
    if (voice.tone === 'technical_formal') {
      return hook(
        variant === 'short'
          ? [
              `Visão geral do projeto ${fullTitle}${techSuffix}.`,
              `Visão geral do projeto ${conciseTitle}${techSuffix}.`,
              `Visão geral: ${conciseTitle}.`,
            ]
          : [
              `Apresentação técnica de ${fullTitle}${techSuffix}: escopo, estrutura e implementação no repositório.`,
              `Apresentação técnica de ${conciseTitle}${techSuffix}: escopo e implementação.`,
              `Apresentação de ${conciseTitle}${techSuffix}.`,
            ],
        emoji
      );
    }
    if (voice.perspective === 'first_plural') {
      return hook(
        variant === 'short'
          ? [
              `Conheça o ${fullTitle}${techSuffix}: projeto que construímos e disponibilizamos no repositório.`,
              `Conheça o ${conciseTitle}${techSuffix}: projeto que construímos no código aberto.`,
              `Conheça o ${conciseTitle}${techSuffix}.`,
            ]
          : [
              `Novo projeto no ar: como estruturamos o ${fullTitle}${techSuffix} com foco em entrega prática.`,
              `Novo projeto no ar: como estruturamos o ${conciseTitle}${techSuffix}.`,
              `Novo projeto: ${conciseTitle}${techSuffix}.`,
            ],
        emoji
      );
    }
    return hook(
      variant === 'short'
        ? [
            `Tirei do papel: conheça o ${fullTitle}${techSuffix}!`,
            `Tirei do papel: conheça o ${conciseTitle}${techSuffix}!`,
            `Conheça o ${conciseTitle}!`,
          ]
        : [
            `Novo projeto no portfólio: como estruturei o ${fullTitle}${techSuffix} com foco em valor prático.`,
            `Novo projeto no portfólio: conheça o ${conciseTitle}${techSuffix}.`,
            `Novo projeto: ${conciseTitle}${techSuffix}.`,
          ],
      emoji
    );
  }

  // English
  if (angle === 'devlog') {
    const emoji = accentEmoji || '🛠️';
    if (voice.tone === 'technical_formal') {
      return hook(
        variant === 'short'
          ? [
              `Engineering log: recent milestones in ${fullTitle}${techSuffix}.`,
              `Engineering log: recent milestones in ${conciseTitle}${techSuffix}.`,
              `Engineering log: ${conciseTitle}.`,
            ]
          : [
              `Technical progress log: recent architectural updates in ${fullTitle}${techSuffix} from the repository.`,
              `Technical progress log: updates in ${conciseTitle}${techSuffix}.`,
              `Technical progress log: ${conciseTitle}.`,
            ],
        emoji
      );
    }
    const verb = voice.perspective === 'first_plural' ? 'we recently shipped' : 'I recently shipped';
    return hook(
      variant === 'short'
        ? [
            `Devlog: real progress on ${fullTitle}${techSuffix}.`,
            `Devlog: real progress on ${conciseTitle}${techSuffix}.`,
            `Devlog: ${conciseTitle}.`,
          ]
        : [
            `Build in public update: what ${verb} in ${fullTitle}${techSuffix} and key engineering takeaways.`,
            `Build in public: what ${verb} in ${conciseTitle}${techSuffix}.`,
            `Build update: ${conciseTitle}${techSuffix}.`,
          ],
      emoji
    );
  }

  if (angle === 'technical') {
    const emoji = accentEmoji || '⚙️';
    if (voice.tone === 'technical_formal') {
      return hook(
        variant === 'short'
          ? [
              `Architecture & design overview of ${fullTitle}${techSuffix}.`,
              `Architecture & design overview of ${conciseTitle}${techSuffix}.`,
              `Architecture of ${conciseTitle}.`,
            ]
          : [
              `Technical breakdown and system structure behind ${fullTitle}${techSuffix} — directly from the repository.`,
              `Technical breakdown behind ${conciseTitle}${techSuffix}.`,
              `System structure of ${conciseTitle}.`,
            ],
        emoji
      );
    }
    return hook(
      variant === 'short'
        ? [
            `Under the hood of ${fullTitle}${techSuffix}.`,
            `Under the hood of ${conciseTitle}${techSuffix}.`,
            `Inside ${conciseTitle}.`,
          ]
        : [
            `Technical breakdown & architecture behind ${fullTitle}${techSuffix} — straight from the repo.`,
            `Technical breakdown behind ${conciseTitle}${techSuffix}.`,
            `Architecture behind ${conciseTitle}.`,
          ],
      emoji
    );
  }

  const emoji = accentEmoji || '🚀';
  if (voice.tone === 'technical_formal') {
    return hook(
      variant === 'short'
        ? [
            `Project overview: ${fullTitle}${techSuffix}.`,
            `Project overview: ${conciseTitle}${techSuffix}.`,
            `Overview: ${conciseTitle}.`,
          ]
        : [
            `Introducing ${fullTitle}${techSuffix}: scope, modular structure, and implementation details from the repository.`,
            `Introducing ${conciseTitle}${techSuffix}: scope and implementation.`,
            `Introducing ${conciseTitle}${techSuffix}.`,
          ],
      emoji
    );
  }
  if (voice.perspective === 'first_plural') {
    return hook(
      variant === 'short'
        ? [
            `Check out ${fullTitle}${techSuffix} — built and documented in the open.`,
            `Check out ${conciseTitle}${techSuffix} — built in the open.`,
            `Check out ${conciseTitle}${techSuffix}.`,
          ]
        : [
            `New release: how we structured ${fullTitle}${techSuffix} with real-world engineering.`,
            `New release: how we structured ${conciseTitle}${techSuffix}.`,
            `New release: ${conciseTitle}${techSuffix}.`,
          ],
      emoji
    );
  }
  return hook(
    variant === 'short'
      ? [
          `Shipped it: check out ${fullTitle}${techSuffix}!`,
          `Shipped it: check out ${conciseTitle}${techSuffix}!`,
          `Check out ${conciseTitle}!`,
        ]
      : [
          `New portfolio build: how I structured ${fullTitle}${techSuffix} with real-world engineering.`,
          `New portfolio build: ${conciseTitle}${techSuffix}.`,
          `Portfolio build: ${conciseTitle}${techSuffix}.`,
        ],
    emoji
  );
}

function buildCta(
  locale: Locale,
  angle: PostAngle,
  variant: 'short' | 'elaborated',
  voice: RepoVoiceProfile
): string {
  if (locale === 'pt') {
    if (variant === 'short') {
      if (voice.tone === 'technical_formal') {
        return 'Quais pontos de arquitetura ou trade-offs você avaliaria nesta abordagem?';
      }
      if (voice.tone === 'casual_expressive') {
        return 'O que você achou dessa abordagem ou adicionaria no projeto?';
      }
      return 'O que você mudaria ou adicionaria nessa abordagem?';
    }

    if (voice.tone === 'technical_formal') {
      return angle === 'technical'
        ? 'Como você evoluiria esta arquitetura ou quais trade-offs priorizaria nos próximos passos? Revisões e discussões técnicas são bem-vindas.'
        : 'Quais critérios técnicos ou funcionalidades do produto você destacaria ao analisar o repositório? Contribuições e feedback são bem-vindos.';
    }
    if (voice.perspective === 'first_plural') {
      return angle === 'technical'
        ? 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são bem-vindas!'
        : 'O que você achou do produto e da proposta? Confira o repositório e conte nos comentários o que podemos evoluir!';
    }
    return angle === 'technical'
      ? 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são muito bem-vindas!'
      : 'O que você achou do produto na prática? Dá uma olhada no repositório e me conta nos comentários qual recurso chamou mais atenção!';
  }

  if (variant === 'short') {
    if (voice.tone === 'technical_formal') {
      return 'Which architectural trade-offs or improvements would you prioritize here?';
    }
    return 'What would you improve or add to this approach?';
  }

  if (voice.tone === 'technical_formal') {
    return angle === 'technical'
      ? 'How would you evolve this architecture or handle key trade-offs in the next iteration? Technical feedback and code reviews are welcome.'
      : 'Which product capabilities or technical decisions stand out most when reviewing the repository? Feedback and discussions are welcome.';
  }
  if (voice.perspective === 'first_plural') {
    return angle === 'technical'
      ? 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!'
      : 'Curious to explore the product in detail? Check out the repository and let us know which feature stands out most!';
  }
  return angle === 'technical'
    ? 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!'
    : 'Curious to explore the product in detail? Check out the repository and let me know your thoughts in the comments!';
}

function buildEvidenceBullets(
  analysis: RepoAnalysis,
  locale: Locale,
  maxItems: number,
  maxBulletLen: number,
  allowCommitFallback = true
): string[] {
  const filteredFeatures = analysis.features.filter(
    (f) => !isSetupOrInstructionProse(f, true)
  );
  if (filteredFeatures.length > 0) {
    return filteredFeatures
      .slice(0, maxItems)
      .map((f) => `• ${selectCompleteSentences(f, maxBulletLen)}`);
  }

  if (allowCommitFallback && analysis.recentCommits.length > 0) {
    return analysis.recentCommits.slice(0, maxItems).map((c) => {
      const prefix = locale === 'pt' ? 'Atualização recente' : 'Recent update';
      return `• ${prefix}: ${selectCompleteSentences(c.message, maxBulletLen)}`;
    });
  }

  if (analysis.topDirectories.length > 0) {
    const dirs = analysis.topDirectories.slice(0, 5).join(', ');
    return [
      locale === 'pt'
        ? `• Organização modular do repositório (${dirs}).`
        : `• Modular repository structure (${dirs}).`,
    ];
  }

  return [];
}

const GENERIC_SECTION_HEADING_REGEX =
  /^(?:tecnologias?|tech stack|stack|arquitetura|architecture|features?|funcionalidades?|principais recursos|overview|vis[ãa]o geral|sobre|about|atalhos|shortcuts|exemplos?|examples?|estrutura do reposit[óo]rio|repository structure|como clonar|how to run|getting started|instala[çc][ãa]o)$/i;

function getDomainTopics(analysis: RepoAnalysis): string[] {
  const stackLower = new Set(
    [...analysis.techStack, ...analysis.languages, analysis.gameEngine ?? '']
      .map((s) => s.toLowerCase().replace(/[^a-z0-9]/g, ''))
      .filter(Boolean)
  );
  return analysis.topics
    .filter((topic) => {
      const normalized = topic.toLowerCase().replace(/[^a-z0-9]/g, '');
      return normalized.length >= 2 && !stackLower.has(normalized);
    })
    .slice(0, 4);
}

function getProductPillars(
  analysis: RepoAnalysis,
  locale: Locale,
  usedHeadings: Array<string | null | undefined>
): string[] {
  const usedSet = new Set(
    usedHeadings
      .filter((h): h is string => Boolean(h))
      .map((h) => h.toLowerCase().replace(/[:\s]+/g, ' ').trim())
  );
  const pillars: string[] = [];
  for (const rawHeading of analysis.sectionHeadings ?? []) {
    const cleaned = rawHeading
      .replace(/\p{Extended_Pictographic}/gu, '')
      .replace(/^[\d.\s\-–—:]+/, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length < 3) continue;
    const normalized = cleaned.toLowerCase();
    if (
      usedSet.has(normalized) ||
      GENERIC_SECTION_HEADING_REGEX.test(normalized) ||
      IGNORE_SECTION_HINTS.test(cleaned) ||
      isSetupOrInstructionProse(cleaned)
    ) {
      continue;
    }
    if (!isHeadingCompatibleWithLocale(cleaned, locale)) continue;
    if (!pillars.some((p) => p.toLowerCase() === normalized)) {
      pillars.push(cleaned);
    }
    if (pillars.length >= 5) break;
  }
  return pillars;
}

function buildProductContextSynthesis(
  analysis: RepoAnalysis,
  locale: Locale,
  voice: RepoVoiceProfile
): string | null {
  const domainTopics = getDomainTopics(analysis);
  const categoryLabelPt: Record<ProjectCategory, string> = {
    gamedev: 'experiências interativas e jogos',
    web: 'aplicação web orientada à experiência de uso',
    backend: 'serviços, regras de negócio e APIs',
    mobile: 'aplicação mobile',
    ai_data: 'automação e processamento de dados',
    cli_tool: 'ferramenta de linha de comando e produtividade',
    software: 'solução de software aplicada',
  };
  const categoryLabelEn: Record<ProjectCategory, string> = {
    gamedev: 'interactive gameplay and game tooling',
    web: 'user-facing web experience',
    backend: 'backend services and APIs',
    mobile: 'mobile application experience',
    ai_data: 'data processing and automation',
    cli_tool: 'developer CLI productivity',
    software: 'applied software solution',
  };

  const parts: string[] = [];
  if (locale === 'pt') {
    const target = analysis.gameEngine
      ? `${categoryLabelPt[analysis.projectCategory]} em ${analysis.gameEngine}`
      : categoryLabelPt[analysis.projectCategory];
    if (voice.perspective === 'first_plural') {
      parts.push(`Estruturamos o produto para entregar ${target}.`);
    } else if (voice.perspective === 'first_singular') {
      parts.push(`Estruturei o produto para entregar ${target}.`);
    } else {
      parts.push(`O produto é estruturado para entregar ${target}.`);
    }
    if (domainTopics.length > 0) {
      parts.push(`Frentes de domínio mapeadas: ${domainTopics.join(', ')}.`);
    }
    if (analysis.homepageUrl) {
      parts.push('Conta com ambiente publicado para testar e validar a experiência diretamente.');
    } else if (analysis.topDirectories.length >= 2) {
      parts.push(`Organização modular distribuída em ${analysis.topDirectories.slice(0, 4).join(', ')}.`);
    }
  } else {
    const target = analysis.gameEngine
      ? `${categoryLabelEn[analysis.projectCategory]} built with ${analysis.gameEngine}`
      : categoryLabelEn[analysis.projectCategory];
    if (voice.perspective === 'first_plural') {
      parts.push(`We structured the product to deliver a ${target}.`);
    } else if (voice.perspective === 'first_singular') {
      parts.push(`I structured the product to deliver a ${target}.`);
    } else {
      parts.push(`The product is structured to deliver a ${target}.`);
    }
    if (domainTopics.length > 0) {
      parts.push(`Mapped domain focus areas: ${domainTopics.join(', ')}.`);
    }
    if (analysis.homepageUrl) {
      parts.push('Includes a live deployment to try and validate the product experience directly.');
    } else if (analysis.topDirectories.length >= 2) {
      parts.push(`Modular codebase organized across ${analysis.topDirectories.slice(0, 4).join(', ')}.`);
    }
  }

  return parts.length >= 2 ? parts.join(' ') : null;
}

function buildProductExplorationSection(
  analysis: RepoAnalysis,
  locale: Locale,
  angle: PostAngle,
  voice: RepoVoiceProfile,
  usedHeadings: Array<string | null | undefined>
): string | null {
  const pillars = getProductPillars(analysis, locale, usedHeadings);
  const extraFeatures = analysis.features
    .filter((f) => !isSetupOrInstructionProse(f, true))
    .slice(6, 8);
  const domainTopics = getDomainTopics(analysis);
  const lines: string[] = [];

  if (angle === 'showcase') {
    for (const feat of extraFeatures) {
      lines.push(`• ${selectCompleteSentences(feat, 500)}`);
    }
    if (pillars.length > 0) {
      lines.push(
        locale === 'pt'
          ? `• ${ensureCompleteSentence(`Frentes documentadas: ${pillars.join(' • ')}`)}`
          : `• ${ensureCompleteSentence(`Documented product areas: ${pillars.join(' • ')}`)}`
      );
    }
    if (domainTopics.length > 0) {
      lines.push(
        locale === 'pt'
          ? `• ${ensureCompleteSentence(`Temas e contexto de uso: ${domainTopics.join(', ')}`)}`
          : `• ${ensureCompleteSentence(`Domain & usage focus: ${domainTopics.join(', ')}`)}`
      );
    }
    if (analysis.recentCommits.length > 0 && analysis.features.length < 2) {
      lines.push(
        locale === 'pt'
          ? `• Evolução recente no código: ${selectCompleteSentences(analysis.recentCommits[0].message, 220)}`
          : `• Latest product update: ${selectCompleteSentences(analysis.recentCommits[0].message, 220)}`
      );
    }
    if (lines.length === 0) return null;
    const header =
      locale === 'pt'
        ? formatWithEmoji('🧭', 'Frentes exploradas no produto:', voice)
        : formatWithEmoji('🧭', 'Product scope & pillars:', voice);
    return `${header}\n${lines.join('\n')}`;
  }

  if (angle === 'devlog') {
    if (pillars.length > 0) {
      lines.push(
        locale === 'pt'
          ? `• ${ensureCompleteSentence(`Áreas trabalhadas no produto: ${pillars.join(' • ')}`)}`
          : `• ${ensureCompleteSentence(`Product areas covered: ${pillars.join(' • ')}`)}`
      );
    }
    if (domainTopics.length > 0) {
      lines.push(
        locale === 'pt'
          ? `• ${ensureCompleteSentence(`Escopo de domínio: ${domainTopics.join(', ')}`)}`
          : `• ${ensureCompleteSentence(`Domain focus: ${domainTopics.join(', ')}`)}`
      );
    }
    if (lines.length === 0) return null;
    const header =
      locale === 'pt'
        ? formatWithEmoji('🧭', 'O que compõe o produto:', voice)
        : formatWithEmoji('🧭', 'Product scope covered:', voice);
    return `${header}\n${lines.join('\n')}`;
  }

  // technical
  if (analysis.topDirectories.length > 0) {
    lines.push(
      locale === 'pt'
        ? `• ${ensureCompleteSentence(`Diretórios principais: ${analysis.topDirectories.slice(0, 6).join(', ')}`)}`
        : `• ${ensureCompleteSentence(`Top-level modules: ${analysis.topDirectories.slice(0, 6).join(', ')}`)}`
    );
  }
  if ((analysis.sourceDocuments?.length ?? 0) > 1) {
    lines.push(
      locale === 'pt'
        ? `• ${ensureCompleteSentence(`Documentação técnica analisada: ${analysis.sourceDocuments!.join(', ')}`)}`
        : `• ${ensureCompleteSentence(`Technical docs inspected: ${analysis.sourceDocuments!.join(', ')}`)}`
    );
  }
  if (pillars.length > 0) {
    lines.push(
      locale === 'pt'
        ? `• ${ensureCompleteSentence(`Capítulos e módulos documentados: ${pillars.join(' • ')}`)}`
        : `• ${ensureCompleteSentence(`Documented modules & sections: ${pillars.join(' • ')}`)}`
    );
  }
  if (lines.length === 0) return null;
  const header =
    locale === 'pt'
      ? formatWithEmoji('🗂️', 'Estrutura e organização modular:', voice)
      : formatWithEmoji('🗂️', 'Modular structure & organization:', voice);
  return `${header}\n${lines.join('\n')}`;
}

function finalizePost(variant: 'short' | 'elaborated', content: string, hashtags: string[]): GeneratedPost {
  const normalized = content.replace(/\n{3,}/g, '\n\n').trim();
  const firstBreak = normalized.indexOf('\n\n');
  const hookPreview = firstBreak >= 0 ? normalized.slice(0, firstBreak) : normalized.slice(0, 175);
  const restPreview = firstBreak >= 0 ? normalized.slice(firstBreak + 2) : '';
  const words = normalized.split(/\s+/).filter(Boolean).length;
  const readingTimeSec = Math.max(8, Math.round((words / 190) * 60));

  return {
    variant,
    content: normalized,
    hookPreview,
    restPreview,
    hookLength: hookPreview.length,
    charCount: normalized.length,
    readingTimeSec,
    hashtags,
  };
}

export function buildPostsFromAnalysis(
  rawAnalysis: RepoAnalysis,
  locale?: Locale,
  angle: PostAngle = 'showcase',
  options?: { respectRepoLocale?: boolean }
): GeneratedPostPair {
  // Defesa em profundidade: mesmo que a análise venha de outra origem, nenhum comando,
  // código ou tentativa de prompt injection é usado na montagem dos posts.
  const analysis = sanitizeRepoAnalysis(rawAnalysis);
  const effectiveLocale = resolveEffectiveLocale(analysis, locale, options?.respectRepoLocale);
  const voice = resolveVoiceProfile(analysis);
  const paragraphs = pickRepoParagraphsForLocale(analysis, effectiveLocale).filter(
    (p) => !isSetupOrInstructionProse(p)
  );

  const hashtags = buildHashtags(analysis, effectiveLocale);
  const hashtagLine = hashtags.join(' ');
  const shortValueParagraph = getCoreValueParagraph(
    analysis,
    effectiveLocale,
    voice,
    paragraphs,
    'short'
  );
  const shortStackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 5).join(' • ')
      : analysis.languages.join(' • ');
  const longStackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 7).join(' • ')
      : analysis.languages.join(' • ');

  // --- POST CURTO ---
  const shortHook = buildHook(analysis, angle, effectiveLocale, 'short', voice);
  const shortBullet = buildEvidenceBullets(analysis, effectiveLocale, 2, 260, true);
  const shortCta = buildCta(effectiveLocale, angle, 'short', voice);

  const shortSections: string[] = [shortHook, shortValueParagraph];
  if (shortBullet.length > 0) {
    shortSections.push(shortBullet.join('\n'));
  }
  if (shortStackLine) {
    shortSections.push(
      effectiveLocale === 'pt'
        ? formatWithEmoji('🧩', `Tecnologias: ${shortStackLine}`, voice)
        : formatWithEmoji('🧩', `Stack: ${shortStackLine}`, voice)
    );
  }
  const repoLabel =
    effectiveLocale === 'pt'
      ? formatWithEmoji('🔗', `Repositório: ${analysis.url}`, voice)
      : formatWithEmoji('🔗', `Repository: ${analysis.url}`, voice);
  const demoLabel = analysis.homepageUrl
    ? effectiveLocale === 'pt'
      ? `\n${formatWithEmoji('🌐', `Demonstração: ${analysis.homepageUrl}`, voice)}`
      : `\n${formatWithEmoji('🌐', `Live Demo: ${analysis.homepageUrl}`, voice)}`
    : '';

  shortSections.push(`${repoLabel}${demoLabel}\n\n${shortCta}`);
  shortSections.push(hashtagLine);

  const shortPost = finalizePost('short', shortSections.join('\n\n'), hashtags);

  // --- POST ELABORADO (Exploração Completa do Produto) ---
  const longHook = buildHook(analysis, angle, effectiveLocale, 'elaborated', voice);
  const primaryValueParagraph = getCoreValueParagraph(
    analysis,
    effectiveLocale,
    voice,
    paragraphs,
    'elaborated'
  );

  const extraParagraphs: string[] = [];
  for (const candidate of paragraphs.slice(1)) {
    if (extraParagraphs.length >= 2) break;
    if (
      areNearDuplicateParagraphs(candidate, primaryValueParagraph) ||
      extraParagraphs.some((existing) => areNearDuplicateParagraphs(candidate, existing))
    ) {
      continue;
    }
    extraParagraphs.push(selectCompleteSentences(candidate, 750));
  }

  const contextSynthesis =
    extraParagraphs.length === 0
      ? buildProductContextSynthesis(analysis, effectiveLocale, voice)
      : null;

  const longBullets = buildEvidenceBullets(
    analysis,
    effectiveLocale,
    6,
    650,
    angle !== 'devlog'
  );
  const commitsBullets =
    analysis.recentCommits.length > 0 && angle === 'devlog'
      ? analysis.recentCommits
          .slice(0, 4)
          .map(
            (c) =>
              `▸ [${c.sha || (effectiveLocale === 'pt' ? 'alteração' : 'commit')}] ${selectCompleteSentences(c.message, 240)}`
          )
      : [];

  interface OptionalSection {
    key: string;
    text: string;
    priority: number;
  }
  const assembled: OptionalSection[] = [];
  assembled.push({ key: 'hook', text: longHook, priority: 100 });

  const buildOverviewBlock = (includedExtras: string[]): string => {
    const overviewTitle =
      effectiveLocale === 'pt'
        ? isHeadingCompatibleWithLocale(voice.overviewHeading, 'pt')
          ? formatWithEmoji('📌', `${voice.overviewHeading}:`, voice)
          : formatWithEmoji(
              '📌',
              angle === 'showcase'
                ? 'Sobre o produto e proposta:'
                : angle === 'devlog'
                  ? 'Contexto do produto:'
                  : 'Visão geral do projeto:',
              voice
            )
        : isHeadingCompatibleWithLocale(voice.overviewHeading, 'en')
          ? formatWithEmoji('📌', `${voice.overviewHeading}:`, voice)
          : formatWithEmoji(
              '📌',
              angle === 'showcase'
                ? 'About the product & value proposition:'
                : angle === 'devlog'
                  ? 'Product context:'
                  : 'Project overview:',
              voice
            );

    const bodyParts = [primaryValueParagraph, ...includedExtras];
    if (includedExtras.length === 0 && contextSynthesis) {
      bodyParts.push(contextSynthesis);
    }
    return `${overviewTitle}\n${bodyParts.join('\n\n')}`;
  };

  assembled.push({
    key: 'overview',
    text: buildOverviewBlock(extraParagraphs),
    priority: 95,
  });

  const buildFeaturesBlock = (bullets: string[]): string => {
    const authorialFeatureTitle =
      angle === 'technical' ? voice.architectureHeading : voice.featureHeading;
    const defaultHeading =
      effectiveLocale === 'pt'
        ? angle === 'technical'
          ? 'Destaques técnicos e capacidades:'
          : angle === 'devlog'
            ? 'Funcionalidades presentes no produto:'
            : 'O que o produto entrega na prática:'
        : angle === 'technical'
          ? 'Technical highlights & implementation:'
          : angle === 'devlog'
            ? 'Capabilities implemented in the product:'
            : 'What the product delivers in practice:';
    const headingText = isHeadingCompatibleWithLocale(authorialFeatureTitle, effectiveLocale)
      ? `${authorialFeatureTitle}:`
      : defaultHeading;
    const headingEmoji = angle === 'technical' ? '🏗️' : '✨';
    return `${formatWithEmoji(headingEmoji, headingText, voice)}\n${bullets.join('\n')}`;
  };

  if (longBullets.length > 0) {
    assembled.push({
      key: 'features',
      text: buildFeaturesBlock(longBullets),
      priority: 90,
    });
  }

  if (commitsBullets.length > 0) {
    assembled.push({
      key: 'commits',
      text: `${formatWithEmoji(
        '📝',
        effectiveLocale === 'pt' ? 'Últimos passos registrados no Git:' : 'Latest milestones in Git:',
        voice
      )}\n${commitsBullets.join('\n')}`,
      priority: 80,
    });
  }

  const explorationBlock = buildProductExplorationSection(
    analysis,
    effectiveLocale,
    angle,
    voice,
    [voice.overviewHeading, voice.featureHeading, voice.architectureHeading]
  );
  if (explorationBlock) {
    assembled.push({ key: 'exploration', text: explorationBlock, priority: 40 });
  }

  if (longStackLine) {
    assembled.push({
      key: 'stack',
      text:
        effectiveLocale === 'pt'
          ? `${formatWithEmoji('🛠️', 'Tecnologias e ferramentas utilizadas:', voice)}\n${longStackLine}${
              analysis.license ? ` (Licença ${analysis.license})` : ''
            }`
          : `${formatWithEmoji('🛠️', 'Tech Stack & Tools:', voice)}\n${longStackLine}${
              analysis.license ? ` (${analysis.license} License)` : ''
            }`,
      priority: 85,
    });
  }

  if (effectiveLocale === 'pt') {
    const longCta = buildCta('pt', angle, 'elaborated', voice);
    const platformRepoLine = formatWithEmoji(
      '🔗',
      `Código aberto no ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}`,
      voice
    );
    const platformDemoLine = analysis.homepageUrl
      ? `\n${formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Experimente / acesse o produto: ${analysis.homepageUrl}`
            : `Demonstração / Página do projeto: ${analysis.homepageUrl}`,
          voice
        )}`
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);

    assembled.push({
      key: 'cta',
      text: `${platformRepoLine}${platformDemoLine}\n\n${ctaLine}`,
      priority: 98,
    });
  } else {
    const longCta = buildCta('en', angle, 'elaborated', voice);
    const platformRepoLine = formatWithEmoji(
      '🔗',
      `Source code on ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}`,
      voice
    );
    const platformDemoLine = analysis.homepageUrl
      ? `\n${formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Try the live product: ${analysis.homepageUrl}`
            : `Live Demo: ${analysis.homepageUrl}`,
          voice
        )}`
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);

    assembled.push({
      key: 'cta',
      text: `${platformRepoLine}${platformDemoLine}\n\n${ctaLine}`,
      priority: 98,
    });
  }

  assembled.push({ key: 'hashtags', text: hashtagLine, priority: 99 });

  const MAX_ELABORATED_CHARS = 2850;
  let activeSections = [...assembled];
  const joinSections = (list: OptionalSection[]) =>
    list.map((s) => s.text).join('\n\n').replace(/\n{3,}/g, '\n\n').trim();

  if (joinSections(activeSections).length > MAX_ELABORATED_CHARS) {
    activeSections = activeSections.filter((s) => s.key !== 'exploration');
  }
  if (joinSections(activeSections).length > MAX_ELABORATED_CHARS && extraParagraphs.length > 1) {
    activeSections = activeSections.map((s) =>
      s.key === 'overview' ? { ...s, text: buildOverviewBlock(extraParagraphs.slice(0, 1)) } : s
    );
  }
  if (joinSections(activeSections).length > MAX_ELABORATED_CHARS && extraParagraphs.length > 0) {
    activeSections = activeSections.map((s) =>
      s.key === 'overview' ? { ...s, text: buildOverviewBlock([]) } : s
    );
  }
  for (let count = longBullets.length - 1; count >= 2; count--) {
    if (joinSections(activeSections).length <= MAX_ELABORATED_CHARS) break;
    activeSections = activeSections.map((s) =>
      s.key === 'features' ? { ...s, text: buildFeaturesBlock(longBullets.slice(0, count)) } : s
    );
  }

  const elaboratedPost = finalizePost('elaborated', joinSections(activeSections), hashtags);
  const seo = evaluateSeo(analysis, shortPost, elaboratedPost);

  return {
    angle,
    locale: effectiveLocale,
    short: shortPost,
    elaborated: elaboratedPost,
    seo,
  };
}
