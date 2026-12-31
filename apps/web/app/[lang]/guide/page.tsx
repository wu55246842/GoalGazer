import { pageMetadata } from "@/lib/seo";
import type { Locale } from "@/lib/translate";
import { guide, models, battle, pageAt } from "@/lib/discovery";
import { answers } from "@/lib/answers";
import { PageSchema } from "@/components/PageSchema";
import { Questions, ReadingHeader, ReadingLinks } from "@/components/Readers";

export function generateMetadata({ params }: { params: { lang?: Locale } }) {
  return pageMetadata(guide, params.lang);
}

export default function Guide() {
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <PageSchema page={guide} questions={answers} />
      <ReadingHeader page={guide} />
      <ReadingLinks items={[models, pageAt("/play/star-route"), pageAt("/play/barrens-outpost"), battle]} />
      <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 px-5 sm:px-8">
        <Questions items={answers} />
      </div>
    </div>
  );
}
