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

const PRODUCT_VALUE_SIGNAL_REGEX =
  /\b(produto|experi[êe]ncia|usu[áa]rio|jogador|pr[áa]tic[oa]|r[áa]pid[oa]|f[áa]cil|intuitiv|visual|interativ|engajamento|reten[çc][ãa]o|jogabilidade|gameplay|acessibilidade|gratuit[oa]|sem chave|zero-key|direto ao ponto|1 toque|copiar|download|mobile|tema|idioma|bil[íi]ngue|portf[óo]lio|product|user|player|experience|practical|fast|easy|intuitive|interactive|engagement|retention|gameplay|accessibility|free|one-click|copy|mobile|theme|bilingual|value|workflow|productivity|discovery|live|demo)\b/gi;

const TECHNICAL_SIGNAL_REGEX =
  /\b(arquitetura|m[óo]dulo|modular|pipeline|parser|sanitiza[çc][ãa]o|seguran[çc]a|anti-injection|determin[íi]stic[oa]|heur[íi]stica|estado|state machine|api|endpoint|fallback|rate-limit|cache|gpu|fps|shader|render|ssr|app router|typescript|vitest|playwright|teste|testes|schema|protocolo|concorr[êe]ncia|lat[êe]ncia|telemetria|manifesto|architecture|module|modular|pipeline|parser|sanitiz|security|deterministic|heuristic|state machine|api|endpoint|fallback|rate-limit|cache|gpu|fps|shader|render|typescript|vitest|playwright|test|schema|protocol|concurrency|latency|telemetry|manifest|decoupled|abstraction|benchmark|throughput)\b/gi;

function scoreItemForAngle(text: string): { productScore: number; technicalScore: number } {
  const productScore = (text.match(PRODUCT_VALUE_SIGNAL_REGEX) ?? []).length;
  const technicalScore = (text.match(TECHNICAL_SIGNAL_REGEX) ?? []).length;
  return { productScore, technicalScore };
}

function selectFeaturesForAngle(
  features: string[],
  angle: PostAngle,
  maxItems: number
): string[] {
  const clean: string[] = [];
  for (const raw of features) {
    if (isSetupOrInstructionProse(raw, true)) continue;
    if (clean.some((existing) => areNearDuplicateParagraphs(existing, raw))) continue;
    clean.push(raw);
  }
  if (clean.length <= 1) return clean.slice(0, maxItems);

  const scored = clean.map((text, index) => {
    const { productScore, technicalScore } = scoreItemForAngle(text);
    return { text, index, productScore, technicalScore };
  });

  if (angle === 'showcase') {
    const sorted = [...scored].sort((a, b) => {
      const diff = (b.productScore * 2 - b.technicalScore) - (a.productScore * 2 - a.technicalScore);
      return diff !== 0 ? diff : a.index - b.index;
    });
    return sorted.slice(0, maxItems).map((item) => item.text);
  }

  if (angle === 'technical') {
    const sorted = [...scored].sort((a, b) => {
      const diff = (b.technicalScore * 2 - b.productScore) - (a.technicalScore * 2 - a.productScore);
      return diff !== 0 ? diff : a.index - b.index;
    });
    return sorted.slice(0, maxItems).map((item) => item.text);
  }

  // devlog: 50/50 interleaved product value + engineering craft
  const byProduct = [...scored].sort((a, b) => {
    const diff = (b.productScore * 2 - b.technicalScore) - (a.productScore * 2 - a.technicalScore);
    return diff !== 0 ? diff : a.index - b.index;
  });
  const byTechnical = [...scored].sort((a, b) => {
    const diff = (b.technicalScore * 2 - b.productScore) - (a.technicalScore * 2 - a.productScore);
    return diff !== 0 ? diff : a.index - b.index;
  });

  const blended: string[] = [];
  let pIdx = 0;
  let tIdx = 0;
  while (blended.length < maxItems && (pIdx < byProduct.length || tIdx < byTechnical.length)) {
    while (pIdx < byProduct.length && blended.includes(byProduct[pIdx].text)) pIdx++;
    if (pIdx < byProduct.length && blended.length < maxItems) {
      blended.push(byProduct[pIdx++].text);
    }
    while (tIdx < byTechnical.length && blended.includes(byTechnical[tIdx].text)) tIdx++;
    if (tIdx < byTechnical.length && blended.length < maxItems) {
      blended.push(byTechnical[tIdx++].text);
    }
  }
  return blended;
}

