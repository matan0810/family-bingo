/** The emojis that may stand for a trip: a closed list, which the site offers and the Worker checks. */

/** By kind, as they are offered. */
export const SCENES: readonly (readonly string[])[] = [
  // out of town
  ['🏔️', '🏖️', '🏜️', '🏝️', '🏕️', '⛺', '🌋', '🌊', '🌅', '🌲', '🌵', '🌴', '🌸', '🍂', '❄️', '☀️'],
  // on the way
  ['🚗', '✈️', '🚂', '🚌', '🚢', '⛵', '🚁', '🚲', '🏍️', '🎈', '🧳', '🗺️'],
  // sights
  ['🏰', '🗼', '🗽', '🏛️', '🌉', '🌆', '🎡', '🎢', '🏟️', '⛩️', '🕌', '🕍'],
  // things to do
  ['🥾', '⛷️', '🏄', '🤿', '🛶', '🎣', '⚽', '🏊', '🎨', '🎭', '🎵', '🛍️', '🧘', '🎮'],
  // food and animals
  ['🍕', '🍝', '🍣', '🥐', '🍔', '🥙', '🍦', '🍷', '🐫', '🐠', '🦓', '🐘', '🦒', '🦜', '🐄', '🐎'],
  // occasions
  ['🎂', '🎉', '💍', '🕎', '🕯️', '🎄', '🎒', '❤️'],
];

/** ISO 3166, two letters each: every country and territory with a flag. */
const REGIONS =
  'AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR ' +
  'BS BT BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC ' +
  'EE EG EH ER ES ET EU FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW ' +
  'GY HK HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ ' +
  'LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW ' +
  'MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA ' +
  'RE RO RS RU RW SA SB SC SD SE SG SH SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ ' +
  'TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ZA ZM ZW';

const LETTER = 0x1f1e6 - 'A'.charCodeAt(0);
const flagOf = (region: string) =>
  String.fromCodePoint(...Array.from(region, (letter) => LETTER + letter.charCodeAt(0)));

export const FLAGS: readonly { region: string; flag: string }[] = REGIONS.split(' ').map(
  (region) => ({ region, flag: flagOf(region) }),
);

export const SYMBOLS: ReadonlySet<string> = new Set([
  ...SCENES.flat(),
  ...FLAGS.map(({ flag }) => flag),
]);
export const MAX_SYMBOLS = 3;
