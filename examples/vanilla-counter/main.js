const countEl = document.querySelector('#count');
const button = document.querySelector('#increment');

let count = 0;

button.addEventListener('click', () => {
  count += 1;
  countEl.textContent = String(count);
});
