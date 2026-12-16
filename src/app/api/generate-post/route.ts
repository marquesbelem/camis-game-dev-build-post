import { NextResponse } from 'next/server';
import { extractPublicRepository, parseRepoUrl, RepoExtractionError } from '@/lib/repo-extractor';
import { MAX_REPO_URL_LENGTH } from '@/lib/repo-extractor/url-parser';
import { buildPostsFromAnalysis } from '@/lib/post-generator/generator';
import {
  getInsufficientContentTips,
  hasSufficientContentForPosts,
} from '@/lib/post-generator/seo-scorer';
import type { Locale, PostAngle } from '@/types/repo';

export async function POST(request: Request) {
  let body: { url?: unknown; locale?: unknown; angle?: unknown; respectRepoLocale?: unknown };
  try {
    body = (await request.json()) as {
      url?: unknown;
      locale?: unknown;
      angle?: unknown;
      respectRepoLocale?: unknown;
    };
  } catch {
    return NextResponse.json({ errorCode: 'INVALID_JSON' }, { status: 400 });
  }

  const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
  if (!rawUrl) {
    return NextResponse.json({ errorCode: 'EMPTY_URL' }, { status: 400 });
  }
  if (rawUrl.length > MAX_REPO_URL_LENGTH) {
    return NextResponse.json({ errorCode: 'SUSPICIOUS_INPUT' }, { status: 400 });
  }

  // Validação estrita do link (anti-injeção de comando/código e anti-link direto para scripts)
  // antes de qualquer requisição de rede.
  const parsedUrl = parseRepoUrl(rawUrl);
  if (!parsedUrl.ok) {
    return NextResponse.json({ errorCode: parsedUrl.errorCode }, { status: 400 });
  }

  const locale: Locale = body.locale === 'en' ? 'en' : 'pt';
  const angle: PostAngle =
    body.angle === 'devlog' || body.angle === 'technical' ? body.angle : 'showcase';
  const respectRepoLocale = body.respectRepoLocale !== false;

  try {
    const analysis = await extractPublicRepository(parsedUrl.canonicalUrl);
    if (!hasSufficientContentForPosts(analysis)) {
      return NextResponse.json(
        {
          analysis,
          initialPosts: null,
          insufficientContent: true,
          tips: getInsufficientContentTips(analysis),
        },
        { status: 200 }
      );
    }

    const initialPosts = buildPostsFromAnalysis(analysis, locale, angle, { respectRepoLocale });
    return NextResponse.json(
      { analysis, initialPosts, insufficientContent: false },
      { status: 200 }
    );
  } catch (err) {
    if (err instanceof RepoExtractionError) {
      const status =
        err.code === 'INVALID_URL'
          ? 400
          : err.code === 'REPO_NOT_FOUND_OR_PRIVATE'
            ? 404
            : 502;
      return NextResponse.json({ errorCode: err.code, message: err.message }, { status });
    }

    return NextResponse.json(
      { errorCode: 'UNEXPECTED_ERROR', message: 'Unexpected extraction failure.' },
      { status: 500 }
    );
  }
}
