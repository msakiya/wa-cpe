let isRunning = false;
let queue = [];
let currentMessage = '';
let currentDelay = 5;
let currentIndex = 0;
let tabId = null;

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'START_BATCH') {
        queue = request.data.numbers;
        currentMessage = request.data.message;
        currentDelay = request.data.delay;
        currentIndex = 0;
        isRunning = true;
        processNext();
    } else if (request.type === 'STOP_BATCH') {
        isRunning = false;
        chrome.runtime.sendMessage({ type: 'STATUS_UPDATE', message: 'Detenido.', status: 'STOPPED' });
    } else if (request.type === 'MSG_SENT' || request.type === 'MSG_INVALID') {
        // Message sent or failed, wait and proceed to next
        if (isRunning) {
            const status = request.type === 'MSG_SENT' ? 'Enviado' : 'Número Inválido';
            chrome.runtime.sendMessage({
                type: 'STATUS_UPDATE',
                message: `${status} (${currentIndex + 1}/${queue.length}). Esperando ${currentDelay}s...`
            });

            currentIndex++;
            setTimeout(processNext, currentDelay * 1000);
        }
    }
});

async function processNext() {
    if (!isRunning) return;

    if (currentIndex >= queue.length) {
        isRunning = false;
        chrome.runtime.sendMessage({ type: 'STATUS_UPDATE', message: '¡Lote Completado!', status: 'COMPLETE' });
        return;
    }

    const number = queue[currentIndex];
    const encodedMessage = encodeURIComponent(currentMessage);
    const url = `https://web.whatsapp.com/send?phone=${number}&text=${encodedMessage}`;

    chrome.runtime.sendMessage({
        type: 'STATUS_UPDATE',
        message: `Procesando ${number} (${currentIndex + 1}/${queue.length})...`
    });

    // Check if we already have a tab open or need a new one
    if (tabId) {
        try {
            await chrome.tabs.get(tabId);
            await chrome.tabs.update(tabId, { url: url, active: true });
        } catch (e) {
            // Tab closed, create new one
            const tab = await chrome.tabs.create({ url: url, active: true });
            tabId = tab.id;
        }
    } else {
        const tab = await chrome.tabs.create({ url: url, active: true });
        tabId = tab.id;
    }
}
