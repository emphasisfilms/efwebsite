#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const {
  ROOT,
  loadShows,
  isNonEmptyString,
  asArray,
  parseShowDate,
  ALLOWED_TYPES,
  imageExists,
  publishedShows,
  seoTitleFor,
  seoDescriptionFor
} = require('./lib');

const errors = [];

function fail(file, message) {
  errors.push(`${file}: ${message}`);
}

function checkUrl(file, field, value) {
  if (!isNonEmptyString(value)) {
    fail(file, `${field} is empty`);
    return;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      fail(file, `${field} must be http(s): ${value}`);
    }
  } catch (err) {
    fail(file, `${field} is not a valid URL: ${value}`);
  }
}

function checkImage(file, field, value) {
  if (!isNonEmptyString(value)) return;
  if (value.includes('..') || path.isAbsolute(value)) {
    fail(file, `${field} must be a repo-relative path: ${value}`);
    return;
  }
  if (!imageExists(value)) {
    fail(file, `${field} image not found: ${value}`);
  }
}

function scanForbidden(file, value, trail) {
  if (typeof value === 'string') {
    if (/emphasis\.tv/i.test(value)) {
      fail(file, `forbidden retired brand name in ${trail}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item, i) => scanForbidden(file, item, `${trail}[${i}]`));
    return;
  }
  if (value && typeof value === 'object') {
    Object.keys(value).forEach((key) => {
      if (key.startsWith('__')) return;
      scanForbidden(file, value[key], trail ? `${trail}.${key}` : key);
    });
  }
}

function validateShow(show, seen) {
  const file = show.__file || show.slug || '(unknown)';

  if (!isNonEmptyString(show.slug)) fail(file, 'missing required field: slug');
  if (!isNonEmptyString(show.artist)) fail(file, 'missing required field: artist');
  if (!isNonEmptyString(show.title)) fail(file, 'missing required field: title');

  if (isNonEmptyString(show.slug)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(show.slug)) {
      fail(file, `slug must be lowercase kebab-case: ${show.slug}`);
    }
    const expected = `${show.slug}.json`;
    if (path.basename(file) !== expected) {
      fail(file, `filename must be ${expected}`);
    }
    if (seen.has(show.slug)) fail(file, `duplicate slug: ${show.slug}`);
    seen.add(show.slug);
  }

  if (show.draft != null && typeof show.draft !== 'boolean') {
    fail(file, 'draft must be true or false');
  }
  if (show.caseStudy != null && typeof show.caseStudy !== 'boolean') {
    fail(file, 'caseStudy must be true or false');
  }

  if (show.showDate) {
    const parsed = parseShowDate(show.showDate);
    if (!parsed || parsed.error) fail(file, parsed && parsed.error ? parsed.error : 'bad showDate');
  }
  if (show.showDateEnd) {
    const parsed = parseShowDate(show.showDateEnd);
    if (!parsed || parsed.error) fail(file, parsed && parsed.error ? `showDateEnd: ${parsed.error}` : 'bad showDateEnd');
  }
  if (show.showDate && show.showDateEnd) {
    const start = parseShowDate(show.showDate);
    const end = parseShowDate(show.showDateEnd);
    if (start && end && !start.error && !end.error) {
      const a = start.year * 10000 + start.month * 100 + start.day;
      const b = end.year * 10000 + end.month * 100 + end.day;
      if (b < a) fail(file, 'showDateEnd is before showDate');
    }
  }
  if ((show.showDate || show.showDateEnd) && !isNonEmptyString(show.showDateLabel)) {
    fail(file, 'showDateLabel is required when a show date is set');
  }

  asArray(show.types).forEach((type) => {
    if (!ALLOWED_TYPES.includes(type)) {
      fail(file, `unknown type "${type}" (use ${ALLOWED_TYPES.join(', ')})`);
    }
  });

  checkImage(file, 'hero', show.hero);
  asArray(show.stills).forEach((still, i) => {
    if (!still || !isNonEmptyString(still.src)) {
      fail(file, `stills[${i}] is missing src`);
      return;
    }
    checkImage(file, `stills[${i}].src`, still.src);
  });

  if (show.watch) {
    if (show.watch.url) checkUrl(file, 'watch.url', show.watch.url);
    if (show.watch.embedUrl) checkUrl(file, 'watch.embedUrl', show.watch.embedUrl);
  }
  if (show.embed) {
    if (!isNonEmptyString(show.embed.url)) fail(file, 'embed.url is required when embed is set');
    else checkUrl(file, 'embed.url', show.embed.url);
    if (!isNonEmptyString(show.embed.title)) fail(file, 'embed.title is required when embed is set');
  }

  asArray(show.press).forEach((item, i) => {
    if (!item || !isNonEmptyString(item.url)) {
      fail(file, `press[${i}] is missing url`);
      return;
    }
    checkUrl(file, `press[${i}].url`, item.url);
  });

  if (show.caseStudy === true && show.draft !== true) {
    if (!isNonEmptyString(show.roleSummary)) {
      fail(file, 'caseStudy shows need roleSummary');
    }
  }

  if (show.story) {
    fail(file, 'story.challenge/approach/result is retired; use optional sections with show-specific headings');
  }

  asArray(show.sections).forEach((item, i) => {
    if (!item || !isNonEmptyString(item.heading) || !isNonEmptyString(item.body)) {
      fail(file, `sections[${i}] needs a heading and body`);
    }
  });

  const blocks = [];
  if (isNonEmptyString(show.roleSummary)) blocks.push(['roleSummary', show.roleSummary]);
  asArray(show.sections).forEach((item, i) => {
    if (item && isNonEmptyString(item.body)) blocks.push([`sections[${i}]`, item.body]);
  });
  for (let i = 0; i < blocks.length; i += 1) {
    for (let j = i + 1; j < blocks.length; j += 1) {
      const score = overlapScore(blocks[i][1], blocks[j][1]);
      if (score >= 0.45) {
        fail(file, `${blocks[i][0]} and ${blocks[j][0]} overlap (${score.toFixed(2)}); state each fact once`);
      }
    }
  }

  const crewKeys = new Set();
  asArray(show.crew).forEach((person, i) => {
    if (!person) return;
    const key = `${(person.name || '').trim().toLowerCase()}|${(person.role || '').trim().toLowerCase()}`;
    if (crewKeys.has(key)) fail(file, `crew[${i}] duplicates another crew line`);
    crewKeys.add(key);
    if (isNonEmptyString(person.name)) {
      const name = person.name.trim().toLowerCase();
      const prose = blocks.map((block) => block[1].toLowerCase()).join(' ');
      if (prose.includes(name) && isNonEmptyString(person.role) && prose.includes(person.role.trim().toLowerCase())) {
        fail(file, `crew[${i}] repeats a name and role already stated in the body`);
      }
    }
  });

  scanForbidden(file, show, '');
}

function words(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 3);
}

function overlapScore(a, b) {
  const left = new Set(words(a));
  const right = new Set(words(b));
  if (!left.size || !right.size) return 0;
  let shared = 0;
  left.forEach((word) => {
    if (right.has(word)) shared += 1;
  });
  return shared / Math.min(left.size, right.size);
}

function main() {
  const shows = loadShows();
  if (!shows.length) {
    console.error('No show files found in content/shows');
    process.exit(1);
  }

  const seen = new Set();
  shows.forEach((show) => {
    try {
      validateShow(show, seen);
    } catch (err) {
      fail(show.__file, err.message);
    }
  });

  const contentDir = path.join(ROOT, 'content');
  const walk = (dir) => {
    fs.readdirSync(dir).forEach((name) => {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (/\.(json|md|txt)$/i.test(name)) {
        const text = fs.readFileSync(full, 'utf8');
        if (/emphasis\.tv/i.test(text)) {
          fail(path.relative(ROOT, full), 'forbidden retired brand name');
        }
      }
    });
  };
  if (fs.existsSync(contentDir)) walk(contentDir);

  const titles = new Map();
  const descriptions = new Map();
  publishedShows(shows).filter((show) => show.caseStudy).forEach((show) => {
    const title = seoTitleFor(show);
    const description = seoDescriptionFor(show);
    if (title.length > 70) fail(show.__file, `title tag is ${title.length} characters; keep it at 70 or under`);
    if (description.length < 50 || description.length > 160) {
      fail(show.__file, `meta description is ${description.length} characters; keep it between 50 and 160`);
    }
    if (titles.has(title)) fail(show.__file, `duplicate title tag also used by ${titles.get(title)}`);
    if (descriptions.has(description)) fail(show.__file, `duplicate meta description also used by ${descriptions.get(description)}`);
    titles.set(title, show.__file);
    descriptions.set(description, show.__file);
  });

  if (errors.length) {
    console.error(`Validation failed (${errors.length}):`);
    errors.forEach((line) => console.error(`  - ${line}`));
    process.exit(1);
  }

  console.log(`Validated ${shows.length} show file(s).`);
}

main();
