/**
 * analyzer.js — Puur analyse-logica voor de B1-Taal Checker
 *
 * Dit bestand raakt de DOM NIET aan. Het exporteert één functie:
 *   analyzeText(text) → AnalysisResult
 *
 * Zo kun je de logica los testen en uitleggen zonder UI-ruis.
 */

// ─── CONSTANTEN ──────────────────────────────────────────────────────────────

/**
 * Drempelwaarden voor zinslengtes (in woorden).
 * B1-richtlijn: gemiddeld max 15 woorden per zin.
 */
const SENTENCE_WARN_THRESHOLD = 15;   // "lang" — geel/oranje highlight
const SENTENCE_ERROR_THRESHOLD = 20;  // "te lang" — rood highlight

/**
 * Drempelwaarden voor moeilijke woorden.
 * Een woord geldt als "moeilijk" als het aan ÉÉN van deze criteria voldoet.
 */
const DIFFICULT_SYLLABLE_COUNT = 4;   // 4 of meer lettergrepen
const DIFFICULT_CHAR_COUNT = 12;      // 12 of meer letters (zonder leestekens)

/**
 * Nederlandse tweeklanken (diftongische klinkers) die als ÉÉN lettergreep tellen.
 * Volgorde is belangrijk: langere combinaties eerst zodat 'oei' voor 'oe' getest wordt.
 */
const DUTCH_VOWEL_CLUSTERS = [
  'oei', 'aai', 'ooi',          // drieklanken eerst
  'aa', 'ee', 'oo', 'uu',       // lange klinkers
  'ij', 'ei', 'ui', 'ou', 'au', // tweeklanken
  'eu', 'oe', 'ie',             // overige tweeklanken
  'a', 'e', 'i', 'o', 'u',     // enkelvoudige klinkers als fallback
];

// ─── LETTERGREEP-SCHATTING ────────────────────────────────────────────────────

/**
 * Schat het aantal lettergrepen in een Nederlands woord.
 *
 * Aanpak: vervang klinkergroepen (van lang → kort) één voor één door een
 * tijdelijk teken, tel daarna de tekens. Dit simuleert hoe native speakers
 * een woord in klankstukken verdelen.
 *
 * Voorbeeld: "overheidsorganisatie"
 *   → ov[CLUSTER]r[CLUSTER][CLUSTER]ds[CLUSTER]rg[CLUSTER]n[CLUSTER]s[CLUSTER]t[CLUSTER]
 *   → telt 8 klinkergroepen → 8 lettergrepen
 *
 * @param {string} word — Eén woord, zonder leestekens
 * @returns {number} — Geschat aantal lettergrepen (minimaal 1)
 */
function countSyllables(word) {
  if (!word || word.length === 0) return 0;

  // Zet om naar kleine letters voor uniforme vergelijking
  let w = word.toLowerCase();

  // Verwijder niet-alfabetische tekens (koppeltekens, apostrofs, etc.)
  w = w.replace(/[^a-zäöüàáâèéêëìíïòóôùúû]/g, '');

  if (w.length === 0) return 0;

  // Vervang elke klinkercluster door het symbool '§' (één lettergreep per cluster)
  // We lopen langs alle clusters van lang naar kort zodat 'oo' niet als twee 'o's telt
  for (const cluster of DUTCH_VOWEL_CLUSTERS) {
    // Gebruik een globale regex voor alle voorkomens in het woord
    const regex = new RegExp(cluster, 'g');
    w = w.replace(regex, '§');
  }

  // Tel het aantal '§'-symbolen = aantal lettergrepen
  const count = (w.match(/§/g) || []).length;

  // Een woord heeft altijd minimaal 1 lettergreep (bijv. "het", "de")
  return Math.max(count, 1);
}

// ─── WOORD-ANALYSE ────────────────────────────────────────────────────────────

/**
 * Verwijdert leestekens aan het begin en einde van een woord.
 * Houdt koppeltekens BINNEN het woord intact (bijv. "samen-leving").
 *
 * @param {string} token — Ruw token uit de tekst
 * @returns {string} — Schoon woord
 */
