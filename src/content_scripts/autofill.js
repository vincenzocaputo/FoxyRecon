
var indicator = "";

function submitIndicator(query, submit, current_url) {
                   
    if(query && submit) {
        if(current_url.includes("urlscan.io")) {
            setTimeout(() => {
                document.getElementById("submitbtn_text").click();
            }, 1000);

        } else if(current_url.includes("centralops")) {
            document.getElementById("dom_whois").checked = true;
            document.getElementById("net_whois").checked = true;
            document.getElementById("dom_dns").checked = true;
            document.querySelector(query).click();
        } else if(current_url.includes("hackertarget.com/whatweb-scan")) {
            // The query has the format "<tool>:<CSS selector of the submit button>".
            // Split on the first colon only: the selector may contain colons too.
            const sepIndex = query.indexOf(":");
            const tool = query.slice(0, sepIndex);
            const q = query.slice(sepIndex + 1);
            const toolSelect = document.querySelector("select");
            if(toolSelect) {
                toolSelect.value = (tool === "whatweb") ? "whatweb" : "wapp";
            }
            document.querySelector(q).click();
            
        } else if(current_url.includes("meta.narka.io/time")) {
            document.querySelector("input[name='check_crtsh']").checked = true;
            document.querySelector("input[name='check_archive']").checked = true;
            document.querySelector(query).click();
        } else {
            document.querySelector(query).click();
        }
    }
}

function findAndHighlight(divSelector, text) {
    const container = document.querySelector(divSelector);

    if (!container || !text) return false;

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null, false);

    let textNode;
    while ((textNode = walker.nextNode())) {
        const index = textNode.nodeValue.toLowerCase().indexOf(text.toLowerCase());

        if (index !== -1) {
            const range = document.createRange();
            range.setStart(textNode, index);
            range.setEnd(textNode, index + text.length);

            const selection = window.getSelection();
            selection.removeAllRanges();
            selection.addRange(range);

            range.startContainer.parentElement.scrollIntoView({
                behavior: 'smooth',
                block: 'center'
            });
            return true;
        }
    }
    return false;
}

/**
 * Fill the VirusTotal search field, which lives in the shadow DOM of the
 * home-view element. The page is a single page application: wait until
 * the field is rendered (at most 20 attempts, every 250 ms).
 */
function fillVirusTotal(indicator, inputSelector, query, submit) {
    let attempts = 0;
    const intervalId = setInterval(() => {
        attempts++;
        const homeView = document.querySelector('home-view');
        const root = homeView ? homeView.shadowRoot : null;
        const inputField = root ? root.querySelector(inputSelector) : null;
        if (!inputField) {
            if (attempts >= 20) {
                clearInterval(intervalId);
            }
            return;
        }
        clearInterval(intervalId);
        inputField.value = indicator;
        // "touch" the input field
        inputField.dispatchEvent(new Event('input'));
        if (submit && query === "VT") {
            // after 100ms submit the form
            setTimeout(() => {
                const form = root.querySelector('#searchUrlForm');
                if (form) {
                    form.dispatchEvent(new Event("submit"));
                }
            }, 100);
        }
    }, 250);
}

// Send a message to background script in order to retrieve the indicator saved in the local storage
function sendMessageAndFill() {
    browser.runtime.sendMessage({
        id: 1,
        msg: ""
    }).then((resp)=>{
        setTimeout(()=>{
        let indicator = resp.msg;
        // Get the query to find submit button
        const query = resp.query;

        // Get the selector to find the input field
        const inputSelector = resp.inputSelector;

        // Get typing animation option
        const typAnimOption = resp.typAnimOption;

        const submit = resp.submit;

        if(inputSelector) {
            const current_url = window.location.href;

            let inputField;
            if(query === "local-find") {
                const found = findAndHighlight(inputSelector, indicator);
                if(!found) {
                   showMessageBox(`No matches for ${indicator}`, true); 
                }
                return;
                
            } else if(current_url.includes("virustotal.com")) {
                fillVirusTotal(indicator, inputSelector, query, submit);
                return;
            } else if(current_url.includes("phishtank.org/asn_search.php")) {
                // do nothing
                return;
            } else {
                inputField = document.querySelector(inputSelector);
            }

            if(current_url.includes("urlscan.io")) {
                // Select the scan visibility
                document.getElementById(query).click();
            }

            if(inputField) {
                inputField.value = "";
                if(typAnimOption) {
                    const intv = setInterval(()=>{ 
                        const letter = indicator[0]; 
                        if(letter) { 
                            indicator = indicator.slice(1); 
                            inputField.value = inputField.value + letter 
                        } else { 
                            inputField.dispatchEvent(new Event("input"));
                            clearInterval(intv);
                            submitIndicator(query, submit, current_url);
                        } 
                    }, 50);
                } else {
                    setTimeout(() => {
                        inputField.value = indicator;
                        submitIndicator(query, submit, current_url);
                    }, 50);
                }
            }
        }
        }, 500);


    },(error)=>{
        console.log(error);
    });   
}


setTimeout(sendMessageAndFill, 500);
