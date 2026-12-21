importScripts('./utils/jsonLoader.js');
importScripts('./utils/storage.js');
importScripts('./utils/indicatorparser.js');
importScripts('./utils/graph.js');

chrome.runtime.onInstalled.addListener(function(details) {
    let currentVersion = chrome.runtime.getManifest().version;
    if(details.reason === "install" || details.reason === "update") {
        if (details.reason === "install") {
            createStorage().then( () => {;
                console.log("Current version: " + currentVersion);
                chrome.storage.local.set({"version": currentVersion});
            });
        } else if(details.reason === "update") {
            chrome.storage.local.get("version")
                .then( (result) => {
                    let installedVersion;
                    if (result.hasOwnProperty("version") > 0){
                        installedVersion = result.version;
                        console.log("Installed version: " + installedVersion);
                    } else {
                        // Probably the version in saved in the old storage
                        console.log("error, probably migration is needed");
                        // Assume that the installed version is obsolete
                        installedVersion = "0";
                    }
                    return installedVersion;
                })
                .then( (installedVersion) => {
                    return detectStorageMigration(installedVersion, currentVersion);
                })
                .then( (result) => {
                    return chrome.storage.local.remove("tools").then( () => {
                        return loadTools();
                    });
                })
                .then( (result) => {
                    return chrome.storage.local.remove("graphMapping").then( () => {
                        return loadGraphMapping();
                    });
                })
                .then( (result) => {
                    chrome.tabs.create({
                        url: 'https://github.com/vincenzocaputo/FoxyRecon/releases/tag/v'+currentVersion
                    });
                    chrome.storage.local.set({"version": currentVersion});
                });
        }
    }
});

/**
 * Create the context menu items. This runs at every startup: in Firefox the
 * items of a persistent background page are not kept across restarts.
 * removeAll() avoids duplicate id errors where they are persisted (Chrome).
 */
chrome.contextMenus.removeAll().then( () => {
    chrome.contextMenus.create({
        id: 'create-node',
        title: "Add new graph node",
        contexts: ["selection"],
        visible: true
    });
    chrome.contextMenus.create({
        id: 'investigate',
        title: "Investigate",
        contexts: ["selection"],
        visible: true
    });
});

chrome.contextMenus.onClicked.addListener((clickData) => {
    const indicatorParser = new IndicatorParser();
    let selectionText = clickData.selectionText.trim();
    const clickedItem = clickData.menuItemId;
    if (selectionText) {
        if (clickedItem === "investigate") {
            let [type, tld] = indicatorParser.getIndicatorType(selectionText);
            if(type != "invalid"){
                if(type === "defanged") {
                    // If the input string is defanged, refang it
                    selectionText = indicatorParser.refangIndicator(selectionText);
                    [type, tld] = indicatorParser.getIndicatorType(selectionText);
                }
                // Save the indicator before opening the popup, so that the popup reads it when it loads.
                // openPopup() must be called synchronously in the user action handler: don't wait for set().
                chrome.storage.local.set({
                    "indicator": {
                        "type": type,
                        "value": selectionText,
                        "tld": tld
                    }
                });
                chrome.action.openPopup();
            } else {
                chrome.tabs.query({active:true, lastFocusedWindow: true}).then(tabs => {    
                    let activeTab = tabs[0].id;
                    chrome.tabs.sendMessage(activeTab, "show-err:The selected text is not a valid indicator.")
                        .then((response) => {
                        })
                        .catch((error) => {
                        });
                });
            }
        }
        if (clickedItem === "create-node") {
            Graph.getInstance().then( (graph) => {
                if (graph.getNodesByLabel(selectionText).length == 0) {
                    chrome.tabs.query({active:true, lastFocusedWindow: true}).then(tabs => {    
                        let activeTab = tabs[0].id;
                        chrome.tabs.sendMessage(activeTab, "open-add-note-popup")
                            .then((response) => {
                             })
                            .catch((error) => {
                            });
                    });
                } else {
                    chrome.tabs.query({active:true, lastFocusedWindow: true}).then(tabs => {    
                        let activeTab = tabs[0].id;
                        chrome.tabs.sendMessage(activeTab, "show-err:The node is already in the graph")
                            .then((response) => {
                            })
                            .catch((error) => {
                            });
                    });
                };
            });
        }
    }
});

chrome.commands.onCommand.addListener((command) => {
    if (command === "open-popup") {
        chrome.action.openPopup()
    }
});
/**
 * Harvest and collect the indicators present in the current webpage. Save the list in the local storage.
 */
