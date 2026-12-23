/** Border-radius scale in px. 0 (D189) is "off", for an app that forbids
 * literal values; it is emitted as `0px`, because a bare 0 is a number and
 * makes the min() and calc() that read a radius invalid. 16 (D189) is the outer
 * corner of an 8 with 8px between them: outer = inner + padding. */
export const radiusScale = [0, 4, 6, 8, 12, 16] as const;
