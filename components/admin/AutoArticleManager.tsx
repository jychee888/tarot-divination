"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Sparkles,
  Clock,
  Save,
  Play,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  CalendarClock,
  Heart,
  Layers,
  Shuffle,
  ShieldCheck,
} from "lucide-react";
import {
  getAutoArticleSettingsAction,
  saveAutoArticleSettingsAction,
  runAutoArticleNowAction,
} from "@/app/actions/auto-article";

export default function AutoArticleManager() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningNow, setRunningNow] = useState(false);

  const [enabled, setEnabled] = useState(true);
  const [publishMode, setPublishMode] = useState<"publish" | "draft">("publish");
  const [theme, setTheme] = useState<"love" | "fill-empty" | "balanced">("love");

  const [lastRunAt, setLastRunAt] = useState<string | null>(null);
  const [lastPostTitle, setLastPostTitle] = useState<string | null>(null);
  const [lastPostSlug, setLastPostSlug] = useState<string | null>(null);
  const [lastStatus, setLastStatus] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  async function loadSettings() {
    setLoading(true);
    try {
      const res = await getAutoArticleSettingsAction();
      if (res.success && res.data) {
        setEnabled(res.data.enabled);
        setPublishMode(res.data.publishMode);
        setTheme(res.data.theme);
        setLastRunAt(res.data.lastRunAt);
        setLastPostTitle(res.data.lastPostTitle);
        setLastPostSlug(res.data.lastPostSlug);
        setLastStatus(res.data.lastStatus);
        setLastError(res.data.lastError);
      } else if (!res.success) {
        toast.error(res.error || "讀取自動發文設定失敗");
      }
    } catch {
      toast.error("連線伺服器失敗");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await saveAutoArticleSettingsAction({
        enabled,
        publishMode,
        theme,
      });
      if (res.success) {
        toast.success("自動發文排程設定已儲存！");
      } else {
        toast.error(res.error || "儲存失敗");
      }
    } catch {
      toast.error("儲存時發生錯誤");
    } finally {
      setSaving(false);
    }
  };

  const handleRunNow = async () => {
    setRunningNow(true);
    toast.info("正在呼叫 AI 企劃並撰寫全新文章，約需 15～30 秒...");
    try {
      const res = await runAutoArticleNowAction();
      if (res.success && res.post) {
        toast.success(
          `已成功${res.post.published ? "發布" : "建立草稿"}：${res.post.title}`
        );
        await loadSettings();
        router.refresh();
      } else {
        toast.error(res.error || "自動生成文章失敗");
        await loadSettings();
      }
    } catch {
      toast.error("執行過程中發生錯誤");
    } finally {
      setRunningNow(false);
    }
  };

  if (loading) {
    return (
      <div className="h-64 flex items-center justify-center bg-slate-900/40 border border-slate-800 rounded-2xl">
        <Loader2 className="w-7 h-7 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 頂部狀態與主開關卡片 */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                <CalendarClock className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-100">
                  每週雲端自動 AI 發文排程
                </h2>
                <p className="text-xs text-slate-400">
                  由 Vercel 雲端定時觸發（每週三 早上 09:00 台北時間），免開電腦全自動運作
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setEnabled(!enabled)}
              className={`relative inline-flex h-7 w-13 items-center rounded-full transition-colors cursor-pointer px-1 ${
                enabled ? "bg-emerald-500" : "bg-slate-700"
              }`}
              aria-pressed={enabled}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  enabled ? "translate-x-6" : "translate-x-0"
                }`}
              />
            </button>
            <span
              className={`text-sm font-bold ${
                enabled ? "text-emerald-400" : "text-slate-500"
              }`}
            >
              {enabled ? "排程啟用中" : "排程已暫停"}
            </span>
          </div>
        </div>

        {/* 設定區塊 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6">
          {/* 發布模式 */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
              文章生成後的發布方式
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setPublishMode("publish")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  publishMode === "publish"
                    ? "bg-blue-500/10 border-blue-500 text-slate-100"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  直接公開發布
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  生成後立即上架至前台知識庫
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPublishMode("draft")}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                  publishMode === "draft"
                    ? "bg-blue-500/10 border-blue-500 text-slate-100"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-sm font-bold flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-orange-400" />
                  先存成草稿
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  保留在草稿箱，待人工確認後上架
                </p>
              </button>
            </div>
          </div>

          {/* 主題方向策略 */}
          <div className="space-y-3">
            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block">
              每週自動企劃主題方向
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setTheme("love")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  theme === "love"
                    ? "bg-blue-500/10 border-blue-500 text-slate-100"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Heart className="w-3.5 h-3.5 text-rose-400" />
                  愛情塔羅為主
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  高共鳴兩性與感情解答
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTheme("fill-empty")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  theme === "fill-empty"
                    ? "bg-blue-500/10 border-blue-500 text-slate-100"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  補齊空分類
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  優先寫文章最少的牌組
                </p>
              </button>

              <button
                type="button"
                onClick={() => setTheme("balanced")}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  theme === "balanced"
                    ? "bg-blue-500/10 border-blue-500 text-slate-100"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                <div className="text-xs font-bold flex items-center gap-1.5">
                  <Shuffle className="w-3.5 h-3.5 text-purple-400" />
                  全站均衡輪流
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  10 大分類隨機輪流產出
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* 操作按鈕列 */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 mt-6 border-t border-slate-800">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500/80" />
            <span>
              內建防重複題目檢查 ＋ 封面圖 HTTP 200 自動驗證 ＋ 自動補齊 5 個標籤
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || runningNow}
              className="flex items-center gap-2 px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-100 rounded-xl text-sm font-bold transition-all disabled:opacity-50 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              儲存設定
            </button>

            <button
              type="button"
              onClick={handleRunNow}
              disabled={runningNow || saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-bold transition-all shadow-lg shadow-blue-600/20 disabled:opacity-50 cursor-pointer"
            >
              {runningNow ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {runningNow ? "AI 撰寫發布中..." : "立即自動生成一篇"}
            </button>
          </div>
        </div>
      </div>

      {/* 上次執行紀錄與雲端排程資訊 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Play className="w-3.5 h-3.5 text-blue-400" />
            最近一次自動執行紀錄
          </h3>

          {lastRunAt ? (
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 text-xs">執行時間</span>
                <span className="text-slate-300 font-mono text-xs">
                  {new Date(lastRunAt).toLocaleString("zh-TW")}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 text-xs">執行結果</span>
                {lastStatus === "success" ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    成功產出
                  </span>
                ) : lastStatus === "skipped" ? (
                  <span className="text-xs font-bold text-slate-400">
                    已略過（排程關閉）
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    發生錯誤
                  </span>
                )}
              </div>

              {lastPostTitle && (
                <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                  <p className="text-xs text-slate-500">最新產出文章：</p>
                  <p className="text-sm font-semibold text-slate-200">
                    {lastPostTitle}
                  </p>
                  {lastPostSlug && (
                    <Link
                      href={`/articles/${lastPostSlug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 text-xs text-blue-400 hover:underline font-bold"
                    >
                      前往前台檢視文章
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              {lastError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                  {lastError}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 italic py-4">
              尚無自動排程執行紀錄。您可以點擊上方「立即自動生成一篇」測試，或等待每週三 09:00 雲端自動執行。
            </p>
          )}
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5 space-y-3">
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-emerald-400" />
            Vercel 雲端排程清單（已寫入 vercel.json）
          </h3>
          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-200">每週自動 AI 撰文</p>
                <p className="text-slate-500 font-mono text-[11px]">
                  /api/cron/weekly-article
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 font-bold whitespace-nowrap">
                每週三 09:00
              </span>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <p className="font-bold text-slate-200">每日資料庫保活監控</p>
                <p className="text-slate-500 font-mono text-[11px]">
                  /api/keep-alive
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-bold whitespace-nowrap">
                每天 10:00
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
