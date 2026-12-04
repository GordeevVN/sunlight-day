// Генератор компактной базы городов для поиска и привязки клика к ближайшему городу.
//
// Данные: GeoNames (https://www.geonames.org), лицензия CC BY 4.0.
// Нужны два файла из https://download.geonames.org/export/dump/:
//   cities15000.txt        (34 тыс. городов с населением от 15 тыс.)
//   alternateNamesV2.txt   (~790 МБ, нужен только для русских названий)
//
// Запуск:
//   node tools/build-cities.mjs [cities15000.txt] [alternateNamesV2.txt] [src/city-db.js]

import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const [citiesPath = 'cities15000.txt', altPath = 'alternateNamesV2.txt', outPath = 'src/city-db.js'] =
  process.argv.slice(2);

if (!fs.existsSync(citiesPath)) {
  console.error(`Нет файла ${citiesPath}. Скачайте cities15000.zip с download.geonames.org и распакуйте.`);
  process.exit(1);
}

/* ---------- 1. русские названия из alternateNamesV2 ---------- */
const ruNames = new Map(); // geonameid -> { name, preferred }
let altLines = 0;

if (fs.existsSync(altPath)) {
  const rl = readline.createInterface({
    input: fs.createReadStream(altPath, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    altLines++;
    // id, geonameid, isolanguage, name, isPreferredName, isShortName, isColloquial, isHistoric, from, to
    const f = line.split('\t');
    if (f[2] !== 'ru') continue;
    if (f[7] === '1') continue; // историческое название
    const name = (f[3] || '').trim();
    if (!name || !/[\u0400-\u04FF]/.test(name)) continue;
    const id = f[1];
    const preferred = f[4] === '1';
    const prev = ruNames.get(id);
    if (!prev || (preferred && !prev.preferred)) ruNames.set(id, { name, preferred });
  }
  console.log(`alternateNames: ${altLines.toLocaleString('ru-RU')} строк, ${ruNames.size.toLocaleString('ru-RU')} русских названий`);
} else {
  console.warn(`Нет файла ${altPath} — русские названия будут взяты эвристикой из alternatenames.`);
}

/* ---------- 2. города ---------- */
const rows = fs
  .readFileSync(citiesPath, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    const f = line.split('\t');
    return {
      id: f[0],
      name: f[1],
      alt: f[3],
      lat: +f[4],
      lon: +f[5],
      cc: f[8],
      pop: +f[14],
    };
  });

const cyrillic = (s) => {
  const parts = s.split(',');
  // без пометок вроде «(город)» и служебных слов
  return parts
    .map((x) => x.trim())
    .filter((x) => /^[\u0400-\u04FF][\u0400-\u04FF\s'’.-]*$/.test(x) && x.length > 1);
};

let withRu = 0;
const out = [];

for (const c of rows) {
  let ru = ruNames.get(c.id)?.name || '';
  if (!ru) {
    const variants = cyrillic(c.alt);
    // предпочитаем вариант с русскими буквами, затем самый короткий
    variants.sort((a, b) => {
      const score = (x) => (/[ыэёъ]/i.test(x) ? 0 : 1) * 100 + x.length;
      return score(a) - score(b);
    });
    ru = variants[0] || '';
  }
  if (ru) withRu++;

  const lat = c.lat.toFixed(3);
  const lon = c.lon.toFixed(3);
  const popK = Math.max(0, Math.round(c.pop / 1000));
  const en = c.name.replace(/\t/g, ' ').replace(/\n/g, ' ');
  const name = (ru || en).replace(/\t/g, ' ').replace(/\n/g, ' ');

  out.push(`${name}\t${lat}\t${lon}\t${c.cc}\t${popK}\t${en}`);
}

out.sort((a, b) => Number(b.split('\t')[4]) - Number(a.split('\t')[4]));

const raw = out.join('\n');
const escaped = raw.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${');

const header = `// Сгенерировано tools/build-cities.mjs. Не править вручную.
// Источник: GeoNames (https://www.geonames.org), лицензия CC BY 4.0.
// Формат записи: название\\tширота\\tдолгота\\tкод страны\\tнаселение (тыс.)\\tанглийское название.
// Всего городов: ${out.length}, из них с русским названием: ${withRu}.
`;

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(
  outPath,
  `${header}export const CITY_DB_RAW = \`${escaped}\`;\n`,
  'utf8'
);

const bytes = fs.statSync(outPath).size;
console.log(`Городов: ${out.length}, с русским названием: ${withRu}`);
console.log(`Записано ${outPath}: ${(bytes / 1024 / 1024).toFixed(2)} МБ`);
