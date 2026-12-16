import type { RepoAnalysis } from '@/types/repo';
import { sanitizeRepoAnalysis } from '@/lib/security/sanitize-analysis';
import { extractGitHubRepository, RepoExtractionError } from './github-provider';
import { extractGitLabRepository } from './gitlab-provider';
import { parseRepoUrl } from './url-parser';

export { parseRepoUrl } from './url-parser';
export { parseReadmeContent } from './readme-parser';
export { detectStackAndEngine } from './stack-detector';
export { RepoExtractionError } from './github-provider';

export async function extractPublicRepository(rawUrl: string): Promise<RepoAnalysis> {
  const parsed = parseRepoUrl(rawUrl);
  if (!parsed.ok) {
    throw new RepoExtractionError('INVALID_URL', `Invalid repository URL: ${parsed.errorCode}`);
  }

  const analysis =
    parsed.platform === 'github'
      ? await extractGitHubRepository(parsed)
      : await extractGitLabRepository(parsed);

  // Barreira final: nenhum comando, código ou prompt injection sai da camada de extração.
  return sanitizeRepoAnalysis(analysis);
}
