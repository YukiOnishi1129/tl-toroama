/**
 * サイトマップ生成スクリプト
 * prebuildで生成したJSONキャッシュからデータを取得
 */

import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const BASE_URL = "https://tl-toroama.com";

function loadJson(filename) {
  const CACHE_DIR = join(__dirname, "../.cache/data");
  const path = join(CACHE_DIR, filename);
  if (!existsSync(path)) {
    console.warn(`Warning: ${filename} not found, using empty array`);
    return [];
  }
  return JSON.parse(readFileSync(path, "utf-8"));
}

/**
 * DBの日時を lastmod 用の YYYY-MM-DD に変換する。取れなければ null。
 *
 * Googleは lastmod を「正確で検証可能な場合のみ」使う。
 * 日付が不明なときにビルド日で埋めると、更新していないURLまで毎回
 * 「今日更新された」ことになり、lastmod 全体が信用されなくなる。
 * そのため値を捏造せず、lastmod 自体を出力しない。
 */
function toLastmod(value) {
  if (!value) return null;
  const d = new Date(String(value).replace(" ", "T"));
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().split("T")[0];
}

/** lastmod があるときだけ該当行を出す */
function lastmodTag(value) {
  const d = toLastmod(value);
  return d ? `\n      <lastmod>${d}</lastmod>` : "";
}

/** 配下の作品の最終更新日を、その一覧ページの lastmod として使う */
function latestUpdatedAt(works) {
  let latest = null;
  for (const w of works) {
    const d = toLastmod(w.updated_at);
    if (d && (latest === null || d > latest)) latest = d;
  }
  return latest;
}

async function main() {
  console.log("Loading data from prebuild cache...");

  const works = loadJson("works.json");
  const circles = loadJson("circles.json");
  const featureRecommendations = loadJson("feature_recommendations.json");

  // 利用可能な作品のみ
  const availableWorks = works.filter((w) => w.is_available !== false);

  // 作品ID一覧
  const workIds = availableWorks.map((w) => w.id);

  // 声優名一覧
  const actorNames = new Set();
  for (const work of availableWorks) {
    if (work.cv_names) {
      for (const name of work.cv_names) {
        actorNames.add(name);
      }
    }
  }

  // タグ一覧
  const tagNames = new Set();
  for (const work of availableWorks) {
    if (work.ai_tags) {
      for (const tag of work.ai_tags) {
        tagNames.add(tag);
      }
    }
  }

  // サークル一覧（作品があるもののみ）
  const circleIdsWithWorks = new Set(
    availableWorks.map((w) => w.circle_id).filter((id) => id !== null)
  );
  const circleNames = circles
    .filter((c) => circleIdsWithWorks.has(c.id))
    .map((c) => c.name);

  // 性癖特集スラッグ一覧
  const featureSlugs = featureRecommendations.map((f) => f.slug);

  console.log(
    `[Sitemap] Works: ${workIds.length}, Actors: ${actorNames.size}, Tags: ${tagNames.size}, Circles: ${circleNames.length}, Features: ${featureSlugs.length}`
  );

  const today = new Date().toISOString().split("T")[0];

  // XMLを生成
  const urls = [];

  // 静的ページ
  const staticPages = [
    { path: "", priority: "1.0", changefreq: "daily" },
    // /search/ は robots.txt で Disallow しているのでサイトマップにも含めない
    { path: "/cv/", priority: "0.7", changefreq: "weekly" },
    { path: "/tags/", priority: "0.7", changefreq: "weekly" },
    { path: "/circles/", priority: "0.7", changefreq: "weekly" },
    { path: "/editorial/", priority: "0.5", changefreq: "monthly" },
    { path: "/privacy/", priority: "0.3", changefreq: "monthly" },
    { path: "/tokushu/seiheki/", priority: "0.7", changefreq: "weekly" },
  ];

  for (const page of staticPages) {
    urls.push(`
    <url>
      <loc>${BASE_URL}${page.path}</loc>
      <lastmod>${today}</lastmod>
      <changefreq>${page.changefreq}</changefreq>
      <priority>${page.priority}</priority>
    </url>`);
  }


  // 一覧ページの lastmod は「そこに載る作品の最終更新日」を使う。
  // 新作が増えたページほど新しい日付になり、Googleの再クロール判断に使える。
  const worksByActor = new Map();
  const worksByTag = new Map();
  const worksByCircleId = new Map();
  for (const work of availableWorks) {
    for (const name of work.cv_names || []) {
      if (!worksByActor.has(name)) worksByActor.set(name, []);
      worksByActor.get(name).push(work);
    }
    for (const tag of work.ai_tags || []) {
      if (!worksByTag.has(tag)) worksByTag.set(tag, []);
      worksByTag.get(tag).push(work);
    }
    if (work.circle_id !== null && work.circle_id !== undefined) {
      if (!worksByCircleId.has(work.circle_id))
        worksByCircleId.set(work.circle_id, []);
      worksByCircleId.get(work.circle_id).push(work);
    }
  }
  const circleIdByName = new Map(circles.map((c) => [c.name, c.id]));
  const workById = new Map(availableWorks.map((w) => [w.id, w]));

  // 作品ページ
  for (const id of workIds) {
    urls.push(`
    <url>
      <loc>${BASE_URL}/works/${id}/</loc>${lastmodTag(workById.get(id)?.updated_at)}
      <changefreq>weekly</changefreq>
      <priority>0.8</priority>
    </url>`);
  }

  // 声優ページ
  for (const name of actorNames) {
    urls.push(`
    <url>
      <loc>${BASE_URL}/cv/${encodeURIComponent(name)}/</loc>${lastmodTag(latestUpdatedAt(worksByActor.get(name) || []))}
      <changefreq>weekly</changefreq>
      <priority>0.7</priority>
    </url>`);
  }

  // タグページ
  for (const name of tagNames) {
    urls.push(`
    <url>
      <loc>${BASE_URL}/tags/${encodeURIComponent(name)}/</loc>${lastmodTag(latestUpdatedAt(worksByTag.get(name) || []))}
      <changefreq>weekly</changefreq>
      <priority>0.6</priority>
    </url>`);
  }

  // サークルページ
  for (const name of circleNames) {
    urls.push(`
    <url>
      <loc>${BASE_URL}/circles/${encodeURIComponent(name)}/</loc>${lastmodTag(latestUpdatedAt(worksByCircleId.get(circleIdByName.get(name)) || []))}
      <changefreq>weekly</changefreq>
      <priority>0.6</priority>
    </url>`);
  }

  // 性癖特集ページ
  for (const slug of featureSlugs) {
    urls.push(`
    <url>
      <loc>${BASE_URL}/tokushu/seiheki/${encodeURIComponent(slug)}/</loc>
      <changefreq>weekly</changefreq>
      <priority>0.7</priority>
    </url>`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}
</urlset>
`;

  writeFileSync("public/sitemap.xml", sitemap);
  console.log(`[Sitemap] Generated with ${urls.length} URLs`);
}

main().catch(console.error);