function selectExtraParagraphsForAngle(
  candidates: string[],
  angle: PostAngle,
  primaryParagraph: string
): string[] {
  const distinct: Array<{ text: string; index: number; productScore: number; technicalScore: number }> = [];
  candidates.forEach((candidate, index) => {
    if (
      areNearDuplicateParagraphs(candidate, primaryParagraph) ||
      distinct.some((existing) => areNearDuplicateParagraphs(candidate, existing.text))
    ) {
      return;
    }
    const { productScore, technicalScore } = scoreItemForAngle(candidate);
    distinct.push({ text: candidate, index, productScore, technicalScore });
  });

  if (angle === 'showcase') {
    distinct.sort((a, b) => {
      const diff = (b.productScore * 2 - b.technicalScore) - (a.productScore * 2 - a.technicalScore);
      return diff !== 0 ? diff : a.index - b.index;
    });
  } else if (angle === 'technical') {
    distinct.sort((a, b) => {
      const diff = (b.technicalScore * 2 - b.productScore) - (a.technicalScore * 2 - a.productScore);
      return diff !== 0 ? diff : a.index - b.index;
    });
  }

  return distinct.slice(0, 2).map((item) => selectCompleteSentences(item.text, 750));
}

function buildHashtags(analysis: RepoAnalysis, locale: Locale, angle: PostAngle): string[] {
  const tags: string[] = [];
  const addTag = (tag: string) => {
    if (!tag || tags.length >= 5) return;
    if (!tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      tags.push(tag);
    }
  };

  const addTechTags = (limit: number) => {
    let added = 0;
    for (const tech of analysis.techStack) {
      if (added >= limit || tags.length >= 5) break;
      const lower = tech.toLowerCase();
      const mapped =
        TECH_HASHTAG_MAP[lower] ??
        (lower.startsWith('unity') ? '#Unity3D' : undefined);
      if (mapped && !tags.some((t) => t.toLowerCase() === mapped.toLowerCase())) {
        addTag(mapped);
        added += 1;
      }
    }
  };

  const catTags = CATEGORY_HASHTAGS[locale][analysis.projectCategory];

  if (angle === 'technical') {
    addTag(locale === 'pt' ? '#EngenhariaDeSoftware' : '#SoftwareEngineering');
    addTag(locale === 'pt' ? '#ArquiteturaDeSoftware' : '#SoftwareArchitecture');
    addTechTags(3);
  } else if (angle === 'devlog') {
    addTag(locale === 'pt' ? '#ComunidadeDev' : '#BuildInPublic');
    addTag(locale === 'pt' ? '#DiarioDeDev' : '#DevLog');
    addTechTags(1);
    if (catTags[0]) addTag(catTags[0]);
  } else {
    // showcase: discovery, product value, and portfolio
    addTag(locale === 'pt' ? '#PortfolioDev' : '#TechPortfolio');
    if (catTags[0]) addTag(catTags[0]);
    if (analysis.projectCategory === 'gamedev' && catTags[1]) {
      addTag(catTags[1]);
    } else {
      addTag(locale === 'pt' ? '#ProdutoDigital' : '#ProductDevelopment');
    }
    addTechTags(2);
    addTag(locale === 'pt' ? '#ComunidadeDev' : '#BuildInPublic');
  }

  for (const catTag of catTags) {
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

    // showcase: value-first & curiosity-driven invitation (never dry specification language)
    const emoji = accentEmoji || '🚀';
    if (voice.perspective === 'first_plural') {
      return hook(
        variant === 'short'
          ? [
              `Conheça o ${fullTitle}: criado para entregar resultado real na prática.`,
              `Conheça o ${conciseTitle}: criado para resolver esse desafio na prática.`,
              `Conheça o ${conciseTitle}.`,
            ]
          : [
              `O que muda quando você testa o ${fullTitle}? Veja como ele entrega valor na prática.`,
              `Conheça o ${conciseTitle} e descubra o que ele resolve na prática.`,
              `Conheça o ${conciseTitle}.`,
            ],
        emoji
      );
    }
    if (voice.perspective === 'first_singular') {
      return hook(
        variant === 'short'
          ? [
              `Tirei do papel o ${fullTitle} — veja o que ele entrega na prática!`,
              `Conheça o ${conciseTitle} e veja como ele funciona na prática!`,
              `Conheça o ${conciseTitle}!`,
            ]
          : [
              `Se você busca algo direto e útil nessa área, vale conhecer o ${fullTitle}!`,
              `Conheça o ${conciseTitle} e veja o que ele entrega na prática!`,
              `Conheça o ${conciseTitle}!`,
            ],
        emoji
      );
    }
    return hook(
      variant === 'short'
        ? [
            `Conheça o ${fullTitle}: uma solução prática feita para uso real.`,
            `Conheça o ${conciseTitle}: pensado para entregar valor desde o primeiro uso.`,
            `Conheça o ${conciseTitle}.`,
          ]
        : [
            `Vale a pena conhecer o ${fullTitle}: foco total no que gera valor para quem usa.`,
            `Conheça o ${conciseTitle}: foco no que realmente importa para quem usa.`,
            `Conheça o ${conciseTitle}.`,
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

  // English showcase: product-value & curiosity-first
  const emoji = accentEmoji || '🚀';
  if (voice.perspective === 'first_plural') {
    return hook(
      variant === 'short'
        ? [
            `Meet ${fullTitle}: built to deliver real value from day one.`,
            `Meet ${conciseTitle}: built to solve a real-world workflow.`,
            `Meet ${conciseTitle}.`,
          ]
        : [
            `Curious what ${fullTitle} can do in practice? See how it solves real workflows.`,
            `Meet ${conciseTitle} and see what it delivers in practice.`,
            `Meet ${conciseTitle}.`,
          ],
      emoji
    );
  }
  if (voice.perspective === 'first_singular') {
    return hook(
      variant === 'short'
        ? [
            `Shipped ${fullTitle} — see what it delivers in practice!`,
            `Check out ${conciseTitle} and see how it works in practice!`,
            `Check out ${conciseTitle}!`,
          ]
        : [
            `Looking for a practical tool in this space? Take a closer look at ${fullTitle}!`,
            `Meet ${conciseTitle} and see what it delivers in practice!`,
            `Meet ${conciseTitle}!`,
          ],
      emoji
    );
  }
  return hook(
    variant === 'short'
      ? [
          `Meet ${fullTitle}: a practical product built for real-world use.`,
          `Meet ${conciseTitle}: focused on delivering value right away.`,
          `Meet ${conciseTitle}.`,
        ]
      : [
          `Worth checking out: ${fullTitle} focuses on practical value for everyday users.`,
          `Meet ${conciseTitle}: focused on what matters most to users.`,
          `Meet ${conciseTitle}.`,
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
      if (angle === 'technical') {
        return voice.tone === 'technical_formal'
          ? 'Quais pontos de arquitetura ou trade-offs você avaliaria nesta abordagem?'
          : 'Como você estruturaria ou otimizaria essa arquitetura?';
      }
      if (angle === 'devlog') {
        return voice.tone === 'technical_formal'
          ? 'Qual evolução técnica ou de produto você priorizaria no próximo ciclo?'
          : 'O que você achou dessa evolução entre produto e código até aqui?';
      }
      return voice.tone === 'casual_expressive'
        ? 'Esse produto resolveria alguma dor no seu dia a dia? Me conta o que achou!'
        : 'O que mais chamou sua atenção no produto ou seria útil na sua rotina?';
    }

    if (voice.tone === 'technical_formal') {
      if (angle === 'technical') {
        return 'Como você evoluiria esta arquitetura ou quais trade-offs priorizaria nos próximos passos? Revisões e discussões técnicas são bem-vindas.';
      }
      if (angle === 'devlog') {
        return 'Qual equilíbrio entre experiência do produto e refinamento técnico você priorizaria na próxima iteração? Feedback é bem-vindo.';
      }
      return 'Esse produto atende a um cenário real que você enfrenta? Teste os recursos e compartilhe suas impressões nos comentários.';
    }
    if (voice.perspective === 'first_plural') {
      if (angle === 'technical') {
        return 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são bem-vindas!';
      }
      if (angle === 'devlog') {
        return 'O que você achou desse avanço entre produto e código? Conta pra gente o que priorizaria na próxima etapa!';
      }
      return 'Curtiu a proposta do produto? Experimente na prática e conte nos comentários qual recurso faz mais diferença para você!';
    }
    if (angle === 'technical') {
      return 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são muito bem-vindas!';
    }
    if (angle === 'devlog') {
      return 'O que você achou desse equilíbrio entre produto e código? Me conta nos comentários o que você priorizaria no próximo passo!';
    }
    return 'Esse produto resolveria algo na sua rotina? Testa na prática e me conta nos comentários o que mais chamou atenção!';
  }

  if (variant === 'short') {
    if (angle === 'technical') {
      return voice.tone === 'technical_formal'
        ? 'Which architectural trade-offs or improvements would you prioritize here?'
        : 'How would you structure or optimize this architecture?';
    }
    if (angle === 'devlog') {
      return 'What would you prioritize next across product experience and engineering?';
    }
    return 'Would this product solve a pain in your workflow? Let me know what stands out!';
  }

  if (voice.tone === 'technical_formal') {
    if (angle === 'technical') {
      return 'How would you evolve this architecture or handle key trade-offs in the next iteration? Technical feedback and code reviews are welcome.';
    }
    if (angle === 'devlog') {
      return 'How would you balance product polish and technical refinements in the next milestone? Feedback is welcome.';
    }
    return 'Does this product solve a real workflow challenge for you? Try it out and share your thoughts in the comments.';
  }
  if (voice.perspective === 'first_plural') {
    if (angle === 'technical') {
      return 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!';
    }
    if (angle === 'devlog') {
      return 'What do you think of this balance between product delivery and engineering craft? Let us know what you would tackle next!';
    }
    return 'Curious to try the product yourself? Explore it and let us know which capability would help you most!';
  }
  if (angle === 'technical') {
    return 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!';
  }
  if (angle === 'devlog') {
    return 'What do you think of this balance between product experience and code progress? Let me know what you would build next!';
  }
  return 'Would this product fit your workflow? Try it out and let me know in the comments which feature caught your eye!';
}

function buildEvidenceBullets(
  analysis: RepoAnalysis,
  locale: Locale,
  angle: PostAngle,
  maxItems: number,
  maxBulletLen: number,
  allowCommitFallback = true
): string[] {
  const selectedFeatures = selectFeaturesForAngle(analysis.features, angle, maxItems);

  if (angle === 'devlog' && maxItems === 2) {
    const devlogBullets: string[] = [];
    if (selectedFeatures.length > 0) {
      devlogBullets.push(`• ${selectCompleteSentences(selectedFeatures[0], maxBulletLen)}`);
    }
    if (analysis.recentCommits.length > 0) {
      const prefix = locale === 'pt' ? 'Avanço recente no código' : 'Latest code milestone';
      devlogBullets.push(
        `• ${prefix}: ${selectCompleteSentences(analysis.recentCommits[0].message, maxBulletLen)}`
      );
    } else if (selectedFeatures.length > 1) {
      devlogBullets.push(`• ${selectCompleteSentences(selectedFeatures[1], maxBulletLen)}`);
    }
    if (devlogBullets.length > 0) return devlogBullets;
  }

  if (selectedFeatures.length > 0) {
    return selectedFeatures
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

function buildAngleBridgeParagraph(
  analysis: RepoAnalysis,
  locale: Locale,
  angle: PostAngle,
  voice: RepoVoiceProfile,
  mode: 'short' | 'elaborated'
): string | null {
  if (angle === 'showcase') {
    if (locale === 'pt') {
      if (analysis.homepageUrl) {
        return mode === 'short'
          ? 'Já está no ar para testar e explorar os recursos diretamente.'
          : voice.perspective === 'first_plural'
            ? 'Pensamos o produto para entregar valor imediato sem atrito: já existe um ambiente publicado para você testar a experiência na prática.'
            : 'O foco aqui é ir direto ao que resolve para quem usa, com ambiente publicado para testar a experiência na prática.';
      }
      if (mode === 'elaborated') {
        return 'Na prática, o projeto transforma a proposta do repositório em uma entrega acessível e pronta para ser explorada no dia a dia.';
      }
      return null;
    }

    if (analysis.homepageUrl) {
      return mode === 'short'
        ? 'Live right now so anyone can try and explore the experience directly.'
        : 'Built to deliver immediate practical value, with a live environment available to test the experience firsthand.';
    }
    return mode === 'elaborated'
      ? 'In practice, the project turns the repository into an accessible product ready for real-world use.'
      : null;
  }

  if (angle === 'devlog') {
    if (locale === 'pt') {
      if (mode === 'short') {
        return analysis.recentCommits.length > 0
          ? 'Nos bastidores, o foco tem sido unir entregas visíveis no produto com evolução contínua no código.'
          : null;
      }
      return voice.perspective === 'first_plural'
        ? 'Este registro une os dois lados da construção: o que entregamos na experiência de uso e as decisões técnicas que sustentam a evolução do código.'
        : 'Este diário conecta os dois lados da construção: o que melhora na experiência de uso e o que evolui por trás do código.';
    }

    if (mode === 'short') {
      return analysis.recentCommits.length > 0
        ? 'Behind the scenes, the focus is balancing real user value with steady engineering progress.'
        : null;
    }
    return 'This log bridges both sides of building: what users gain in practice and the engineering iterations shaping the codebase.';
  }

  // technical
  const dirs = analysis.topDirectories.slice(0, 4);
  const langs = analysis.languages.slice(0, 3);
  if (locale === 'pt') {
    if (mode === 'short') {
      if (dirs.length >= 2) {
        return `A base organiza as responsabilidades em módulos (${dirs.join(', ')})${
          analysis.license ? ` sob licença ${analysis.license}` : ''
        }.`;
      }
      return langs.length > 0
        ? `Implementação centrada em ${langs.join(', ')} com foco em separação modular e manutenibilidade.`
        : null;
    }
    const techParts: string[] = [];
    if (langs.length > 0) {
      techParts.push(`A base utiliza ${langs.join(', ')}${analysis.gameEngine ? ` sobre ${analysis.gameEngine}` : ''}.`);
    }
    if (dirs.length >= 2) {
      techParts.push(`A arquitetura separa responsabilidades entre ${dirs.join(', ')}.`);
    }
    if (analysis.license) {
      techParts.push(`Distribuído sob licença ${analysis.license}.`);
    }
    return techParts.length > 0 ? techParts.join(' ') : null;
  }

  if (mode === 'short') {
    if (dirs.length >= 2) {
      return `The codebase separates concerns across ${dirs.join(', ')}${
        analysis.license ? ` under the ${analysis.license} license` : ''
      }.`;
    }
    return langs.length > 0
      ? `Engineered primarily with ${langs.join(', ')} for modular clarity and maintainability.`
      : null;
  }
  const techParts: string[] = [];
  if (langs.length > 0) {
    techParts.push(`Built primarily with ${langs.join(', ')}${analysis.gameEngine ? ` on ${analysis.gameEngine}` : ''}.`);
  }
  if (dirs.length >= 2) {
    techParts.push(`Codebase responsibilities are split across ${dirs.join(', ')}.`);
  }
  if (analysis.license) {
    techParts.push(`Released under the ${analysis.license} license.`);
  }
  return techParts.length > 0 ? techParts.join(' ') : null;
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
  usedHeadings: Array<string | null | undefined>,
  alreadyIncludedFeatures: string[]
): string | null {
  const pillars = getProductPillars(analysis, locale, usedHeadings);
  const includedSet = new Set(alreadyIncludedFeatures);
  const extraFeatures = selectFeaturesForAngle(analysis.features, angle, 10)
    .filter((f) => !includedSet.has(f))
    .slice(0, 2);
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

  // technical: deep engineering & repository X-Ray
  if (analysis.topDirectories.length > 0) {
    lines.push(
      locale === 'pt'
        ? `• ${ensureCompleteSentence(`Diretórios principais: ${analysis.topDirectories.slice(0, 6).join(', ')}`)}`
        : `• ${ensureCompleteSentence(`Top-level modules: ${analysis.topDirectories.slice(0, 6).join(', ')}`)}`
    );
  }
  if (analysis.languages.length > 0) {
    lines.push(
      locale === 'pt'
        ? `• ${ensureCompleteSentence(`Linguagens detectadas: ${analysis.languages.slice(0, 5).join(', ')}`)}`
        : `• ${ensureCompleteSentence(`Languages detected: ${analysis.languages.slice(0, 5).join(', ')}`)}`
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
  if (analysis.recentCommits.length > 0) {
    lines.push(
      locale === 'pt'
        ? `• Última entrega técnica no Git: ${selectCompleteSentences(analysis.recentCommits[0].message, 180)}`
        : `• Latest engineering commit: ${selectCompleteSentences(analysis.recentCommits[0].message, 180)}`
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

  const hashtags = buildHashtags(analysis, effectiveLocale, angle);
  const hashtagLine = hashtags.join(' ');
  const shortValueParagraph = getCoreValueParagraph(
    analysis,
    effectiveLocale,
    voice,
    paragraphs,
    'short'
  );
  const shortStackLimit = angle === 'showcase' ? 4 : angle === 'devlog' ? 5 : 7;
  const longStackLimit = angle === 'showcase' ? 5 : angle === 'devlog' ? 6 : 8;
  const shortStackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, shortStackLimit).join(' • ')
      : analysis.languages.join(' • ');
  const longStackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, longStackLimit).join(' • ')
      : analysis.languages.join(' • ');

  // --- POST CURTO ---
  const shortHook = buildHook(analysis, angle, effectiveLocale, 'short', voice);
  const shortAngleCallout = buildAngleBridgeParagraph(
    analysis,
    effectiveLocale,
    angle,
    voice,
    'short'
  );
  const shortBullet = buildEvidenceBullets(analysis, effectiveLocale, angle, 2, 260, true);
  const shortCta = buildCta(effectiveLocale, angle, 'short', voice);

  const shortSections: string[] = [
    shortHook,
    shortAngleCallout ? `${shortValueParagraph}\n\n${shortAngleCallout}` : shortValueParagraph,
  ];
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
      ? formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Teste / conheça o produto: ${analysis.homepageUrl}`
            : `Demonstração: ${analysis.homepageUrl}`,
          voice
        )
      : formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Try the live product: ${analysis.homepageUrl}`
            : `Live Demo: ${analysis.homepageUrl}`,
          voice
        )
    : '';

  const shortLinksBlock =
    angle === 'showcase' && demoLabel
      ? `${demoLabel}\n${repoLabel}`
      : `${repoLabel}${demoLabel ? `\n${demoLabel}` : ''}`;

  shortSections.push(`${shortLinksBlock}\n\n${shortCta}`);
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

  const extraParagraphs = selectExtraParagraphsForAngle(
    paragraphs.slice(1),
    angle,
    primaryValueParagraph
  );
  const angleBridge = buildAngleBridgeParagraph(
    analysis,
    effectiveLocale,
    angle,
    voice,
    'elaborated'
  );
  const contextSynthesis =
    extraParagraphs.length === 0
      ? buildProductContextSynthesis(analysis, effectiveLocale, voice)
      : null;

  const longFeatureLimit = angle === 'devlog' ? 5 : 6;
  const selectedLongFeatures = selectFeaturesForAngle(analysis.features, angle, longFeatureLimit);
  const longBullets = buildEvidenceBullets(
    analysis,
    effectiveLocale,
    angle,
    longFeatureLimit,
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
                ? 'Por que vale conhecer o produto:'
                : angle === 'devlog'
                  ? 'Contexto da construção:'
                  : 'Visão geral da arquitetura:',
              voice
            )
        : isHeadingCompatibleWithLocale(voice.overviewHeading, 'en')
          ? formatWithEmoji('📌', `${voice.overviewHeading}:`, voice)
          : formatWithEmoji(
              '📌',
              angle === 'showcase'
                ? 'Why this product matters:'
                : angle === 'devlog'
                  ? 'Build context:'
                  : 'Architecture overview:',
              voice
            );

    const bodyParts = [primaryValueParagraph, ...includedExtras];
    if (angleBridge && !bodyParts.some((p) => areNearDuplicateParagraphs(p, angleBridge))) {
      bodyParts.push(angleBridge);
    } else if (includedExtras.length === 0 && contextSynthesis) {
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
          ? 'Destaques técnicos e decisões de arquitetura:'
          : angle === 'devlog'
            ? 'Entregas entre experiência do produto e código:'
            : 'O que o produto entrega na prática:'
        : angle === 'technical'
          ? 'Technical highlights & implementation:'
          : angle === 'devlog'
            ? 'Highlights across product & code:'
            : 'What the product delivers in practice:';
    const headingText = isHeadingCompatibleWithLocale(authorialFeatureTitle, effectiveLocale)
      ? `${authorialFeatureTitle}:`
      : defaultHeading;
    const headingEmoji = angle === 'technical' ? '🏗️' : angle === 'devlog' ? '🛠️' : '✨';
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
    [voice.overviewHeading, voice.featureHeading, voice.architectureHeading],
    selectedLongFeatures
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
      ? formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Experimente / acesse o produto: ${analysis.homepageUrl}`
            : `Demonstração / Página do projeto: ${analysis.homepageUrl}`,
          voice
        )
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);
    const linksBlock =
      angle === 'showcase' && platformDemoLine
        ? `${platformDemoLine}\n${platformRepoLine}`
        : `${platformRepoLine}${platformDemoLine ? `\n${platformDemoLine}` : ''}`;

    assembled.push({
      key: 'cta',
      text: `${linksBlock}\n\n${ctaLine}`,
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
      ? formatWithEmoji(
          '🌐',
          angle === 'showcase'
            ? `Try the live product: ${analysis.homepageUrl}`
            : `Live Demo: ${analysis.homepageUrl}`,
          voice
        )
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);
    const linksBlock =
      angle === 'showcase' && platformDemoLine
        ? `${platformDemoLine}\n${platformRepoLine}`
        : `${platformRepoLine}${platformDemoLine ? `\n${platformDemoLine}` : ''}`;

    assembled.push({
      key: 'cta',
      text: `${linksBlock}\n\n${ctaLine}`,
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
