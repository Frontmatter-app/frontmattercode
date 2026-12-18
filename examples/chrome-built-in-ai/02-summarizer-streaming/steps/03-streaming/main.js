const runBtn = document.getElementById('run-btn');
const typeSelect = document.getElementById('type-select');
const lengthSelect = document.getElementById('length-select');
const sourceText = document.getElementById('source-text');
const output = document.getElementById('output');
const progressWrap = document.getElementById('progress-wrap');
const progressBar = document.getElementById('progress-bar');

async function runSummarizer() {
  if (!('Summarizer' in self)) {
    output.textContent = 'Summarizer API is not present in this browser.';
    return;
  }

  const state = await Summarizer.availability();
  console.log('Availability:', state);
  if (state === 'unavailable') {
    output.textContent = 'Summarizer unavailable on this device.';
    return;
  }

  runBtn.disabled = true;
  progressWrap.hidden = false;
  progressBar.style.width = '0%';
  output.textContent = '';

  const summarizer = await Summarizer.create({
    type: typeSelect.value,
    length: lengthSelect.value,
    format: 'plain-text',
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => {
        progressBar.style.width = `${Math.round(e.loaded * 100)}%`;
      });
    },
  });

  const stream = summarizer.summarizeStreaming(sourceText.value);
  for await (const chunk of stream) {
    output.textContent += chunk;
  }

  summarizer.destroy();
  runBtn.disabled = false;
}

runBtn.addEventListener('click', runSummarizer);
