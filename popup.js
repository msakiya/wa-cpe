document.addEventListener('DOMContentLoaded', () => {
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const numbersInput = document.getElementById('numbers');
  const messageInput = document.getElementById('message');
  const delayInput = document.getElementById('delay');
  const statusDiv = document.getElementById('status');

  // Load saved state
  chrome.storage.local.get(['numbers', 'message', 'delay'], (result) => {
    if (result.numbers) numbersInput.value = result.numbers;
    if (result.message) messageInput.value = result.message;
    if (result.delay) delayInput.value = result.delay;
  });

  // Save state on change
  const saveState = () => {
    chrome.storage.local.set({
      numbers: numbersInput.value,
      message: messageInput.value,
      delay: delayInput.value
    });
  };
  numbersInput.addEventListener('input', saveState);
  messageInput.addEventListener('input', saveState);
  delayInput.addEventListener('change', saveState);

  startBtn.addEventListener('click', () => {
    const numbersText = numbersInput.value.trim();
    const message = messageInput.value.trim();
    const delay = parseInt(delayInput.value, 10) || 5;

    if (!numbersText) {
      statusDiv.textContent = 'Por favor, introduce números de teléfono.';
      return;
    }
    if (!message) {
      statusDiv.textContent = 'Por favor, introduce un mensaje.';
      return;
    }

    const numbers = numbersText.split('\n')
      .map(n => n.trim().replace(/[^0-9]/g, ''))
      .filter(n => n.length > 5); // Basic validation

    if (numbers.length === 0) {
      statusDiv.textContent = 'No se encontraron números válidos.';
      return;
    }

    startBtn.disabled = true;
    stopBtn.disabled = false;
    statusDiv.textContent = `Iniciando... ${numbers.length} números en cola.`;

    chrome.runtime.sendMessage({
      type: 'START_BATCH',
      data: { numbers, message, delay }
    });
  });

  stopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_BATCH' });
    startBtn.disabled = false;
    stopBtn.disabled = true;
    statusDiv.textContent = 'Detenido por el usuario.';
  });

  // Listen for status updates from background
  chrome.runtime.onMessage.addListener((request) => {
    if (request.type === 'STATUS_UPDATE') {
      statusDiv.textContent = request.message;
      if (request.status === 'COMPLETE' || request.status === 'STOPPED') {
        startBtn.disabled = false;
        stopBtn.disabled = true;
      }
    }
  });
});
