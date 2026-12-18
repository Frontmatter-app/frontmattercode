const runBtn = document.getElementById('run-btn');
const output = document.getElementById('output');

async function checkSummarizer() {
  if (!('Summarizer' in self)) {
    output.textContent = 'Summarizer API is not present in this browser.';
    return;
  }

  const state = await Summarizer.availability();
  output.textContent = `Summarizer availability: ${state}`;
  console.log('Availability:', state);
}

runBtn.addEventListener('click', checkSummarizer);
checkSummarizer();
