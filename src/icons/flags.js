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
flag("ae", "United Arab Emirates", bands(green,white,black) + rect(red,0,0,5.25));
flag("il", "Israel", rect(white) + rect(blue,0,1.5,21,2) + rect(blue,0,11.5,21,2) + '<path d="M10.5 4.3L13.3 9.1H7.7ZM10.5 10.7L7.7 5.9H13.3Z" fill="none" stroke="#174ba5" stroke-width=".7"/>');
flag("qa", "Qatar", rect("#8c1539") + path(white, "M0 0H6" + repeat(9, () => "l2 .833-2 .834") + "H0Z"));
flag("kw", "Kuwait", bands(green,white,red) + path(black,"M0 0L5.5 5V10L0 15Z"));

flag("au", "Australia", rect(navy) + canton + star(white,5.25,11.4,2.8,7) + [[15.7,2.6],[12.9,6.7],[18.6,5.5],[15.7,12.4]].map(([x,y])=>star(white,x,y,1.6,7)).join("") + star(white,17.1,8.5,.9));
flag("nz", "New Zealand", rect(navy) + canton + [[15.3,2.7],[12.3,6.65],[18.45,5.6],[15.3,12]].map(([x,y])=>star(white,x,y,2)+star(red,x,y,1.42)).join(""));
flag("ng", "Nigeria", vertical("#00865a",white,"#00865a"));
flag("gh", "Ghana", bands(red,gold,green) + star(black,10.5,7.65,2.8));
flag("ci", "Côte d’Ivoire", vertical("#ff8833",white,green));
flag("sn", "Senegal", vertical(green,gold,red) + star(green,10.5,7.5,3));
flag("cm", "Cameroon", vertical(green,red,gold) + star(gold,10.5,7.5,3));
flag("za", "South Africa", bands("#ec483c",navy) + path(white,"M0 0H5L11 4.5H21V10.5H11L5 15H0Z") + path("#007954","M0 0H3L10.5 5.5H21V9.5H10.5L3 15H0Z") + path(gold,"M0 1.8L7.9 7.5L0 13.2Z") + path(black,"M0 3.15L6 7.5L0 11.85Z"));
Icons.define("flags", flags);
