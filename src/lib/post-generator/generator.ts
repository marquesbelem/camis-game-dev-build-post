import type {
  GeneratedPost,
  GeneratedPostPair,
  Locale,
  PostAngle,
  ProjectCategory,
  RepoAnalysis,
} from '@/types/repo';
import { evaluateSeo } from './seo-scorer';
import { pickBestRepoSummary } from './text-locale';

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

function getCoreValueSentence(analysis: RepoAnalysis, locale: Locale): string {
  const bestSummary = pickBestRepoSummary(analysis, locale);
  if (bestSummary) {
    return clampText(bestSummary, 220);
  }
  const stackLabel =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 3).join(', ')
      : analysis.languages[0] ?? 'código aberto';

  if (locale === 'pt') {
    return analysis.gameEngine
      ? `Projeto prático desenvolvido com ${analysis.gameEngine} e ${stackLabel}, estruturado para portfólio real.`
      : `Projeto de software construído com ${stackLabel}, focado em entrega prática e arquitetura limpa.`;
  }

  return analysis.gameEngine
    ? `Hands-on project built with ${analysis.gameEngine} and ${stackLabel}, structured for a real-world portfolio.`
    : `Software project built with ${stackLabel}, focused on practical delivery and clean architecture.`;
}

function buildHook(
  analysis: RepoAnalysis,
  angle: PostAngle,
  locale: Locale,
  variant: 'short' | 'elaborated'
): string {
  const title = analysis.cleanTitle || analysis.name;
  const mainTech = analysis.gameEngine || analysis.techStack[0] || analysis.languages[0] || '';
  const techSuffix = mainTech ? ` (${mainTech})` : '';

  if (locale === 'pt') {
    if (angle === 'devlog') {
      return variant === 'short'
        ? clampText(`🛠️ Diário de desenvolvimento: avanços reais no projeto ${title}${techSuffix}.`, 165)
        : clampText(`🛠️ Diário de construção: o que evoluí recentemente em ${title}${techSuffix} e o que aprendi no código.`, 172);
    }
    if (angle === 'technical') {
      return variant === 'short'
        ? clampText(`⚙️ Por dentro da arquitetura de ${title}${techSuffix}.`, 165)
        : clampText(`⚙️ Decisões técnicas e estrutura por trás de ${title}${techSuffix} — direto do repositório.`, 172);
    }
    return variant === 'short'
      ? clampText(`🚀 Tirei do papel: conheça o ${title}${techSuffix}!`, 165)
      : clampText(`🚀 Novo projeto no portfólio: como estruturei o ${title}${techSuffix} com foco em valor prático.`, 172);
  }

  if (angle === 'devlog') {
    return variant === 'short'
      ? clampText(`🛠️ Devlog: real progress on ${title}${techSuffix}.`, 165)
      : clampText(`🛠️ Build in public update: what I recently shipped in ${title}${techSuffix} and key engineering takeaways.`, 172);
  }
  if (angle === 'technical') {
    return variant === 'short'
      ? clampText(`⚙️ Under the hood of ${title}${techSuffix}.`, 165)
      : clampText(`⚙️ Technical breakdown & architecture behind ${title}${techSuffix} — straight from the repo.`, 172);
  }
  return variant === 'short'
    ? clampText(`🚀 Shipped it: check out ${title}${techSuffix}!`, 165)
    : clampText(`🚀 New portfolio build: how I structured ${title}${techSuffix} with real-world engineering.`, 172);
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
  analysis: RepoAnalysis,
  locale: Locale,
  angle: PostAngle
): GeneratedPostPair {
  const hashtags = buildHashtags(analysis, locale);
  const hashtagLine = hashtags.join(' ');
  const valueSentence = getCoreValueSentence(analysis, locale);
  const stackLine =
    analysis.techStack.length > 0
      ? analysis.techStack.slice(0, 5).join(' • ')
      : analysis.languages.join(' • ');

  // --- POST CURTO ---
  const shortHook = buildHook(analysis, angle, locale, 'short');
  const shortBullet = buildEvidenceBullets(analysis, locale, 2);
  const shortCta =
    locale === 'pt'
      ? 'O que você mudaria ou adicionaria nessa abordagem?'
      : 'What would you improve or add to this approach?';

  const shortSections: string[] = [shortHook, valueSentence];
  if (shortBullet.length > 0) {
    shortSections.push(shortBullet.join('\n'));
  }
  if (stackLine) {
    shortSections.push(
      locale === 'pt' ? `🧩 Tecnologias: ${stackLine}` : `🧩 Stack: ${stackLine}`
    );
  }
  shortSections.push(
    locale === 'pt'
      ? `🔗 Repositório: ${analysis.url}${analysis.homepageUrl ? `\n🌐 Demonstração: ${analysis.homepageUrl}` : ''}\n\n${shortCta}`
      : `🔗 Repository: ${analysis.url}${analysis.homepageUrl ? `\n🌐 Live Demo: ${analysis.homepageUrl}` : ''}\n\n${shortCta}`
  );
  shortSections.push(hashtagLine);

  const shortPost = finalizePost('short', shortSections.join('\n\n'), hashtags);

  // --- POST ELABORADO ---
  const longHook = buildHook(analysis, angle, locale, 'elaborated');
  const contextParagraph =
    analysis.summaryParagraphs.length > 1
      ? clampText(analysis.summaryParagraphs[1], 260)
      : analysis.summaryParagraphs[0] && analysis.summaryParagraphs[0] !== valueSentence
        ? clampText(analysis.summaryParagraphs[0], 260)
        : null;

  const longBullets = buildEvidenceBullets(analysis, locale, 4);
  const commitsBullets =
    analysis.recentCommits.length > 0 && angle === 'devlog'
      ? analysis.recentCommits
          .slice(0, 3)
          .map((c) => `▸ [${c.sha || (locale === 'pt' ? 'alteração' : 'commit')}] ${clampText(c.message, 100)}`)
      : [];

  const sections: string[] = [longHook];

  if (locale === 'pt') {
    sections.push(`📌 O que é o projeto:\n${valueSentence}${contextParagraph ? `\n\n${contextParagraph}` : ''}`);

    if (longBullets.length > 0) {
      const heading =
        angle === 'technical'
          ? '🏗️ Destaques técnicos e implementação:'
          : '✨ Principais entregas no repositório:';
      sections.push(`${heading}\n${longBullets.join('\n')}`);
    }

    if (commitsBullets.length > 0) {
      sections.push(`📝 Últimos passos registrados no Git:\n${commitsBullets.join('\n')}`);
    }

    if (stackLine) {
      sections.push(
        `🛠️ Tecnologias e ferramentas utilizadas:\n${stackLine}${
          analysis.license ? ` (Licença ${analysis.license})` : ''
        }`
      );
    }

    const longCta =
      angle === 'technical'
        ? 'Se você já trabalhou com essas tecnologias, como estruturaria o próximo passo? Sugestões e revisões no código são muito bem-vindas!'
        : 'Curtiu a proposta? Dá uma olhada no código e me conta nos comentários o que achou!';

    sections.push(
      `🔗 Código aberto no ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}${
        analysis.homepageUrl ? `\n🌐 Demonstração / Página do projeto: ${analysis.homepageUrl}` : ''
      }\n\n💬 ${longCta}`
    );
  } else {
    sections.push(`📌 Project overview:\n${valueSentence}${contextParagraph ? `\n\n${contextParagraph}` : ''}`);

    if (longBullets.length > 0) {
      const heading =
        angle === 'technical'
          ? '🏗️ Technical highlights & implementation:'
          : '✨ Key deliverables in the repository:';
      sections.push(`${heading}\n${longBullets.join('\n')}`);
    }

    if (commitsBullets.length > 0) {
      sections.push(`📝 Latest milestones in Git:\n${commitsBullets.join('\n')}`);
    }

    if (stackLine) {
      sections.push(
        `🛠️ Tech Stack & Tools:\n${stackLine}${
          analysis.license ? ` (${analysis.license} License)` : ''
        }`
      );
    }

    const longCta =
      angle === 'technical'
        ? 'If you have built with this stack before, how would you evolve this architecture? Code feedback is always welcome!'
        : 'Curious to see how it works? Check out the repository and let me know your thoughts in the comments!';

    sections.push(
      `🔗 Source code on ${analysis.platform === 'github' ? 'GitHub' : 'GitLab'}: ${analysis.url}${
        analysis.homepageUrl ? `\n🌐 Live Demo: ${analysis.homepageUrl}` : ''
      }\n\n💬 ${longCta}`
    );
  }

  sections.push(hashtagLine);

  const elaboratedPost = finalizePost('elaborated', sections.join('\n\n'), hashtags);
  const seo = evaluateSeo(analysis, shortPost, elaboratedPost);

  return {
    angle,
    locale,
    short: shortPost,
    elaborated: elaboratedPost,
    seo,
  };
}
