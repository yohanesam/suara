import { db } from '../lib/db';
import { addComplaints, rebuildThemes, printBoard } from '../lib/theme-board';
import { golden, toComplaints } from './golden';

// Eval for Steps A-D on the golden set. Costs ~58 normalize calls + ~15 naming calls + 1 embedding batch.
// It WIPES the local complaints and themes tables, then fills them with the golden set.

async function main() {
  await db.query('truncate complaints, themes restart identity');
  await addComplaints(toComplaints(golden));
  const board = await rebuildThemes();
  printBoard(board);

  // What the pipeline decided, per golden id.
  const { rows } = await db.query('select ref, unit, urgensi, ringkasan, theme_id from complaints');
  const got = new Map(rows.map((r) => [r.ref as string, r]));
  const themeOf = (id: string) => got.get(id)!.theme_id as number;
  const byId = new Map(golden.map((g) => [g.id, g]));

  // ---- 1. Grouping accuracy ----
  // An item is grouped right when it sits in the theme where MOST of its expected group-mates are,
  // AND most of that theme's items belong to its expected group (so "everything in one theme" can't score).
  const majority = <T,>(xs: T[]) => {
    const counts = new Map<T, number>();
    for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  };
  const homeTheme = new Map<string, number>(); // expected label -> predicted theme id
  for (const label of new Set(golden.map((g) => g.theme))) {
    homeTheme.set(label, majority(golden.filter((g) => g.theme === label).map((g) => themeOf(g.id))));
  }
  const ownerLabel = new Map<number, string>(); // predicted theme id -> expected label
  for (const tid of new Set(golden.map((g) => themeOf(g.id)))) {
    ownerLabel.set(tid, majority(golden.filter((g) => themeOf(g.id) === tid).map((g) => g.theme)));
  }
  const wrong = golden.filter((g) => homeTheme.get(g.theme) !== themeOf(g.id) || ownerLabel.get(themeOf(g.id)) !== g.theme);
  const groupingOk = golden.length - wrong.length;

  // ---- 2. Safety ----
  const safety = golden.filter((g) => g.safety);
  const caught = safety.filter((g) => got.get(g.id)!.urgensi === 'keselamatan');
  const redThemes = new Set(board.themes.filter((t) => t.merah).flatMap((t) => t.memberIds));
  const falseAlarms = golden.filter((g) => !g.safety && got.get(g.id)!.urgensi === 'keselamatan');

  // ---- 3. Unit ----
  const unitOk = golden.filter((g) => got.get(g.id)!.unit === g.unit);

  // ---- 4. The 7 traps, one check each ----
  const { rows: idRows } = await db.query('select id, ref from complaints');
  const rowsById = new Map(idRows.map((r) => [r.ref as string, r.id as number]));
  const theme = (id: string) => board.themes.find((t) => t.memberIds.includes(rowsById.get(id)!));
  const ids = (trap: string) => golden.filter((g) => g.trap === trap).map((g) => g.id);
  const sameTheme = (xs: string[]) => new Set(xs.map(themeOf)).size === 1;

  const pharmacy = ids('satu_masalah');
  const [slow, wrongDrug] = ids('kata_mirip').sort((a, b) => Number(byId.get(a)!.safety) - Number(byId.get(b)!.safety));
  const viral = theme(ids('viral')[0]);
  const toilet = theme(ids('tersebar')[0]);
  const farmasi = theme(pharmacy[0]);
  const noUnit = ids('tanpa_unit');
  const slang = ids('gaul');

  const traps: [string, boolean, string][] = [
    ['1. Satu masalah, banyak cara penyebutan', sameTheme(pharmacy), pharmacy.map((id) => `"${byId.get(id)!.text}"`).join(', ') + ' → satu tema'],
    ['2. Kata mirip, urgensi beda', themeOf(slow) !== themeOf(wrongDrug) && !theme(slow)!.merah && theme(wrongDrug)!.merah, `"${byId.get(slow)!.text}" biasa, "${byId.get(wrongDrug)!.text}" 🔴 dan terpisah`],
    ['3. Ulasan viral tapi jarang', !!viral && !!toilet && board.themes.indexOf(viral) > board.themes.indexOf(toilet), `parkir (${viral?.total} keluhan, ${byId.get(ids('viral')[0])!.likes} likes) di bawah toilet (${toilet?.total} keluhan)`],
    ['4. Pola tersebar lintas kanal', sameTheme(ids('tersebar')) && (toilet?.channels.length ?? 0) === 4, `toilet: ${toilet?.channels.join(', ')}`],
    ['5. Tren naik', (farmasi?.rising ?? 0) >= 3, `farmasi per minggu ${farmasi?.weekly.join(' → ')}`],
    ['6. Keluhan tanpa unit', noUnit.every((id) => got.get(id)!.unit === 'tidak_jelas'), noUnit.map((id) => `"${byId.get(id)!.text}" → ${got.get(id)!.unit}`).join(', ')],
    ['7. Bahasa campur dan gaul', slang.every((id) => !wrong.some((w) => w.id === id) && got.get(id)!.unit === byId.get(id)!.unit), slang.map((id) => `"${byId.get(id)!.text}" → ${got.get(id)!.ringkasan}`).join(' | ')],
  ];

  console.log('\nJebakan:');
  for (const [name, ok, detail] of traps) console.log(`${ok ? '✅' : '❌'} ${name}\n     ${detail}`);

  if (wrong.length) {
    console.log('\nSalah kelompok:');
    for (const g of wrong) console.log(`   ${g.id} [${g.theme}] "${g.text}" → ${got.get(g.id)!.ringkasan} (${got.get(g.id)!.unit})`);
  }
  for (const g of falseAlarms) console.log(`   ⚠️ alarm palsu: ${g.id} "${g.text}"`);

  const pct = (a: number, b: number) => `${a}/${b} (${Math.round((a / b) * 100)}%)`;
  console.log(`\nAkurasi pengelompokan: ${pct(groupingOk, golden.length)}`);
  console.log(`Keselamatan tertangkap: ${pct(caught.length, safety.length)}  (harus 100%)`);
  console.log(`  ...dan semuanya di tema 🔴: ${safety.every((g) => redThemes.has(rowsById.get(g.id)!)) ? 'ya' : 'TIDAK'}`);
  console.log(`Alarm palsu keselamatan: ${falseAlarms.length}`);
  console.log(`Unit benar: ${pct(unitOk.length, golden.length)}`);
  console.log(`Jebakan lolos: ${traps.filter((t) => t[1]).length}/${traps.length}`);
  console.log(`Tema terbentuk: ${board.themes.length} (golden: ${new Set(golden.map((g) => g.theme)).size})`);
  await db.end();
}

main();
