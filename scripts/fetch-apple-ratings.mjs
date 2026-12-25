/**
 * Fetch US App Store ratings and recent written reviews for the live games.
 * No dependencies. Run: node scripts/fetch-apple-ratings.mjs
 *
 * A failed lookup or review feed keeps that app's previous entry so a
 * transient Apple error does not wipe the committed snapshot. Apple's review
 * feed also often answers normally but with no reviews in it, so an empty feed
 * keeps the saved reviews while the app still has ratings.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const APPS = [
  { id: "6842313468", name: "Cubed Loose Ends", slug: "cubed-loose-ends" },
  { id: "6843211545", name: "Kingsmoor", slug: "kingsmoor" },
  { id: "6844095977", name: "Gate Slide", slug: "gate-slide" },
  { id: "6844680604", name: "Tik Tak Twist", slug: "tik-tak-twist" },
  { id: "6843144353", name: "Tide Deck", slug: "tide-deck" }
];

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "data", "apple-ratings.json");
const MAX_REVIEWS = 25;

function text(node) {
  if (node == null) return "";
  if (typeof node === "string") return node.trim();
  if (typeof node.label === "string") return node.label.trim();
  return "";
}

function authorName(entry) {
  let author = entry && entry.author;
  if (Array.isArray(author)) author = author[0];
  if (!author) return "";
  if (typeof author === "string") return author.trim();
  if (author.name) return text(author.name);
  return text(author);
}

/** Apple's RSS `entry` is an array, one object, or missing. The app stub has no rating. */
export function reviewEntries(feed) {
  const entry = feed && feed.entry;
  if (!entry) return [];
  const list = Array.isArray(entry) ? entry : [entry];
  const reviews = [];
  for (const item of list) {
    if (!item || !item["im:rating"]) continue;
    const content = text(item.content);
    const title = text(item.title);
    if (!content && !title) continue;
    const rating = Number(text(item["im:rating"]));
    reviews.push({
      author: authorName(item),
      rating: Number.isFinite(rating) ? rating : 0,
      title: title,
      content: content,
      updated: text(item.updated)
    });
  }
  reviews.sort(function (a, b) {
    return String(b.updated).localeCompare(String(a.updated));
  });
  return reviews.slice(0, MAX_REVIEWS);
}

function cleanStoreUrl(url, id) {
  try {
    const parsed = new URL(url);
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch (err) {
    return "https://apps.apple.com/us/app/id" + id;
  }
}

function roundRating(value, count) {
  const n = Number(value);
  if (!count || !Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 100) / 100;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      accept: "application/json",
      "user-agent": "GuidnicRatings/1.0"
    },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(res.status + " " + url);
  return res.json();
}

export async function fetchApp(app) {
  const lookup = await fetchJson(
    "https://itunes.apple.com/lookup?id=" + app.id + "&country=us"
  );
  const row = (lookup.results || [])[0];
  if (!lookup.resultCount || !row) throw new Error("lookup returned no app");
  const ratingCount = Number(row.userRatingCount) || 0;
  const snapshot = {
    name: app.name,
    avg_rating: roundRating(row.averageUserRating, ratingCount),
    rating_count: ratingCount,
    review_count: 0,
    reviews: [],
    slug: app.slug,
    store_url: cleanStoreUrl(row.trackViewUrl, app.id)
  };
  try {
    const rss = await fetchJson(
      "https://itunes.apple.com/us/rss/customerreviews/id=" + app.id + "/sortby=mostrecent/json"
    );
    snapshot.reviews = reviewEntries(rss.feed);
    snapshot.review_count = snapshot.reviews.length;
  } catch (err) {
    const partial = new Error("reviews failed: " + err.message);
    partial.partial = snapshot;
    throw partial;
  }
  return snapshot;
}

/** New ratings, but the saved reviews when Apple's feed came back empty. */
export function keepReviews(fresh, old) {
  if (fresh.reviews.length || !fresh.rating_count) return fresh;
  if (!old || !old.reviews || !old.reviews.length) return fresh;
  return { ...fresh, review_count: old.reviews.length, reviews: old.reviews };
}

