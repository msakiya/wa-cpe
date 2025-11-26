// Wait for elements to appear
function waitForElement(selector, timeout = 30000) {
    return new Promise((resolve, reject) => {
        if (document.querySelector(selector)) {
            return resolve(document.querySelector(selector));
        }

        const observer = new MutationObserver(mutations => {
            if (document.querySelector(selector)) {
                resolve(document.querySelector(selector));
                observer.disconnect();
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        setTimeout(() => {
            observer.disconnect();
            reject(new Error(`Timeout waiting for ${selector}`));
        }, timeout);
    });
}

// Main logic
async function attemptSend() {
    // We are on a page like web.whatsapp.com/send?phone=...

    // 1. Check for "Invalid Phone Number" popup
    // This popup usually has a button "OK" or text saying "Phone number shared via url is invalid."
    // We'll poll for a bit to see if this appears or the send button appears.

    const sendButtonSelector = 'span[data-icon="send"]';
    const invalidPopupSelector = 'div[data-animate-modal-popup="true"]';

    // Note: Selectors like 'span[data-icon="send"]' are relatively stable but can change.
    // The send button is usually inside a button element.

    let attempts = 0;
    const maxAttempts = 60; // 30 seconds approx

    const interval = setInterval(() => {
        attempts++;

        // Check for Send Button
        const sendIcon = document.querySelector(sendButtonSelector);
        if (sendIcon) {
            const sendBtn = sendIcon.closest('button');
            if (sendBtn) {
                clearInterval(interval);
                sendBtn.click();
                chrome.runtime.sendMessage({ type: 'MSG_SENT' });
                return;
            }
        }

        // Check for Invalid Number Popup
        // This is harder to detect generically, but usually contains specific text
        const bodyText = document.body.innerText;
        if (bodyText.includes('Phone number shared via url is invalid') || bodyText.includes('El número de teléfono compartido a través de la dirección URL es inválido')) {
            clearInterval(interval);
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
            return;
        }

        if (attempts >= maxAttempts) {
            clearInterval(interval);
            // Timeout - maybe assume sent or failed? Better to just skip.
            // For now, let's treat timeout as a "skip/invalid" to keep queue moving
            chrome.runtime.sendMessage({ type: 'MSG_INVALID' });
        }
    }, 500);
}

// Run when page loads
if (window.location.href.includes('phone=')) {
    attemptSend();
}
