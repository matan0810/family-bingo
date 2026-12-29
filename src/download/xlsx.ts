/**
 * A spreadsheet file (Office Open XML) of plain tables, written here on the device: no library, for
 * it is a handful of small XML files in a zip. Text is written as text, so a cell that begins like
 * a formula stays the words that were typed.
 */
import { DAY_MS } from '../../shared/time';
import { zip } from './zip';

export type Cell = string | number | Date | null;
export interface Sheet {
  name: string;
  head: string[];
  rows: Cell[][];
}

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';

const ENTITIES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};
/** Safe in XML, which refuses control characters even when escaped. */
const text = (raw: string) =>
  raw
    // eslint-disable-next-line no-control-regex -- exactly the characters XML refuses
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
    .replace(/[&<>"]/g, (c) => ENTITIES[c] ?? c);

/** Days since the end of 1899, by the clock on the wall here: a spreadsheet knows no time zones. */
const serial = (at: Date) => (at.getTime() - at.getTimezoneOffset() * 60_000) / DAY_MS + 25_569;

/** 0 is 'A', 26 is 'AA'. */
const column = (k: number): string =>
  (k >= 26 ? column(Math.floor(k / 26) - 1) : '') + String.fromCharCode(65 + (k % 26));

/** Styles, by their place in `STYLES`: plain, a heading, a time. */
const HEAD = 1;
const TIME = 2;
const STYLES = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE3B3"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

function cell(value: Cell, at: string, style = 0): string {
  const s = style ? ` s="${style}"` : '';
  if (value === null || value === '') return '';
  if (value instanceof Date) return `<c r="${at}" s="${TIME}"><v>${serial(value)}</v></c>`;
  if (typeof value === 'number') return `<c r="${at}"${s}><v>${value}</v></c>`;
  return `<c r="${at}"${s} t="inlineStr"><is><t xml:space="preserve">${text(value)}</t></is></c>`;
}

const width = (value: Cell) => (value instanceof Date ? 16 : String(value ?? '').length);

function sheetXml({ head, rows }: Sheet, rtl: boolean): string {
  const all: Cell[][] = [head, ...rows];
  const cols = head.map((_, k) => {
    const widest = Math.max(...all.map((row) => width(row[k] ?? null)));
    return `<col min="${k + 1}" max="${k + 1}" width="${Math.min(60, widest + 4)}" customWidth="1"/>`;
  });
  const lines = all.map(
    (row, r) =>
      `<row r="${r + 1}">${row.map((value, k) => cell(value, `${column(k)}${r + 1}`, r ? 0 : HEAD)).join('')}</row>`,
  );
  // The headings stay in sight.
  const pane =
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>';
  return `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView${rtl ? ' rightToLeft="1"' : ''} workbookViewId="0">${pane}</sheetView></sheetViews><cols>${cols.join('')}</cols><sheetData>${lines.join('')}</sheetData></worksheet>`;
}

/** A sheet's name: up to 31 characters, without those a spreadsheet refuses. */
const nameOf = (raw: string) => text(raw.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));

export function xlsx(sheets: readonly Sheet[], rtl: boolean): Uint8Array<ArrayBuffer> {
  const ids = sheets.map((_, k) => k + 1);
  const type = (kind: string) => `application/vnd.openxmlformats-officedocument.${kind}+xml`;
  const part = (path: string, kind: string) =>
    `<Override PartName="/${path}" ContentType="${type(`spreadsheetml.${kind}`)}"/>`;
  const relation = (id: string, kind: string, target: string) =>
    `<Relationship Id="${id}" Type="${REL}/${kind}" Target="${target}"/>`;
  const relations = (list: string[]) =>
    `${XML}<Relationships xmlns="${PACKAGE}/relationships">${list.join('')}</Relationships>`;
  return zip([
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('xl/workbook.xml', 'sheet.main')}${part('xl/styles.xml', 'styles')}${ids.map((k) => part(`xl/worksheets/sheet${k}.xml`, 'worksheet')).join('')}</Types>`,
    ],
    ['_rels/.rels', relations([relation('rId1', 'officeDocument', 'xl/workbook.xml')])],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${sheets.map(({ name }, k) => `<sheet name="${nameOf(name)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join('')}</sheets></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      relations([
        ...ids.map((k) => relation(`rId${k}`, 'worksheet', `worksheets/sheet${k}.xml`)),
        relation(`rId${ids.length + 1}`, 'styles', 'styles.xml'),
      ]),
    ],
    ['xl/styles.xml', STYLES],
    ...sheets.map((sheet, k): [string, string] => [
      `xl/worksheets/sheet${k + 1}.xml`,
      sheetXml(sheet, rtl),
    ]),
  ]);
}
