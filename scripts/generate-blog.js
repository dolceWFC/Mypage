const fs = require("fs");
const path = require("path");
const { marked } = require("marked");

const DOMAIN = "https://dolce-rhea.live";

const posts = JSON.parse(
    fs.readFileSync("./blog/data/posts.json", "utf-8")
);

const template = fs.readFileSync(
    "./blog/template.html",
    "utf-8"
);

// ===== Markdown変換 =====
// 記事タイトルがh1のため、本文の見出しは1段下げる
// （# → h2、## → h3、### → h4）
marked.use({
    renderer: {
        heading({ tokens, depth }) {
            const level = Math.min(depth + 1, 6);
            const text = this.parser.parseInline(tokens);
            return `<h${level}>${text}</h${level}>\n`;
        }
    }
});

// ===== 記事生成 =====

posts.forEach(post => {

    const plainTitle = post.title.replace(/<br>/g, " ");

    const md = fs.readFileSync(post.file, "utf-8");
    const content = marked.parse(md);

    const html = template
        .replaceAll("{{title}}", () => post.title)
        .replaceAll("{{plainTitle}}", () => plainTitle)
        .replaceAll("{{summary}}", () => post.summary)
        .replaceAll("{{slug}}", () => post.slug)
        .replaceAll("{{cover}}", () => post.cover)
        .replaceAll("{{date}}", () => post.date)
        .replaceAll("{{content}}", () => content);

    const dir = `./blog/articles/${post.slug}`;

    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(
        path.join(dir, "index.html"),
        html
    );

    fs.copyFileSync(
        post.file,
        path.join(dir, "post.md")
    );

    console.log(`Generated: ${post.slug}`);
});


// ===== ブログ一覧OGP（最新記事のカバー） =====

const latest = posts.reduce(
    (a, p) => p.date >= a.date ? p : a,
    posts[0]
);

if (latest && latest.cover) {

    const coverUrl = latest.cover.startsWith("http")
        ? latest.cover
        : `${DOMAIN}${latest.cover}`;

    const alt = latest.title
        .replace(/<br>/g, " ")
        .replace(/"/g, "&quot;");

    let blogIndex = fs.readFileSync(
        "./blog/index.html",
        "utf-8"
    );

    blogIndex = blogIndex
        .replace(
            /(<meta property="og:image" content=")[^"]*(")/,
            (m, p1, p2) => p1 + coverUrl + p2
        )
        .replace(
            /(<meta name="twitter:image" content=")[^"]*(")/,
            (m, p1, p2) => p1 + coverUrl + p2
        )
        // カバーの寸法は記事ごとに違うため固定値は外す
        .replace(
            /\s*<meta property="og:image:(?:width|height)" content="[^"]*">/g,
            ""
        );

    if (blogIndex.includes('property="og:image:alt"')) {
        blogIndex = blogIndex.replace(
            /(<meta property="og:image:alt" content=")[^"]*(")/,
            (m, p1, p2) => p1 + alt + p2
        );
    } else {
        blogIndex = blogIndex.replace(
            /(<meta property="og:image" content="[^"]*">)/,
            (m, p1) => p1 + `\n  <meta property="og:image:alt" content="${alt}">`
        );
    }

    fs.writeFileSync(
        "./blog/index.html",
        blogIndex
    );

    console.log(`Blog OGP: ${latest.slug}`);
}


// ===== Sitemap生成 =====

const today = new Date().toISOString().split("T")[0];

const sitemapUrls = [
    {
        loc: `${DOMAIN}/`,
        lastmod: today,
    },
    {
        loc: `${DOMAIN}/blog/`,
        lastmod: today,
    },
    ...posts.map(post => ({
        loc: `${DOMAIN}/blog/articles/${post.slug}/`,
        lastmod: post.date,
    }))
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">

${sitemapUrls.map(url => `
  <url>
    <loc>${url.loc}</loc>
    <lastmod>${url.lastmod}</lastmod>
  </url>
`).join("")}

</urlset>
`;

fs.writeFileSync(
    "./sitemap.xml",
    sitemap
);

console.log("Generated: sitemap.xml");
