// Debug Overlay Helper
function createDebugOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'wa-sender-debug';
    overlay.style.position = 'fixed';
    overlay.style.bottom = '10px';
    overlay.style.right = '10px';
    overlay.style.backgroundColor = 'rgba(0, 0, 0, 0.8)';
    overlay.style.color = 'white';
    overlay.style.padding = '10px';
    overlay.style.borderRadius = '5px';
    overlay.style.zIndex = '999999';
    overlay.style.fontFamily = 'monospace';
    overlay.style.fontSize = '12px';
    overlay.style.pointerEvents = 'none';
    overlay.innerText = 'WA Sender: Initializing...';
    document.body.appendChild(overlay);
    return overlay;
}

function updateDebugStatus(text) {
    const overlay = document.getElementById('wa-sender-debug');
    if (overlay) {
        overlay.innerText = `WA Sender: ${text}`;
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

// Helper to find button by SVG path
function findSendButtonBySvg() {
    // WhatsApp Send Icon SVG Path (approximate subset or full path)
    // The path usually starts with 'M1.101' or similar, but let's look for the specific shape.
    // A reliable way is to look for the data-icon="send" wrapper first, but if that fails,
    // we search all paths.

    // 1. Try standard data-icon
    const iconSpan = document.querySelector('span[data-icon="send"]');
    if (iconSpan) return iconSpan.closest('button');

    // 2. Try searching for SVG paths that look like the send icon
    // This is expensive so we only do it if needed.
    const paths = document.querySelectorAll('path');
    for (const path of paths) {
        const d = path.getAttribute('d');
        // This is a common fragment of the send icon path in WA
        if (d && (d.includes('M1.101') || d.includes('M2.001') || d.includes('M4.01'))) {
            // Note: These magic strings are based on common WA web versions. 
            // If they change, this fallback fails.
            // Let's try a more generic approach: look for the button containing the SVG
            const svg = path.closest('svg');
            if (svg) {
                const btn = svg.closest('button');
                if (btn) return btn;
            }
        }
    }
    return null;
}

// Main logic
async function attemptSend() {
    const overlay = createDebugOverlay();
    updateDebugStatus('Starting...');

    let attempts = 0;
    const maxAttempts = 60; // 30 seconds approx

    const interval = setInterval(() => {
        attempts++;

        // 1. Try Enter Key Strategy first (it's fastest)
        const inputBox = document.querySelector('div[contenteditable="true"][data-tab="10"]') ||
            document.querySelector('div[contenteditable="true"]');

        if (inputBox) {
            const text = inputBox.innerText.trim();
            if (text.length > 0) {
                updateDebugStatus('Input found with text. Sending Enter...');

                inputBox.focus();
                // Dispatch input event to ensure React knows about the text (just in case)
                const inputEvent = new Event('input', { bubbles: true });
                inputBox.dispatchEvent(inputEvent);

                // Dispatch Enter
                const event = new KeyboardEvent('keydown', {
                    bubbles: true,
                    cancelable: true,
                    view: window,
                    keyCode: 13,
                    which: 13,
                    key: 'Enter',
                    code: 'Enter'
                });
                inputBox.dispatchEvent(event);

                updateDebugStatus('Enter sent. Waiting...');
                clearInterval(interval);

                // Wait a moment to see if it worked, then notify background
                setTimeout(() => {
                    chrome.runtime.sendMessage({ type: 'MSG_SENT' });
                    updateDebugStatus('Done (Enter strategy).');
                }, 1000);
                return;
            } else {
                updateDebugStatus(`Waiting for text... (${attempts})`);
            }
        } else {
            updateDebugStatus(`Searching for input... (${attempts})`);
        }

        // 2. Fallback: Send Button
        const sendBtn = findSendButtonBySvg();
        if (sendBtn) {
            updateDebugStatus('Send button found. Clicking...');
            clearInterval(interval);

            setTimeout(() => {
                simulateClick(sendBtn);
                updateDebugStatus('Clicked button.');
                chrome.runtime.sendMessage({ type: 'MSG_SENT' });
            }, 500);
            return;
        }

        // 3. Check for Invalid Phone Number Popup
        const bodyText = document.body.innerText;
        if (bodyText.includes('Phone number shared via url is invalid') ||
            bodyText.includes('El número de teléfono compartido a través de la dirección URL es inválido')) {

            updateDebugStatus('Error: Invalid Number');
            clearInterval(interval);
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
            return;
        }

        if (attempts >= maxAttempts) {
            updateDebugStatus('Timeout. Failed to send.');
            clearInterval(interval);
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
        }
    }, 500);
}

// Run when page loads
if (window.location.href.includes('phone=')) {
    attemptSend();
}
