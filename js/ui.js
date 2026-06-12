/**
 * ui.js — DOM-interacties en animaties voor de B1-Taal Checker
 *
 * Verantwoordelijkheden:
 *  1. Canvas particle-achtergrond (constellation effect)
 *  2. Koppeling van de Analyseer-knop aan analyzer.js
 *  3. Resultaten renderen: gemarkeerde tekst, statistieken, gauge, tips
 *  4. Animaties: count-up, gauge-fill, stagger-fade, tooltip
 *
 * Dit bestand MAG analyzeText() aanroepen maar bevat GEEN analyse-logica.
 */

'use strict';

// ─── WACHT TOT DE DOM VOLLEDIG GELADEN IS ────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. CANVAS PARTICLE ACHTERGROND
  // Constellation-effect: punten bewegen langzaam; lijnen verschijnen als ze
  // dicht bij elkaar zijn. Gebruikt requestAnimationFrame en pauzeert als de
  // tab niet zichtbaar is (Page Visibility API).
  // ═══════════════════════════════════════════════════════════════════════════

  (function initCanvas() {
    const canvas = document.getElementById('bg-canvas');
    const ctx = canvas.getContext('2d');

    // Aantal deeltjes schaalt met het schermoppervlak zodat het er op alle
    // schermgroottes even subtiel uitziet
    const PARTICLE_COUNT_BASE = 60;
    const CONNECTION_DISTANCE = 140; // pixels — maximale afstand voor een lijn
    const PARTICLE_SPEED = 0.3;       // pixels per frame

    let particles = [];
    let animFrameId = null;
    let paused = false;

    /** Stel canvas-grootte in op het viewport; herbereken bij resize */
    function resize() {
      canvas.width  = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    /** Maak één deeltje aan op een willekeurige positie */
    function createParticle() {
      const angle = Math.random() * Math.PI * 2;
      const speed = (Math.random() * 0.5 + 0.1) * PARTICLE_SPEED;
      return {
        x:   Math.random() * canvas.width,
        y:   Math.random() * canvas.height,
        vx:  Math.cos(angle) * speed,
        vy:  Math.sin(angle) * speed,
        // Variabele radius voor diepte-illusie
        r:   Math.random() * 1.5 + 0.8,
        // Unieke opaciteit zodat de sterren er niet identiek uitzien
        opacity: Math.random() * 0.5 + 0.3,
      };
    }

    /** Initialiseer alle deeltjes */
    function init() {
      resize();
      const count = Math.floor(
        PARTICLE_COUNT_BASE * (canvas.width * canvas.height) / (1440 * 900)
      );
      particles = Array.from({ length: Math.min(count, 120) }, createParticle);
    }

    /** Één animatiestap: beweeg deeltjes, teken ze, teken verbindingen */
    function step() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // ── Update posities ──
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        // Stuiteren op randen: draai de snelheidsrichting om
        if (p.x < 0 || p.x > canvas.width)  p.vx *= -1;
        if (p.y < 0 || p.y > canvas.height) p.vy *= -1;
      }

      // ── Teken verbindingslijnen ──
      // Itereer over elk uniek paar deeltjes (n²/2 vergelijkingen)
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);

          if (dist < CONNECTION_DISTANCE) {
            // Lijn wordt transparanter naarmate de deeltjes verder uit elkaar zijn
            const alpha = (1 - dist / CONNECTION_DISTANCE) * 0.15;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(59, 130, 246, ${alpha})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }
      }

      // ── Teken de punten zelf ──
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(148, 184, 255, ${p.opacity})`;
        ctx.fill();
      }

      // Plan de volgende frame — maar alleen als de tab zichtbaar is
      if (!paused) {
        animFrameId = requestAnimationFrame(step);
      }
    }

    // ── Page Visibility API: pauzeer als de tab verborgen is ──
    // Zo spaart de animatie CPU als de gebruiker een andere tab heeft open
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        paused = true;
        if (animFrameId) {
          cancelAnimationFrame(animFrameId);
          animFrameId = null;
        }
      } else {
        paused = false;
        animFrameId = requestAnimationFrame(step);
      }
    });

    // Herbereken bij venstergrootte-verandering; hermaak deeltjes zodat
    // de dichtheid consistent blijft
    window.addEventListener('resize', () => {
      init();
    });

    // Start!
    init();
    animFrameId = requestAnimationFrame(step);
  })();


  // ═══════════════════════════════════════════════════════════════════════════
  // 2. DOM ELEMENTEN OPHALEN
  // ═══════════════════════════════════════════════════════════════════════════

  const textInput      = document.getElementById('text-input');
  const analyzeBtn     = document.getElementById('analyze-btn');
  const demoBtn        = document.getElementById('demo-btn');
  const charCount      = document.getElementById('char-count');
  const errorMsg       = document.getElementById('error-msg');
  const errorText      = document.getElementById('error-text');
  const resultsSection = document.getElementById('results-section');
  const tooltip        = document.getElementById('tooltip');

  // Statistieken
  const statSentences  = document.getElementById('stat-sentences');
  const statAvgLength  = document.getElementById('stat-avg-length');
  const statDifficult  = document.getElementById('stat-difficult');
  const statLongest    = document.getElementById('stat-longest');

  // Gauge
  const gaugeArc       = document.getElementById('gauge-arc');
  const gaugeScore     = document.getElementById('gauge-score');
  const levelBadge     = document.getElementById('level-badge');
  const scoreInline    = document.getElementById('score-inline');
  const scoreDesc      = document.getElementById('score-desc');

  // Tekstweergave en tips
  const markedText     = document.getElementById('marked-text');
  const tipsList       = document.getElementById('tips-list');

  // SVG-cirkel parameters voor de gauge
  // Omtrek = 2 * π * straal (80 = de r uit de SVG)
  const GAUGE_RADIUS      = 80;
  const GAUGE_CIRCUMFERENCE = 2 * Math.PI * GAUGE_RADIUS;


  // ═══════════════════════════════════════════════════════════════════════════
  // 3. DEMO-TEKST
  // Een stuk formele overheidstekst dat het probleem goed illustreert
  // ═══════════════════════════════════════════════════════════════════════════

  const DEMO_TEXT = `In het kader van de implementatie van het gemeentelijke beleidsplan voor duurzame stedelijke ontwikkeling en de daarmede samenhangende infrastructurele aanpassingen in het openbare domein, verzoekt het college van burgemeester en wethouders de raadscommissie voor ruimtelijke ordening en volkshuisvesting kennis te nemen van de bijgevoegde rapportage omtrent de voortgang van de werkzaamheden aan de herinrichting van de Wilhelminakade. De betreffende werkzaamheden, die worden uitgevoerd in opdracht van de gemeente en onder toezicht van het projectbureau, omvatten het verwijderen van de bestaande bestrating, het aanleggen van een nieuw rioleringssysteem conform de gemeentelijke rioleringsstandaarden en het herplaatsen van straatmeubilair inclusief openbare verlichtingsarmaturen. Bewoners die overlast ervaren als gevolg van de uitvoering van de werkzaamheden kunnen contact opnemen met het servicepunt van de gemeente. Vragen worden zo snel mogelijk beantwoord.`;

  demoBtn.addEventListener('click', () => {
    textInput.value = DEMO_TEXT;
    // Trigger de input-event handmatig zodat de tekenteller bijwerkt
    textInput.dispatchEvent(new Event('input'));
    // Scroll de textarea in beeld op mobiel
    textInput.focus();
  });


  // ═══════════════════════════════════════════════════════════════════════════
  // 4. LIVE TEKENTELLER
  // ═══════════════════════════════════════════════════════════════════════════

  textInput.addEventListener('input', () => {
    const len = textInput.value.length;
    charCount.textContent = `${len.toLocaleString('nl-NL')} tekens`;
  });


  // ═══════════════════════════════════════════════════════════════════════════
  // 5. ANALYSE STARTEN
  // ═══════════════════════════════════════════════════════════════════════════

  analyzeBtn.addEventListener('click', runAnalysis);

  // Voer analyse ook uit als de gebruiker Ctrl/Cmd+Enter drukt in de textarea
  textInput.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      runAnalysis();
    }
  });

  function runAnalysis() {
    const text = textInput.value;

    // Verberg eventuele vorige foutmelding
    hideError();

    // Laat de knop de "analyzng"-staat tonen (pulse-animatie)
    analyzeBtn.classList.add('analyzing');
    analyzeBtn.querySelector('.btn-text').textContent = 'Bezig…';
    analyzeBtn.disabled = true;

    // Kleine vertraging zodat de browser de pulse-animatie kan tonen
    // en de analyse de UI niet bevriest bij heel lange teksten
    setTimeout(() => {
      try {
        // Roep de pure analyse-logica aan uit analyzer.js
        const result = analyzeText(text);
        renderResults(result);
      } catch (err) {
        showError(err.message);
      } finally {
        // Herstel de knop altijd, ook bij een fout
        analyzeBtn.classList.remove('analyzing');
        analyzeBtn.querySelector('.btn-text').textContent = 'Analyseer tekst';
        analyzeBtn.disabled = false;
      }
    }, 50);
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 6. RESULTATEN RENDEREN
  // ═══════════════════════════════════════════════════════════════════════════

  function renderResults(result) {
    // Toon de resultaten-sectie (was hidden)
    resultsSection.hidden = false;

    // Animeer de gauge
    animateGauge(result.score, result.level);

    // Count-up statistieken
    countUp(statSentences, result.totalSentences, 0);
    countUp(statAvgLength, result.avgSentenceLength, 1);
    countUp(statDifficult, result.difficultWordPercentage, 1, '%');
    countUp(statLongest, result.longestSentenceWords, 0);

    // Gemarkeerde tekst bouwen
    renderMarkedText(result.sentences);

    // Tips renderen
    renderTips(result.tips);

    // Scroll smooth naar de resultaten
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 7. GAUGE ANIMATIE
  // Animeert de SVG-cirkel van 0 naar de score, en verandert van kleur
  // ═══════════════════════════════════════════════════════════════════════════

  function animateGauge(targetScore, level) {
    // Stel de totale omtrek in als stroke-dasharray
    // zodat de browser weet hoe groot het "volledige" pad is
    gaugeArc.style.strokeDasharray = GAUGE_CIRCUMFERENCE;

    // Stel de kleur in op basis van het niveau
    const colorMap = {
      green:  '#22c55e',
      orange: '#f97316',
      red:    '#ef4444',
    };
    const targetColor = colorMap[level.color] || '#3b82f6';

    // Bereken hoeveel van de omtrek zichtbaar moet zijn
    // dashoffset = 0 → volledig zichtbaar; = omtrek → helemaal verborgen
    const targetOffset = GAUGE_CIRCUMFERENCE - (targetScore / 100) * GAUGE_CIRCUMFERENCE;

    // Animatie met easing (ease-out cubic)
    const duration = 1200; // ms
    const start = performance.now();
    const startOffset = GAUGE_CIRCUMFERENCE; // begint bij 0 (volledig verborgen)
    const startScore = 0;

    function frame(now) {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Cubic ease-out: snel starten, langzaam stoppen
      const eased = 1 - Math.pow(1 - progress, 3);

      const currentOffset = startOffset + (targetOffset - startOffset) * eased;
      const currentScore  = Math.round(startScore + (targetScore - startScore) * eased);

      // Update SVG
      gaugeArc.style.strokeDashoffset = currentOffset;
      gaugeArc.style.stroke = targetColor;

      // Update cijfer in het midden
      gaugeScore.textContent = currentScore;
      gaugeScore.style.color = targetColor;

      if (progress < 1) {
        requestAnimationFrame(frame);
      } else {
        // Zorg dat eindwaarden exact kloppen
        gaugeArc.style.strokeDashoffset = targetOffset;
        gaugeScore.textContent = targetScore;
      }
    }

    requestAnimationFrame(frame);

    // Update badge en beschrijving
    levelBadge.textContent = level.label;
    levelBadge.className   = `level-badge ${level.color}`;

    scoreInline.textContent = targetScore;

    const descMap = {
      green:  'De tekst is goed leesbaar voor mensen met een B1-taalniveau.',
      orange: 'De tekst is voor sommige lezers pittig. Overweeg zinnen te verkorten.',
      red:    'Deze tekst is te moeilijk voor een groot deel van de Nederlanders.',
    };
    scoreDesc.textContent = descMap[level.color] || '';
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 8. COUNT-UP ANIMATIE voor statistieken
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * Animeert een getal van 0 naar een doelwaarde.
   *
   * @param {HTMLElement} el        — Het element om in te schrijven
   * @param {number}      target    — Doelwaarde
   * @param {number}      decimals  — Aantal decimalen (0 of 1)
   * @param {string}      suffix    — Optioneel achtervoegsel, bijv. '%'
   */
  function countUp(el, target, decimals = 0, suffix = '') {
    const duration = 900; // ms
    const start = performance.now();

    function frame(now) {
      const elapsed  = now - start;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out cubic
      const eased    = 1 - Math.pow(1 - progress, 3);
      const current  = target * eased;

      el.textContent = current.toFixed(decimals) + suffix;

      if (progress < 1) requestAnimationFrame(frame);
      else el.textContent = target.toFixed(decimals) + suffix;
    }

    requestAnimationFrame(frame);
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 9. GEMARKEERDE TEKST RENDEREN
  // Zinnen faden één voor één in (stagger-effect)
  // ═══════════════════════════════════════════════════════════════════════════

  function renderMarkedText(sentences) {
    // Verwijder vorige resultaten
    markedText.innerHTML = '';

    // Bouw een DocumentFragment om maar één keer de DOM aan te raken
    // Dit voorkomt meerdere reflow-cycli bij lange teksten
    const fragment = document.createDocumentFragment();

    sentences.forEach((sentence, i) => {
      const span = document.createElement('span');
      span.className = 'sentence-span';

      // Voeg klasse toe op basis van de zinslengte-status
      if (sentence.lengthStatus === 'too-long') {
        span.classList.add('too-long-sentence');
      } else if (sentence.lengthStatus === 'long') {
        span.classList.add('long-sentence');
      }

      // Bouw de HTML op voor de woorden in de zin
      // Moeilijke woorden krijgen een eigen <span> met tooltip-data
      // Gebruik join('') (geen spatie) want analyzer.js bewaart spaties al als tokens
      span.innerHTML = sentence.words
        .map(word => {
          if (!word.clean || word.clean.length === 0) {
            // Spatie of puur leesteken — geef terug zonder markup
            return escapeHtml(word.original);
          }
          if (word.difficult) {
            // Wikkel het woord in een span met tooltip-informatie
            return `<span class="word-difficult" data-tooltip="${escapeHtml(word.reason)}">${escapeHtml(word.original)}</span>`;
          }
          return escapeHtml(word.original);
        })
        .join(' ');
      // Voeg een spatie toe na elke zin voor leesbaarheid in de gerenderde tekst
      span.insertAdjacentText('beforeend', ' ');

      fragment.appendChild(span);

      // Stagger-animatie: elk zin-span verschijnt iets later
      // (max 50ms per zin, zodat een lange tekst niet eindeloos wacht)
      const delay = Math.min(i * 50, 800);
      setTimeout(() => {
        span.classList.add('visible');
      }, delay);
    });

    markedText.appendChild(fragment);
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 10. TOOLTIP
  // Één globale tooltip die JS verplaatst naar het gehovered element
  // ═══════════════════════════════════════════════════════════════════════════

  // Gebruik event delegation: één listener op de container ipv honderden op woorden
  markedText.addEventListener('mouseover', (e) => {
    const target = e.target.closest('.word-difficult');
    if (!target) return;

    const text = target.getAttribute('data-tooltip');
    if (!text) return;

    tooltip.textContent = text;
    tooltip.setAttribute('aria-hidden', 'false');
    positionTooltip(target);
    tooltip.classList.add('visible');
  });

  markedText.addEventListener('mouseout', (e) => {
    const target = e.target.closest('.word-difficult');
    if (!target) return;
    tooltip.classList.remove('visible');
    tooltip.setAttribute('aria-hidden', 'true');
  });

  /**
   * Plaatst de tooltip boven het doelelement, maar corrigeert als die buiten
   * het scherm zou vallen.
   */
  function positionTooltip(el) {
    const rect = el.getBoundingClientRect();
    const tipW  = 240; // max-width uit CSS
    const tipH  = 40;  // schatting van de hoogte

    let top  = rect.top  - tipH - 8;
    let left = rect.left + rect.width / 2 - tipW / 2;

    // Corrigeer als de tooltip buiten het scherm valt
    if (left < 8) left = 8;
    if (left + tipW > window.innerWidth - 8) left = window.innerWidth - tipW - 8;
    if (top < 8) top = rect.bottom + 8; // Toon onder het woord als er geen ruimte boven is

    tooltip.style.left = `${left}px`;
    tooltip.style.top  = `${top}px`;
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 11. TIPS RENDEREN
  // ═══════════════════════════════════════════════════════════════════════════

  function renderTips(tips) {
    tipsList.innerHTML = '';

    tips.forEach((tip, i) => {
      const li = document.createElement('li');
      li.textContent = tip;
      // Sla het tipnummer op als data-attribuut; CSS gebruikt dat voor de
      // gekleurde nummering voor elke tip (::before { content: attr(data-index) })
      li.setAttribute('data-index', i + 1);
      // Stagger-vertraging voor de tips
      li.style.animationDelay = `${i * 80}ms`;
      tipsList.appendChild(li);
    });
  }


  // ═══════════════════════════════════════════════════════════════════════════
  // 12. HULPFUNCTIES
  // ═══════════════════════════════════════════════════════════════════════════

  /** Escapet HTML-tekens om XSS te voorkomen bij het renderen van gebruikerstekst */
  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showError(message) {
    errorText.textContent = message;
    errorMsg.hidden = false;
  }

  function hideError() {
    errorMsg.hidden = true;
    errorText.textContent = '';
  }

}); // einde DOMContentLoaded
