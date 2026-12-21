function showMessageBox(message, error) {
    const msgBox = document.createElement("div");
    msgBox.classList.add("foxyrecon-message-box");
    if (error) {
        msgBox.classList.add("err");
    }

    const img = document.createElement("img");
    img.src = browser.runtime.getURL("assets/icons/foxyrecon-icon-32.png");

    const messageContainer = document.createElement("p");
    messageContainer.textContent = message;

    msgBox.appendChild(img);
    msgBox.appendChild(messageContainer);


    document.body.appendChild(msgBox);

    setTimeout( () => {
        msgBox.classList.add("foxyrecon-fade-out");

        setTimeout( () => {
            msgBox.remove();
        }, 1000);
    }, 2000);
}

browser.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    // Other messages (e.g. {cmd: 'find'}) are objects: ignore them
    if (typeof message !== "string") {
        return;
    }
    // The format is "<command>:<text>". The text may contain colons too.
    const sepIndex = message.indexOf(":");
    if (sepIndex === -1) {
        return;
    }
    const command = message.slice(0, sepIndex);
    const text = message.slice(sepIndex + 1);
    if (command === "show-msg") {
        showMessageBox(text, false);
    }
    if (command === "show-err") {
        showMessageBox(text, true);
    }
});

