'use server'

import { getServerSession } from "next-auth/next"
import { authOptions } from "@/lib/auth"
import { revalidatePath } from "next/cache"
import {
  readAutoArticleSettings,
  writeAutoArticleSettings,
  generateAndPublishAutoArticle,
  type AutoArticleSettings,
} from "@/lib/auto-article"

async function checkSuperAdmin() {
  const session = await getServerSession(authOptions)
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL
  const isSuperAdmin =
    Boolean(superAdminEmail) &&
    session?.user?.email?.toLowerCase() === superAdminEmail.toLowerCase()

  if (!isSuperAdmin) {
    throw new Error("僅限最高管理者 (Super Admin) 操作")
  }
}

export async function getAutoArticleSettingsAction(): Promise<{
  success: boolean
  data?: AutoArticleSettings
  error?: string
}> {
  try {
    await checkSuperAdmin()
    const data = await readAutoArticleSettings()
    return { success: true, data }
  } catch (error: any) {
    return { success: false, error: error?.message || "讀取自動發文設定失敗" }
  }
}

export async function saveAutoArticleSettingsAction(input: {
  enabled: boolean
  publishMode: "publish" | "draft"
  theme: "love" | "fill-empty" | "balanced"
}): Promise<{ success: boolean; error?: string }> {
  try {
    await checkSuperAdmin()
    await writeAutoArticleSettings(input)
    revalidatePath("/admin/posts")
    return { success: true }
  } catch (error: any) {
    return { success: false, error: error?.message || "儲存自動發文設定失敗" }
  }
}

export async function runAutoArticleNowAction(): Promise<{
  success: boolean
  post?: {
    id: string
    title: string
    slug: string
    published: boolean
    categoryName: string
    tags: string[]
  }
  error?: string
}> {
  try {
    await checkSuperAdmin()
    const result = await generateAndPublishAutoArticle({
      force: true,
      source: "manual",
    })
    revalidatePath("/articles")
    revalidatePath("/admin/posts")
    return { success: true, post: result.post }
  } catch (error: any) {
    return { success: false, error: error?.message || "立即生成文章失敗" }
  }
}
