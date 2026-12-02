// Memeriksa status HTTP setiap tautan di src/data/materials/news-references.ts (hanya baca).
import fs from "node:fs";

const src = fs.readFileSync("src/data/materials/news-references.ts", "utf8");
const urls = [...src.matchAll(/url:\s*"(https:\/\/[^"]+)"/g)].map((m) => m[1]);

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

for (const url of urls) {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: { "user-agent": UA, "accept-language": "id-ID,id;q=0.9" },
      signal: AbortSignal.timeout(20000),
    });
    const html = res.ok ? await res.text() : "";
    const title = (html.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || "";
    console.log(`${res.status}\t${url}\n\t-> final: ${res.url}\n\t-> title: ${title.trim().slice(0, 120)}`);
  } catch (e) {
    console.log(`ERR\t${url}\n\t-> ${e.cause?.code ?? e.message}`);
  }
}
