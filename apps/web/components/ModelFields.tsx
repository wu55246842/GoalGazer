"use client";

import { useTranslation } from "@/components/Language";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Eye, EyeOff, RefreshCw, Search } from "lucide-react";
import {
  protocols,
  type Protocol,
  endpoint,
  listModels,
  newAccount,
  presets,
  type Account,
  type Model,
  type Provider,
} from "@/lib/platforms";

const input =
  "block w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none";
const label = "block text-xs text-slate-300 mb-1.5";
let catalog: Promise<Record<string, Model[]>> | undefined;

function loadCatalog() {
  return (catalog ??= fetch("/arcade/models.json")
    .then((res) => res.json())
    .then((data) => data.catalog)
    .catch(() => {
      catalog = undefined;
      return {};
    }));
}

type Props = {
  onPick?: (model: string) => void;
  onSearching?: (pending: boolean) => void;
  onCommitModel?: () => void;
  account: Account;
  onChange: (patch: Partial<Account>) => void;
  side?: string;
  proxy?: boolean;
};
export function ModelFields({
  account,
  onChange,
  onPick,
  onSearching,
  onCommitModel,
  side = "",
  proxy = false,
}: Props) {
  const t = useTranslation();
  const id = useId();
  const { provider, apiKey, model, baseURL } = account;
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState<string | null>(null);
  const [offline, setOffline] = useState<Model[]>([]);
  const [live, setLive] = useState<Model[]>([]);
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const pending = useRef<AbortController>();
  useEffect(() => {
    let active = true;
    setOffline([]);
    setSearch(null);
    setVisible(false);
    loadCatalog().then((c) => {
      if (active) setOffline(c[provider] ?? []);
    });
    return () => {
      active = false;
    };
  }, [provider]);
  useEffect(() => {
    setNotice("");
    setLive([]);
    setLoading(false);
    return () => {
      pending.current?.abort();
      pending.current = undefined;
    };
  }, [provider, account.customProtocol, baseURL, apiKey, proxy]);

  async function refresh() {
    const controller = new AbortController();
    pending.current?.abort();
    pending.current = controller;
    setLoading(true);
    setNotice("");
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const models = await listModels(account, proxy, controller.signal);
      if (controller.signal.aborted) return;
      setLive(models);
      setSearch("");
      setNotice("已从平台读取 " + models.length + " 个模型");
    } catch (e) {
      if (pending.current === controller)
        setNotice(
          e instanceof Error && !controller.signal.aborted && !(e instanceof TypeError)
            ? e.message
            : "未能读取平台列表，可从目录选择或手动输入",
        );
    } finally {
      clearTimeout(timer);
      if (pending.current === controller) setLoading(false);
    }
  }
  const selected = presets[provider];
  const models = live.length ? live : offline;
  const query = search?.trim().toLowerCase() || "";
  const filtered = models.filter((m) => (m.name + " " + m.id).toLowerCase().includes(query));
  useEffect(() => {
    onSearching?.(!!query);
  }, [query, onSearching]);
  useEffect(() => {
    setSearch(null);
  }, [model]);
  function pick(id: string) {
    if (onPick) onPick(id);
    else onChange({ model: id });
    setSearch(null);
  }
  let destination = "";
  try {
    destination = new URL(endpoint(account)).host;
  } catch {}
  return (
    <div className="min-w-0 space-y-3">
      <div>
        <label className={label} htmlFor={id + "-platform"}>
          {t(side)} {t("模型平台")}
        </label>
        <select
          id={id + "-platform"}
          className={input}
          value={provider}
          onChange={(e) => onChange(newAccount(e.target.value as Provider))}
        >
          {Object.entries(presets).map(([key, p]) => (
            <option key={key} value={key}>
              {t(p.name)}
            </option>
          ))}
        </select>
      </div>
      {provider === "custom" && (
        <>
          <div>
            <label className={label} htmlFor={id + "-protocol"}>
              {t(side)} {t("接口协议")}
            </label>
            <select
              id={id + "-protocol"}
              value={account.customProtocol}
              className={input}
              onChange={(e) => {
                onChange({ ...newAccount("custom"), customProtocol: e.target.value as Protocol });
                setSearch(null);
                setVisible(false);
              }}
            >
              {Object.entries(protocols).map(([key, name]) => (
                <option key={key} value={key}>
                  {t(name)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor={id + "-url"}>
              {t(side)} {t("接口地址 · Base URL")}
            </label>
            <input
              id={id + "-url"}
              type="url"
              className={input}
              placeholder="https://example.com/v1"
              autoComplete="off"
              spellCheck={false}
              value={baseURL}
              onChange={(e) => {
                setVisible(false);
                setSearch(null);
                onChange({ baseURL: e.target.value, apiKey: "", model: "" });
              }}
            />
            <p className="mt-1 text-xs leading-5 text-amber-300">
              {t("请填写可信的接口根地址，需允许浏览器跨域访问。本机可用 http://localhost:11434/v1。")}
            </p>
          </div>
        </>
      )}
      <div>
        <div className="flex items-center justify-between gap-1 mb-1.5">
          <label className="text-xs text-slate-300" htmlFor={id + "-model"}>
            {t(side)} {t("模型 ID")}
          </label>
          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-1 text-xs text-sky-300 hover:text-white disabled:opacity-60"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
            {t(loading ? "读取中" : "从平台获取模型")}
          </button>
        </div>
        <div className="relative">
          <input
            id={id + "-model"}
            autoComplete="off"
            spellCheck={false}
            className={input + " pr-12 font-mono"}
            value={model}
            onBlur={(event) => {
              if (!event.relatedTarget?.closest("[data-profile-action]")) onCommitModel?.();
            }}
            placeholder={t("输入模型 ID 或从列表选择")}
            onChange={(e) => {
              onChange({ model: e.target.value });
              setSearch(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") setSearch(null);
              if (e.key === "ArrowDown") setSearch("");
            }}
          />
          <button
            type="button"
            aria-expanded={search !== null}
            onClick={() => setSearch(search === null ? "" : null)}
            aria-label={t(side + "选择模型")}
            className="absolute inset-y-0 right-0 flex items-center justify-center gap-1 rounded-r-lg bg-slate-800 px-2 text-xs text-sky-200"
          >
            {models.length || ""}
            <ChevronDown size={15} />
          </button>
        </div>
        {search !== null && (
          <div className="mt-1 overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
            <div className="flex items-center gap-2 border-b border-slate-700 px-2 text-slate-400">
              <Search size={15} />
              <input
                aria-label={t(side + "搜索模型")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setSearch(null);
                  if (e.key === "Enter" && query && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    const match =
                      filtered.find((m) => m.id.toLowerCase() === query) ??
                      (filtered.length === 1 ? filtered[0] : undefined);
                    if (match) pick(match.id);
                  }
                }}
                placeholder={t("搜索后点击型号或按 Enter 确认")}
                className="min-w-0 flex-1 bg-transparent py-2 text-xs text-white outline-none"
              />
              <button type="button" onClick={() => setSearch(null)} className="text-xs text-sky-300">
                {t("收起")}
              </button>
            </div>
            <div className="max-h-44 overflow-y-auto">
              {filtered.map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => pick(m.id)}
                  className="flex w-full items-center gap-2 border-b border-slate-800 px-3 py-2 text-left text-xs hover:bg-slate-800"
                >
                  <span className="min-w-0 flex-1 break-all text-slate-200">
                    {m.name}
                    {m.name !== m.id && <span className="mt-1 block font-mono text-slate-400">{m.id}</span>}
                  </span>
                  {m.vision && <span className="text-cyan-300">{t("视觉")}</span>}
                  {m.free && <span className="text-emerald-300">{t("免费")}</span>}
                  {m.id === model && <Check size={14} className="text-emerald-400" />}
                </button>
              ))}
              {!filtered.length && (
                <p className="p-3 text-xs text-slate-400">{t("没有匹配项，可直接使用输入的模型 ID。")}</p>
              )}
            </div>
          </div>
        )}
        {notice && <p className="mt-1 text-xs text-sky-300">{t(notice)}</p>}
      </div>
      <div>
        <label className={label} htmlFor={id + "-key"}>
          {side && t(side) + " "}{t(selected.name)} API Key
        </label>
        <div className="relative">
          <input
            id={id + "-key"}
            type={visible ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            className={input + " pr-10 font-mono"}
            placeholder={t("填写该平台的密钥")}
            value={apiKey}
            onChange={(e) => onChange({ apiKey: e.target.value })}
          />
          <button
            type="button"
            aria-label={t(visible ? "隐藏密钥" : "显示密钥")}
            onClick={() => setVisible(!visible)}
            className="absolute inset-y-0 right-0 px-3 text-slate-400 hover:text-white"
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
        <p className="mt-1 break-all text-[11px] text-slate-400">
          {t(destination ? (proxy ? "经本站转发到 " : "直连 ") + destination : "请先检查接口地址")}
        </p>
      </div>
    </div>
  );
}
