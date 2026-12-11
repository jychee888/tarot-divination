import { NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { generateAndPublishAutoArticle } from "@/lib/auto-article"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/**
 * Vercel Cron 每週自動撰文 API
 * 排程設定於 vercel.json（預設每週三 01:00 UTC = 台北時間每週三 09:00）
 */
export async function GET(request: Request) {
  // 若有設定 CRON_SECRET，驗證授權標頭避免未授權外部濫用
  const cronSecret = process.env.CRON_SECRET
  if (cronSecret) {
    const authHeader = request.headers.get("authorization")
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
  }

  try {
    const result = await generateAndPublishAutoArticle({
      force: false,
      source: "cron",
    })

    if (!result.skipped) {
      revalidatePath("/articles")
      revalidatePath("/admin/posts")
    }

    return NextResponse.json({ success: true, ...result }, { status: 200 })
  } catch (error: any) {
    console.error("[Cron Weekly Article] Error:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Cron execution failed" },
      { status: 500 }
    )
  }
}