function cleanWord(token) {
  return token.replace(/^[^a-zA-ZäöüàáâèéêëìíïòóôùúûÄÖÜ]+|[^a-zA-ZäöüàáâèéêëìíïòóôùúûÄÖÜ]+$/g, '');
}

/**
 * Bepaalt of een woord als "moeilijk" beschouwd wordt.
 *
 * Criteria (B1-richtlijn):
 *  - 4 of meer lettergrepen, OF
 *  - 12 of meer letters (leesteken-vrij)
 *
 * @param {string} word — Schoon woord (geen leestekens aan rand)
 * @returns {{ difficult: boolean, syllables: number, reason: string }}
 */
function analyzeWord(word) {
  if (!word || word.length < 2) {
    // Heel korte woorden (lidwoorden, voorzetsels) overslaan
    return { difficult: false, syllables: countSyllables(word), reason: '' };
  }

  const syllables = countSyllables(word);
  const letters = word.replace(/[^a-zA-ZäöüàáâèéêëìíïòóôùúûÄÖÜ]/g, '').length;

  if (syllables >= DIFFICULT_SYLLABLE_COUNT) {
    return {
      difficult: true,
      syllables,
      reason: `${syllables} lettergrepen — probeer een korter woord`,
    };
  }

  if (letters >= DIFFICULT_CHAR_COUNT) {
    return {
      difficult: true,
      syllables,
      reason: `${letters} letters — probeer een korter woord`,
    };
  }

  return { difficult: false, syllables, reason: '' };
}

// ─── ZIN-SPLITSING ────────────────────────────────────────────────────────────

/**
 * Splitst een tekst op in zinnen.
 *
 * Uitdaging: afkortingen (bijv., etc., dhr.) mogen niet als zinseindes gelden.
 * Aanpak: splits op '.', '!' of '?' gevolgd door een spatie en een hoofdletter
 * of einde van de string — dat is vrijwel altijd een echt zinseinde.
 *
 * @param {string} text — De volledige invoertekst
 * @returns {string[]} — Array van zin-strings, zonder lege regels
 */
function splitIntoSentences(text) {
  // Normaliseer regeleindes en meerdere spaties
  const normalized = text.replace(/\r\n/g, '\n').replace(/\n{2,}/g, '\n').trim();

  // Splits op '.', '!', '?' gevolgd door:
  //   - een spatie + hoofdletter (nieuwe zin), of
  //   - einde van de string
  // Gebruik lookahead zodat het scheidingsteken bij de vorige zin blijft
  const raw = normalized.split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÀÈÌÒÙÄËÏÖÜ])/);

  // Filter lege strings en strings die alleen leestekens bevatten
  return raw
    .map(s => s.trim())
    .filter(s => s.length > 2 && /[a-zA-Z]/.test(s));
}

/**
 * Telt het aantal woorden in een zin.
 * Negeert leestekens-tokens en heel korte restfragmenten.
 *
 * @param {string} sentence
 * @returns {number}
 */
function countWords(sentence) {
  return sentence
    .split(/\s+/)
    .map(cleanWord)
    .filter(w => w.length > 0)
    .length;
}

// ─── SCORE-BEREKENING ────────────────────────────────────────────────────────

/**
 * Berekent een leesbaarheidsscore van 0 (onleesbaar) tot 100 (perfect leesbaar).
 *
 * Formule gebaseerd op twee factoren:
 *   - Gemiddelde zinslengte (zwaarst gewogen, want lange zinnen zijn de
 *     grootste drempel voor B1-lezers)
 *   - Percentage moeilijke woorden
 *
 * Ijkpunten (empirisch afgeleid van B1-richtlijnen):
 *   - Ideale gemiddelde zinslengte: ≤ 10 woorden → volle punten
 *   - Maximaal "slechte" zinslengte: ≥ 25 woorden → 0 punten
 *   - Ideaal percentage moeilijke woorden: ≤ 5% → volle punten
 *   - Maximum: ≥ 30% → 0 punten
 *
 * @param {number} avgSentenceLength
 * @param {number} difficultWordPercentage — 0 t/m 100
 * @returns {number} — Geheel getal 0–100
 */
