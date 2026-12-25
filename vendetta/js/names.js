// Scoreboard names: picked from these words, never typed, so nothing on the board needs moderating.
const A = ['UNPAID', 'BROKEN', 'SILENT', 'BURIED', 'HOLLOW', 'GILDED', 'DROWNED', 'BITTER', 'RESTLESS', 'ASHEN', 'CROOKED', 'NAMELESS', 'FROZEN', 'BORROWED', 'IRON', 'LAST'];
const B = ['RAVEN', 'LANTERN', 'JACKAL', 'WARDEN', 'NEEDLE', 'HAMMER', 'PILGRIM', 'TIDE', 'EMBER', 'SCORPION', 'ANCHOR', 'THORN', 'COIN', 'HERON', 'DUNE', 'BELL'];
export const NAME_COUNT = 16 * 16 * 90;
export const nameOf = n => { n = Math.abs(n | 0) % NAME_COUNT; return `${A[n % 16]} ${B[(n >> 4) % 16]} ${10 + Math.floor(n / 256)}`; };