function catchIndicators() {
    chrome.storage.local.get("settings").then( (result) => {
        const settings = result.settings;
        if (!settings || !settings.autocatch) {
            return;
        }
        return chrome.tabs.query({active:true, lastFocusedWindow: true})
            .then( (tabs) => {
                if (tabs.length === 0) {
                    return null;
                }
                // Ask the content script for the indicators. It replies with the list.
                return chrome.tabs.sendMessage(tabs[0].id, "catch");
            })
            .then( (response) => {
                const indicatorsList = (response && response.indicators) ? JSON.parse(response.indicators) : [];
                if (indicatorsList.length === 0) {
                    chrome.action.setBadgeText({text: ""});
                } else {
                    chrome.action.setBadgeText({text: indicatorsList.length.toString()});
                }
                // Save the indicators list in the local storage
                return chrome.storage.local.set({"catchedIndicators": indicatorsList});
            })
            .catch( (error) => {
                // E.g. no content script in the page (privileged pages)
                chrome.action.setBadgeText({text: ""});
                chrome.storage.local.set({"catchedIndicators": []});
            });
    });
}
/**
 * When tab changes, update the badge text
 */
chrome.tabs.onActivated.addListener(catchIndicators);
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    // onUpdated fires several times during a page load: scan only once it is complete
    if (changeInfo.status === "complete") {
        catchIndicators();
    }
});
chrome.tabs.onCreated.addListener(catchIndicators);

/**
 * Get the hostname of a URL, without the leading "www."
 * @param{url}: URL to parse
 * @return the hostname, or null if the URL is not valid
 */
function getBareHostname(url) {
    try {
        return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    } catch (e) {
        return null;
    }
}

/**
 * Check if a page belongs to the same website as the tool URL.
 * Subdomains are accepted in both directions to tolerate redirects
 * (e.g. example.com -> app.example.com).
 * @param{pageUrl}: URL of the page asking for autofill data
 * @param{toolUrl}: URL of the tool opened by the user
 */
function isSameSite(pageUrl, toolUrl) {
    const pageHost = getBareHostname(pageUrl);
    const toolHost = getBareHostname(toolUrl);
    if (!pageHost || !toolHost) {
        return false;
    }
    return pageHost === toolHost ||
        pageHost.endsWith("." + toolHost) ||
        toolHost.endsWith("." + pageHost);
}

/**
 * Build the response to an autofill request coming from a content script.
 * The indicator is sent only to the website of the tool the user opened,
 * and the request is consumed so that it is served only once.
 * @param{sender}: sender of the message
 * @return the autofill data, or an empty object if nothing must be filled
 */
async function handleAutofillRequest(sender) {
    const { autofill } = await chrome.storage.local.get("autofill");
    if (!autofill || !autofill.inputSelector || !autofill.url) {
        return {};
    }
    const pageUrl = sender.url || (sender.tab && sender.tab.url);
    if (!isSameSite(pageUrl, autofill.url)) {
        return {};
    }
    const { settings } = await chrome.storage.local.get("settings");
    const { indicator } = await chrome.storage.local.get("indicator");
    if (!settings || !indicator || !indicator.value) {
        return {};
    }
    // Consume the request (to avoid filling and submitting more times for the same request)
    await chrome.storage.local.set({
        "autofill": {
            submitQuery: "",
            inputSelector: "",
            url: ""
        }
    });
    return {
        msg: indicator.value,
        query: autofill.submitQuery,
        inputSelector: autofill.inputSelector,
        submit: settings.autosubmit,
        typAnimOption: settings.typeanim
    };
}

/**
 * Get the type of an indicator saved in the history
 * @param{value}: indicator value (history entries do not store the type)
 * @param{currentIndicator}: indicator currently saved in the local storage, if any
 * @return the indicator type
 */
function getHistoryIndicatorType(value, currentIndicator) {
    // Prefer the stored type (needed for entries saved without the threat-actor:/malware: prefix)
    if (currentIndicator && currentIndicator.value === value && currentIndicator.type) {
        return currentIndicator.type;
    }
    const [type, tld] = new IndicatorParser().getIndicatorType(value);
    return type;
}

/**
 * Get the node label of a history entry: threat actors and malware are saved
 * with their "threat-actor:"/"malware:" prefix, while nodes are labelled with the name
 * @param{entry}: history entry
 * @return [label, type], with type null if it must be detected from the label
 */
function parseHistoryEntry(entry) {
    const match = entry.match(/^(threat-actor|malware):(.+)$/);
    if (match) {
        return [match[2], match[1]];
    }
    return [entry, null];
}

