var indicator = "";
// Maximum number of times the page is polled (every 500 ms) for elements matching a mapping
const MAX_AUTOGRAPH_ATTEMPTS = 20;

function sendMessageAndAddNodes() {
    const current_url = window.location.href;
    browser.runtime.sendMessage({
        id: 2,
        msg: current_url
    }).then((resp) => {
        console.log(resp);
        if(!resp) {
            return;
        }
        const indicator = resp.msg;

        const map = resp.map;

        if (map) {
            const parser = new IndicatorParser(); 
            const [type, tld] = parser.getIndicatorType(indicator);
            const mappings = JSON.parse(map);
            for (const mapping of mappings) {
                if (type === mapping['type']) {
                    let attempts = 0;
                    const intervalId = setInterval(function() {
                        const tags = document.querySelectorAll(mapping['query']);
                        attempts++;
                        // Stop polling once the elements are found, or after MAX_AUTOGRAPH_ATTEMPTS tries
                        if (tags.length > 0 || attempts >= MAX_AUTOGRAPH_ATTEMPTS) {
                            clearInterval(intervalId);
                        }
                        tags.forEach((tag) => {
                            const target = tag.textContent.trim();
                            const [targetType, tld] = parser.getIndicatorType(target);
                            if (targetType === mapping['nodeType']) {
                                if (mapping['relationType'] === 'outbound') {
                                    var relationship = {
                                        'source': {
                                            'id': indicator,
                                            'type': type
                                        },
                                        'target': {
                                            'id': target,
                                            'type': targetType
                                        },
                                        'label': mapping['relationName']
                                    }
                                    browser.runtime.sendMessage({
                                        id: 3,
                                        msg: JSON.stringify(relationship)
                                    }).catch((error) => console.error(error));

                                } 
                                if(mapping['relationType'] === 'inbound') {
                                    // Inbound: the relationship goes from the node found in the page to the indicator
                                    var relationship = {
                                        'source': {
                                            'id': target,
                                            'type': targetType
                                        },
                                        'target': {
                                            'id': indicator,
                                            'type': type
                                        },
                                        'label': mapping['relationName']
                                    }
                                    browser.runtime.sendMessage({
                                        id: 3,
                                        msg: JSON.stringify(relationship)
                                    }).catch((error) => console.error(error));
                                }
                            }
                        });
                    }, 500);
                }
            }
            
        }
    });
}

setTimeout(sendMessageAndAddNodes, 5000);


