import type { Metadata } from "next";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Breadcrumb } from "@/components/breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { WorkGridWithLoadMore } from "@/components/work-grid-with-load-more";
import { BreadcrumbJsonLd, PersonJsonLd } from "@/components/json-ld";
import { LastUpdated } from "@/components/last-updated";
import { EditorialCredit } from "@/components/editorial-credit";
import { getWorksByActor, getAllActorNames, getVoiceActorFeatureByName } from "@/lib/db";
import { dbWorkToWork } from "@/lib/types";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mic, ChevronRight, Star, Sparkles } from "lucide-react";

const MAX_SSG_WORKS = 100;

interface Props {
  params: Promise<{ name: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);
  const dbWorks = await getWorksByActor(decodedName);

  if (dbWorks.length === 0) {
    return { title: "声優が見つかりません" };
  }

  const works = dbWorks.map(dbWorkToWork);
  const ratedWorks = works.filter((w) => w.ratingDlsite !== null && w.ratingDlsite !== undefined);
  const avgRating =
    ratedWorks.length > 0
      ? (ratedWorks.reduce((s, w) => s + (w.ratingDlsite ?? 0), 0) / ratedWorks.length).toFixed(1)
      : null;
  const saleCount = works.filter((w) => w.isOnSale).length;
  const topCircles = Array.from(
    new Set(works.slice(0, 10).map((w) => w.circleName).filter(Boolean))
  ).slice(0, 5);

  // layout.tsx の template "%s | とろあま" が自動付与される
  const year = new Date().getFullYear();
  const saleBadge = saleCount > 0 ? `【${saleCount}作品セール中】` : "";
  const title = `${saleBadge}【${year}年最新】${decodedName}の女性向けASMR・乙女ゲーム出演作おすすめ${dbWorks.length}選｜声優別レビュー`;
  const ratingText = avgRating ? `平均評価★${avgRating}。` : "";
  const saleText = saleCount > 0 ? `セール中${saleCount}作品。` : "";
  const circleText = topCircles.length > 0 ? `主なサークルは${topCircles.join("・")}など。` : "";
  const description = `声優「${decodedName}」が出演する女性向けASMR・TL・乙女ゲーム${dbWorks.length}作品を厳選レビュー。${ratingText}${saleText}${circleText}DLsite・FANZAで人気の${decodedName}出演作の評価・あらすじ・感想を毎日更新。`.slice(0, 160);

  return {
    title,
    description,
    alternates: { canonical: `/cv/${name}/` },
    openGraph: { title, description, type: "website" },
  };
}

export async function generateStaticParams() {
  const names = await getAllActorNames();
  return names.map((name) => ({ name }));
}

export const dynamic = "force-static";
export const dynamicParams = false;

