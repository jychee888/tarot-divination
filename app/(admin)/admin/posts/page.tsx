import { getPosts } from "@/app/actions/post";
import { getCategories } from "@/app/actions/classification";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import PostManager from "@/components/admin/PostManager";

export default async function AdminPostsPage() {
  const [postsResult, categoriesResult, session] = await Promise.all([
    getPosts(),
    getCategories(),
    getServerSession(authOptions),
  ]);
  const posts = postsResult.success ? postsResult.data : [];
  const categories = categoriesResult.success ? categoriesResult.data : [];

  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
  const isSuperAdmin =
    Boolean(superAdminEmail) &&
    session?.user?.email?.toLowerCase() === superAdminEmail.toLowerCase();

  return (
    <PostManager
      initialPosts={posts}
      allCategories={categories}
      isSuperAdmin={isSuperAdmin}
    />
  );
}