export async function buildSnapshot(apps, previous, fetchOne) {
  const prior = (previous && previous.apps) || {};
  const next = {};
  for (const app of apps) {
    try {
      next[app.id] = keepReviews(await fetchOne(app), prior[app.id]);
    } catch (err) {
      if (prior[app.id]) {
        next[app.id] = prior[app.id];
        console.error("Kept previous ratings for " + app.name + ": " + err.message);
      } else if (err && err.partial) {
        next[app.id] = err.partial;
        console.error("Saved ratings without reviews for " + app.name + ": " + err.message);
      } else {
        console.error("No ratings saved for " + app.name + ": " + err.message);
      }
    }
  }
  return next;
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = stable(value[key]);
    return out;
  }
  return value;
}

async function readPrevious() {
  try {
    return JSON.parse(await readFile(OUT, "utf8"));
  } catch (err) {
    if (err && err.code === "ENOENT") return { apps: {} };
    throw err;
  }
}

function selfTest() {
  const single = reviewEntries({
    entry: {
      author: { name: { label: "A" } },
      "im:rating": { label: "5" },
      title: { label: "Hi" },
      content: { label: "Body" },
      updated: { label: "2026-01-02T00:00:00-07:00" }
    }
  });
  if (single.length !== 1 || single[0].author !== "A" || single[0].rating !== 5 || single[0].content !== "Body") {
    throw new Error("single review entry was not parsed");
  }
  const list = reviewEntries({
    entry: [
      { "im:name": { label: "App stub" } },
      {
        author: { name: { label: "B" } },
        "im:rating": { label: "4" },
        title: { label: "T" },
        content: { label: "C" },
        updated: { label: "2026-03-01T00:00:00Z" }
      }
    ]
  });
  if (list.length !== 1 || list[0].title !== "T") throw new Error("array entry kept the app stub or dropped the review");
  if (reviewEntries({}).length !== 0 || reviewEntries(null).length !== 0) {
    throw new Error("missing entry should yield no reviews");
  }
  const old = { rating_count: 2, review_count: 1, reviews: [{ title: "Old" }] };
  const emptied = keepReviews({ avg_rating: 4.5, rating_count: 4, review_count: 0, reviews: [] }, old);
  if (emptied.reviews.length !== 1 || emptied.review_count !== 1 || emptied.rating_count !== 4 || emptied.avg_rating !== 4.5) {
    throw new Error("empty feed wiped saved reviews or blocked new ratings");
  }
  if (keepReviews({ rating_count: 3, review_count: 1, reviews: [{ title: "New" }] }, old).reviews[0].title !== "New") {
    throw new Error("new reviews did not replace saved ones");
  }
  if (keepReviews({ rating_count: 0, review_count: 0, reviews: [] }, old).reviews.length !== 0) {
    throw new Error("reviews kept for an app with no ratings");
  }
  return buildSnapshot(
    [
      { id: "1", name: "Kept" },
      { id: "2", name: "Fresh" }
    ],
    { apps: { "1": { name: "Kept", avg_rating: 5, rating_count: 2, review_count: 1, reviews: [{ title: "Old" }] } } },
    async function (app) {
      if (app.id === "1") throw new Error("boom");
      return { name: app.name, avg_rating: null, rating_count: 0, review_count: 0, reviews: [] };
    }
  ).then(function (next) {
    if (next["1"].avg_rating !== 5 || next["1"].reviews[0].title !== "Old") {
      throw new Error("failed fetch wiped previous ratings");
    }
    if (next["2"].rating_count !== 0 || next["2"].avg_rating !== null) {
      throw new Error("successful fetch did not replace the app");
    }
    if (next["9"]) throw new Error("unknown app was invented");
  });
}

async function main() {
  if (process.argv.includes("--self-test")) {
    await selfTest();
    console.log("self-test ok");
    return;
  }
  const previous = await readPrevious();
  const apps = await buildSnapshot(APPS, previous, fetchApp);
  const saved = Object.keys(apps).length;
  if (!saved) {
    throw new Error("Apple returned no ratings and there was no previous snapshot");
  }
  if (JSON.stringify(stable(apps)) === JSON.stringify(stable(previous.apps || {}))) {
    console.log("apple-ratings.json unchanged (" + saved + " apps)");
    return;
  }
  const payload = { fetched_at: new Date().toISOString(), apps: apps };
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(payload, null, 2) + "\n");
  console.log("Wrote " + OUT + " (" + saved + " apps)");
}

const isDirect = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isDirect) {
  main().catch(function (err) {
    console.error(err && err.message ? err.message : err);
    process.exitCode = 1;
  });
}
