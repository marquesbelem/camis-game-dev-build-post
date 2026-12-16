import type {
  GeneratedPost,
  GeneratedPostPair,
  Locale,
  PostAngle,
  ProjectCategory,
  RepoAnalysis,
  RepoVoiceProfile,
} from '@/types/repo';
import { evaluateSeo } from './seo-scorer';
import { sanitizeRepoAnalysis } from '@/lib/security/sanitize-analysis';
import {
  detectTextLocale,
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

function clampText(text: string, maxLen: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 40 ? sliced.slice(0, lastSpace) : sliced).trim()}…`;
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

function getCoreValueSentence(
  analysis: RepoAnalysis,
  locale: Locale,
  voice: RepoVoiceProfile,
  paragraphs: string[]
): string {
  if (paragraphs.length > 0) {
    return clampText(paragraphs[0], 220);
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
  const title = analysis.cleanTitle || analysis.name;
  const mainTech = analysis.gameEngine || analysis.techStack[0] || analysis.languages[0] || '';
  const techSuffix = mainTech ? ` (${mainTech})` : '';
  const accentEmoji = voice.preferredEmojis[0];

  if (locale === 'pt') {
    if (angle === 'devlog') {
      const emoji = accentEmoji || '🛠️';
      if (voice.tone === 'technical_formal') {
        const text =
          variant === 'short'
            ? `Diário de desenvolvimento: evoluções técnicas em ${title}${techSuffix}.`
            : `Registro técnico de evolução: decisões recentes em ${title}${techSuffix} e aprendizados de arquitetura.`;
        return clampText(formatWithEmoji(emoji, text, voice), 172);
      }
      if (voice.tone === 'casual_expressive') {
        const prefix =
          voice.perspective === 'first_plural'
            ? 'Avançamos bastante'
            : voice.perspective === 'first_singular'
              ? 'Avancei bastante'
              : 'Novos avanços';
        const text =
          variant === 'short'
            ? `Diário de desenvolvimento: ${prefix.toLowerCase()} em ${title}${techSuffix}!`
            : `${prefix} no ${title}${techSuffix} — compartilhando o progresso real direto do repositório.`;
        return clampText(formatWithEmoji(emoji, text, voice), 172);
      }
      const text =
        variant === 'short'
          ? `Diário de desenvolvimento: avanços reais no projeto ${title}${techSuffix}.`
          : voice.perspective === 'first_plural'
            ? `Diário de construção: o que evoluímos recentemente em ${title}${techSuffix} e aprendizados no código.`
            : `Diário de construção: o que evoluí recentemente em ${title}${techSuffix} e o que aprendi no código.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }

    if (angle === 'technical') {
      const emoji = accentEmoji || '⚙️';
      if (voice.tone === 'technical_formal') {
        const text =
          variant === 'short'
            ? `Arquitetura e decisões técnicas em ${title}${techSuffix}.`
            : `Especificação e estrutura técnica de ${title}${techSuffix} — análise direta do repositório.`;
        return clampText(formatWithEmoji(emoji, text, voice), 172);
      }
      const text =
        variant === 'short'
          ? `Por dentro da arquitetura de ${title}${techSuffix}.`
          : `Decisões técnicas e estrutura por trás de ${title}${techSuffix} — direto do repositório.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }

    // showcase
    const emoji = accentEmoji || '🚀';
    if (voice.tone === 'technical_formal') {
      const text =
        variant === 'short'
          ? `Visão geral do projeto ${title}${techSuffix}.`
          : `Apresentação técnica de ${title}${techSuffix}: escopo, estrutura e implementação no repositório.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }
    if (voice.perspective === 'first_plural') {
      const text =
        variant === 'short'
          ? `Conheça o ${title}${techSuffix}: projeto que construímos e disponibilizamos no repositório.`
          : `Novo projeto no ar: como estruturamos o ${title}${techSuffix} com foco em entrega prática.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }
    const text =
      variant === 'short'
        ? `Tirei do papel: conheça o ${title}${techSuffix}!`
        : `Novo projeto no portfólio: como estruturei o ${title}${techSuffix} com foco em valor prático.`;
    return clampText(formatWithEmoji(emoji, text, voice), 172);
  }

  // English
  if (angle === 'devlog') {
    const emoji = accentEmoji || '🛠️';
    if (voice.tone === 'technical_formal') {
      const text =
        variant === 'short'
          ? `Engineering log: recent milestones in ${title}${techSuffix}.`
          : `Technical progress log: recent architectural updates in ${title}${techSuffix} from the repository.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }
    const verb = voice.perspective === 'first_plural' ? 'we recently shipped' : 'I recently shipped';
    const text =
      variant === 'short'
        ? `Devlog: real progress on ${title}${techSuffix}.`
        : `Build in public update: what ${verb} in ${title}${techSuffix} and key engineering takeaways.`;
    return clampText(formatWithEmoji(emoji, text, voice), 172);
  }

  if (angle === 'technical') {
    const emoji = accentEmoji || '⚙️';
    if (voice.tone === 'technical_formal') {
      const text =
        variant === 'short'
          ? `Architecture & design overview of ${title}${techSuffix}.`
          : `Technical breakdown and system structure behind ${title}${techSuffix} — directly from the repository.`;
      return clampText(formatWithEmoji(emoji, text, voice), 172);
    }
    const text =
      variant === 'short'
        ? `Under the hood of ${title}${techSuffix}.`
        : `Technical breakdown & architecture behind ${title}${techSuffix} — straight from the repo.`;
    return clampText(formatWithEmoji(emoji, text, voice), 172);
  }

  const emoji = accentEmoji || '🚀';
  if (voice.tone === 'technical_formal') {
    const text =
      variant === 'short'
        ? `Project overview: ${title}${techSuffix}.`
        : `Introducing ${title}${techSuffix}: scope, modular structure, and implementation details from the repository.`;
    return clampText(formatWithEmoji(emoji, text, voice), 172);
  }
  if (voice.perspective === 'first_plural') {
    const text =
      variant === 'short'
        ? `Check out ${title}${techSuffix} — built and documented in the open.`
        : `New release: how we structured ${title}${techSuffix} with real-world engineering.`;
    return clampText(formatWithEmoji(emoji, text, voice), 172);
  }
  const text =
    variant === 'short'
      ? `Shipped it: check out ${title}${techSuffix}!`
      : `New portfolio build: how I structured ${title}${techSuffix} with real-world engineering.`;
  return clampText(formatWithEmoji(emoji, text, voice), 172);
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
        : 'Quais critérios técnicos você destacaria ao analisar a implementação no repositório? Contribuições e feedback são bem-vindos.';
    }
    if (voice.perspective === 'first_plural') {
      return angle === 'technical'
        ? 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são bem-vindas!'
        : 'O que você achou da proposta? Confira o código e conte nos comentários o que podemos evoluir!';
    }
    return angle === 'technical'
      ? 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são muito bem-vindas!'
      : 'Curtiu a proposta? Dá uma olhada no código e me conta nos comentários o que achou!';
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
      : 'What technical aspects stand out most when reviewing the repository? Feedback and discussions are welcome.';
  }
  if (voice.perspective === 'first_plural') {
    return angle === 'technical'
      ? 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!'
      : 'Curious to see how we built it? Check out the repository and let us know your thoughts!';
  }
  return angle === 'technical'
    ? 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!'
    : 'Curious to see how it works? Check out the repository and let me know your thoughts in the comments!';
}

