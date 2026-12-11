import { prisma } from "@/lib/prisma"

export interface AutoArticleSettings {
  enabled: boolean
  publishMode: "publish" | "draft"
  theme: "love" | "fill-empty" | "balanced"
  lastRunAt: string | null
  lastPostTitle: string | null
  lastPostSlug: string | null
  lastStatus: string | null
  lastError: string | null
}

// 經過 HTTP 200 驗證、符合塔羅與情感神祕氛圍的精選封面圖庫
const VERIFIED_COVER_IMAGES = [
  "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1529333166437-7750a6dd5a70?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1518173946687-a4c8892bbd9f?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1534068590799-09895a701e3e?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1541963463532-d68292c34b19?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1579407364450-481fe19dbfaa?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1620712943543-bcc4688e7485?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1669604728627-dda1f689be72?auto=format&fit=crop&q=80&w=1200",
  "https://images.unsplash.com/photo-1612323272388-34fe470bedad?auto=format&fit=crop&q=80&w=1200",
]

const LOVE_CATEGORY_SLUGS = [
  "suit-of-cups",
  "reading-secrets",
  "case-studies",
  "tarot-spreads",
]

export async function readAutoArticleSettings(): Promise<AutoArticleSettings> {
  const keys = [
    "auto_article_enabled",
    "auto_article_publish_mode",
    "auto_article_theme",
    "auto_article_last_run_at",
    "auto_article_last_post_title",
    "auto_article_last_post_slug",
    "auto_article_last_status",
    "auto_article_last_error",
  ]

  const rows = await prisma.systemSetting.findMany({
    where: { key: { in: keys } },
  })

  const map: Record<string, string> = {}
  for (const row of rows) {
    map[row.key] = row.value
  }

  return {
    enabled: map.auto_article_enabled !== "false", // 預設開啟
    publishMode: map.auto_article_publish_mode === "draft" ? "draft" : "publish",
    theme:
      map.auto_article_theme === "fill-empty" || map.auto_article_theme === "balanced"
        ? map.auto_article_theme
        : "love",
    lastRunAt: map.auto_article_last_run_at || null,
    lastPostTitle: map.auto_article_last_post_title || null,
    lastPostSlug: map.auto_article_last_post_slug || null,
    lastStatus: map.auto_article_last_status || null,
    lastError: map.auto_article_last_error || null,
  }
}

async function upsertSetting(key: string, value: string, description?: string) {
  await prisma.systemSetting.upsert({
    where: { key },
    update: { value },
    create: { key, value, description: description || key },
  })
}

export async function writeAutoArticleSettings(input: {
  enabled: boolean
  publishMode: "publish" | "draft"
  theme: "love" | "fill-empty" | "balanced"
}) {
  await Promise.all([
    upsertSetting("auto_article_enabled", input.enabled ? "true" : "false", "是否啟用每週自動發文排程"),
    upsertSetting("auto_article_publish_mode", input.publishMode, "自動發文模式 (publish/draft)"),
    upsertSetting("auto_article_theme", input.theme, "自動發文主題策略 (love/fill-empty/balanced)"),
  ])
}

