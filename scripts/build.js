#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  ROOT,
  SITE,
  TYPE_LABELS,
  ALLOWED_TYPES,
  loadShows,
  isNonEmptyString,
  asArray,
  escapeHtml,
  escapeAttr,
  publishedShows,
  sortShows,
  caseStudyShows,
  embedUrlFor,
  embedTitleFor,
  heroEmbedHtml,
  seoTitleFor,
  seoDescriptionFor,
  relatedShows,
  serviceHref,
  serviceLabel,
  venueKey,
  absUrl,
  cardImage,
  navHtml,
  footerHtml,
  headHtml,
  workCardHtml,
  replaceMarkedBlock,
  yearOf,
  yearsOf
} = require('./lib');

function writeFile(rel, contents) {
  const full = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, contents);
}

function readFile(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function bumpCss(html) {
  return html.replace(/css\/style\.css\?v=\d+/g, 'css/style.css?v=6');
}

function section(title, body) {
  if (!body) return '';
  return `        <section class="case-section">
            <h2>${escapeHtml(title)}</h2>
            ${body}
        </section>\n`;
}

function factsStrip(show) {
  const items = [];
  if (isNonEmptyString(show.showDateLabel)) {
    items.push(`<div class="case-fact"><dt>Show date</dt><dd>${escapeHtml(show.showDateLabel)}</dd></div>`);
  }
  const venues = asArray(show.venues).filter(isNonEmptyString);
  if (venues.length) {
    items.push(`<div class="case-fact"><dt>Venues</dt><dd>${escapeHtml(venues.join(' · '))}</dd></div>`);
  } else {
    const place = [show.venue, show.city].filter(isNonEmptyString).join(', ');
    if (place) {
      items.push(`<div class="case-fact"><dt>Venue</dt><dd>${escapeHtml(place)}</dd></div>`);
    }
  }
  if (venues.length && isNonEmptyString(show.city)) {
    items.push(`<div class="case-fact"><dt>City</dt><dd>${escapeHtml(show.city)}</dd></div>`);
  }
  const services = asArray(show.services).filter(isNonEmptyString);
  if (services.length) {
    items.push(`<div class="case-fact"><dt>Services</dt><dd>${escapeHtml(services.join(' · '))}</dd></div>`);
  }
  if (!items.length) return '';
  return `            <dl class="case-facts">${items.join('')}</dl>\n`;
}

function sectionsHtml(show) {
  return asArray(show.sections)
    .filter((item) => item && isNonEmptyString(item.heading) && isNonEmptyString(item.body))
    .map((item) => section(item.heading, `<p class="case-role">${escapeHtml(item.body)}</p>`))
    .join('\n');
}

function listHtml(items, render) {
  const rows = asArray(items).filter(Boolean).map(render).filter(Boolean);
  if (!rows.length) return '';
  return `<ul class="case-list">${rows.join('')}</ul>`;
}

function watchHtml(show) {
  const watch = show.watch || {};
  const heroUsesEmbed = show.embed && isNonEmptyString(show.embed.url) && !cardImage(show);
  const embed = heroUsesEmbed ? null : embedUrlFor(show);
  const bits = [];
  if (embed) {
    bits.push(`<div class="case-embed">
                <iframe src="${escapeAttr(embed)}" title="${escapeAttr(embedTitleFor(show))}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
            </div>`);
  }
  if (isNonEmptyString(watch.url)) {
    const label = watch.label || 'Watch';
    bits.push(
      `<p class="case-watch"><a class="btn btn-primary" href="${escapeAttr(watch.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a></p>`
    );
  }
  return bits.join('\n            ');
}

function stillsHtml(show) {
  const stills = asArray(show.stills).filter((still) => still && isNonEmptyString(still.src));
  if (!stills.length) return '';
  return `<div class="case-stills">${stills
    .map(
      (still) =>
        `<figure><img src="../${escapeAttr(still.src)}" alt="${escapeAttr(still.alt || show.artist)}" loading="lazy"></figure>`
    )
    .join('')}</div>`;
}

function jsonLdFor(show) {
  const graph = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Emphasis Films', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Work', item: `${SITE}/work.html` },
        { '@type': 'ListItem', position: 3, name: `${show.artist}: ${show.title}`, item: `${SITE}/shows/${show.slug}.html` }
      ]
    }
  ];
  const embed = show.embed || {};
  if (
    isNonEmptyString(embed.url) &&
    isNonEmptyString(embed.title) &&
    isNonEmptyString(embed.description) &&
    isNonEmptyString(embed.thumbnailUrl) &&
    isNonEmptyString(embed.uploadDate)
  ) {
    graph.push({
      '@type': 'VideoObject',
      name: embed.title,
      description: embed.description,
      thumbnailUrl: embed.thumbnailUrl,
      uploadDate: embed.uploadDate,
      embedUrl: embedUrlFor({ embed }),
      url: `${SITE}/shows/${show.slug}.html`
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

function relatedHtml(show, shows) {
  const related = relatedShows(show, shows);
  const service = `<p class="case-service"><a href="${escapeAttr(serviceHref(show, '../'))}">${escapeHtml(serviceLabel(show))}</a></p>`;
  if (!related.length) return `        <section class="case-section">
            <h2>Related work</h2>
            ${service}
        </section>\n`;
  const links = related
    .map((item) => `<li><a href="${escapeAttr(item.slug)}.html">${escapeHtml(item.artist)} — ${escapeHtml(item.title)}</a></li>`)
    .join('');
  return `        <section class="case-section">
            <h2>Related work</h2>
            ${service}
            <ul class="case-list">${links}</ul>
        </section>\n`;
}

function nextShowHtml(show, studies) {
  if (studies.length < 2) return '';
  const index = studies.findIndex((item) => item.slug === show.slug);
  const next = studies[(index + 1) % studies.length];
  if (!next || next.slug === show.slug) return '';
  return `        <nav class="case-next" aria-label="Next show">
            <a href="${escapeAttr(next.slug)}.html">
                <span class="case-next-label">Next show</span>
                <span class="case-next-title">${escapeHtml(next.artist)} — ${escapeHtml(next.title)}</span>
            </a>
        </nav>\n`;
}

function caseStudyPage(show, studies) {
  const prefix = '../';
  const title = seoTitleFor(show);
  const description = seoDescriptionFor(show);
  const canonical = `${SITE}/shows/${show.slug}.html`;
  const ogImage = show.hero ? absUrl(show.hero) : `${SITE}/assets/images/hero-poster.jpg`;
  const hero = cardImage(show)
    ? `    <header class="case-hero">
        <img src="../${escapeAttr(show.hero)}" alt="${escapeAttr(show.heroAlt || show.artist)}">
    </header>
    <div class="case-title container">
        <p class="case-kicker">${escapeHtml(show.artist)}</p>
        <h1>${escapeHtml(show.title)}</h1>
    </div>`
    : heroEmbedHtml(show)
      ? `${heroEmbedHtml(show)}
    <div class="case-title container">
        <p class="case-kicker">${escapeHtml(show.artist)}</p>
        <h1>${escapeHtml(show.title)}</h1>
    </div>`
    : `    <header class="service-hero case-hero-text">
        <div class="container">
            <p class="case-kicker">${escapeHtml(show.artist)}</p>
            <h1>${escapeHtml(show.title)}</h1>
        </div>
    </header>`;

  const body = [];
  body.push(factsStrip(show));
  if (isNonEmptyString(show.roleSummary)) {
    body.push(`        <p class="case-role case-intro">${escapeHtml(show.roleSummary)}</p>\n`);
  }
  const sections = sectionsHtml(show);
  if (sections) body.push(sections);
  const watch = watchHtml(show);
  if (watch) body.push(section('Watch', watch));
  const stills = stillsHtml(show);
  if (stills) body.push(section('Stills', stills));
  const gear = listHtml(show.gear, (item) =>
    isNonEmptyString(item) ? `<li>${escapeHtml(item)}</li>` : ''
  );
  if (gear) body.push(section('Gear', gear));
  const crew = listHtml(show.crew, (person) => {
    if (!person) return '';
    const name = isNonEmptyString(person.name) ? person.name : '';
    const role = isNonEmptyString(person.role) ? person.role : '';
    if (!name && !role) return '';
    if (name && role) return `<li><strong>${escapeHtml(name)}</strong> — ${escapeHtml(role)}</li>`;
    return `<li>${escapeHtml(name || role)}</li>`;
  });
  if (crew) body.push(section('Crew', crew));
  const press = listHtml(show.press, (item) => {
    if (!item || !isNonEmptyString(item.url)) return '';
    const pub = isNonEmptyString(item.publication) ? `<span class="coverage-pub">${escapeHtml(item.publication)}</span> — ` : '';
    const label = item.title || item.url;
    return `<li>${pub}<a href="${escapeAttr(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a></li>`;
  });
  if (press) body.push(section('Press', press));
  const credits = listHtml(show.credits, (item) =>
    isNonEmptyString(item) ? `<li>${escapeHtml(item)}</li>` : ''
  );
  if (credits) body.push(section('Credits', credits));
  body.push(relatedHtml(show, studies));

  return `${headHtml({
    title,
    description,
    canonical,
    ogImage,
    prefix,
    jsonLd: jsonLdFor(show)
  })}
<body>
    <a class="skip-link" href="#content">Skip to content</a>
${navHtml(prefix, '../work.html')}

${hero}

    <main id="content" class="case-body">
        <div class="container case-container">
${body.join('\n')}        </div>
${nextShowHtml(show, studies)}    </main>

    <p class="case-contact container">For a show of your own, <a href="../index.html#contact">contact Emphasis Films</a>.</p>

${footerHtml()}

    <script src="../js/main.js"></script>
</body>
</html>
`;
}

function filterBar(shows) {
  const presentTypes = new Set();
  const years = new Set();
  const venues = [];
  shows.forEach((show) => {
    asArray(show.types).forEach((type) => presentTypes.add(type));
    yearsOf(show).forEach((year) => years.add(year));
    const venue = venueKey(show);
    const label = show.venue || (show.venues && show.venues[0]) || show.city || '';
    if (venue && !venues.some((item) => item.key === venue)) venues.push({ key: venue, label });
  });
  const types = ALLOWED_TYPES.filter((type) => presentTypes.has(type));
  const typeButtons = ['all', ...types]
    .map((type) => {
      const label = type === 'all' ? 'All work' : TYPE_LABELS[type] || type;
      return `<a class="filter-btn${type === 'all' ? ' is-active' : ''}" href="${type === 'all' ? 'work.html' : `work.html#type-${escapeAttr(type)}`}" data-filter-type="${escapeAttr(type)}">${escapeHtml(label)}</a>`;
    })
    .join('\n                    ');
  const yearButtons = ['all', ...[...years].sort((a, b) => b - a)]
    .map((year) => {
      const label = year === 'all' ? 'All years' : String(year);
      return `<a class="filter-btn${year === 'all' ? ' is-active' : ''}" href="${year === 'all' ? 'work.html' : `work.html#year-${escapeAttr(String(year))}`}" data-filter-year="${escapeAttr(String(year))}">${escapeHtml(label)}</a>`;
    })
    .join('\n                    ');

  return `            <div class="work-filters" data-work-filters>
                <div class="filter-group" role="group" aria-label="Filter by type of work">
                    ${typeButtons}
                </div>
                <div class="filter-group" role="group" aria-label="Filter by show year">
                    ${yearButtons}
                </div>
                <div class="filter-group" role="group" aria-label="Filter by venue">
                    <a class="filter-btn is-active" href="work.html" data-filter-venue="all">All venues</a>
                    ${venues.map((venue) => `<a class="filter-btn" href="work.html#venue-${escapeAttr(venue.key.replace(/[^a-z0-9]+/g, '-'))}" data-filter-venue="${escapeAttr(venue.key)}">${escapeHtml(venue.label)}</a>`).join('\n                    ')}
                </div>
            </div>
            <p class="work-filter-empty" hidden>No shows match these filters.</p>`;
}

function workPage(shows) {
  const cards = shows.map((show, index) => workCardHtml({ ...show, __lazy: index > 2 }, '')).join('\n');
  const description =
    "Emphasis Films' work — concert films, live streams, touring video, and Steadicam for artists from clubs to stadiums.";
  return `${headHtml({
    title: 'Work | Emphasis Films',
    description,
    canonical: `${SITE}/work.html`,
    ogImage: `${SITE}/assets/images/hero-poster.jpg`,
    prefix: '',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'Work | Emphasis Films',
      url: `${SITE}/work.html`,
      description
    }
  })}
<body>
    <a class="skip-link" href="#content">Skip to content</a>
${navHtml('', 'work.html')}

    <header class="service-hero">
        <div class="container">
            <h1>Work</h1>
            <p class="service-subtitle">Concert films, live streams, touring video, and Steadicam</p>
        </div>
    </header>

    <main id="content">
    <section class="work work-index">
        <div class="container">
${filterBar(shows)}
            <div class="work-grid">
${cards}
            </div>
        </div>
    </section>
    </main>

    <section class="service-cta">
        <div class="container">
            <h2>Have a show worth capturing?</h2>
            <a href="mailto:info@emphasisfilms.com" class="btn btn-primary">Get in Touch</a>
        </div>
    </section>

${footerHtml()}

    <script src="js/main.js"></script>
    <script src="js/work.js"></script>
</body>
</html>
`;
}

function sitemapXml(studies) {
  const urls = [
    `${SITE}/`,
    `${SITE}/services/live-streaming.html`,
    `${SITE}/services/concert-films.html`,
    `${SITE}/services/touring-video.html`,
    `${SITE}/services/steadicam.html`,
    `${SITE}/press.html`,
    `${SITE}/work.html`,
    ...studies.map((show) => `${SITE}/shows/${show.slug}.html`)
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((loc) => `  <url><loc>${loc}</loc></url>`).join('\n')}
</urlset>
`;
}

function galleryShows(shows, gallery) {
  return shows
    .filter((show) => asArray(show.galleries).includes(gallery))
    .sort((a, b) => {
      const oa = Number.isFinite(a.galleryOrder && a.galleryOrder[gallery])
        ? a.galleryOrder[gallery]
        : Number.isFinite(a.order)
          ? a.order
          : 9999;
      const ob = Number.isFinite(b.galleryOrder && b.galleryOrder[gallery])
        ? b.galleryOrder[gallery]
        : Number.isFinite(b.order)
          ? b.order
          : 9999;
      return oa - ob;
    });
}

function patchShowcase(rel, gallery, prefix) {
  const html = bumpCss(readFile(rel));
  const shows = galleryShows(publishedShows(loadShows()), gallery);
  const inner = shows.map((show) => workCardHtml(show, prefix)).join('\n');
  writeFile(rel, replaceMarkedBlock(html, gallery, inner));
}

function cleanStalePages(studies) {
  const dir = path.join(ROOT, 'shows');
  if (!fs.existsSync(dir)) return;
  const keep = new Set(studies.map((show) => `${show.slug}.html`));
  fs.readdirSync(dir).forEach((name) => {
    if (name.endsWith('.html') && !keep.has(name)) {
      fs.unlinkSync(path.join(dir, name));
    }
  });
}

function main() {
  const all = loadShows();
  const published = sortShows(publishedShows(all));
  const studies = caseStudyShows(all);

  writeFile('work.html', workPage(published));
  studies.forEach((show) => writeFile(`shows/${show.slug}.html`, caseStudyPage(show, studies)));
  cleanStalePages(studies);
  writeFile('sitemap.xml', sitemapXml(studies));

  patchShowcase('index.html', 'home', '');
  patchShowcase('services/live-streaming.html', 'live-streaming', '../');
  patchShowcase('services/concert-films.html', 'concert-films', '../');
  patchShowcase('services/steadicam.html', 'steadicam', '../');
  ['services/live-streaming.html', 'services/concert-films.html', 'services/steadicam.html'].forEach((rel) => {
    const html = readFile(rel);
    if (!html.includes('id="work"')) {
      writeFile(rel, html.replace('<section class="service-work">', '<section class="service-work" id="work">'));
    }
  });

  ['services/touring-video.html'].forEach((rel) => {
    writeFile(rel, bumpCss(readFile(rel)));
  });

  console.log(
    `Built work index (${published.length} shows), ${studies.length} case study page(s), and sitemap.`
  );
}

main();
