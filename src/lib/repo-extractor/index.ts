import type { RepoAnalysis } from '@/types/repo';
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

  if (parsed.platform === 'github') {
    return extractGitHubRepository(parsed);
  }

  return extractGitLabRepository(parsed);
}