function calculateScore(avgSentenceLength, difficultWordPercentage) {
  // Score voor zinslengte: lineair van 100 (≤10 woorden) naar 0 (≥25 woorden)
  const lengthScore = Math.max(0, Math.min(100,
    100 - ((avgSentenceLength - 10) / 15) * 100
  ));

  // Score voor moeilijke woorden: lineair van 100 (≤5%) naar 0 (≥30%)
  const wordScore = Math.max(0, Math.min(100,
    100 - ((difficultWordPercentage - 5) / 25) * 100
  ));

  // Gewogen gemiddelde: zinslengte telt zwaarder (60/40)
  const combined = (lengthScore * 0.6) + (wordScore * 0.4);

  return Math.round(combined);
}

/**
 * Vertaalt een numerieke score naar een B1/B2/C1-niveau.
 *
 * @param {number} score — 0–100
 * @returns {{ level: string, label: string, color: string }}
 */
function scoreToLevel(score) {
  if (score >= 65) {
    return { level: 'B1', label: 'B1 — Goed leesbaar', color: 'green' };
  } else if (score >= 35) {
    return { level: 'B2', label: 'B2 — Pittig', color: 'orange' };
  } else {
    return { level: 'C1', label: 'C1 — Te moeilijk', color: 'red' };
  }
}

// ─── TIPS-GENERATOR ──────────────────────────────────────────────────────────

/**
 * Genereert concrete, actiegericht tips op basis van de analyseresultaten.
 *
 * Tips zijn specifiek (met zinsnummer en woordaantal) zodat de gebruiker
 * direct weet WÁT te verbeteren — niet alleen dát het beter kan.
 *
 * @param {SentenceResult[]} sentences
 * @param {number} difficultWordPercentage
 * @returns {string[]} — Array van tip-strings
 */
function generateTips(sentences, difficultWordPercentage) {
  const tips = [];

  // Tip 1: De langste zinnen (max 3 tips om overweldiging te voorkomen)
  const longSentences = sentences
    .filter(s => s.wordCount > SENTENCE_ERROR_THRESHOLD)
    .sort((a, b) => b.wordCount - a.wordCount)
    .slice(0, 3);

  for (const s of longSentences) {
    tips.push(
      `Splits zin ${s.index + 1} op — die heeft ${s.wordCount} woorden. ` +
      `Streef naar maximaal 15 woorden per zin.`
    );
  }

  // Tip 2: Waarschuwing bij te veel moeilijke woorden
  if (difficultWordPercentage > 20) {
    tips.push(
      `${Math.round(difficultWordPercentage)}% van de woorden is complex. ` +
      `Vervang vakjargon door alledaagse woorden.`
    );
  } else if (difficultWordPercentage > 10) {
    tips.push(
      `Overweeg om lange samenstellingen te vervangen door kortere alternatieven.`
    );
  }

  // Tip 3: Positieve feedback als de tekst al goed is
  if (tips.length === 0) {
    tips.push('Goed gedaan! Deze tekst is helder en toegankelijk geschreven.');
  }

  // Tip 4: Algemene schrijftip bij slechte score
  if (longSentences.length >= 2) {
    tips.push(
      `Tip: gebruik verbindingswoorden als "maar", "en" of "want" ` +
      `om ideeën te verbinden in kortere zinnen.`
    );
  }

  return tips;
}

// ─── HOOFD-ANALYSE ───────────────────────────────────────────────────────────

/**
 * @typedef {Object} WordResult
 * @property {string} original   — Origineel token (met evt. leesteken)
 * @property {string} clean      — Schoon woord (geen rand-leestekens)
 * @property {boolean} difficult — Is het woord moeilijk?
 * @property {number} syllables  — Aantal lettergrepen
 * @property {string} reason     — Reden waarom het moeilijk is (of '')
 */

