/**
 * Open and read a JSON file
 * @param {file} JSON file to open
 * @param {callback} callback function
 */
function readJSONFile(file) {
    const fileURI = browser.runtime.getURL(file);
    // Errors (network, HTTP status, invalid JSON) reject the returned promise
    return fetch(fileURI).then( (response) => {
        if (!response.ok) {
            throw {
                status: "error",
                statusText: response.status
            };
        }
        return response.json(); // Parse JSON if the file is JSON
    });
}

/**
 * Load the tools list from JSON file or from local storage.
 */
function loadBuiltInTools() {
    return browser.storage.local.get("tools").then( (result) => {
        if (result.hasOwnProperty("tools")) {
            return result;
        }
        return readJSONFile("src/json/tools.json").then( (parsedData) => {
            return browser.storage.local.set({ "tools": parsedData["tools"]}).then( () => parsedData);
        });
    });
}

function loadTools() {
    return loadBuiltInTools().then( (result) => {
        const tools = result.tools;
        return browser.storage.local.get("toolsExt").then( (result) => {
            if (result.hasOwnProperty("toolsExt")) {
                console.log("Loaded %s tools", tools.length);
                tools.push(...result.toolsExt);
                return tools;
            } else {
                return tools;
            }
        });
    });
}


/**
 * Load the graph mapping from JSON file or from local storage.
 */
function loadGraphMapping() {
    return browser.storage.local.get("graphMapping").then( (result) => {
        if (result.hasOwnProperty("graphMapping")) {
            return result.graphMapping;
        }
        return readJSONFile("src/json/graph-nodes.json").then( (parsedData) => {
            // Same format as the stored value: the list of mappings
            return browser.storage.local.set({ "graphMapping": parsedData["graph-nodes"]}).then( () => parsedData["graph-nodes"]);
        });
    });
}
