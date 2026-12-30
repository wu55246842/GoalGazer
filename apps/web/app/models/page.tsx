import { guide, home, models, battle, pageMetadata, providers } from "@/lib/discovery";
import { protocols, type Protocol } from "@/lib/platforms";
import { modelAnswers, modelCountText } from "@/lib/answers";
import { PageSchema } from "@/components/PageSchema";
import { Questions, ReadingHeader, ReadingLinks } from "@/components/Readers";
import { HomeSettings } from "@/components/HomeSettings";

export const metadata = pageMetadata(models);

export default function Models() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <PageSchema page={models} questions={modelAnswers} />
      <ReadingHeader page={models} />
      <div className="-mt-6 mb-9">
        <HomeSettings />
      </div>
      <h2 className="text-xl font-bold">预设平台与默认模型</h2>
      <p className="my-3 leading-7 text-slate-300">{modelCountText}</p>
      <div className="mb-4 overflow-hidden rounded-xl border border-slate-800">
        <table className="w-full table-fixed text-left text-xs sm:text-sm">
          <thead className="bg-slate-800 text-sky-200">
            <tr>
              {["平台或区域", "模型 ID", "接口协议"].map((name) => (
                <th key={name} scope="col" className="p-3">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 bg-slate-900/60">
            {providers.map(([id, p]) => (
              <tr key={id}>
                <th scope="row" className="break-words p-2 font-medium sm:p-3">
                  {p.name}
                </th>
                <td className="break-all p-2 font-mono text-sky-200 sm:p-3">{p.model}</td>
                <td className="break-words p-2 text-slate-300 sm:p-3">{protocols[p.protocol as Protocol]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs leading-6 text-slate-400">
        来源为本站的{" "}
        <a
          className="text-sky-300"
          href="https://github.com/wu55246842/GoalGazer/blob/main/apps/web/lib/providers.json"
        >
          平台配置
        </a>{" "}
        与{" "}
        <a className="text-sky-300" href="https://models.dev/">
          Models.dev
        </a>
        。支持手动输入其他模型 ID。
      </p>
      <Questions items={modelAnswers} />
      <ReadingLinks items={[home, guide, battle]} />
    </div>
  );
}
