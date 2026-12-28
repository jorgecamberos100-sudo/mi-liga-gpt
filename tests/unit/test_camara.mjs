// Lo que la cámara le dice a quien toma la foto, según dónde quedó la cara.
import { juzga } from "../../app/encuadre.js";
let bien = 0, mal = 0; const ok = (n, c) => { if (c) { bien++; console.log("  ok  ", n); } else { mal++; console.log("  FALLA", n); } };
const cara = (o = {}) => ({ cx: .5, cy: .44, fw: .45, top: .2, bajo: .68, luz: 150, ...o });
ok("con la cara bien puesta dice que ya se puede", juzga(cara(), 140).ok === true);
ok("sin cara pide ponerla en el óvalo", /óvalo/.test(juzga(null, 140).t) && !juzga(null, 140).ok);
ok("todo oscuro pide luz", /luz/i.test(juzga(null, 30).t));
ok("cara oscura pide luz en la cara", /luz/i.test(juzga(cara({ luz: 60 }), 120).t));
ok("lejos pide acercarse", /Acércate/.test(juzga(cara({ fw: .2 })).t));
ok("muy cerca pide alejarse", /Aléjate/.test(juzga(cara({ fw: .7 })).t));
ok("de lado pide centrar", /Centra/.test(juzga(cara({ cx: .72 })).t));
ok("cabeza cortada arriba lo dice", /cabeza/.test(juzga(cara({ top: .01 })).t));
ok("sin hombros lo dice", /hombros/.test(juzga(cara({ bajo: .95 })).t));
console.log(`\n${bien} pruebas pasaron, ${mal} fallaron`); process.exit(mal ? 1 : 0);
