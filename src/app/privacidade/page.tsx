import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Política de Privacidade | RepoPost',
  description:
    'Como o RepoPost trata dados, cookies e analytics, em conformidade com a LGPD.',
  alternates: { canonical: '/privacidade' },
};

export default function PrivacidadePage() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 leading-relaxed">
      <h1 className="mb-2 text-3xl font-extrabold">Política de Privacidade</h1>
      <p className="mb-8 text-sm opacity-70">Última atualização: 15 de dezembro de 2026</p>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">1. O que é o RepoPost</h2>
        <p>
          O RepoPost gera publicações para o LinkedIn a partir de repositórios públicos do GitHub e do GitLab,
          sem chaves de API e sem modelos de IA externos. Não há cadastro, login nem contas de usuário.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">2. Dados que processamos</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>URL do repositório informado:</strong> usada apenas para consultar dados públicos (README,
            manifestos, linguagens e arquivos) e montar a publicação. Não armazenamos essas informações em banco de
            dados.
          </li>
          <li>
            <strong>Imagens do README:</strong> são carregadas por um proxy do servidor apenas para exibição,
            cópia ou download no seu navegador.
          </li>
        </ul>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">3. Armazenamento local (no seu navegador)</h2>
        <p>
          Preferências (tema, idioma, efeitos sonoros), progresso de gamificação (XP, tiers e conquistas),
          repositórios recentes e sua escolha de consentimento ficam salvos no <code>localStorage</code> do seu
          navegador. Esses dados não são enviados aos nossos servidores e você pode apagá-los a qualquer momento
          limpando os dados do site.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">4. Analytics e cookies</h2>
        <ul className="list-disc space-y-1 pl-6">
          <li>
            <strong>Vercel Analytics e Speed Insights:</strong> métricas agregadas de acesso e desempenho, sem
            cookies de rastreamento.
          </li>
          <li>
            <strong>Google Analytics 4 (quando ativado):</strong> só é carregado com cookies de analytics após o
            seu consentimento. Por padrão, o armazenamento de analytics e de publicidade fica negado (Consent Mode
            v2). Você escolhe entre <em>Aceitar</em> e <em>Apenas essenciais</em> no banner.
          </li>
        </ul>
        <p className="mt-2">
          Para alterar sua escolha, limpe os dados do site no navegador e o banner será exibido novamente.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">5. Seus direitos (LGPD)</h2>
        <p>
          Nos termos da Lei nº 13.709/2018 (LGPD), você pode solicitar confirmação de tratamento, acesso,
          correção, eliminação de dados e a revogação do consentimento. Como não mantemos contas nem cadastro, a
          revogação do consentimento é feita diretamente no seu navegador, conforme o item 4.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">6. Serviços de terceiros</h2>
        <p>
          O site é hospedado na Vercel e consulta as APIs públicas do GitHub e do GitLab. Cada serviço possui sua
          própria política de privacidade.
        </p>
      </section>

      <section className="mb-6">
        <h2 className="mb-2 text-xl font-bold">7. Alterações</h2>
        <p>Esta política pode ser atualizada. A data da última revisão fica no topo da página.</p>
      </section>

      <Link href="/" className="font-bold underline">
        ← Voltar ao RepoPost
      </Link>
    </main>
  );
}
