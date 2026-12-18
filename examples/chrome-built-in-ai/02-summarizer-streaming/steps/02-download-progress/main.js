const runBtn = document.getElementById('run-btn');
const output = document.getElementById('output');
const progressWrap = document.getElementById('progress-wrap');
const progressBar = document.getElementById('progress-bar');

async function createWithMonitor() {
  if (!('Summarizer' in self)) {
    output.textContent = 'Summarizer API is not present in this browser.';
    return;
  }

  const state = await Summarizer.availability();
  output.textContent = `Summarizer availability: ${state}`;
  console.log('Availability:', state);

  if (state === 'unavailable') return;

  progressWrap.hidden = false;
  const summarizer = await Summarizer.create({
    type: 'key-points',
    length: 'medium',
    monitor(m) {
      m.addEventListener('downloadprogress', (e) => {
        const pct = Math.round(e.loaded * 100);
        progressBar.style.width = `${pct}%`;
        output.textContent = `Preparing model: ${pct}%`;
      });
    },
  });

  output.textContent = 'Model ready. Switch to Step 3 to stream output.';
  summarizer.destroy();
}

runBtn.addEventListener('click', createWithMonitor);
