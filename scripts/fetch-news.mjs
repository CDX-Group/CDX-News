import fs from "node:fs";
import { chromium } from "playwright";

const TARGETS = {
  si: "https://hirunews.lk/",
  en: "https://hirunews.lk/english/"
};

async function scrapePage(browser, lang, url) {
  const page = await browser.newPage({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
  });

  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(3000); // JS render වෙන්න ටිකක් ඉන්නවා

    const articles = await page.evaluate((currentLang) => {
      const results = [];
      const seen = new Set();

      const clean = (s = "") => s.replace(/\s+/g, " ").trim();

      // 1. Featured / Top Story cards (screenshot එකේ තිබුණ selectors)
      const cards = document.querySelectorAll(
        "a.card-featured, .card-featured, .card-v1, .card-v2, .card-v3, .card-v4, .card-v5, .card-v6, .news-card"
      );

      for (const card of cards) {
        const titleEl = card.querySelector(
          ".card-title-featured, .title, h1, h2, h3, h4"
        );
        const descEl = card.querySelector(".description, p");
        const imgEl = card.querySelector("img");
        const link = card.tagName === "A" ? card.href : card.querySelector("a")?.href || "#";

        const title = clean(titleEl?.innerText || imgEl?.alt || "");
        if (!title || title.length < 10 || seen.has(title)) continue;
        seen.add(title);

        const description = clean(descEl?.innerText || "");
        const image =
          imgEl?.getAttribute("data-src") ||
          imgEl?.src ||
          "https://placehold.co/900x420/0f1a2d/22d3ee?text=CDX+NEWS";

        results.push({
          title,
          description:
            description ||
            (currentLang === "si"
              ? "වැඩි විස්තර සඳහා ක්ලික් කරන්න."
              : "Click to read more."),
          image,
          link,
          date: new Date().toLocaleString(currentLang === "si" ? "si-LK" : "en-US"),
          timestamp: Date.now() - results.length * 1000
        });

        if (results.length >= 24) break;
      }

      return results;
    }, lang);

    return articles;
  } catch (err) {
    console.error(`Error scraping ${lang} (${url}):`, err.message);
    return [];
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({ headless: true });

try {
  for (const [lang, url] of Object.entries(TARGETS)) {
    const articles = await scrapePage(browser, lang, url);
    console.log(`${lang}: scraped ${articles.length} articles`);

    // කලින් තිබුණ data මකන්නේ නැතුව අලුත් data ආවොත් විතරක් overwrite කරනවා
    if (articles.length > 0) {
      fs.writeFileSync(
        `news-${lang}.json`,
        JSON.stringify({ lang, articles }, null, 2)
      );
    }
  }
} finally {
  await browser.close();
}
