/** About how wide a text is in the 12px axis type, in px, without measuring it: a chart is drawn on a server and in tests
 * too. It leans wide, since too much room is only a wider gap. */
export function textWidth(text: string): number {
  let width = 0;
  for (const char of text) {
    if (/[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u.test(char)) width += 12;
    else if (/[MW@%]/.test(char)) width += 11;
    else if (/[mw]/.test(char)) width += 10;
    else if (/[.,:;'|!ijl\s\u00a0\u202f]/.test(char)) width += 3.5;
    else if (/\p{Lu}/u.test(char)) width += 8.5;
    else if (/\p{M}/u.test(char)) continue;
    else width += 7;
  }
  return width;
}