function buildEvidenceBullets(analysis: RepoAnalysis, locale: Locale, maxItems: number): string[] {
  if (analysis.features.length > 0) {
    return analysis.features.slice(0, maxItems).map((f) => `• ${clampText(f, 130)}`);
  }

  if (analysis.recentCommits.length > 0) {
    return analysis.recentCommits.slice(0, maxItems).map((c) => {
      const prefix = locale === 'pt' ? 'Atualização recente' : 'Recent update';
      return `• ${prefix}: ${clampText(c.message, 115)}`;
    });
  }

  if (analysis.topDirectories.length > 0) {
    const dirs = analysis.topDirectories.slice(0, 5).join(', ');
    return [
      locale === 'pt'
        ? `• Organização modular do repositório (${dirs})`
        : `• Modular repository structure (${dirs})`,
    ];
  }

  return [];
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
  const paragraphs = pickRepoParagraphsForLocale(analysis, effectiveLocale);

  const hashtags = buildHashtags(analysis, effectiveLocale);
  const hashtagLine = hashtags.join(' ');
  const valueSentence = getCoreValueSentence(analysis, effectiveLocale, voice, paragraphs);
  const stackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 5).join(' • ')
      : analysis.languages.join(' • ');

  // --- POST CURTO ---
  const shortHook = buildHook(analysis, angle, effectiveLocale, 'short', voice);
  const shortBullet = buildEvidenceBullets(analysis, effectiveLocale, 2);
  const shortCta = buildCta(effectiveLocale, angle, 'short', voice);

  const shortSections: string[] = [shortHook, valueSentence];
  if (shortBullet.length > 0) {
    shortSections.push(shortBullet.join('\n'));
  }
  if (stackLine) {
    shortSections.push(
      effectiveLocale === 'pt'
        ? formatWithEmoji('🧩', `Tecnologias: ${stackLine}`, voice)
        : formatWithEmoji('🧩', `Stack: ${stackLine}`, voice)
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

  // --- POST ELABORADO ---
  const longHook = buildHook(analysis, angle, effectiveLocale, 'elaborated', voice);
  const contextCandidate = paragraphs.find((p) => clampText(p, 220) !== valueSentence);
  const contextParagraph = contextCandidate ? clampText(contextCandidate, 260) : null;

  const longBullets = buildEvidenceBullets(analysis, effectiveLocale, 4);
  const commitsBullets =
    analysis.recentCommits.length > 0 && angle === 'devlog'
      ? analysis.recentCommits
          .slice(0, 3)
          .map(
            (c) =>
              `▸ [${c.sha || (effectiveLocale === 'pt' ? 'alteração' : 'commit')}] ${clampText(c.message, 100)}`
          )
      : [];

  const sections: string[] = [longHook];

  if (effectiveLocale === 'pt') {
    const overviewTitle = isHeadingCompatibleWithLocale(voice.overviewHeading, 'pt')
      ? formatWithEmoji('📌', `${voice.overviewHeading}:`, voice)
      : formatWithEmoji('📌', 'O que é o projeto:', voice);
    sections.push(`${overviewTitle}\n${valueSentence}${contextParagraph ? `\n\n${contextParagraph}` : ''}`);

    if (longBullets.length > 0) {
      const authorialFeatureTitle =
        angle === 'technical'
          ? voice.architectureHeading
          : voice.featureHeading;
      const defaultHeading =
        angle === 'technical'
          ? 'Destaques técnicos e implementação:'
          : 'Principais entregas no repositório:';
      const headingText = isHeadingCompatibleWithLocale(authorialFeatureTitle, 'pt')
        ? `${authorialFeatureTitle}:`
        : defaultHeading;
      const headingEmoji = angle === 'technical' ? '🏗️' : '✨';
      sections.push(`${formatWithEmoji(headingEmoji, headingText, voice)}\n${longBullets.join('\n')}`);
    }

    if (commitsBullets.length > 0) {
      sections.push(
        `${formatWithEmoji('📝', 'Últimos passos registrados no Git:', voice)}\n${commitsBullets.join('\n')}`
      );
    }

    if (stackLine) {
      sections.push(
        `${formatWithEmoji('🛠️', 'Tecnologias e ferramentas utilizadas:', voice)}\n${stackLine}${
          analysis.license ? ` (Licença ${analysis.license})` : ''
        }`
      );
    }

    const longCta = buildCta('pt', angle, 'elaborated', voice);
    const platformRepoLine = formatWithEmoji(
      '🔗',
      `Código aberto no ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}`,
      voice
    );
    const platformDemoLine = analysis.homepageUrl
      ? `\n${formatWithEmoji('🌐', `Demonstração / Página do projeto: ${analysis.homepageUrl}`, voice)}`
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);

    sections.push(`${platformRepoLine}${platformDemoLine}\n\n${ctaLine}`);
  } else {
    const overviewTitle = isHeadingCompatibleWithLocale(voice.overviewHeading, 'en')
      ? formatWithEmoji('📌', `${voice.overviewHeading}:`, voice)
      : formatWithEmoji('📌', 'Project overview:', voice);
    sections.push(`${overviewTitle}\n${valueSentence}${contextParagraph ? `\n\n${contextParagraph}` : ''}`);

    if (longBullets.length > 0) {
      const authorialFeatureTitle =
        angle === 'technical'
          ? voice.architectureHeading
          : voice.featureHeading;
      const defaultHeading =
        angle === 'technical'
          ? 'Technical highlights & implementation:'
          : 'Key deliverables in the repository:';
      const headingText = isHeadingCompatibleWithLocale(authorialFeatureTitle, 'en')
        ? `${authorialFeatureTitle}:`
        : defaultHeading;
      const headingEmoji = angle === 'technical' ? '🏗️' : '✨';
      sections.push(`${formatWithEmoji(headingEmoji, headingText, voice)}\n${longBullets.join('\n')}`);
    }

    if (commitsBullets.length > 0) {
      sections.push(
        `${formatWithEmoji('📝', 'Latest milestones in Git:', voice)}\n${commitsBullets.join('\n')}`
      );
    }

    if (stackLine) {
      sections.push(
        `${formatWithEmoji('🛠️', 'Tech Stack & Tools:', voice)}\n${stackLine}${
          analysis.license ? ` (${analysis.license} License)` : ''
        }`
      );
    }

    const longCta = buildCta('en', angle, 'elaborated', voice);
    const platformRepoLine = formatWithEmoji(
      '🔗',
      `Source code on ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}`,
      voice
    );
    const platformDemoLine = analysis.homepageUrl
      ? `\n${formatWithEmoji('🌐', `Live Demo: ${analysis.homepageUrl}`, voice)}`
      : '';
    const ctaLine = formatWithEmoji('💬', longCta, voice);

    sections.push(`${platformRepoLine}${platformDemoLine}\n\n${ctaLine}`);
  }

  sections.push(hashtagLine);

  const elaboratedPost = finalizePost('elaborated', sections.join('\n\n'), hashtags);
  const seo = evaluateSeo(analysis, shortPost, elaboratedPost);

  return {
    angle,
    locale: effectiveLocale,
    short: shortPost,
    elaborated: elaboratedPost,
    seo,
  };
}