function normalizeSlug(input: string) {
  return String(input || "")
    .trim()
    .toLowerCase()
    .replace(/ /g, "-")
    .replace(/[^\w-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

function stripCodeFences(s: string) {
  let cleaned = String(s || "")
    .replace(/^\s*```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim()

  if (!cleaned.startsWith("{")) {
    const start = cleaned.indexOf("{")
    const end = cleaned.lastIndexOf("}")
    if (start !== -1 && end !== -1 && end > start) {
      cleaned = cleaned.substring(start, end + 1)
    }
  }
  return cleaned
}

function stripScriptTags(html: string) {
  return String(html || "").replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
}

async function pickVerifiedCoverImage(usedCovers: Set<string>): Promise<string> {
  // 優先挑選尚未被近期文章使用過的圖片
  const candidates = [
    ...VERIFIED_COVER_IMAGES.filter((u) => !usedCovers.has(u)),
    ...VERIFIED_COVER_IMAGES,
  ]

  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: "HEAD", cache: "no-store" })
      if (res.ok) return url
    } catch {
      // ignore and try next
    }
  }

  return VERIFIED_COVER_IMAGES[0]
}

async function generateWithGemini(prompt: string, apiKey: string) {
  const attempts = [
    { version: "v1beta", model: "gemini-2.5-flash" },
    { version: "v1beta", model: "gemini-2.5-pro" },
    { version: "v1beta", model: "gemini-2.0-flash" },
  ] as const

  let lastError: string | null = null

  for (const attempt of attempts) {
    const apiUrl = `https://generativelanguage.googleapis.com/${attempt.version}/models/${attempt.model}:generateContent?key=${apiKey}`
    try {
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
          },
        }),
      })

      const data = await res.json()
      if (res.ok) {
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text
        if (text) return { text, model: attempt.model }
        lastError = "Empty response text"
        continue
      }

      lastError = data?.error?.message || data?.error?.status || `HTTP ${res.status}`
      if (res.status === 403) throw new Error(`API Key 無效或權限不足：${lastError}`)
      if (res.status === 404) continue
    } catch (e: any) {
      lastError = e?.message || String(e)
    }
  }

  throw new Error(`Gemini 生成失敗：${lastError || "未知錯誤"}`)
}

