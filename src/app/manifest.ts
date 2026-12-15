import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'RepoPost',
    short_name: 'RepoPost',
    description:
      'Transforme repositórios públicos do GitHub e GitLab em publicações otimizadas para SEO no LinkedIn, sem chaves de API.',
    start_url: '/',
    display: 'standalone',
    lang: 'pt-BR',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