/**
 * Waiting for  messages from content_script
 */
chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if(request.id === 1) {
        // Autofill feature
        handleAutofillRequest(sender)
            .then( (response) => sendResponse(response) )
            .catch( (error) => {
                console.error(error);
                sendResponse({});
            });
        return true;
    } else if (request.id === 2) {
        let mappings = Array();
        // Auto graph generation
        chrome.storage.local.get("settings").then( (result) => {
            if (result.hasOwnProperty("settings")) {
                const settings = result.settings;
                if (settings.autograph && request.msg) {
                    return loadGraphMapping();
                }
            }
            return Promise.resolve(null);
        })
        .then( (result) => {
            if (result) {
                const resource = request.msg;
                const graphMapping = result;
                for (let i =0; i<graphMapping.length; i++) {
                    if (resource.startsWith(graphMapping[i]['source'])) {
                        mappings.push(graphMapping[i]);
                    }
                }
                return chrome.storage.local.get("indicator");
            }
            return Promise.resolve(null);
        })
        .then( (result) => {
            if(result && result.hasOwnProperty("indicator")) {
                const indicator = result.indicator;
                if (indicator) {
                    sendResponse({msg: indicator.value, map: JSON.stringify(mappings) });
                }
            }
        });
        return true;
    } else if (request.id === 3) {
        Graph.getInstance().then( (graph) => {
            const rel = JSON.parse(request.msg);

            let nodeIds = graph.getNodesByLabel(rel['source']['id']);
            let fromId;
            if (nodeIds.length === 0) {
                fromId = graph.addNode(rel['source']['id'], rel['source']['type']);
            } else {
                fromId = nodeIds[0];
            }
            nodeIds = graph.getNodesByLabel(rel['target']['id']);
            let toId;
            if (nodeIds.length === 0) {
                toId = graph.addNode(rel['target']['id'], rel['target']['type']);
            } else {
                toId = nodeIds[0];
            }
            if (fromId && toId && !graph.linkInGraph(fromId, toId, rel['label'])) {
                graph.addLink(fromId, toId, rel['label']);
            }
            sendResponse({msg: 1});
        }).catch( (error) => {
            console.error(error);
            sendResponse({msg: 0});
        });
        // The response is sent asynchronously
        return true;
    } else if (request.id === 4) {
        Graph.getInstance().then( (graph) => {
            let nodeId;
            if (request.hasOwnProperty("type")) {
                // We are dealing with a valid indicator. Reuse its node if it is already in the graph
                const existingNodes = graph.getNodesByLabel(request.indicator);
                if (existingNodes.length > 0) {
                    nodeId = existingNodes[0];
                } else {
                    nodeId = graph.addNode(request.indicator, request.type);
                }
            } else {
                const stix = request.stix;
                const label = request.label;
                graph.addSTIXNode(stix["id"], label, stix["type"], stix);
                nodeId = stix["id"];
            }
            if (request.relName && nodeId) {
                Promise.all([
                    chrome.storage.local.get("history"),
                    chrome.storage.local.get("indicator")
                ]).then( ([historyResult, indicatorResult]) => {
                    if (historyResult.hasOwnProperty("history")) {
                        const history = historyResult.history;
                        if (history.length > 0 ) {
                            // History entries are plain strings: get the type of the last submitted indicator
                            const [indicator, entryType] = parseHistoryEntry(history[0]);
                            const nodes = graph.getNodesByLabel(indicator);

                            let relNodeId;
                            if (nodes.length === 0) {
                                const type = entryType || getHistoryIndicatorType(indicator, indicatorResult.indicator);
                                relNodeId = graph.addNode(indicator, type);
                            } else {
                                relNodeId = nodes[0];
                            }
                            if (!relNodeId) {
                                // Unsupported indicator type: no node to link to
                                return;
                            }
                            if (request.inbound) {
                                graph.addLink(relNodeId, nodeId, request.relName);
                            }
                            if (request.outbound) {
                                graph.addLink(nodeId, relNodeId, request.relName);
                            }
                        }
                    }
                });
            }
            chrome.tabs.query({active:true, lastFocusedWindow: true}).then(tabs => {    
                let activeTab = tabs[0].id;
                const message = nodeId ? "show-msg:Node added to the graph" : "show-err:This indicator type cannot be added to the graph";
                chrome.tabs.sendMessage(activeTab, message)
                    .then((response) => {
                    })
                    .catch((error) => {
                    });
            });
        });
    }
})
