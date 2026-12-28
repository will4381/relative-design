// Compact 21 × 15 flags. Build from fields of color, in local flag coordinates.
// Narrow heraldic details are simplified optically for toolbar sizes.
const white = "#fff", red = "#e42e44", blue = "#174ba5", navy = "#153574", gold = "#ffcf32";
const green = "#07945a", black = "#1b202b";
const rect = (fill, x = 0, y = 0, width = 21, height = 15) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
const path = (fill, d) => `<path fill="${fill}" d="${d}"/>`;
const disc = (fill, cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const star = (color, x, y, r, tips = 5, phase = -90) => path(color, repeat(tips * 2, i => {
  const a = (phase + 180 * i / tips) * Math.PI / 180, radius = i % 2 ? r * .42 : r;
  return `${i ? "L" : "M"}${+(x + radius * Math.cos(a)).toFixed(2)} ${+(y + radius * Math.sin(a)).toFixed(2)}`;
}) + "Z");
// Paint successive bands over a solid ground to avoid hairline seams at fractional zoom.
const bands = (...colors) => colors.map((color, i) => rect(color, 0, 15 * i / colors.length)).join("");
const vertical = (a, b, c) => rect(a) + rect(b, 7) + rect(c, 14);
const cross = (color, w, x = 8) => rect(color, x - w / 2, 0, w) + rect(color, 0, 7.5 - w / 2, 21, w);
const nordic = (field, outer, inner) => rect(field) + cross(outer, inner ? 4.5 : 3) + (inner ? cross(inner, 2.25) : "");
const crescent = (color, field, x, y, r) => disc(color, x, y, r) + disc(field, x + .41 * r, y - .05 * r, .81 * r);
const sun = (x, y, r) => star(gold, x, y, r, 12) + disc(gold, x, y, r * .64);
const mirror = (art, axis = 10.5) => art + `<g transform="translate(${2 * axis} 0) scale(-1 1)">${art}</g>`;
const wreath = mirror(path("#147347","M10.75 10.5Q7 10 7.5 6Q8.5 6.75 8.25 7.7L9 7.45L8.85 8.6L9.65 8.5Q9.5 9.55 10.75 10Z"));
const pentagram = (color, width) =>
  `<path d="M10.5 3.15L13.12 11.2L6.27 6.22H14.73L7.88 11.2Z" fill="none" stroke="${color}" stroke-width="${width}" stroke-linejoin="round"/>`;
const union = rect(navy) + path(white, "M0 0H2.6L21 13V15H18.4L0 2ZM21 0H18.4L0 13V15H2.6L21 2Z")
  + path(red, "M0 0L10.5 7.5H8.6L0 1.35ZM21 15L10.5 7.5H12.4L21 13.65ZM21 0L10.5 7.5V6.15L19.1 0ZM0 15L10.5 7.5V8.85L1.9 15Z")
  + cross(white, 5, 10.5) + cross(red, 2.9, 10.5);
const canton = `<g transform="scale(.5)">${union}</g>`;
const flags = {};
function flag(code, label, art) {
  flags["flag-" + code] = {
    label, anim: "flutter", origin: "1.5 12",
    els: [["d", "rect", { x: 1.5, y: 4.5, width: 21, height: 15, rx: 3.25 }]],
    art: `<g transform="translate(1.5 4.5)">${art}<rect width="21" height="15" rx="3.25" fill="none" stroke="#102342" stroke-opacity=".15" stroke-width="1.35"/></g>`,
  };
}

flag("us", "United States", rect("#ce2943") + repeat(6, i => rect(white, 0, (2*i+1)*15/13, 21, 15/13))
  + rect(navy, 0, 0, 9.75, 8.08) + repeat(9, j => repeat(j%2 ? 5 : 6, i => disc(white, .95 + i*1.56 + (j%2)*.78, .8 + j*.81, .3))));
flag("ca", "Canada", rect(red) + rect(white, 5, 0, 11)
  + path(red, "M10.5 1.9L11.65 4.3L12.7 3.8L12.2 7L13.85 5.45L14 6.6L15.25 6.8L14.55 8.4L15 8.8L12.4 10.6L12.8 11.55L10.9 11.25L10.85 13.3H10.15L10.1 11.25L8.2 11.55L8.6 10.6L6 8.8L6.45 8.4L5.75 6.8L7 6.6L7.15 5.45L8.8 7L8.3 3.8L9.35 4.3Z"));
flag("mx", "Mexico", vertical("#007351", white, "#d82639") + path(green, "M8 7Q10.5 11.4 13 7Q12.9 10.2 10.5 10.2T8 7") + path("#925c27", "M8.65 6L10.4 5L12.4 5.6L12.65 8.55L10.8 7.5L9.45 8.5L10 6.6Z"));
flag("br", "Brazil", rect("#009b48") + path(gold,"M1.5 7.5L10.5 1L19.5 7.5L10.5 14Z") + disc(navy,10.5,7.5,3.9) + path(white,"M6.65 6.85Q10.6 6.5 13.92 9.4L14.25 8.6Q10.75 5.75 6.9 6Z"));
flag("ar", "Argentina", bands("#79b9eb",white,"#79b9eb") + sun(10.5,7.5,2.2));
flag("cl", "Chile", bands(white,red) + rect(blue,0,0,7.5,7.5) + star(white,3.8,3.95,2.35));
flag("co", "Colombia", bands(gold,gold,blue,red));
flag("pe", "Peru", vertical(red,white,red));
flag("cr", "Costa Rica", bands(navy,white,red,red,white,navy));
flag("cu", "Cuba", bands(blue,white,blue,white,blue) + path(red,"M0 0L10.5 7.5L0 15Z") + star(white,3.7,7.5,2.2));
flag("jm", "Jamaica", rect(green) + path(black,"M0 0L10.5 7.5L0 15ZM21 0L10.5 7.5L21 15Z") + path(gold,"M0 0H1.8L21 13.65V15H19.2L0 1.35ZM21 0H19.2L0 13.65V15H1.8L21 1.35Z"));
flag("ag", "Antigua and Barbuda", rect(black) + star(gold,10.5,6,5.15,16) + disc(gold,10.5,6,2.65)
  + rect("#197bcc",0,6) + rect(white,0,9) + path("#d9183f","M0 0L10.5 15H0ZM21 0V15H10.5Z"));
flag("bs", "Bahamas", bands("#00a6b4",gold,"#00a6b4") + path(black,"M0 0L10.5 7.5L0 15Z"));
flag("do", "Dominican Republic", rect(white) + rect(navy,0,0,8.75,5.75) + rect("#d41d3c",12.25,0,8.75,5.75)
  + rect("#d41d3c",0,9.25,8.75,5.75) + rect(navy,12.25,9.25,8.75,5.75)
  + `<g transform="translate(3.15 2.25) scale(.7)">${wreath}</g>`
  + path(navy,"M8.85 5.65Q10.5 4.85 12.15 5.65L11.8 6.2H9.2ZM9.25 6.55H11.75V8.1L10.5 8.9L9.25 8.1Z")
  + path(red,"M10.5 6.55H11.75V7.55H10.5ZM9.25 7.55H10.5V8.9L9.25 8.1Z") + rect(white,10.25,6.55,.5,2.1) + rect(white,9.25,7.3,2.5,.5));
flag("ec", "Ecuador", bands("#ffda29","#ffda29","#164296","#e62739")
  + mirror(path(red,"M6.9 5.8L10.5 8.25V11Q7.2 11.6 6.9 5.8Z") + path(gold,"M7.2 5.6L10.5 8V10Q7.7 10 7.2 5.6Z"))
  + path("#925920","M8.45 7.75Q8.45 4.7 10.5 4.7T12.55 7.75T10.5 10.8T8.45 7.75Z")
  + disc("#64c5f6",10.5,7.45,1.65) + path(white,"M8.85 8L10 6.45L11.3 8Z")
  + path("#158350","M8.85 8L9.7 7.4L12.1 8Q10.5 11.3 8.85 8Z")
  + path("#49301f","M6.3 3.7Q8.1 2.7 10 4L9.7 3.05H10.95L11.1 4Q13 2.7 14.7 3.7L12.4 4.45L10.5 5.75L8.6 4.45Z"));
flag("sv", "El Salvador", bands("#1249a0",white,"#1249a0") + wreath
  + path(gold,"M8.7 8.7L10.5 5.35L12.3 8.7Z") + path("#298ad1","M9.5 8.2L10.5 6.4L11.5 8.2Z")
  + path(green,"M9.05 8.6L10.1 7.7L10.6 8L11.2 7.65L12 8.6Z") + disc(red,10.5,6.8,.36));
flag("gt", "Guatemala", vertical("#4997ce",white,"#4997ce") + wreath
  + path("#cfa548","M8.6 6H12.1L12.5 8.8H9.1Z") + path("#ffe698","M9.1 6.5H11.7L12 8.3H9.5Z")
  + path("#008453","M9.3 5.85Q9.9 4 11.35 5.25L12.1 5.5L11.2 5.9Q10.2 5.4 9.45 7.35Z") + disc(red,10.1,5.9,.43));
flag("gy", "Guyana", rect("#009868") + path(white,"M0 0L21 7.5L0 15Z") + path(gold,"M0 .95L18.4 7.5L0 14.05Z")
  + path(black,"M0 0L11.6 7.5L0 15Z") + path("#da243b","M0 1.25L9.65 7.5L0 13.75Z"));
flag("pa", "Panama", rect(white) + rect("#da1e3c",10.5,0,10.5,7.5) + rect(navy,0,7.5,10.5,7.5)
  + star(navy,5.25,4,2.7) + star("#da1e3c",15.75,11.4,2.7));
flag("lc", "Saint Lucia", rect("#65c7ee") + path(white,"M10.5 1L16.35 13.25H4.65Z")
  + path(black,"M10.5 3.5L15.3 13.25H5.7Z") + path(gold,"M10.5 7.5L16.35 13.25H4.65Z"));
flag("tt", "Trinidad and Tobago", rect("#da1935") + path(white,"M0 0H5.75L21 12V15H15.25L0 3Z")
  + path(black,"M0 0H4.1L21 13.3V15H16.9L0 1.7Z"));

flag("gb", "United Kingdom", union);
flag("eu", "European Union", rect("#1643a2") + repeat(12, i => star(gold,10.5+4.9*Math.cos(i*Math.PI/6),7.5+4.9*Math.sin(i*Math.PI/6),.99)));
flag("fr", "France", vertical("#173677",white,"#ef3248"));
flag("de", "Germany", bands(black,"#e62831",gold));
flag("it", "Italy", vertical(green,white,red));
flag("ie", "Ireland", vertical("#0b9d70",white,"#ff893a"));
flag("be", "Belgium", vertical(black,"#ffdf43",red));
flag("nl", "Netherlands", bands("#bb293b",white,"#224888"));
flag("lu", "Luxembourg", bands(red,white,"#15b5e4"));
flag("es", "Spain", bands("#ca1c32",gold,gold,"#ca1c32") + rect("#bd2437",5,6.5,3,3) + path("#bd2437","M4.75 5L5.7 5.5L6.5 4.4L7.3 5.5L8.25 5L8 6H5Z") + rect(gold,6.25,6.5,.5,3) + rect(white,4,6.5,.6,3) + rect(white,8.4,6.5,.6,3));
flag("pt", "Portugal", rect("#00744c") + rect("#e92e39",8.4) + disc(gold,8.4,7.5,3.65) + path(red,"M6 5H10.8V8A2.4 2.4 0 0 1 6 8Z") + rect(white,7,6,2.8,3) + disc(navy,8.4,7.5,.75));
flag("ch", "Switzerland", rect("#ee2434") + path(white,"M8.9 2.5H12.1V5.9H15.5V9.1H12.1V12.5H8.9V9.1H5.5V5.9H8.9Z"));
flag("at", "Austria", bands(red,white,red));
flag("dk", "Denmark", nordic("#ce1539",white));
flag("se", "Sweden", nordic("#006cac",gold));
flag("fi", "Finland", nordic(white,"#153e86"));
flag("no", "Norway", nordic("#ce1839",white,navy));
flag("is", "Iceland", nordic(blue,white,red));
flag("pl", "Poland", bands(white,"#dc1744"));
flag("ua", "Ukraine", bands("#0974cc","#ffdb34"));
flag("cz", "Czechia", bands(white,red) + path(navy,"M0 0L10.5 7.5L0 15Z"));
flag("hu", "Hungary", bands(red,white,"#43815f"));
flag("bg", "Bulgaria", bands(white,"#009679",red));
flag("ro", "Romania", vertical(blue,gold,red));
flag("ru", "Russia", bands(white,blue,red));
flag("ee", "Estonia", bands("#4698db",black,white));
flag("lv", "Latvia", bands("#a0233d","#a0233d",white,"#a0233d","#a0233d"));
flag("lt", "Lithuania", bands(gold,"#007452","#c63339"));
flag("gr", "Greece", bands(blue,white,blue,white,blue,white,blue,white,blue) + rect(blue,0,0,8.33,8.33) + rect(white,0,3.33,8.33,1.67) + rect(white,3.33,0,1.67,8.33));
flag("tr", "Türkiye", rect("#e41d38") + crescent(white,"#e41d38",8.25,7.5,4.4) + star(white,13.9,7.5,2.25,5,180));
flag("hr", "Croatia", bands("#ed2937",white,"#133b90")
  + path(white,"M7 5H14V8.2Q14 11.75 10.5 12Q7 11.75 7 8.2Z")
  + path("#ed2937","M7.5 5.25H13.5V8.25Q13.5 11.25 10.5 11.25T7.5 8.25Z")
  + repeat(3, i => repeat(2, j => rect(white,8.7+j*2.4,5.25+i*2.4,1.2,i === 2 ? .9 : 1.2)))
  + repeat(2, i => repeat(3, j => rect(white,7.5+j*2.4,6.45+i*2.4,1.2,1.2)))
  + repeat(5, i => {
    const x = 7.5 + i*1.5, y = 2.25 + Math.abs(i-2)*.33;
    return path(i%2 ? navy : "#42a7df",`M${x} ${y}l.75 .55V5.25h-1.5V${y+.55}Z`) + disc(gold,x,y+1.35,.35);
  }));
flag("cy", "Cyprus", rect(white)
  + path("#d47b13","M4.25 5.45Q5.3 6.25 6.35 5.25Q7.7 5.8 8.4 4.95L9.25 4Q12.35 4.9 16.95 2.3L14.65 4.45L13.15 5.1Q12.25 6 14.3 7.45Q12.85 6.85 11.8 7.8L10.55 7.6L9.2 8.6Q7.75 8.1 7.3 9L5.1 8Z")
  + mirror(path("#53672c","M11.35 12.7Q5.35 11.65 4.75 8.9Q6 9.15 6.5 10Q6.4 9.5 6.8 9Q7.9 9.55 8.1 10.85L8.4 9.75Q9.45 11.25 11.75 12Z")));
flag("li", "Liechtenstein", bands("#123d87","#da153b")
  + path(gold,"M2.25 4.5Q1.75 2.6 4.45 2.65Q7.15 2.6 6.65 4.5L6.15 6.25H2.75Z")
  + path(black,"M2.85 4.2Q2.5 3.05 4.15 3.2V4.8ZM6.05 4.2Q6.4 3.05 4.75 3.2V4.8Z")
  + rect(gold,4.15,1.05,.6,2) + rect(gold,3.65,1.6,1.6,.55) + rect(black,3,5.35,2.9,.4));
flag("mt", "Malta", rect(white) + rect("#d81c3f",10.5)
  + path("#cf2144","M3.25 1.45H5.1V2.9H6.55V4.75H5.1V6.2H3.25V4.75H1.8V2.9H3.25Z")
  + rect("#acb3be",3.6,1.8,1.15,4.05) + rect("#acb3be",2.15,3.25,4.05,1.15) + disc("#777f8c",4.17,3.82,.76));
flag("sk", "Slovakia", bands(white,"#16438b","#e42641")
  + path(white,"M3.25 2.8H11.25V7Q11.25 10.75 7.25 12.35Q3.25 10.75 3.25 7Z")
  + path("#de2341","M3.85 3.4H10.65V7Q10.65 10.25 7.25 11.65Q3.85 10.25 3.85 7Z")
  + rect(white,6.75,4,1,5.85) + rect(white,5.5,4.9,3.5,.9) + rect(white,5,6.75,4.5,.9)
  + path("#16438b","M4.4 9.15Q5 8.35 5.9 9Q7.25 7 8.6 9Q9.5 8.35 10.1 9.15Q9.3 10.85 7.25 11.65Q5.2 10.85 4.4 9.15Z"));
flag("si", "Slovenia", bands(white,"#1049b2","#ed2939")
  + path(red,"M2.35 2.5Q5.25 1.5 8.15 2.5L7.9 5.5Q7.6 7.7 5.25 8.6Q2.9 7.7 2.6 5.5Z")
  + path("#1049b2","M2.75 2.35Q5.25 1.6 7.75 2.35L7.5 5.5Q7.2 7.4 5.25 8.05Q3.3 7.4 3 5.5Z")
  + path(white,"M3.1 5.85L4.15 4.45L4.55 5.05L5.25 3.95L5.95 5.05L6.35 4.45L7.4 5.85Q6.9 6.4 6.3 6T5.25 6T4.2 6T3.1 5.85M3.6 6.5Q4.1 6.2 4.75 6.5T5.8 6.5T6.9 6.5Q5.25 8.65 3.6 6.5Z")
  + star(gold,4.2,2.85,.56,6) + star(gold,6.3,2.85,.56,6) + star(gold,5.25,3.45,.5,6));
flag("al", "Albania", rect("#ed202b")
  + mirror(path("#101217","M10.5 5.35L9.85 4.45L10.1 3.2L9 2.1H7.4L6.5 2.85L8.35 3.15L8.7 4.3L7.35 4.95L5.85 4.3L4.7 2Q3.75 4.4 6 5.85L4.1 5.2Q4.25 6.5 6.5 7L4.15 7.1Q4.8 8.4 7 8.1L4.95 9.2Q6.45 9.85 8.45 7.8L8.95 9.15L7.4 10.4L5.65 10L6.5 11L5.7 11.75L7.4 11.35L8 12.2L8.15 11.1L9.75 10L8.6 12.25L10.5 11.2Z"))
  + path("#101217","M9 6H12L11.5 10L12.2 12.65L10.5 13.8L8.8 12.65L9.5 10Z"));
flag("ba", "Bosnia and Herzegovina", rect("#113c95") + path("#ffce1b","M4.5 0H16.75V15Z")
  + repeat(9, i => star(white,2.65+i*1.53,i*1.875,1.12)));
flag("md", "Moldova", vertical("#1147a1",gold,"#ce1836")
  + mirror(path("#93501e","M10.5 5.35L6.6 3.8L6.1 10.5L7.4 8.7L7.4 10.15L8.4 8.9L9.1 9.5L8.4 11.5L10.5 12.55Z"))
  + path("#93501e","M9.75 5.4L10.1 3.95L8.45 3.55L9.75 2.75L11.3 3.15L11.55 5.4Z")
  + path("#c71e39","M8.35 5.4H12.65V8.5Q12.6 10.2 10.5 10.7Q8.4 10.2 8.35 8.5Z")
  + path("#1147a1","M8.35 7.6H12.65V8.5Q12.6 10.2 10.5 10.7Q8.4 10.2 8.35 8.5Z")
  + path(gold,"M9 6Q10.5 7.85 12 6L11.3 7.6L11 9.1H10L9.7 7.6Z") + star(gold,10.5,6.1,.5));
flag("mc", "Monaco", bands("#ce1235",white));
flag("mk", "North Macedonia", rect("#d82230")
  + path("#ffdb28","M0 0H3.6L10.5 7.5L0 2.65ZM9 0H12L10.5 7.5ZM17.4 0H21V2.65L10.5 7.5ZM21 5.95V9.05L10.5 7.5ZM21 12.35V15H17.4L10.5 7.5ZM12 15H9L10.5 7.5ZM3.6 15H0V12.35L10.5 7.5ZM0 9.05V5.95L10.5 7.5Z")
  + disc("#d82230",10.5,7.5,2.85) + disc("#ffdb28",10.5,7.5,2.15));
flag("sm", "San Marino", bands(white,"#65b9e8") + `<g transform="translate(-5.25 -3.75) scale(1.5)">${wreath}</g>`
  + path("#c29536","M7.65 5H13.35V8Q13.35 10.5 10.5 11.25Q7.65 10.5 7.65 8Z")
  + path("#68bcef","M8.25 5.6H12.75V8Q12.75 10 10.5 10.55Q8.25 10 8.25 8Z")
  + repeat(3, i => rect(white,8.85+i*1.25,i === 1 ? 6 : 6.6,.8,2.45))
  + path("#288353","M8.45 8.9L9.3 8.2L10 8.55L10.5 7.95L11 8.55L11.7 8.2L12.55 8.9Q10.5 12.15 8.45 8.9Z")
  + path("#d7a229","M8.35 2.6L9.75 3.1L10.5 1.75L11.25 3.1L12.65 2.6L12.25 4.55H8.75Z"));
flag("rs", "Serbia", bands("#c5263e","#163967",white)
  + path("#c5263e","M3.55 4.65H10.95V9.6Q10.95 12.35 7.25 12.8Q3.55 12.35 3.55 9.6Z")
  + path(gold,"M4.35 2.3L6.15 2.95L7.25 1.5L8.35 2.95L10.15 2.3L9.65 4.25H4.85Z")
  + mirror(path(white,"M7.25 6.4L6.7 5H5.4L6.15 6.35L4.35 5.75L4.05 10.3L5.6 8.85L5.2 10.3L6.35 9.6L5.85 11.55L7.25 12Z"),7.25)
  + rect("#c5263e",5.85,6.9,2.8,2.95) + rect(white,6.95,6.9,.6,2.95) + rect(white,5.85,8.05,2.8,.6));
flag("am", "Armenia", bands("#d91e3c","#133889","#f5a631"));

flag("jp", "Japan", rect(white) + disc("#cb153c",10.5,7.5,4.55));
flag("cn", "China", rect("#e32b30") + star(gold,5,4.8,3.25) + [[9,1.6],[10.7,3.55],[10.7,6],[9,7.9]].map(([x,y])=>star(gold,x,y,1.12,5,Math.atan2(4.8-y,5-x)*180/Math.PI)).join(""));
flag("in", "India", bands("#ff963d",white,"#098144") + disc(navy,10.5,7.5,2.25) + disc(white,10.5,7.5,1.78) + star(navy,10.5,7.5,1.9,12));
flag("kr", "South Korea", rect(white) + `<g transform="rotate(32 10.5 7.5)">${disc("#cc2442",10.5,7.5,3.85)}${path(blue,"M6.65 7.5a1.925 1.925 0 0 0 3.85 0a1.925 1.925 0 0 1 3.85 0a3.85 3.85 0 0 1-7.7 0")}</g>`
  + [[4,3.6,32,0],[17,3.6,-32,5],[4,11.4,-32,2],[17,11.4,32,7]].map(([x,y,a,b])=>`<g transform="translate(${x} ${y}) rotate(${a})">${repeat(3,i=>rect(black,i-.33-1,-1.9,.66,3.8)+(b & (1<<i) ? rect(white,i-1.35,-.25,.7,.5) : ""))}</g>`).join(""));
flag("tw", "Taiwan", rect(red) + rect(navy,0,0,10.5,7.5) + star(white,5.25,3.75,3,12) + disc(navy,5.25,3.75,1.7) + disc(white,5.25,3.75,1.4));
flag("id", "Indonesia", bands(red,white));
flag("sg", "Singapore", bands(red,white) + crescent(white,red,4.8,3.9,2.95) + repeat(5,i=>star(white,6.25+1.6*Math.sin(i*1.257),3.9-1.6*Math.cos(i*1.257),.74)));
flag("my", "Malaysia", rect(white) + repeat(7,i=>rect(red,0,i*15/7,21,15/14)) + rect(navy,0,0,10.5,8.57) + crescent(gold,navy,4.25,4.4,3.2) + star(gold,6.8,4.4,2.5,14));
flag("th", "Thailand", bands(red,white,navy,navy,white,red));
flag("vn", "Vietnam", rect("#da2431") + star(gold,10.5,7.75,5.1));
flag("ph", "Philippines", bands(blue,red) + path(white,"M0 0L11.5 7.5L0 15Z") + sun(4,7.5,2.35) + star(gold,1.55,3,.9) + star(gold,1.55,12,.9) + star(gold,8.5,7.5,.9));
flag("pk", "Pakistan", rect("#065535") + rect(white,0,0,4.9) + `<g transform="rotate(-35 13 7.5)">${crescent(white,"#065535",12.5,7.5,4.7)}${star(white,15.1,7.5,2.1)}</g>`);
flag("bd", "Bangladesh", rect("#007158") + disc("#f03349",9.5,7.5,4.7));
flag("hk", "Hong Kong", rect("#e5262d") + repeat(5, i =>
  `<g transform="rotate(${72*i} 10.5 7.5)">` +
  path(white,"M10.5 7.5C6.95 5.8 8 1.15 11.45 1.7C10.3 2.55 11.7 3.6 11.15 4.8C10.75 5.7 9.6 5.7 10.5 7.5Z") +
  path("#e5262d","M10.5 7.5Q8.75 6.15 9.45 4.6Q9.12 6 10.5 7.5Z") + star("#e5262d",9.9,3.85,.84) + "</g>"));
flag("bt", "Bhutan", rect("#ffce20") + path("#f56a20","M0 15L21 0V15Z")
  + `<g transform="rotate(-35 10.5 7.5)">`
  + path(white,"M1.2 7.2L3.25 6.4L2.65 7.1C5.1 9.8 6.2 4.15 9.6 6.7S12.85 4.3 16.2 6L16.8 7.65C14.2 6.45 13.95 11.6 9 8.4S5.3 11.8 1.2 7.2Z")
  + path(white,"M15.5 7.3L13.5 4.45L16.15 5.55L15.6 4.2L17.8 5.65L18.3 6.6H19.65L19.35 7.55H17.8L19.05 8.5L16.35 8.25L15.3 9L15.5 8L14.4 8.3Z")
  + disc(black,17.4,6.55,.35)
  + repeat(2, i => `<g transform="translate(${i*6} 0)">` +
    path(white,"M6.5 7.85L5.25 5.8L3.85 5.5L4.15 4.6L6 4.95L7.5 7.2ZM7.5 7.5L8.35 9.8L9.6 9.95L9.75 10.9L7.55 10.6L6.45 8.05Z") +
    disc(white,4,5,.85) + disc(white,9.75,10.45,.85) + "</g>") + "</g>");
flag("bn", "Brunei", rect("#ffdf21") + path(white,"M0 1.15L21 8.15V13.85L0 6.85Z") + path(black,"M0 4L21 11V13.85L0 6.85Z")
  + path("#d71938","M9.85 2.5L13 3.3L11.1 3.9V4.5L14.3 5.6L11.1 6.15V8.55H9.9V6.15L6.7 5.6L9.9 4.5Z")
  + path("#d71938","M7.55 6.8Q10.5 11.25 13.45 6.8Q13.45 10.65 10.5 10.65T7.55 6.8ZM7 10.75Q10.5 11.95 14 10.75L13.5 12Q10.5 13 7.5 12Z")
  + mirror(path("#d71938","M5.75 6.5L6.95 8L7.65 10.7L5.9 10.25Z")));
flag("lk", "Sri Lanka", rect("#ffbf24") + rect("#007661",1,1,3,13) + rect("#f47d21",4,1,3,13) + rect("#8d1839",8,1,12,13)
  + mirror(path("#ffbf24","M8.6 1.65Q10.5 1.8 10.1 3.4Q8.7 3.4 8.6 1.65ZM8.6 13.35Q8.7 11.6 10.1 11.6Q10.5 13.2 8.6 13.35Z"),14)
  + path("#ffbf24","M9.05 4.1L10.15 5L10.4 8H11V8.65H10.45V9.5H9.75V8.65H9.1V8H9.65Z")
  + path("#ffbf24","M10.45 5.75L11.75 5.05L11.45 4L13.1 4.4L14.45 4.25L14.1 5.4L15 5.65L14.6 6.65L16.55 6.5Q18.4 6.45 17.9 8.65L18.55 10.95H16.15L16.95 10.1L15.6 8.8L14 9L13.5 11H11.25L12.2 10L12.55 8.1L11.75 9L10.05 8.5V7.5H11.05L11.65 6.85H10.6Z")
  + disc("#8d1839",12.05,5.75,.34)
  + path("#ffbf24","M17.15 7.35Q19 6.7 17.55 5.5Q15.2 6.2 15.25 3.8Q16.5 4.8 17.75 4.55Q20.55 6 17.4 8.5Z"));
flag("mn", "Mongolia", vertical("#d92141","#0966b3","#d92141")
  + path(gold,"M3.5 1Q4.5 2.25 4.25 2.8Q3.5 3.55 2.75 2.8L2.9 1.85L3.25 2.25Z")
  + disc(gold,3.5,4.45,1.05) + path(gold,"M1.85 4.8Q3.5 6.8 5.15 4.8Q3.5 8.05 1.85 4.8Z")
  + rect(gold,1,6.65,.9,6.5) + rect(gold,5.1,6.65,.9,6.5)
  + path(gold,"M2.15 6.65H4.85L3.5 7.45ZM2.15 12.35H4.85L3.5 13.15Z")
  + rect(gold,2.2,7.75,2.6,.55) + rect(gold,2.2,11.5,2.6,.55) + disc(gold,3.5,9.9,1.3)
  + disc("#d92141",3.5,9.25,.28) + disc("#d92141",3.5,10.55,.28));
flag("uz", "Uzbekistan", rect("#00a4cd") + rect("#da2040",0,4.6) + rect(white,0,5.2,21,4.6) + rect("#18b450",0,10.4)
  + crescent(white,"#00a4cd",3.65,2.5,1.88) + repeat(3, j => repeat(3+j, i => star(white,10.75-i*1.22,1.1+j*1.26,.59))));
flag("ae", "United Arab Emirates", bands(green,white,black) + rect(red,0,0,5.25));
flag("il", "Israel", rect(white) + rect(blue,0,1.5,21,2) + rect(blue,0,11.5,21,2) + '<path d="M10.5 4.3L13.3 9.1H7.7ZM10.5 10.7L7.7 5.9H13.3Z" fill="none" stroke="#174ba5" stroke-width=".7"/>');
flag("qa", "Qatar", rect("#8c1539") + path(white, "M0 0H6" + repeat(9, () => "l2 .833-2 .834") + "H0Z"));
flag("kw", "Kuwait", bands(green,white,red) + path(black,"M0 0L5.5 5V10L0 15Z"));
flag("bh", "Bahrain", rect("#d91d34") + path(white,"M0 0H5.25" + repeat(5, () => "l2.5 1.5-2.5 1.5") + "H0Z"));
flag("jo", "Jordan", bands(black,white,"#007849") + path("#ce183e","M0 0L10.5 7.5L0 15Z") + star(white,3.9,7.5,2.15,7));
flag("om", "Oman", bands(white,"#d52336","#00834d") + rect("#d52336",0,0,5.5)
  + path(white,"M.95 2.1Q2.5 3.5 4.7 4.45L4.35 5Q1.45 3.7 .95 2.1ZM4.85 2.1Q4.35 3.7 1.45 5L1.1 4.45Q3.3 3.5 4.85 2.1Z")
  + path(white,"M2.45 1.3H3.35V2.5L4.1 3H3.4Q3.5 4.8 1.45 4.2Q2.65 4 2.45 3H1.7L2.45 2.5Z"));

flag("au", "Australia", rect(navy) + canton + star(white,5.25,11.4,2.8,7) + [[15.7,2.6],[12.9,6.7],[18.6,5.5],[15.7,12.4]].map(([x,y])=>star(white,x,y,1.6,7)).join("") + star(white,17.1,8.5,.9));
flag("nz", "New Zealand", rect(navy) + canton + [[15.3,2.7],[12.3,6.65],[18.45,5.6],[15.3,12]].map(([x,y])=>star(white,x,y,2)+star(red,x,y,1.42)).join(""));
flag("ng", "Nigeria", vertical("#00865a",white,"#00865a"));
flag("gh", "Ghana", bands(red,gold,green) + star(black,10.5,7.65,2.8));
flag("ci", "Côte d’Ivoire", vertical("#ff8833",white,green));
flag("sn", "Senegal", vertical(green,gold,red) + star(green,10.5,7.5,3));
flag("cm", "Cameroon", vertical(green,red,gold) + star(gold,10.5,7.5,3));
flag("za", "South Africa", bands("#ec483c",navy) + path(white,"M0 0H5L11 4.5H21V10.5H11L5 15H0Z") + path("#007954","M0 0H3L10.5 5.5H21V9.5H10.5L3 15H0Z") + path(gold,"M0 1.8L7.9 7.5L0 13.2Z") + path(black,"M0 3.15L6 7.5L0 11.85Z"));
flag("dz", "Algeria", rect("#00734b") + rect(white,10.5)
  + path("#d7183d","M13.8 4.55A4.45 4.45 0 1 0 13.8 10.45A3.45 3.45 0 1 1 13.8 4.55Z")
  + star("#d7183d",12.5,7.5,2.35,5,0));
flag("bj", "Benin", bands("#ffdc30","#e22741") + rect("#00965f",0,0,8.4));
flag("bw", "Botswana", rect("#70b3e2") + rect(white,0,5.5,21,4) + rect(black,0,6.25,21,2.5));
flag("eg", "Egypt", bands("#d31f38",white,black)
  + path("#c6972e","M7.65 10L8 5.95L10.1 6.3L9.9 5.15L8.95 4.65L10.7 4.35L11.25 6.3L13 5.95L13.35 10L11.45 9L11.95 10H9.05L9.55 9Z")
  + path(white,"M9.4 6.55H11.6V8L10.5 9.25L9.4 8Z")
  + path("#d31f38","M9.4 6.55H10.15V8.85L9.4 8Z") + path(black,"M10.85 6.55H11.6V8L10.85 8.85Z")
  + rect("#c6972e",8.25,10.25,4.5,.7));
flag("et", "Ethiopia", bands("#098346","#ffda2d","#df2339") + disc("#1551ac",10.5,7.5,5.25) + pentagram(gold,.63)
  + repeat(5, i => `<g transform="rotate(${72*i} 10.5 7.5)">${rect(gold,10.3,9.95,.4,2.05)}</g>`));
flag("gm", "Gambia", rect("#d91c36") + rect(white,0,5) + rect("#14377f",0,5.85,21,3.3) + rect("#32834b",0,10));
flag("ke", "Kenya", rect(black) + rect(white,0,4.5) + rect("#b21e32",0,5.25,21,4.5) + rect("#087741",0,10.5)
  + mirror(path(white,"M6.45 1.4L8.4 3L8.25 3.6L14.45 13.25L13.85 13.55L7.7 3.95L7.15 3.8Z"))
  + path("#b21e32","M10.5 1.65Q16.2 7.5 10.5 13.35Q4.8 7.5 10.5 1.65Z")
  + mirror(path(black,"M8.1 5.1Q9.15 7.5 8.1 9.9Q6.2 7.5 8.1 5.1Z"))
  + path(white,"M10.5 2.75Q11.55 4.95 10.5 6.7Q9.45 4.95 10.5 2.75ZM10.5 8.3Q11.55 10.05 10.5 12.25Q9.45 10.05 10.5 8.3Z") + disc(white,10.5,7.5,.65));
flag("mg", "Madagascar", bands("#f4424d","#078453") + rect(white,0,0,7));
flag("mu", "Mauritius", bands("#ec2847","#182d78","#ffde2b","#00a659"));
flag("ma", "Morocco", rect("#c52a37") + pentagram("#006541",.95));
flag("mz", "Mozambique", rect("#008650") + rect(white,0,4.65) + rect(black,0,5.25,21,4.5) + rect("#ffdc2c",0,10.35)
  + path("#d91b39","M0 0L10.5 7.5L0 15Z") + star(gold,4,7.7,3.75)
  + path(white,"M2.2 7Q3 6.7 4 7.35Q5 6.7 5.8 7L6.1 9.1H1.9Z")
  + path(black,"M1.9 5.75L3.1 5.4L3.5 6.25L6 9.4L5.5 9.85L2.9 6.75L1.7 6.55ZM1.75 9.35L5.95 5.15L6.35 5.55L4.7 7.4L5 8.35L4.45 8.6L4.05 8L2.45 10Z"));
flag("na", "Namibia", rect("#0b407b") + path("#059553","M0 15L21 0V15Z")
  + path(white,"M0 11.7L16.4 0H21V3.3L4.6 15H0Z") + path("#d31d41","M0 12.8L17.95 0H21V2.2L3.05 15H0Z")
  + sun(4.8,4.3,3.4) + disc("#0b407b",4.8,4.3,1.86) + disc(gold,4.8,4.3,1.48));
flag("rw", "Rwanda", bands("#29a6da","#29a6da","#ffda32","#178255")
  + star(gold,16.65,4,3.35,24) + disc("#29a6da",16.65,4,1.45) + disc(gold,16.65,4,1.18));
flag("tz", "Tanzania", rect("#1fb552") + path("#16a6e2","M0 15L21 0V15Z")
  + path("#ffda29","M0 10.75L15.05 0H21V4.25L5.95 15H0Z") + path(black,"M0 12L16.8 0H21V3L4.2 15H0Z"));
flag("tn", "Tunisia", rect("#e41d38") + disc(white,10.5,7.5,4.5)
  + crescent("#e41d38",white,10.35,7.5,3.4) + star("#e41d38",11.65,7.5,2.05,5,180));
Icons.define("flags", flags);
