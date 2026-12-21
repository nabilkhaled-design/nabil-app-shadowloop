/* ShadowLoop - word stress.
   A small table of words whose stressed syllable we can state with confidence.
   The stressed syllable is written in capitals: im-POR-tant.
   A word that is not in this table gets no stress mark at all - the app does
   not guess. Single-syllable words carry their stress on the only syllable. */
(function () {
  "use strict";

  var RAW = "morning|MORN-ing quiet|QUI-et important|im-POR-tant beautiful|BEAU-ti-ful " +
    "family|FAM-i-ly teacher|TEACH-er student|STU-dent lesson|LES-son sentence|SEN-tence " +
    "question|QUES-tion answer|AN-swer example|ex-AM-ple meaning|MEAN-ing " +
    "dictionary|DIC-tion-ar-y pronunciation|pro-nun-ci-A-tion exercise|EX-er-cise " +
    "practice|PRAC-tice mistake|mis-TAKE progress|PRO-gress level|LEV-el beginner|be-GIN-ner " +
    "advanced|ad-VANCED accent|AC-cent language|LAN-guage English|ENG-lish Arabic|AR-a-bic " +
    "translation|trans-LA-tion memory|MEM-o-ry holiday|HOL-i-day weekend|WEEK-end " +
    "yesterday|YES-ter-day tomorrow|to-MOR-row afternoon|af-ter-NOON evening|EVE-ning " +
    "hospital|HOS-pi-tal doctor|DOC-tor office|OF-fice market|MAR-ket village|VIL-lage " +
    "computer|com-PU-ter internet|IN-ter-net message|MES-sage minute|MIN-ute weather|WEATH-er " +
    "dangerous|DAN-ger-ous difficult|DIF-fi-cult different|DIF-fer-ent interesting|IN-ter-est-ing " +
    "boring|BOR-ing expensive|ex-PEN-sive comfortable|COM-fort-a-ble careful|CARE-ful useful|USE-ful " +
    "healthy|HEALTH-y confident|CON-fi-dent patient|PA-tient polite|po-LITE honest|HON-est " +
    "lucky|LUCK-y sorry|SOR-ry welcome|WEL-come hungry|HUN-gry thirsty|THIRST-y busy|BUS-y " +
    "happy|HAP-py angry|AN-gry afraid|a-FRAID surprised|sur-PRISED worried|WOR-ried " +
    "quiet|QUI-et loud|LOUD empty|EMP-ty ready|READ-y possible|POS-si-ble colour|COL-our " +
    "picture|PIC-ture music|MU-sic story|STO-ry paper|PA-per window|WIN-dow kitchen|KIT-chen " +
    "children|CHIL-dren brother|BROTH-er sister|SIS-ter mother|MOTH-er father|FA-ther " +
    "daughter|DAUGH-ter people|PEO-ple person|PER-son woman|WOM-an money|MON-ey " +
    "understand|un-der-STAND remember|re-MEM-ber forget|for-GET believe|be-LIEVE decide|de-CIDE " +
    "explain|ex-PLAIN describe|de-SCRIBE continue|con-TIN-ue improve|im-PROVE repeat|re-PEAT " +
    "arrive|a-RRIVE return|re-TURN travel|TRAV-el listen|LIS-ten finish|FIN-ish begin|be-GIN " +
    "study|STUD-y carry|CAR-ry open|O-pen happen|HAP-pen become|be-COME allow|al-LOW " +
    "belong|be-LONG receive|re-CEIVE remember|re-MEM-ber together|to-GETH-er alone|a-LONE " +
    "already|al-READ-y always|AL-ways never|NEV-er often|OF-ten sometimes|SOME-times " +
    "usually|U-su-al-ly because|be-CAUSE before|be-FORE after|AF-ter between|be-TWEEN " +
    "without|with-OUT about|a-BOUT around|a-ROUND behind|be-HIND under|UN-der " +
    "country|COUN-try city|CIT-y station|STA-tion airport|AIR-port hotel|ho-TEL " +
    "restaurant|RES-tau-rant breakfast|BREAK-fast dinner|DIN-ner vegetable|VEG-e-ta-ble " +
    "banana|ba-NA-na potato|po-TA-to tomato|to-MA-to orange|OR-ange " +
    "manager|MAN-ag-er company|COM-pa-ny business|BUSI-ness meeting|MEET-ing " +
    "problem|PROB-lem solution|so-LU-tion idea|i-DEA reason|REA-son result|re-SULT " +
    "future|FU-ture present|PRES-ent history|HIS-to-ry science|SCI-ence " +
    "favourite|FA-vour-ite delicious|de-LI-cious expensive|ex-PEN-sive " +
    "exercise|EX-er-cise practise|PRAC-tise pronounce|pro-NOUNCE " +
    "syllable|SYL-la-ble intonation|in-to-NA-tion sentence|SEN-tence";

  var table = Object.create(null);
  RAW.split(" ").forEach(function (pair) {
    var i = pair.indexOf("|");
    if (i < 0) return;
    var w = pair.slice(0, i).trim().toLowerCase();
    var s = pair.slice(i + 1).trim();
    if (w && s && !table[w]) table[w] = s;
  });

  // grammatical words that are normally weak in an English sentence
  var WEAK = {};
  ("a an the and or but so of to in on at for from with by as is am are was were be been " +
   "do does did have has had will would can could shall should may might must not it its " +
   "he she they we you i me him her them us my your his their our this that these those " +
   "there here than then if when while because until into over under through between near " +
   "about after before some any all each every no")
    .split(" ").forEach(function (w) { WEAK[w] = true; });

  function stressOf(word) {
    var w = String(word || "").toLowerCase().replace(/[^a-z']/g, "");
    if (!w) return null;
    if (table[w]) return table[w];
    // simple endings: -s, -ed, -ing, -ly keep the stress of the base word
    var base = w.replace(/(ing|ed|es|s|ly|er|est)$/, "");
    if (base && base !== w && table[base]) return table[base];
    return null;
  }

  function isWeak(word) {
    var w = String(word || "").toLowerCase().replace(/[^a-z']/g, "");
    return !!WEAK[w];
  }

  /* The strong (content) words of a sentence, as indexes into its words. */
  function strongIndexes(words) {
    var out = [];
    words.forEach(function (w, i) {
      var clean = String(w).toLowerCase().replace(/[^a-z']/g, "");
      if (clean && !WEAK[clean]) out.push(i);
    });
    return out;
  }

  function syllables(word) {
    var mark = stressOf(word);
    if (!mark) return null;
    var parts = mark.split("-");
    var idx = 0;
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] === parts[i].toUpperCase() && /[A-Z]/.test(parts[i])) { idx = i; break; }
    }
    return {
      syllables: parts.map(function (p) { return p.toLowerCase(); }),
      index: idx,
      pattern: parts.map(function (p) { return p === p.toUpperCase() ? "●" : "○"; }).join(" ")
    };
  }

  function words() { return Object.keys(table); }

  window.Stress = {
    of: stressOf,
    isWeak: isWeak,
    strongIndexes: strongIndexes,
    syllables: syllables,
    words: words,
    size: Object.keys(table).length
  };
})();
