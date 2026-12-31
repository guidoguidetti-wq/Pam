/** Utilità per ragionare in ora italiana (Europe/Rome) su server che girano in UTC */

const GIORNO_MS = 86_400_000

const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Rome',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
})

function parti(d: Date) {
  const p = Object.fromEntries(fmt.formatToParts(d).map((x) => [x.type, Number(x.value)]))
  return { anno: p.year, mese: p.month, giorno: p.day, ora: p.hour }
}

/** Ora (0-23) in Italia */
export function oraRoma(d = new Date()): number {
  return parti(d).ora
}

/** Giorno di calendario italiano, come numero di giorni dal 1/1/1970 */
export function giornoRoma(d = new Date()): number {
  const p = parti(d)
  return Date.UTC(p.anno, p.mese - 1, p.giorno) / GIORNO_MS
}

/** Colonna DATE (mezzanotte UTC) del giorno indicato */
export function dataDaGiorno(giorno: number): Date {
  return new Date(giorno * GIORNO_MS)
}

/** Istante corrispondente a `ora`:00 italiane del giorno indicato (ora può superare 23) */
export function istanteRoma(giorno: number, ora: number): Date {
  const g = giorno + Math.floor(ora / 24)
  const h = ora % 24
  let t = g * GIORNO_MS + h * 3_600_000
  // Due passaggi: a ridosso del cambio dell'ora il primo può usare lo scarto sbagliato
  for (let i = 0; i < 2; i++) {
    const d = new Date(t)
    t -= ((giornoRoma(d) - g) * 24 + oraRoma(d) - h) * 3_600_000
  }
  return new Date(t)
}
