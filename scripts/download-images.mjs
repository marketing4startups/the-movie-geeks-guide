import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const films = JSON.parse(await fs.readFile(path.join(root, 'data', 'empire-raw.json'), 'utf8'));

const slug = (text) =>
  text
    .normalize('NFKD')
    .replace(/['’]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();

const outDir = path.join(root, 'assets', 'stills');
await fs.mkdir(outDir, { recursive: true });

let done = 0;
async function download(film) {
  const filename = `${String(film.rank).padStart(3, '0')}-${slug(film.title)}.jpg`;
  const destination = path.join(outDir, filename);
  const source = film.image.replace('w=900', 'w=1400').replace('q=80', 'q=78');

  try {
    await fs.access(destination);
    console.log(`skip  ${film.rank} ${filename}`);
    return filename;
  } catch {}

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(source, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36',
          accept: 'image/jpeg,image/*;q=0.9,*/*;q=0.8',
        },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 1000) throw new Error(`Suspiciously small image (${buffer.length} bytes)`);
      await fs.writeFile(destination, buffer);
      done += 1;
      console.log(`saved ${film.rank} ${filename} (${Math.round(buffer.length / 1024)} KB)`);
      return filename;
    } catch (error) {
      if (attempt === 3) {
        console.error(`FAIL  ${film.rank} ${film.title}: ${error.message}`);
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
}

const queue = [...films];
const filenames = new Map();
async function worker() {
  while (queue.length) {
    const film = queue.shift();
    const filename = await download(film);
    if (filename) filenames.set(film.rank, filename);
  }
}

await Promise.all(Array.from({ length: 5 }, worker));
for (const film of films) {
  film.imageFile = filenames.get(film.rank) ?? '';
}
await fs.writeFile(path.join(root, 'data', 'empire-with-images.json'), JSON.stringify(films, null, 2));
console.log(`\nDownloaded ${done} new images. ${filenames.size}/100 available.`);
