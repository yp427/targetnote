// The clear x inside a search field (.sgsearch): shows while the field has text, empties it and keeps the keyboard up.
(function () {
  CT.ui.clearX = () => `<button type="button" class="qclr" aria-label="Clear search" tabindex="-1">${CT.kit.I('x', 11)}</button>`;

  // Keeps focus in the field so the keyboard stays up when the x is tapped.
  document.addEventListener('pointerdown', e => {
    if (e.target.closest && e.target.closest('.qclr')) e.preventDefault();
  });
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest && e.target.closest('.qclr');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const input = b.parentNode.querySelector('input');
      if (!input) return;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const id = input.id;
      // The Songbook list redraws on input, so focus the field that is on screen now.
      setTimeout(() => {
        const n = document.getElementById(id);
        if (n && document.activeElement !== n) n.focus();
      }, 0);
    },
    true
  );
})();