export default async function CVDetailPage({ params }: Props) {
  const { name } = await params;
  const decodedName = decodeURIComponent(name);
  const [dbWorks, voiceActorFeature] = await Promise.all([
    getWorksByActor(decodedName),
    getVoiceActorFeatureByName(decodedName),
  ]);

  if (dbWorks.length === 0) {
    notFound();
  }

  const totalCount = dbWorks.length;
  const limitedDbWorks = dbWorks.slice(0, MAX_SSG_WORKS);
  const works = limitedDbWorks.map(dbWorkToWork);

  const allWorks = dbWorks.map(dbWorkToWork);
  const ratedWorks = allWorks.filter((w) => w.ratingDlsite !== null && w.ratingDlsite !== undefined);
  const avgRating =
    ratedWorks.length > 0
      ? ratedWorks.reduce((s, w) => s + (w.ratingDlsite ?? 0), 0) / ratedWorks.length
      : null;
  const saleCount = allWorks.filter((w) => w.isOnSale).length;
  const topCircles = Array.from(
    new Set(allWorks.slice(0, 10).map((w) => w.circleName).filter(Boolean))
  ).slice(0, 5);

  const breadcrumbItems = [
    { label: "トップ", href: "/" },
    { label: "声優", href: "/cv" },
    { label: decodedName },
  ];

  const topThumbnail = allWorks[0]?.thumbnailUrl ?? null;
  const cvPageUrl = `https://tl-toroama.com/cv/${name}/`;

  return (
    <div className="min-h-screen bg-background">
      <BreadcrumbJsonLd items={breadcrumbItems} />
      <PersonJsonLd
        name={decodedName}
        workCount={totalCount}
        avgRating={avgRating}
        thumbnailUrl={topThumbnail}
        pageUrl={cvPageUrl}
      />
      <Header />

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <Breadcrumb items={breadcrumbItems} />
          <LastUpdated variant="card" />
        </div>

        <h1 className="mb-1 text-2xl font-bold text-foreground font-heading">
          🎤 {decodedName}の女性向けASMR・乙女ゲーム出演作おすすめ{totalCount}選
        </h1>
        <p className="mb-3 text-sm text-muted-foreground">
          {totalCount}作品 / レビュー・感想・セール情報
        </p>
        {/* SEOリード文 */}
        <p className="mb-6 text-sm leading-relaxed text-muted-foreground">
          声優<span className="font-semibold text-foreground">「{decodedName}」</span>が出演する女性向けASMR・TL・乙女ゲーム作品
          <span className="font-semibold text-foreground">{totalCount}作品</span>を厳選レビュー。
          {avgRating !== null && (
            <>
              平均評価
              <span className="font-semibold text-foreground">★{avgRating.toFixed(1)}</span>
              。
            </>
          )}
          {saleCount > 0 && (
            <>
              現在<span className="font-semibold text-foreground">{saleCount}作品がセール中</span>。
            </>
          )}
          {topCircles.length > 0 && (
            <>
              主なサークルは<span className="text-foreground">{topCircles.join("・")}</span>など。
            </>
          )}
          DLsite・FANZAで人気の{decodedName}出演作の評価・あらすじ・感想を毎日更新中。
        </p>

        {/* 声優特集への導線（特集がある場合のみ表示） */}
        {voiceActorFeature && (
          <Link href={`/tokushu/cv/${encodeURIComponent(decodedName)}`}>
            <Card className="mb-6 overflow-hidden border border-primary/30 hover:border-primary/50 transition-all">
              {voiceActorFeature.representative_thumbnail_url ? (
                <div className="relative aspect-21/9 overflow-hidden">
                  <img
                    src={voiceActorFeature.representative_thumbnail_url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-linear-to-t from-black/90 via-black/20 to-transparent" />
                  <div className="absolute inset-0 bg-linear-to-b from-black/50 via-transparent to-transparent" />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md text-sm font-bold text-white bg-primary" style={{ boxShadow: "0 4px 12px rgba(0,0,0,0.5)" }}>
                    🎤 {decodedName}特集
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-base font-bold text-white mb-1" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}>
                          {voiceActorFeature.headline || `${decodedName}のおすすめ女性向け作品`}
                        </p>
                        <div className="flex items-center gap-3 text-sm text-white/80" style={{ textShadow: "0 2px 8px rgba(0,0,0,0.9)" }}>
                          {voiceActorFeature.avg_rating && (
                            <span className="flex items-center gap-1">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.8))" }} />
                              平均{voiceActorFeature.avg_rating.toFixed(1)}
                            </span>
                          )}
                          {voiceActorFeature.sale_count > 0 && (
                            <span className="flex items-center gap-1 text-sale">
                              <Sparkles className="h-3.5 w-3.5" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.8))" }} />
                              {voiceActorFeature.sale_count}作品セール中
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="h-6 w-6 text-white shrink-0" style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.8))" }} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-4">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/20 shrink-0">
                    <Mic className="h-7 w-7 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className="bg-primary text-white text-xs px-2 py-0.5">
                        🎤 声優特集
                      </Badge>
                    </div>
                    <p className="text-sm font-bold text-foreground mb-1">
                      {voiceActorFeature.headline || `${decodedName}のおすすめ女性向け作品`}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 text-primary shrink-0" />
                </div>
              )}
            </Card>
          </Link>
        )}

        {works.length > 0 ? (
          <>
            <WorkGridWithLoadMore works={works} />
            {totalCount > MAX_SSG_WORKS && (
              <div className="mt-6 text-center">
                <a
                  href={`/search/?q=${encodeURIComponent(decodedName)}`}
                  className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                  検索ページで全{totalCount}件を見る
                </a>
              </div>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">作品がありません。</p>
        )}

        <EditorialCredit />
      </main>

      <Footer />
    </div>
  );
}
