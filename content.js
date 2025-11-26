// Debug Overlay Helper
function createDebugOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'wa-sender-debug';
    overlay.style.position = 'fixed';
    overlay.style.bottom = '20px';
    overlay.style.right = '20px';
    overlay.style.backgroundColor = '#333';
    overlay.style.color = '#fff';
    overlay.style.padding = '15px';
    overlay.style.borderRadius = '8px';
    overlay.style.zIndex = '9999999';
    overlay.style.fontFamily = 'monospace';
    overlay.style.fontSize = '14px';
    overlay.style.fontWeight = 'bold';
    overlay.style.pointerEvents = 'none';
    overlay.style.boxShadow = '0 4px 6px rgba(0,0,0,0.3)';
    overlay.style.maxWidth = '300px';
    overlay.innerText = 'WA Sender: Initializing...';
    document.body.appendChild(overlay);
    return overlay;
}

function updateDebugStatus(text, type = 'info') {
    const overlay = document.getElementById('wa-sender-debug');
    if (overlay) {
        overlay.innerText = `WA Sender: ${text}`;
        overlay.style.backgroundColor = type === 'error' ? '#d32f2f' : (type === 'success' ? '#388e3c' : '#333');
        console.log(`WA Sender: ${text}`);
    }
}

// Helper to simulate a full click sequence
function simulateClick(element) {
    const events = ['mousedown', 'mouseup', 'click'];
    events.forEach(eventType => {
        const event = new MouseEvent(eventType, {
            bubbles: true,
            cancelable: true,
            view: window
        });
        element.dispatchEvent(event);
    });
}

// Main logic
async function attemptSend() {
    createDebugOverlay();
    updateDebugStatus('Starting Strategy 4...');

    let attempts = 0;
    const maxAttempts = 60; // 30 seconds approx

    const interval = setInterval(() => {
        attempts++;

        // 1. Find ANY contenteditable div
        // WhatsApp's input is usually a div with contenteditable="true"
        // We filter for one that is likely the main chat input (often has a specific tab index or is in the footer)
        const inputs = Array.from(document.querySelectorAll('div[contenteditable="true"]'));
        let inputBox = null;

        // Heuristic: The main input usually has a higher tab index or is deeper in the DOM structure of the main pane
        // For now, let's pick the one that has text (if any) or just the last one found (often the footer input)
        if (inputs.length > 0) {
            // Prioritize input with text
            inputBox = inputs.find(el => el.innerText.trim().length > 0);

            // If no text found yet, maybe the text hasn't loaded? Or maybe we need to focus the main one.
            // Let's default to the last one if none have text (often the chat input is last in DOM order of editables)
            if (!inputBox) inputBox = inputs[inputs.length - 1];
        }

        if (inputBox) {
            const text = inputBox.innerText.trim();
            updateDebugStatus(`Found input. Text len: ${text.length}`);

            if (text.length > 0) {
                updateDebugStatus('Text detected. Waking up React...', 'info');

                inputBox.focus();

                // "Wake up" React by simulating a text insertion (space) and then removal? 
                // Or just a simple input event.
                // Let's try dispatching a 'beforeinput' and 'input' event.
                const inputEvent = new InputEvent('input', {
                    bubbles: true,
                    cancelable: true,
                    inputType: 'insertText',
                    data: ' '
                });
                inputBox.dispatchEvent(inputEvent);

                // Now try Enter
                updateDebugStatus('Dispatching ENTER...', 'info');
                const enterEvent = new KeyboardEvent('keydown', {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    keyCode: 13,
                    which: 13,
                    key: 'Enter',
                    code: 'Enter'
                });
                inputBox.dispatchEvent(enterEvent);

                clearInterval(interval);
                updateDebugStatus('Enter sent. Waiting...', 'success');

                setTimeout(() => {
                    chrome.runtime.sendMessage({ type: 'MSG_SENT' });
                }, 1000);
                return;
            } else {
                // Text not there yet?
                updateDebugStatus(`Waiting for text... (${attempts})`);
            }
        } else {
            updateDebugStatus(`Searching for input... (${attempts})`);
        }

        // 2. Fallback: Broad Button Search
        // Look for any button in a footer-like container that has an SVG
        const footer = document.querySelector('footer');
        if (footer) {
            const buttons = footer.querySelectorAll('button');
            for (const btn of buttons) {
                if (btn.querySelector('svg') || btn.querySelector('span[data-icon="send"]')) {
                    updateDebugStatus('Found footer button. Clicking...', 'info');
                    clearInterval(interval);
                    simulateClick(btn);
                    updateDebugStatus('Clicked button.', 'success');
                    chrome.runtime.sendMessage({ type: 'MSG_SENT' });
                    return;
                }
            }
        }

        // 3. Check for Invalid Phone Number Popup
        const bodyText = document.body.innerText;
        if (bodyText.includes('Phone number shared via url is invalid') ||
            bodyText.includes('El número de teléfono compartido a través de la dirección URL es inválido')) {

            updateDebugStatus('Error: Invalid Number', 'error');
            clearInterval(interval);
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
            return;
        }

        if (attempts >= maxAttempts) {
            updateDebugStatus('Timeout. Failed.', 'error');
            clearInterval(interval);
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
        }
    }, 500);
}

// Run when page loads
if (window.location.href.includes('phone=')) {
    // Delay slightly to ensure DOM is ready
    setTimeout(attemptSend, 1000);
}
