// Small motion helpers. Each one exists to explain something on the screen,
// not just to decorate it (first written for fefo-pharma-stock, reused here):
//   - rollNumber: the summary numbers roll to the new value, so you *see*
//     that something changed after a save, a block or a delete.
//   - holdToConfirm: deleting a driver or resetting the demo can't be undone,
//     so it needs a press-and-hold. Let go early and nothing happens.
//   - CHECK_SVG: a checkmark that draws itself when a driver is saved or a
//     gate entry is registered.
//   - collapseOut: a deleted row fades and the list closes the gap, so the
//     eye follows what went away instead of the list just jumping.
// Everything respects "reduce motion" in the operating system.

const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// --- number that rolls (odometer) ---------------------------------------
//
// Each digit is a little column with 0–9 stacked vertically; changing the
// number just slides each column to its new digit. Commas, dots and spaces
// from toLocaleString stay as plain text.

function buildDigit(digit) {
  const slot = document.createElement('span');
  slot.className = 'roll-digit';
  const strip = document.createElement('span');
  strip.className = 'roll-strip';
  strip.setAttribute('aria-hidden', 'true');
  for (let n = 0; n <= 9; n++) {
    const d = document.createElement('span');
    d.textContent = n;
    strip.append(d);
  }
  strip.style.transform = `translateY(${-digit}em)`;
  slot.append(strip);
  return slot;
}

function build(el, text) {
  el.textContent = '';
  for (const char of text) {
    if (/\d/.test(char)) {
      el.append(buildDigit(Number(char)));
    } else {
      const span = document.createElement('span');
      span.className = 'roll-sep';
      span.textContent = char;
      el.append(span);
    }
  }
}

export function rollNumber(el, text) {
  text = String(text);
  // Screen readers get the real value, not ten digits per column.
  el.setAttribute('aria-label', text);
  el.setAttribute('role', 'text');

  const previous = el.dataset.rollValue;
  el.dataset.rollValue = text;

  // First paint, same value, or a different shape (e.g. 999 → 1,000):
  // just build it. When the shape is the same, every column animates.
  const sameShape =
    previous !== undefined &&
    previous.length === text.length &&
    [...previous].every((c, i) => /\d/.test(c) === /\d/.test(text[i]));

  if (!sameShape || reduceMotion()) {
    build(el, text);
    if (previous !== undefined && previous !== text && !reduceMotion()) {
      el.classList.remove('roll-pop');
      void el.offsetWidth; // restart the CSS animation
      el.classList.add('roll-pop');
    }
    return;
  }

  [...text].forEach((char, i) => {
    if (!/\d/.test(char)) return;
    const strip = el.children[i]?.firstElementChild;
    if (strip) strip.style.transform = `translateY(${-Number(char)}em)`;
  });
}

// --- hold to confirm ----------------------------------------------------
//
// The button fills from left to right while held. Reaching the end fires
// onConfirm; letting go before that runs the fill back to zero.
// Works with mouse, touch and keyboard (hold Space or Enter).

export function holdToConfirm(button, { duration = 1200, onConfirm }) {
  let start = 0;
  let frame = 0;
  let progress = 0;
  let holding = false;

  const paint = () => button.style.setProperty('--hold', progress.toFixed(3));

  function tick(now) {
    if (holding) {
      progress = Math.min(1, (now - start) / duration);
      paint();
      if (progress >= 1) {
        holding = false;
        button.classList.remove('holding');
        button.classList.add('hold-done');
        onConfirm();
        // Short pause on "full" so the user sees it worked, then empty out.
        setTimeout(() => {
          button.classList.remove('hold-done');
          release(true);
        }, 350);
        return;
      }
    } else {
      // Going back is a bit faster than going forward, it feels like
      // something "letting go", and it doesn't keep the user waiting.
      progress = Math.max(0, progress - 16 / (duration * 0.4));
      paint();
      if (progress <= 0) return;
    }
    frame = requestAnimationFrame(tick);
  }

  function press(event) {
    if (holding) return;
    if (event.type === 'pointerdown' && event.button !== 0) return;

    if (reduceMotion()) {
      // Still a deliberate action, just without the long animation.
      holding = true;
      start = performance.now() - duration * (1 - 0.35);
    } else {
      holding = true;
      start = performance.now() - progress * duration;
    }
    button.classList.add('holding');
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  function release(force = false) {
    if (!holding && !force) return;
    holding = false;
    button.classList.remove('holding');
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(tick);
  }

  button.addEventListener('pointerdown', press);
  button.addEventListener('pointerup', () => release());
  button.addEventListener('pointerleave', () => release());
  button.addEventListener('pointercancel', () => release());
  button.addEventListener('contextmenu', (e) => e.preventDefault());

  button.addEventListener('keydown', (event) => {
    if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
      event.preventDefault();
      press(event);
    }
  });
  button.addEventListener('keyup', (event) => {
    if (event.key === ' ' || event.key === 'Enter') release();
  });
  button.addEventListener('blur', () => release());

  // A plain click (no hold) must never reset anything.
  button.addEventListener('click', (event) => event.preventDefault());
}

// --- checkmark that draws itself ----------------------------------------

export const CHECK_SVG =
  '<svg class="draw-check" viewBox="0 0 24 24" aria-hidden="true">' +
  '<circle cx="12" cy="12" r="10" pathLength="1"></circle>' +
  '<path d="M7 12.5l3.2 3.2L17 9" pathLength="1"></path></svg>';

// --- delete that closes the gap -----------------------------------------
//
// The row slides a bit to the side and fades, then its height goes to zero
// so the rows below move up smoothly. Resolves when it's done, so the
// caller can re-render after the animation instead of in the middle of it.

export function collapseOut(el) {
  if (!el || reduceMotion() || !el.animate) return Promise.resolve();
  const height = el.offsetHeight;
  el.style.overflow = 'hidden';
  return el
    .animate(
      [
        { opacity: 1, transform: 'translateX(0)', height: `${height}px` },
        { opacity: 0, transform: 'translateX(-24px)', height: `${height}px`, offset: 0.45 },
        { opacity: 0, transform: 'translateX(-24px)', height: '0px', paddingTop: '0px', paddingBottom: '0px' },
      ],
      { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)', fill: 'forwards' },
    )
    .finished.catch(() => {});
}
