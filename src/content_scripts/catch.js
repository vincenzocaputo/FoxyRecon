const regexes = {
    'domain': new RegExp(/(?<![0-9A-z\.-])((?!-)[_A-Za-z0-9-]{1,63}(?<!-)(?:(\[\.\]|\.)))+[A-Za-z]{2,6}(?![0-9A-z\.-])/,'g'),
    'ip': new RegExp(/(?<![0-9A-z\.-_])((2[0-4][0-9]|25[0-5]|1[0-9][0-9]|[1-9][0-9]|\d)(?:(\[\.\]|\.))){3}(2[0-4][0-9]|25[0-5]|1[0-9][0-9]|[1-9][0-9]|\d)(?![0-9A-z\.-_])/,'g'),
    // Scheme (also defanged, e.g. hxxp), host (also with defanged "[.]") and optional path. Trailing punctuation is not part of the URL
    'url': new RegExp(/[hH](?:xx|XX|tt|TT)[pP][sS]?:\/\/(?:[-a-zA-Z0-9@:%._+~#=]|\[\.\])+(?:[\/?#][-a-zA-Z0-9@:%_+.~#?&\/=]*)?(?<![.,;:!?])/,'g'),
    'hash': new RegExp(/(?<![0-9A-Za-z])([a-fA-F0-9]{64}|[a-fA-F0-9]{40}|[a-fA-F0-9]{32})(?![0-9A-Za-z])/,'g'),
    // Local part: letters, digits and . _ % + - (or a defanged "[.]"), not preceded by another local part character
    'email': new RegExp(/(?<![a-zA-Z0-9._%+\-\]])[a-zA-Z0-9](?:[a-zA-Z0-9._%+-]|\[\.\])*(?:\[at\]|\[@\]|@)[a-zA-Z0-9-]+(?:(?:\[\.\]|\.)[a-zA-Z0-9-]+)*(?:\[\.\]|\.)[a-zA-Z]{2,15}/,'g'),
    'cve': new RegExp(/CVE-\d{4}-\d{4,7}/,'g'),
    'phone': new RegExp(/(?<![0-9A-z\.-])(?:\+?(\d{1,3}))?[-. (]*(?:\d{3})[-. )]*(?:\d{3})[-. ]*(?:\d{4})(?: *x(\d+))?(?![0-9A-z-\.])/,'g'),
    'asn': new RegExp(/AS[0-9]{1,6}/,'g')
}

// Indicators that contain other indicators: the domains and IP addresses found
// inside them (e.g. the host of a URL, the domain of an email) are not reported separately
const CONTAINER_TYPES = ['url', 'email'];
const CONTAINED_TYPES = ['domain', 'ip'];

function catchIndicators() {
    let indParser = new IndicatorParser();
    const bodyContent = document.body.innerText;

    // Ranges [start, end) of the text covered by URLs and emails
    const containerRanges = [];
    for (const containerType of CONTAINER_TYPES) {
        for (const match of bodyContent.matchAll(regexes[containerType])) {
            containerRanges.push([match.index, match.index + match[0].length]);
        }
    }
    const overlapsContainer = (start, end) => containerRanges.some( ([s, e]) => start < e && end > s );
    
    let indicators = [];
    for (const indicatorType of ['domain', 'ip', 'url', 'hash', 'email', 'cve', 'phone', 'asn']) {
        for (const match of bodyContent.matchAll(regexes[indicatorType])) {
            let value = match[0];
            if (!value) {
                continue;
            }
            if (CONTAINED_TYPES.includes(indicatorType) && overlapsContainer(match.index, match.index + value.length)) {
                // Part of a URL or an email
                continue;
            }
            if(indicatorType == "phone") {
                let type = "phone";
                //value = value.replaceAll(/[^+0-9]/g, '');
                //if(value[0] !== '+') {
                //    value = '+' + value;
                //}
                indicators.push({'type': type, 'value': value});
            } else {
                let [type, tld] = indParser.getIndicatorType(value);
                if(type == "defanged") {
                    const refangedValue = indParser.refangIndicator(value);
                    [type, tld] = indParser.getIndicatorType(refangedValue);
                }
                indicators.push({'type': type, 'value': value});
            }
        }
    }
    return indicators;
}

browser.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    if (message === "catch") {
        // Reply directly to the sender with the list of indicators found
        sendResponse({
            "indicators": JSON.stringify(catchIndicators())
        });
    } else if (message['cmd'] === 'find') {
        if(!window.find(message['indicator'])) {
            window.find(message['indicator'], false, true, false, false, false, false);
        }
    }
});
