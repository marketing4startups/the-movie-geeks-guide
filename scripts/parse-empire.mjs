import fs from 'node:fs';

const file = 'C:/Users/dnmma/.local/share/opencode/tool-output/tool_1e45fbc36001AAU7C3jqH8Sehi';
const raw = fs.readFileSync(file, 'utf8');

const heading = /^## \*\*(\d+)\)\s+(.+?)\s*\((\d{4})\)?/gm;
const matches = [...raw.matchAll(heading)];

const films = matches.map((match, index) => {
  const [, rank, title, year] = match;
  const start = match.index + match[0].length;
  const end = index + 1 < matches.length ? matches[index + 1].index : raw.length;
  const chunk = raw.slice(start, end);
  const image = chunk.match(/!\[[^\]]*\]\((\S+?)\)/)?.[1] ?? '';
  const director = chunk.match(/\*\*Directors?:\*\*\s*(.+)/)?.[1]?.trim() ?? '';
  const starring = chunk.match(/\*\*Starring:\*\*\s*(.+)/)?.[1]?.trim() ?? '';
  let synopsis = chunk
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\*\*Directors?:\*\*.*/g, '')
    .replace(/\*\*Starring:\*\*.*/g, '')
    .replace(/Streaming on:[\s\S]*/g, '')
    .trim();
  synopsis = synopsis.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim();

  return {
    rank: Number(rank),
    title: title.replace(/\*/g, '').trim(),
    year: Number(year),
    image: image.replace('w=2560', 'w=900'),
    director,
    starring,
    synopsis,
  };
});

films.sort((a, b) => a.rank - b.rank);
fs.mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../data/empire-raw.json', import.meta.url), JSON.stringify(films, null, 2));
console.log(`Parsed ${films.length} films`);
console.log(films.slice(0, 3).map(({ rank, title, year }) => `${rank}. ${title} (${year})`).join('\n'));
console.log(films.slice(-3).map(({ rank, title, year }) => `${rank}. ${title} (${year})`).join('\n'));