/**
 * @typedef {Object} SentenceResult
 * @property {number} index      — 0-gebaseerde zinsnummer
 * @property {string} text       — Volledige zintekst
 * @property {number} wordCount  — Aantal woorden
 * @property {'ok'|'long'|'too-long'} lengthStatus — Categorie
 * @property {WordResult[]} words — Geanalyseerde woorden
 */

/**
 * @typedef {Object} AnalysisResult
 * @property {SentenceResult[]} sentences
 * @property {number} totalWords
 * @property {number} totalSentences
 * @property {number} avgSentenceLength
 * @property {number} difficultWordCount
 * @property {number} difficultWordPercentage
 * @property {number} longestSentenceWords
 * @property {number} score             — 0–100
 * @property {{ level: string, label: string, color: string }} level
 * @property {string[]} tips
 */

/**
 * Analyseert een Nederlandse tekst op B1-leesbaarheid.
 *
 * Dit is de enige publieke functie van dit bestand.
 * ui.js roept deze aan en gebruikt het resultaat om de DOM bij te werken.
 *
 * @param {string} text — De ruwe invoertekst van de gebruiker
 * @returns {AnalysisResult}
 * @throws {Error} Als de tekst leeg is of minder dan één herkenbare zin bevat
 */
function analyzeText(text) {
  // ── Validatie ──
  if (!text || text.trim().length === 0) {
    throw new Error('Voer een tekst in om te analyseren.');
  }

  const rawSentences = splitIntoSentences(text);

  if (rawSentences.length === 0) {
    throw new Error('Geen herkenbare zinnen gevonden. Voeg minimaal één volledige zin in.');
  }

  // ── Per-zin analyse ──
  let totalWords = 0;
  let totalDifficultWords = 0;
  let longestSentenceWords = 0;

  const sentences = rawSentences.map((sentenceText, index) => {
    // Splits de zin in tokens (woorden + leestekens)
    const tokens = sentenceText.split(/(\s+)/);

    // Analyseer elk niet-spatie token als woord
    const words = tokens
      .filter(t => t.trim().length > 0)
      .map(token => {
        const clean = cleanWord(token);
        if (clean.length === 0) {
          // Puur leesteken-token, niet als woord tellen
          return { original: token, clean: '', difficult: false, syllables: 0, reason: '' };
        }
        const { difficult, syllables, reason } = analyzeWord(clean);
        return { original: token, clean, difficult, syllables, reason };
      });

    // Tel alleen "echte" woorden (met clean.length > 0)
    const realWords = words.filter(w => w.clean.length > 0);
    const wordCount = realWords.length;
    const difficultCount = realWords.filter(w => w.difficult).length;

    totalWords += wordCount;
    totalDifficultWords += difficultCount;
    if (wordCount > longestSentenceWords) longestSentenceWords = wordCount;

    // Bepaal de status van de zinslenge
    let lengthStatus;
    if (wordCount > SENTENCE_ERROR_THRESHOLD) {
      lengthStatus = 'too-long';
    } else if (wordCount > SENTENCE_WARN_THRESHOLD) {
      lengthStatus = 'long';
    } else {
      lengthStatus = 'ok';
    }

    return { index, text: sentenceText, wordCount, lengthStatus, words };
  });

  // ── Globale statistieken ──
  const avgSentenceLength = totalWords / sentences.length;
  const difficultWordPercentage = totalWords > 0
    ? (totalDifficultWords / totalWords) * 100
    : 0;

  // ── Score en niveau ──
  const score = calculateScore(avgSentenceLength, difficultWordPercentage);
  const level = scoreToLevel(score);

  // ── Tips ──
  const tips = generateTips(sentences, difficultWordPercentage);

  return {
    sentences,
    totalWords,
    totalSentences: sentences.length,
    avgSentenceLength: Math.round(avgSentenceLength * 10) / 10, // 1 decimaal
    difficultWordCount: totalDifficultWords,
    difficultWordPercentage: Math.round(difficultWordPercentage * 10) / 10,
    longestSentenceWords,
    score,
    level,
    tips,
  };
}
