const updateBadges = () => {
  document.querySelectorAll('.item').forEach((el) => {
    const badge = el.querySelector('[data-width]');
    if (badge) {
      badge.textContent = `${Math.round(el.getBoundingClientRect().width)}px`;
    }
  });
};

new ResizeObserver(updateBadges).observe(document.body);
updateBadges();
