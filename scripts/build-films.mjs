import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const rawFilms = JSON.parse(await fs.readFile(path.join(root, 'data', 'empire-with-images.json'), 'utf8'));

const editorial = [
  { rank: 1, genres: ['Thriller', 'Adventure'], note: 'The original summer blockbuster, and still the template for tension: a shark you barely see, a town you fully believe.' },
  { rank: 2, genres: ['Crime', 'Drama'], note: 'A family saga that turned crime into opera, with Brando, Pacino and a script that never wastes a line.' },
  { rank: 3, genres: ['Drama'], note: 'A prison drama that earns every ounce of its hope. Quiet, patient and impossible to shake.' },
  { rank: 4, genres: ['Sci-Fi', 'Adventure'], note: 'The sequel that deepened the myth, darkened the sky and gave cinema one of its most quoted revelations.' },
  { rank: 5, genres: ['Sci-Fi', 'Action'], note: 'Cameron swaps horror for full-throttle action and somehow makes Ripley even more formidable.' },
  { rank: 6, genres: ['Sci-Fi', 'Thriller'], note: 'A heist movie that folds architecture into dreams; Nolan’s most audacious puzzle still lands with a kick.' },
  { rank: 7, genres: ['Crime', 'Drama'], note: 'Scorsese’s seductive, propulsive tour through mob life, with every needle drop and freeze-frame firing.' },
  { rank: 8, genres: ['Sci-Fi', 'Adventure'], note: 'The original galaxy far, far away. A serial adventure that rewired the blockbuster for good.' },
  { rank: 9, genres: ['Fantasy', 'Adventure'], note: 'Middle-earth arrives fully formed: a patient, beautiful beginning to the greatest fantasy trilogy.' },
  { rank: 10, genres: ['Action', 'Crime'], note: 'A crime epic wearing a cape, anchored by Ledger’s chaos and a city worth saving.' },
  { rank: 11, genres: ['Crime', 'Drama'], note: 'Tarantino’s mosaic of hitmen, dance floors and divine intervention made cool feel dangerous again.' },
  { rank: 12, genres: ['Sci-Fi', 'Comedy'], note: 'A time-travel contraption with a perfect comic engine and a finale that still gets applause.' },
  { rank: 13, genres: ['Adventure', 'Sci-Fi'], note: 'The dinosaurs still look real because Spielberg makes you feel their weight, breath and hunger.' },
  { rank: 14, genres: ['Adventure', 'Action'], note: 'The ultimate pulp adventure: a fedora, a whip, and not a single wasted set piece.' },
  { rank: 15, genres: ['Sci-Fi', 'Thriller'], note: 'Neon noir that asks what it means to be human while making the future look impossibly beautiful.' },
  { rank: 16, genres: ['Crime', 'Drama'], note: 'A dual timeline of rise and ruin that turns family legacy into American tragedy.' },
  { rank: 17, genres: ['Horror', 'Sci-Fi'], note: 'Confined, tactile and merciless, with a monster that rewrote what sci-fi horror could do.' },
  { rank: 18, genres: ['Sci-Fi', 'Action'], note: 'A sequel with a bigger heart and better action; the T-1000 remains a watershed of visual effects.' },
  { rank: 19, genres: ['Sci-Fi', 'Drama'], note: 'Nolan’s father-daughter odyssey through relativity and dust, built around one of cinema’s loudest silences.' },
  { rank: 20, genres: ['Crime', 'Thriller'], note: 'The coffee shop, the bank shootout, the city at night: Mann’s crime epic is all texture and tension.' },
  { rank: 21, genres: ['Fantasy', 'Adventure'], note: 'A three-hour farewell that earns its tears and its triumph, from Pelennor Fields to the Grey Havens.' },
  { rank: 22, genres: ['Sci-Fi', 'Action'], note: 'A pop-philosophical action landmark that made bullet time a household phrase.' },
  { rank: 23, genres: ['Action', 'Thriller'], note: 'A barefoot everyman, one tower, and the gold standard for action-movie economy.' },
  { rank: 24, genres: ['Drama', 'History'], note: 'A frontier epic of oil, greed and monstrous ambition, with Day-Lewis at his most volcanic.' },
  { rank: 25, genres: ['Sci-Fi', 'Adventure'], note: 'Cinema as cosmic experience: silent, precise and still daring audiences to look up.' },
  { rank: 26, genres: ['Action', 'Drama'], note: 'Sword-and-sandal spectacle rebuilt for the modern era, powered by Crowe’s wounded fury.' },
  { rank: 27, genres: ['Thriller', 'Drama'], note: 'A social thriller that slides between farce, horror and tragedy without ever losing its grip.' },
  { rank: 28, genres: ['War', 'Drama'], note: 'The Vietnam War as a descent into a beautiful, mad river of a movie.' },
  { rank: 29, genres: ['Drama', 'Crime'], note: 'One room, twelve men and a masterclass in dialogue, doubt and dramatic pressure.' },
  { rank: 30, genres: ['Romance', 'Drama'], note: 'The most quotable romance ever made, and a perfect lesson in grown-up heartbreak.' },
  { rank: 31, genres: ['Horror', 'Sci-Fi'], note: 'Paranoia, practical effects and a snowbound stage for one of horror’s most brilliant interrogations of trust.' },
  { rank: 32, genres: ['Crime', 'Thriller'], note: 'A rain-soaked murder mystery that ends in a box, a question and a century of nightmares.' },
  { rank: 33, genres: ['Fantasy', 'Adventure'], note: 'Helm’s Deep alone would make it essential; the trilogy’s emotional architecture seals it.' },
  { rank: 34, genres: ['Horror', 'Thriller'], note: 'The Overlook is the villain, and Kubrick’s icy geometries get under your skin.' },
  { rank: 35, genres: ['Action', 'Sci-Fi'], note: 'A two-hour chase that keeps finding new ways to roar, with Furiosa at its center.' },
  { rank: 36, genres: ['Action', 'Crime'], note: 'Surfing, skydiving and bank robberies, shot with a romanticism that makes every risk feel alive.' },
  { rank: 37, genres: ['Drama', 'Thriller'], note: 'A generation’s frustration turned into a punchline, with a twist that reframes everything before it.' },
  { rank: 38, genres: ['Western', 'Adventure'], note: 'Leone’s operatic western, a tumbleweed epic with a Mexican standoff for the ages.' },
  { rank: 39, genres: ['Adventure', 'Drama'], note: 'Sweeping desert vistas and a portrait of a man undone by his own myth.' },
  { rank: 40, genres: ['Mystery', 'Drama'], note: 'A dream that curdles into nightmare; Lynch’s masterpiece rewards surrender, not explanation.' },
  { rank: 41, genres: ['Drama', 'History'], note: 'Spielberg at his most sober and searching, finding unbearable grace inside history’s darkest chapter.' },
  { rank: 42, genres: ['War', 'Drama'], note: 'The Omaha Beach sequence changed war cinema, but the film’s moral inquiry is just as enduring.' },
  { rank: 43, genres: ['Musical', 'Romance'], note: 'A musical that sings about compromise and still leaves room for a bittersweet second chance.' },
  { rank: 44, genres: ['Crime', 'Drama'], note: 'Scorsese and De Niro turn New York’s night into a lonely, volatile state of mind.' },
  { rank: 45, genres: ['Romance', 'Drama'], note: 'A love story about timing, distance and the lives we don’t live; quiet, wise and quietly devastating.' },
  { rank: 46, genres: ['Drama', 'Music'], note: 'A two-hander about ambition and abuse that makes drumming feel like a blood sport.' },
  { rank: 47, genres: ['Drama', 'Fantasy'], note: 'A small-town story that has become a permanent seasonal ritual and an argument for every life.' },
  { rank: 48, genres: ['Action', 'Sci-Fi'], note: 'The blockbuster as tragedy, ending on a silence that a generation heard together.' },
  { rank: 49, genres: ['Horror', 'Thriller'], note: 'Hitchcock’s shower scene rewired audience expectation and made the motel a permanent danger zone.' },
  { rank: 50, genres: ['Crime', 'Thriller'], note: 'A modern western where violence is a force of nature and the sheriff can only watch.' },
  { rank: 51, genres: ['Mystery', 'Thriller'], note: 'A single room, a courtyard and the giddy suspense of neighbors glimpsed at the wrong moment.' },
  { rank: 52, genres: ['Drama', 'Mystery'], note: 'The film that made cinema ask questions about itself, with Welles’ shadow looming over all of it.' },
  { rank: 53, genres: ['Mystery', 'Thriller'], note: 'Obsession rendered in color and vertigo, Hitchcock’s personal and most hypnotic film.' },
  { rank: 54, genres: ['Horror', 'Thriller'], note: 'Horror as diagnosis, turning politeness into menace and giving the audience a hero worth rooting for.' },
  { rank: 55, genres: ['Comedy', 'Action'], note: 'The cop-movie rulebook taken apart with love, a pint and some of the best edits in comedy.' },
  { rank: 56, genres: ['Animation', 'Fantasy'], note: 'Miyazaki’s spirit world is as beautiful as it is strange, and Chihiro’s courage is its true magic.' },
  { rank: 57, genres: ['Action', 'Drama'], note: 'Kurosawa’s template for the team-up movie, with mud, swords and real moral weight.' },
  { rank: 58, genres: ['Romance', 'Drama'], note: 'Colossal romance meets catastrophic spectacle; the ship may sink, but the movie refuses to go under.' },
  { rank: 59, genres: ['Horror', 'Drama'], note: 'The horror classic that treats faith, guilt and parenthood with as much seriousness as the demon.' },
  { rank: 60, genres: ['Crime', 'Comedy'], note: 'A snowbound crime story where kindness and carnage share the same flat, funny voice.' },
  { rank: 61, genres: ['Drama', 'History'], note: 'Fincher, Sorkin and a ticking score turn a website’s origin story into a portrait of alienation.' },
  { rank: 62, genres: ['Romance', 'Sci-Fi'], note: 'A romance built from memory’s wreckage, inventive and aching in equal measure.' },
  { rank: 63, genres: ['Comedy', 'Crime'], note: 'A slacker detective story with zero stakes, infinite quotability and The Dude as a state of mind.' },
  { rank: 64, genres: ['Drama', 'History'], note: 'A three-hour moral bomb of a biopic, driven by performance, editing and the sound of history.' },
  { rank: 65, genres: ['Action', 'Sci-Fi'], note: 'A jungle action gem that tightens into a duel between brawn and a better hunter.' },
  { rank: 66, genres: ['Adventure', 'Action'], note: 'Father-son bickering, Holy Grail adventure and the warmest send-off the original trilogy could ask for.' },
  { rank: 67, genres: ['Drama', 'Crime'], note: 'A block, a heatwave and a moral fuse; Spike Lee’s masterpiece still lands like a thunderclap.' },
  { rank: 68, genres: ['Action', 'Sci-Fi'], note: 'A decade of storytelling cashed in for catharsis, payoffs and the biggest opening-day crowd in history.' },
  { rank: 69, genres: ['Horror', 'Drama'], note: 'A grief-haunted monster story where the scariest thing in the room is what a parent cannot say.' },
  { rank: 70, genres: ['Sci-Fi', 'Thriller'], note: 'A dystopia with no future and camerawork that never blinks; hope becomes a single long take.' },
  { rank: 71, genres: ['Sci-Fi', 'Drama'], note: 'First contact as an act of listening, with Amy Adams carrying the film’s enormous quiet.' },
  { rank: 72, genres: ['Drama', 'Mystery'], note: 'A valley of lost souls, frogs and regret, held together by a filmmaker’s reckless, beating heart.' },
  { rank: 73, genres: ['Animation', 'Family'], note: 'Shakespeare, savannah and the circle of life; Disney animation at its most mythic.' },
  { rank: 74, genres: ['Drama', 'Comedy'], note: 'Edinburgh’s underbelly set to a killer soundtrack, with Boyle turning addiction into pure visual electricity.' },
  { rank: 75, genres: ['Thriller', 'Horror'], note: 'A procedural that becomes a psychological cage match, and a heroine who refuses to be prey.' },
  { rank: 76, genres: ['Comedy', 'Drama'], note: 'Tarantino’s elegy for a Los Angeles that never was, with a third act that rewrites the night.' },
  { rank: 77, genres: ['Romance', 'Drama'], note: 'Unfulfilled desire, rain-streaked corridors and a love story told in glances and restraint.' },
  { rank: 78, genres: ['Comedy', 'Fantasy'], note: 'An anarchic supernatural comedy where the banter is as memorable as the proton streams.' },
  { rank: 79, genres: ['Comedy', 'Family'], note: 'The rare sequel that improves on joy: funny, kind and almost absurdly well made.' },
  { rank: 80, genres: ['Animation', 'Action'], note: 'Animation broke open, and Miles Morales swung through with the best visual grammar in years.' },
  { rank: 81, genres: ['Sci-Fi', 'Comedy'], note: 'Maximalist, silly and sincere, a multiverse story that uses chaos to talk about family.' },
  { rank: 82, genres: ['Romance', 'Drama'], note: 'A forbidden love set against immense country, played with aching restraint by Ledger and Gyllenhaal.' },
  { rank: 83, genres: ['War', 'Thriller'], note: 'Tarantino’s war-torn cinema of suspense, rewriting history one unforgettable scene at a time.' },
  { rank: 84, genres: ['Fantasy', 'Drama'], note: 'A fairy tale under fascism, where imagination is both a refuge and a weapon.' },
  { rank: 85, genres: ['Drama', 'Sport'], note: 'The underdog story that wrote its own legend, with a final bell that feels like a beginning.' },
  { rank: 86, genres: ['Comedy', 'Drama'], note: 'A mother-daughter coming-of-age story that understands how love and friction coexist.' },
  { rank: 87, genres: ['Drama', 'Sport'], note: 'Scorsese and De Niro strip boxing down to self-loathing and black-and-white poetry.' },
  { rank: 88, genres: ['Drama', 'Romance'], note: 'A tactile, sensual drama where desire, power and music become impossible to separate.' },
  { rank: 89, genres: ['Thriller', 'Comedy'], note: 'A razor-sharp satire of status and emptiness, with Bale’s performance as its immaculate surface.' },
  { rank: 90, genres: ['Comedy', 'Fantasy'], note: 'A comic time loop that turns into one of the most quietly profound films about becoming better.' },
  { rank: 91, genres: ['Comedy', 'Drama'], note: 'Anderson’s pastel confection hides a melancholy history; Fiennes turns it into a grand performance.' },
  { rank: 92, genres: ['Drama'], note: 'A rebellion inside a locked ward, with Nicholson’s grin and Fletcher’s calm making the stakes unbearable.' },
  { rank: 93, genres: ['Drama', 'Romance'], note: 'Two lonely people in a foreign city, a karaoke machine, and a whisper we never quite hear.' },
  { rank: 94, genres: ['Drama'], note: 'Three chapters of a life, tender and precise, with identity, desire and survival all held in a gaze.' },
  { rank: 95, genres: ['Mystery', 'Thriller'], note: 'A mystery told backward, putting the audience in the detective’s fractured mind.' },
  { rank: 96, genres: ['Sci-Fi', 'Family'], note: 'A child’s friendship with a visitor from elsewhere, and Spielberg’s most direct line to wonder.' },
  { rank: 97, genres: ['Comedy', 'Fantasy'], note: 'A toy commercial turned witty, colorful inquiry into gender and selfhood, with Gerwig in full command.' },
  { rank: 98, genres: ['Romance', 'Comedy'], note: 'The romantic comedy as a decade-spanning conversation, built on chemistry and one perfect script.' },
  { rank: 99, genres: ['Romance', 'Drama'], note: 'A love story at a distance, every frame painted, every glance an act of devotion.' },
  { rank: 100, genres: ['Sci-Fi', 'Adventure'], note: 'A world-builder’s dream of Pandora, showing technology can make spectacle feel like discovery.' },
];

