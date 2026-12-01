import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = await fs.readFile(path.join(root, 'index.html'), 'utf8');

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const weekLabel = (iso) => {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return null;
  return `${day} ${monthNames[month - 1]} ${year}`;
};

const errors = [];
const section = html.match(/<section class="cinema" id="cinema"[\s\S]*?<\/section>/)?.[0];

if (!section) {
  errors.push('Missing the cinema section (#cinema) on index.html.');
} else {
  const title = section.match(/id="cinema-title"[\s\S]*?<\/h2>/)?.[0]
    ?.replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!title || !/New in cinemas/i.test(title) || !/this week/i.test(title)) {
    errors.push('The cinema heading should read "New in cinemas this week."');
  }

  const lead = /<article class="cinema-lead"/.test(section);
  const cards = [...section.matchAll(/<li class="cinema-card"/g)].length;

  if (!lead) errors.push('Missing the lead cinema release card.');
  if (cards !== 4) errors.push(`Expected 4 supporting cinema cards, found ${cards}.`);

  const leadDate = section.match(/<time class="cinema-lead-date" datetime="([^"]+)"/)?.[1];
  const cardDates = [...section.matchAll(/<div class="cinema-card-top">\s*<time datetime="([^"]+)"/g)].map(
    (match) => match[1],
  );

  if (!leadDate) errors.push('The lead release is missing its date.');
  if (cardDates.length !== 4) errors.push(`Expected 4 dated cinema cards, found ${cardDates.length}.`);

  const dates = new Set([leadDate, ...cardDates].filter(Boolean));
  if (dates.size !== 1) errors.push(`Cinema releases should share one date, found: ${[...dates].join(', ')}.`);

  if (leadDate) {
    const label = weekLabel(leadDate);
    if (!label) errors.push(`The lead release date "${leadDate}" is not a valid date.`);
    else if (!section.includes(`Week of ${label}`)) {
      errors.push(`The cinema section is missing the week label "Week of ${label}".`);
    }
  }

  const titles = [...section.matchAll(/<h3[^>]*>([\s\S]*?)<\/h3>/g)].map((match) =>
    match[1]
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim(),
  );

  if (titles.length !== 5) errors.push(`Expected 5 cinema release titles, found ${titles.length}.`);
  if (new Set(titles).size !== titles.length) errors.push('Cinema release titles should be unique.');

  if (!/href="#cinema"/.test(html)) errors.push('The footer navigation is missing the #cinema link.');
  if (!/US theatrical release dates/i.test(section)) errors.push('The cinema section is missing its release-date note.');
}

if (errors.length) {
  console.error('Cinema check failed:');
  errors.forEach((error) => console.error(`- ${error}`));
  process.exit(1);
}

const checkedSection = html.match(/<section class="cinema" id="cinema"[\s\S]*?<\/section>/)?.[0] || '';
const checkedDate = checkedSection.match(/<time class="cinema-lead-date" datetime="([^"]+)"/)?.[1];
const checkedLabel = checkedDate ? weekLabel(checkedDate) : null;

console.log(
  `Cinema check passed: 5 releases${checkedLabel ? ` for the week of ${checkedLabel}` : ''}, heading, week label, release note and footer link valid.`,
);
