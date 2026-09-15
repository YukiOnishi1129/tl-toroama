import type { Metadata } from "next";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Breadcrumb } from "@/components/breadcrumb";
import { TagListContent } from "@/components/tag-list-content";
import { getTags } from "@/lib/db";
import { dbTagToTag } from "@/lib/types";

export const metadata: Metadata = {
  title: "タグ一覧 | とろあま",
  description: "女性向けASMR＆ゲームのタグ一覧。ジャンルから作品を探せます。",
  alternates: { canonical: "/tags/" },
};

export const dynamic = "force-static";

export default async function TagsPage() {
  const dbTags = await getTags();
  const tags = dbTags.map(dbTagToTag);

  // 作品数でカテゴリ分けし、作品数の少ないタグは初期表示を絞る
  // （全タグを一度に出すとHTMLが2MBを超え、Googlebotのクロール上限に達するため）
  const popularTags = tags.filter((t) => t.workCount >= 10);
  const regularTags = tags.filter((t) => t.workCount >= 3 && t.workCount < 10);
  const otherTags = tags.filter((t) => t.workCount < 3);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <Breadcrumb
          items={[{ label: "トップ", href: "/" }, { label: "タグ一覧" }]}
        />

        <h1 className="mb-6 text-2xl font-bold text-foreground font-heading">
          タグ一覧
        </h1>
        <p className="mb-4 text-sm text-muted-foreground">
          {tags.length}タグ
        </p>

        <TagListContent
          popularTags={popularTags}
          regularTags={regularTags}
          otherTags={otherTags}
        />
      </main>

      <Footer />
    </div>
  );
}