const splitNames = (value) =>
  value
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);

const roman = (value) => ['I', 'II', 'III', 'IV', 'V'][value - 1] ?? String(value);

const films = rawFilms
  .map((film) => {
    const meta = editorial.find((entry) => entry.rank === film.rank);
    if (!meta) throw new Error(`Missing editorial data for rank ${film.rank}`);
    const decade = Math.floor(film.year / 10) * 10;
    const reviewId = film.imageFile.replace(/\.[^.]+$/, '');
    return {
      rank: film.rank,
      title: film.title,
      year: film.year,
      decade: `${decade}s`,
      director: film.director.replace(/\s*,\s*/g, ', '),
      cast: splitNames(film.starring),
      genres: meta.genres,
      note: meta.note,
      image: `assets/stills/${film.imageFile}`,
      review: `reviews/${reviewId}.html`,
      href: 'https://www.empireonline.com/movies/features/best-movies-2/',
    };
  })
  .sort((a, b) => a.rank - b.rank);

const banner = '/* Generated from a reader-voted poll of the 100 best movies of all time (November 2026). */';
await fs.writeFile(path.join(root, 'data', 'films.json'), JSON.stringify(films, null, 2));
await fs.writeFile(
  path.join(root, 'data', 'films.js'),
  `${banner}\nwindow.MGG_FILMS = ${JSON.stringify(films, null, 2)};\n`,
);
console.log(`Built ${films.length} films. Genres: ${[...new Set(films.flatMap((film) => film.genres))].sort().join(', ')}`);
console.log(`Directors: ${new Set(films.map((film) => film.director)).size}; decades: ${[...new Set(films.map((film) => film.decade))].join(', ')}`);
