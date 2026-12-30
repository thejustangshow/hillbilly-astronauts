(() => {
  const section = document.querySelector('#vote'), status = document.querySelector('#vote-status');
  const buttons = [...section.querySelectorAll('button[data-pick]')];
  const names = { 'lunch-lady': 'the Lunch Lady', hoarder: 'the Hoarder' };
  const show = ({ votes, pick }) => {
    const total = Object.values(votes).reduce((a, b) => a + b, 0);
    for (const b of buttons) {
      const mine = b.dataset.pick === pick, card = b.closest('.vote-card');
      card.classList.toggle('picked', mine);
      b.setAttribute('aria-pressed', mine);
      b.textContent = mine ? 'Your vote ✓' : pick ? 'Switch my vote' : b.dataset.label;
      const bar = card.querySelector('.vote-bar'), share = total ? Math.round(votes[b.dataset.pick] / total * 100) : 0;
      bar.hidden = !pick;
      bar.querySelector('i').style.width = share + '%';
      bar.querySelector('b').textContent = share + '%';
    }
    if (pick) status.textContent = `You voted for ${names[pick]}.` + (total >= 25 ? ` ${total.toLocaleString('en-US')} votes so far.` : '') + ' Now go tell somebody.';
  };
  const load = () => fetch('/api/class-vote').then(r => r.ok ? r.json() : Promise.reject()).then(show);
  load().catch(() => {});
  for (const b of buttons) {
    b.dataset.label = b.textContent;
    b.addEventListener('click', async () => {
      if (b.getAttribute('aria-pressed') === 'true') return;
      buttons.forEach(x => { x.disabled = true; });
      status.textContent = 'Counting your vote...';
      try {
        const r = await fetch('/api/class-vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pick: b.dataset.pick }) });
        if (r.ok) show(await r.json());
        else status.textContent = r.status === 429 ? 'We already have several votes from your connection. Try again on a different one.' : 'That vote did not go through. Try again in a minute.';
      } catch {
        status.textContent = 'That vote did not go through. Try again in a minute.';
      } finally {
        buttons.forEach(x => { x.disabled = false; });
      }
    });
  }
})();
