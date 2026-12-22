// Topic filter. A link such as publications.html#wireless opens it filtered.
{
  const buttons = [...document.querySelectorAll('.filter button')];
  function show(topic) {
    if (!buttons.some(b => b.value === topic)) topic = 'all';
    buttons.forEach(b => b.setAttribute('aria-pressed', b.value === topic));
    document.querySelectorAll('.set').forEach(s => {
      let any = false;
      s.querySelectorAll('li').forEach(li => {
        li.hidden = topic !== 'all' && !li.dataset.t.split(' ').includes(topic);
        any ||= !li.hidden;
      });
      s.hidden = !any;
    });
  }
  buttons.forEach(b => b.addEventListener('click', () => {
    show(b.value);
    history.replaceState(null, '', b.value === 'all' ? location.pathname : '#' + b.value);
  }));
  const fromHash = () => show(location.hash.slice(1));
  addEventListener('hashchange', fromHash);
  fromHash();
}