export async function generateAndPublishAutoArticle(options?: {
  force?: boolean
  source?: "cron" | "manual"
}) {
  const settings = await readAutoArticleSettings()
  const nowIso = new Date().toISOString()

  if (!options?.force && !settings.enabled) {
    await Promise.all([
      upsertSetting("auto_article_last_run_at", nowIso),
      upsertSetting("auto_article_last_status", "skipped"),
      upsertSetting("auto_article_last_error", ""),
    ])
    return { skipped: true, reason: "自動發文排程目前為停用狀態" }
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    const msg = "尚未配置 GEMINI_API_KEY 環境變數"
    await Promise.all([
      upsertSetting("auto_article_last_run_at", nowIso),
      upsertSetting("auto_article_last_status", "error"),
      upsertSetting("auto_article_last_error", msg),
    ])
    throw new Error(msg)
  }

  try {
    const [existingPosts, categories] = await Promise.all([
      prisma.post.findMany({
        select: { title: true, slug: true, coverImage: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.category.findMany({
        include: { _count: { select: { posts: true } } },
        orderBy: { name: "asc" },
      }),
    ])

    if (categories.length === 0) {
      throw new Error("資料庫中尚無任何文章分類")
    }

    // 依照策略選擇目標分類
    let targetCategory = categories[0]
    if (settings.theme === "love") {
      const loveCats = categories.filter((c) => LOVE_CATEGORY_SLUGS.includes(c.slug))
      const pool = loveCats.length > 0 ? loveCats : categories
      // 優先挑選文章較少的愛情相關分類，讓分類更均衡
      pool.sort((a, b) => (a._count?.posts || 0) - (b._count?.posts || 0))
      targetCategory = pool[0]
    } else if (settings.theme === "fill-empty") {
      const sorted = [...categories].sort((a, b) => (a._count?.posts || 0) - (b._count?.posts || 0))
      targetCategory = sorted[0]
    } else {
      const sorted = [...categories].sort((a, b) => (a._count?.posts || 0) - (b._count?.posts || 0))
      const topPool = sorted.slice(0, Math.min(3, sorted.length))
      targetCategory = topPool[Math.floor(Math.random() * topPool.length)]
    }

    const existingTitlesList = existingPosts
      .slice(0, 40)
      .map((p, i) => `${i + 1}. ${p.title}`)
      .join("\n")

    const themeInstruction =
      settings.theme === "love"
        ? "高流量、具強烈共鳴的「愛情與兩性塔羅解答」深度文章（結合具體 3~5 張塔羅牌義或經典牌陣，深入解析曖昧、斷聯、復合、桃花、正緣、安全感、伴侶心理、遠距離、冷戰破冰等情感痛點）"
        : `符合分類「${targetCategory.name}」的深度實用塔羅教學與生活指引文章`

    const prompt = `
你是一位深耕華文市場的資深塔羅專欄主編，請為「心靈之眼 Soul's Eye」網站部落格自動企劃並撰寫「一篇」全新原創文章。

【目標分類】${targetCategory.name} (slug: ${targetCategory.slug})
【主題方向】${themeInstruction}
【既有文章標題（請絕對避開重複題目與相似切角）】：
${existingTitlesList}

請嚴格只輸出「純 JSON」，不要任何 Markdown 標記或額外文字：
{
  "title": "string（繁體中文，具高點擊吸引力但不過度浮誇，20~36字）",
  "slug": "string（英文小寫 kebab-case，簡潔描述主題，務必唯一）",
  "excerpt": "string（繁體中文摘要，約 65~100 字，點出讀者痛點與文章收穫）",
  "content": "string（完整結構化 HTML 內文，繁體中文至少 1000 字，使用 <h2>、<h3>、<h4>、<p>、<ul>、<li>、<strong> 排版，禁止出現 <h1> 或 <script>）",
  "tags": ["標籤1", "標籤2", "標籤3", "標籤4", "標籤5"]
}

寫作要求：
1. 語氣溫柔、專業、具心理洞察與可落地的行動建議，避免空泛心靈雞湯。
2. 必須具體結合真實塔羅牌名（中英文對照，如「聖杯二 (Two of Cups)」）與象徵解析。
3. tags 必須剛好 5 個精準繁體中文關鍵詞（2~5字）。
4. 絕對不要在內文中提到「AI」、「模型」、「提示詞」等字眼。
`.trim()

    const { text, model } = await generateWithGemini(prompt, apiKey)
    const parsed = JSON.parse(stripCodeFences(text))

    const title = String(parsed.title || "").trim()
    const excerpt = String(parsed.excerpt || "").trim()
    const content = stripScriptTags(String(parsed.content || "").trim())
    let slug = normalizeSlug(parsed.slug || "")
    const rawTags = Array.isArray(parsed.tags)
      ? parsed.tags.map((t: unknown) => String(t || "").trim()).filter(Boolean).slice(0, 5)
      : []

    if (!title || !content) {
      throw new Error("AI 回傳的文章標題或內文為空")
    }

    const existingSlugSet = new Set(existingPosts.map((p) => p.slug))
    if (!slug || existingSlugSet.has(slug)) {
      slug = `${slug || "tarot-love-guide"}-${Date.now().toString(36)}`
    }

    const recentCovers = new Set(
      existingPosts.slice(0, 6).map((p) => p.coverImage).filter(Boolean) as string[]
    )
    const coverImage = await pickVerifiedCoverImage(recentCovers)
    const tags = rawTags.length > 0 ? rawTags : ["愛情解答", "塔羅占卜", "牌義解析", "感情心理", "心靈指引"]

    const post = await prisma.post.create({
      data: {
        title,
        slug,
        excerpt: excerpt || title,
        content,
        coverImage,
        tags,
        categoryId: targetCategory.id,
        published: settings.publishMode === "publish",
      },
      include: { category: true },
    })

    // 同步寫入 Tag 表
    for (const tagName of tags) {
      await prisma.tag.upsert({
        where: { name: tagName },
        update: {},
        create: {
          name: tagName,
          slug: encodeURIComponent(tagName).toLowerCase(),
        },
      })
    }

    await Promise.all([
      upsertSetting("auto_article_last_run_at", nowIso),
      upsertSetting("auto_article_last_post_title", post.title),
      upsertSetting("auto_article_last_post_slug", post.slug),
      upsertSetting("auto_article_last_status", "success"),
      upsertSetting("auto_article_last_error", ""),
    ])

    return {
      skipped: false,
      model,
      source: options?.source || "manual",
      post: {
        id: post.id,
        title: post.title,
        slug: post.slug,
        published: post.published,
        categoryName: post.category?.name || targetCategory.name,
        tags: post.tags,
      },
    }
  } catch (error: any) {
    const errMsg = error?.message || "自動發文執行失敗"
    await Promise.all([
      upsertSetting("auto_article_last_run_at", nowIso),
      upsertSetting("auto_article_last_status", "error"),
      upsertSetting("auto_article_last_error", errMsg),
    ]).catch(() => {})
    throw error
  }
}
