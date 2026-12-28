// Set tools icons folder base patgraph.h
const toolsIcoBasePath = "/assets/tools-icons/"
// Icons of the indicator types (IoC Catch tiles and results)
const indicatorIcoBasePath = "/assets/indicator-icons/";

// Set types for popup messages
const MessageType = {
    INFO: 0,
    WARNING: 1,
    ERROR: 2
}

var tools;
loadTools().then( (result) => {
    tools = result;
    let favTools;
    browser.storage.local.get("fav").then( (result) => {
        favTools = result.fav;
        return browser.storage.local.get("settings");
    }).then( (result) => {
        const settings = result.settings;
        createToolsList(tools, settings, favTools);
        return browser.storage.local.get("indicator");
    }).then( (result) => {
        const indicator = result.indicator || null;
        if(!indicator || !indicator.value || indicator.value === "undefined") {
            inputField.focus();
        } else {
            // Restore the type of the string
            const type = indicator.type;
            // Put the indicator in the text field
            if (type === "threat-actor" || type === "malware") {
                inputField.value = `${type}:${indicator.value}`; 
            } else {
                inputField.value = indicator.value;
            }
            // Restore the domain tld if present
            const tld = indicator.tld;
            showIndicatorFlag(indicator.value, type, tld);
            // Restore tag option
            const optionValue = indicator.tag ?? "all";
            // If indicator is an URL or an email show domain extraction icon
            if(type === "url" || type === "email") {
                document.getElementById("domextr-icon").style.display = "block";
            } else {
                document.getElementById("domextr-icon").style.display = "none";
            }
            // Show the bin icon
            document.getElementById("bin-icon").style.display = "block";
            updateSpecialTypesIcon();
            // Show the buttons related to the tools that support this indicator
            showButtonsByType(indicator.value, type, optionValue);
            inputField.focus();
        }
    });

});

browser.storage.local.get("history").then( (result) => {
    const historySet = result.history || Array();
    const historyPanel = document.getElementById("history");
    historySet.forEach(function(h) {
        const historyEntry = document.createElement("div");
        historyEntry.textContent = h;
        historyEntry.classList.add("hist-entry");
        historyPanel.appendChild(historyEntry);
        historyEntry.addEventListener("click", function(e) {
            const historyIndicator = e.target.textContent;
            inputField.value = historyIndicator;
            const [type, tld] = indicatorParser.getIndicatorType(historyIndicator);
            // Threat actors and malware are submitted without their "threat-actor:"/"malware:" prefix
            const value = (type === "threat-actor" || type === "malware") ?
                historyIndicator.slice(historyIndicator.indexOf(":") + 1) : historyIndicator;
            document.getElementById("history").style.display = "none";
            submitIndicator(value, type, tld, "", "");
        });
    });
});


/**
 * Show message in a popup
 * @param{message} message to show
 * @param{messageType} type of the message (error, warning, info)
 */
function showMessagePopup(message, messageType) {
    const popupText = document.getElementById("popup-text");

    const classes = ["info-popup-text", "warn-popup-text", "error-popup-text"];

    popupText.classList.remove(...classes);
    // Set message
    popupText.textContent = message;
    // Set color, according to the message type
    if(messageType == MessageType.ERROR) {
        popupText.classList.add(classes[MessageType.ERROR]);
        document.getElementById("text-field").style.borderColor = "#FF0000";
    } else if(messageType == MessageType.WARNING) {
        popupText.classList.add(classes[MessageType.WARNING]);
        document.getElementById("text-field").style.borderColor = "#FFDD00";
    } else if(messageType == MessageType.INFO) {
        popupText.classList.add(classes[MessageType.INFO]);
    }
    popupText.style.display = "block";
    popupText.style.opacity = "1";
    setTimeout(() => {
        popupText.style.display = "none";
        document.getElementById("text-field").style.borderColor = "#6E6C69";
    }, 2000);

}

// Incremented at every flag change, to discard the IP lookups that are no longer relevant
let flagRequest = 0;
// IP address the flag refers to, if any. Used to update the flag when the geolocation option changes
let flagIp = "";

/**
 * Show the flag of a country. If no country is provided, remove the flag
 * @param{countryCode} country code (or domain tld)
 * @param{note} optional text to add to the country name in the tooltip
 */
function showCountryFlag(countryCode, note = "") {
    flagRequest++;
    flagIp = "";
    const flag = document.getElementById("flag");
    if(countryCode) {
        // The flag of the United Kingdom is named after its tld
        const fileName = countryCode === "gb" ? "uk" : countryCode;
        flag.src = "/assets/country-flags/"+fileName+".png";
        flag.style.display = "block";
        flag.title = indicatorParser.getCountryName(countryCode) + note;
    } else {
        flag.removeAttribute("src");
        flag.style.display = "none";
        flag.title = "";
    }
}

/**
 * Show the country flag of an indicator: geolocation for IP addresses (if enabled in the settings),
 * tld or dial code for the others
 * @param{indicator} indicator value
 * @param{type} indicator type
 * @param{tld} country code detected by the indicator parser, if any
 */
function showIndicatorFlag(indicator, type, tld) {
    showCountryFlag(tld);
    if(type !== "ip") {
        return;
    }
    flagIp = indicator;
    const request = flagRequest;
    browser.storage.local.get("settings").then( (result) => {
        // Disabled by default (the option is missing in the settings saved by older versions)
        return result.settings?.geolocation ? getIpCountry(indicator) : "";
    }).then( (countryCode) => {
        // Ignore the result if the flag has been changed or removed in the meantime
        if(request === flagRequest) {
            showCountryFlag(countryCode, " (approximate, IP geolocation by DB-IP)");
            flagIp = indicator;
        }
    }).catch( (error) => {
        console.error(error);
    });
}

/**
 * Show add-on main screen
 */
function showAddonMain() {
    document.getElementById("tools-list").style.display = "none";
    document.getElementById("popup-text").style.display = "none";
    // Restore text field border color
    document.getElementById("text-field").style.borderColor = "#6E6C69";
    // Restore placeholder text of the input field
    document.getElementById("input-box").placeholder = "Enter your indicator";
    document.getElementById("main").style.display = "block";
    document.getElementById("disclaimer").style.display = "block";
    // Hide filter dropdown menus
    document.getElementById("filter-container-types").style.display = "none";
    document.getElementById("filter-container-tags").style.display = "none";
    // Clear the list of indicators gathered through IoC Catch 
    document.getElementById("catch-res-list").style.display = "none";
    document.querySelectorAll(".catch-res-entry").forEach(e => e.remove());
    // Hide the bin icon
    document.getElementById("bin-icon").style.display = "none";
    // Hide show fav button
    document.getElementById("show-only-fav").style.display = "none";
    document.getElementById("show-only-autograph").style.display = "none";
    document.getElementById("show-only-nokey").style.display = "none";
    document.getElementById("show-only-noint").style.display = "none";
    document.getElementById("filter-by-tool").style.display = "none";
    document.querySelector(".separator").style.display = "none";
    document.getElementById("no-tools").style.display = "none";
    document.getElementById("no-indicators").style.display = "none";
    // Hide download icon
    document.getElementById("download").style.display = "none";
    // Hide graph editor buttons
    document.getElementById("add-node").style.display = "none";
    document.getElementById("add-rel").style.display = "none";
    document.getElementById("del-node").style.display = "none";
    // Show history icon
    document.getElementById("hist-icon").style.display = "block";
    // Hide flag
    showCountryFlag("");
    document.getElementById("special-input-types").style.display = "none";
    updateSpecialTypesIcon();
}


/**
 * Show the icon for selecting threat actor and malware indicators only when the input field is empty
 */
function updateSpecialTypesIcon() {
    const isEmpty = document.getElementById("input-box").value === "";
    document.getElementById("plus-search-icon").style.display = isEmpty ? "block" : "none";
    if(!isEmpty) {
        document.getElementById("special-input-types").style.display = "none";
    }
}


/**
 * Show only the tools that are appropriate for the indicator
 * @param {indicator} indicator entered by the user
 * @param {type} indicator type (domain, ip, url, etc.)
 * @param {tag} web resource tag (for filtering results)
 * @param {showOnlyFav} if true, show only favourites resources
 * @param {showOnlyAutograph} if true, show only tools that support auto graph creation
 * @param {showOnlyNoKey} if true, show only tools that do not require accounts
 * @param {toolName} possible tool name to show
 */
function showButtonsByType(indicator, type, tag, showOnlyFav, showOnlyAutograph, showOnlyNoKey, showOnlyNoInt, toolName) {
    document.getElementById("filter-container-tags").style.display = "block";
    document.getElementById("filter-container-types").style.display = "none";
    document.getElementById("download").style.display = "none";
    document.getElementById("popup-text").style.display = "none";
    document.getElementById("text-field").style.borderColor = "#6E6C69";
    document.getElementById("main").style.display = "none";
    document.getElementById("catch-res-list").style.display = "none";
    document.querySelectorAll(".catch-res-entry").forEach(e => e.remove());
    document.getElementById("show-only-fav").style.display = "block";
    document.getElementById("show-only-autograph").style.display = "block";
    document.getElementById("show-only-nokey").style.display = "block";
    document.getElementById("show-only-noint").style.display = "block";
    document.querySelector(".separator").style.display = "block";
    document.getElementById("filter-by-tool").style.display = "block";
    document.getElementById("no-tools").style.display = "none";
    document.getElementById("no-indicators").style.display = "none";
    document.getElementById("hist-icon").style.display = "none";
    document.getElementById("disclaimer").style.display = "none";

    Graph.getInstance().then( (graph) => {
        const nodeIds = graph.getNodesByLabel(indicator);
        if (nodeIds.length > 0) { 
            document.getElementById("add-node").style.display = "none";
            document.getElementById("add-rel").style.display = "block";
            document.getElementById("del-node").style.display = "block";
        } else {
            if(type != "phone") {
                document.getElementById("add-node").style.display = "block";
                document.getElementById("add-rel").style.display = "none";
                document.getElementById("del-node").style.display = "none";
            }
        }
    });


    const toolsListNodes = document.querySelector("#tools-list");
    toolsListNodes.style.display = "block";
    const resNodes = toolsListNodes.children;
    // Retrieve favourites tools from local storage
    browser.storage.local.get("fav").then( (result) => {
        // This node contains the list of tools
        const favTools = result.fav || Array();
        if(!tag || tag === "default") {
            // If no tag has been provided, by default set it to "all"
            tag = "all";
        }
        let tagsOptions = [];
        let noTools = true;

        for (let i = 0; i < tools.length; i++) {
            const autoGraph = tools[i]["autoGraph"] ?? false;
            const accountRequired = tools[i]["accountRequired"] ?? false;
            const interactionsRequired = "submitQuery" in tools[i];
            if (!showOnlyFav || favTools && favTools.includes(tools[i]["name"])) {
                if (!showOnlyAutograph || autoGraph) {
                    if (!showOnlyNoKey || !accountRequired) {
                        if (!showOnlyNoInt || !interactionsRequired) {
                            if (!toolName || tools[i]["name"].toLowerCase().includes(toolName.toLowerCase())) {
                                if (tools[i]["types"].includes(type)) { 
                                    tagsOptions = tagsOptions.concat(tools[i]["tags"]);
                                    if (tag === "all" || (tools[i]["tags"] && tools[i]["tags"].includes(tag))) {
                                        noTools = false;
                                        resNodes[i].style.display = "grid";
                                        // Set tool description to div title
                                        resNodes[i].title = tools[i]["desc"];
                                        // Replace the placholder with the input string
                                        let url = tools[i]["url"][type];
                                        url = cookURL(url, indicator);
                                        resNodes[i].url = url;
                                        resNodes[i].name = tools[i]["name"];
                                        resNodes[i].submitQuery = tools[i]["submitQuery"];
                                        resNodes[i].inputSelector = tools[i]["inputSelector"];
                                        continue;
                                    }
                                }
                            }
                        }
                    }
                }
            } 
            resNodes[i].style.display = "none";
        }
        if (noTools) {
            document.getElementById("no-tools").style.display = "block";
        }
        createTagsOptionsList([...new Set(tagsOptions)], tag);
    });
}


/**
 * Create filter by tags dropdown menu options
 * @param {tagsOptions} list of tags
 */
function createTagsOptionsList(tagsOptions, selectedTag) {
    const tagsOptionsList = document.querySelectorAll("#filter-container-tags>select option");
    let options = [];
    
    for (let i = 0; i < tagsOptionsList.length; i++) {
        // Hide option if it is not in current options list
        if (tagsOptionsList[i].value != "all" && !tagsOptions.includes(tagsOptionsList[i].value)) {
            tagsOptionsList[i].style.display = "none";
        }
    }

    for (let i = 0; i < tagsOptions.length; i++) {
        // Check if option is already present
        const opt = document.querySelector("#filter-container-tags>select option[value="+tagsOptions[i]+"]");
        if (opt) {
            if (opt.style.display === "none") {
                opt.style.display = "block";
            }
        } else if (tagsOptions[i]) {
            // Create option
            let option = document.createElement("option");
            option.text = tagsOptions[i];
            option.value = tagsOptions[i];
            document.querySelector("#filter-container-tags>select").appendChild(option);
        }
    }

    if (selectedTag && selectedTag !== "all") {
        document.querySelector("#filter-container-tags>select").value = selectedTag;
    } else {
        document.querySelector("#filter-container-tags>select").value = "default";
    }

}

/**
 * Create filter by types dropdown menu options
 * @param {typesOptions} list of types
 */
function createTypesOptionsList(typesOptions) {
    const typesOptionsList = document.querySelectorAll("#filter-container-types>select option");
    let options = [];
    for (let i = 0; i < typesOptionsList.length; i++) {
        // Hide option if it is not in current options list
        if (typesOptionsList[i].value != "all" && !typesOptions.includes(typesOptionsList[i].value)) {
            typesOptionsList[i].style.display = "none";
        }
    }

    for (let i = 0; i < typesOptions.length; i++) {
        // Check if option is already present
        const opt = document.querySelector("#filter-container-types>select option[value="+typesOptions[i]+"]");
        if (opt) {
            if (opt.style.display === "none") {
                opt.style.display = "block";
            }
        } else if (typesOptions[i]) {
            // Create option
            let option = document.createElement("option");
            option.text = typesOptions[i];
            option.value = typesOptions[i];
            document.querySelector("#filter-container-types>select").appendChild(option);
        }
    }
}

/**
 * Create the tools list inside the popup
 * @param {toolsList} tools list
 * @param {settings} settings
 * @param {favTools} list of favourite tools
 */
function createToolsList(toolsList, settings, favTools){
    // Retrieve favorites list
    var resultBox = document.getElementById("tools-list");
	for (let i =0;i<toolsList.length;i++) {
        let tool = toolsList[i];
        let node = document.createElement('div');
        
        node.classList.add("tool-entry");
        node.style.display = "none";
        
        // Create node that will contain the link to the web resource
        let nodeHyperlink = document.createElement('a');
        nodeHyperlink.setAttribute("target","_blank");
        
        // This node will contain the resource's icon
        let nodeImageContainer = document.createElement("div");
        nodeImageContainer.classList.add("tool-icon");

        let nodeImage = document.createElement("img");

        let imageSrc = toolsList[i]["icon"];
        if(imageSrc.indexOf("data:image") == 0) {
            nodeImage.setAttribute("src", imageSrc);
        } else {
            nodeImage.setAttribute("src", toolsIcoBasePath + imageSrc);
        }

        // This node will contain the web resource's name
        let nodeText = document.createElement("div");
        
        const text = document.createElement("div");
        text.textContent = toolsList[i]["name"];
        text.classList.add("text");
        
        nodeText.appendChild(text);
        nodeText.classList.add("tool-name");

        // Set button colors
        let color = toolsList[i]["color"];
        if (color != null) {
            node.style.backgroundColor = color;
            nodeText.style.backgroundColor = color;
        }
        
        // If the web resource has tags, add more space for them
        const tags = toolsList[i]["tags"];
        if(tags) {
            nodeText.classList.add("tool-name-with-tags");
            // Add container for tags
            let nodeTagsContainer = document.createElement("div");
            nodeTagsContainer.classList.add("tool-tags-container");
            // Add a node for each tag
            for (let tagIdx =0; tagIdx<tags.length; tagIdx++) {
                let nodeTag = document.createElement("div");
                // Tag to upper case
                nodeTag.textContent = tags[tagIdx].toUpperCase();
                nodeTag.classList.add("tool-tag");
                // Add transparency
                nodeTagsContainer.appendChild(nodeTag);
                nodeText.insertAdjacentElement("beforeend", nodeTagsContainer);
            }
        }
        const optionsContainer = document.createElement("div");
        optionsContainer.classList.add("tool-options-container");


        const graphIconContainer = document.createElement("div");
        graphIconContainer.classList.add("tool-graph-icon");
        const graphIconNode = document.createElement("img");

        graphIconNode.setAttribute("src", "../../assets/icons/graph.png");
        graphIconNode.setAttribute("title", "Automatically adds nodes to the graph");
        graphIconContainer.appendChild(graphIconNode);

        const uiIconContainer = document.createElement("div");
        uiIconContainer.classList.add("tool-ui-icon");
        const uiIconNode = document.createElement("img");

        uiIconNode.setAttribute("src", "../../assets/icons/user-interaction.png");
        uiIconNode.setAttribute("title", "Some user interactions may be required. Enable the auto-submit feature to automatically submit indicators");
        uiIconContainer.appendChild(uiIconNode);

        const keyIconContainer = document.createElement("div");
        keyIconContainer.classList.add("tool-key-icon");
        const keyIconNode = document.createElement("img");

        keyIconNode.setAttribute("src", "../../assets/icons/key.png");
        keyIconNode.setAttribute("title", "This web resource requires an account to submit indicators.");
        keyIconContainer.appendChild(keyIconNode);

        // Add an icon that allow to open the resource in a new or in the current tab
        // (it depends on settings chosen by the user)
        const openIconContainer = document.createElement("div");
        openIconContainer.classList.add("tool-open-icon");
        const openIconNode = document.createElement("img");
        // Get the current option
        const newTabOption = settings.newtab;
        console.log("TAB OPTION: "+newTabOption);
        if(!newTabOption) {
            // By default the addon opens resources in the current tab
            // let the user open in a new tab by clicking on this icon
            openIconNode.src = "../../assets/icons/outside.png";
            openIconNode.title = "Open in a new tab";
            openIconNode.id = "open-icon-out";
        } else {
            openIconNode.src = "../../assets/icons/inside.png";
            openIconNode.title = "Open in current tab";
            openIconNode.id = "open-icon-in";
        }
        openIconContainer.appendChild(openIconNode); 

        // Add an icon that allow to add the tool to favourite list
        const favIconContainer = document.createElement("div");
        favIconContainer.classList.add("tool-fav-icon");
        const favIconNode = document.createElement("img");
        // Get wheter the tool is in favourite list or not
        if(favTools && favTools.includes(toolsList[i]["name"])) {
            favIconNode.src = "../../assets/icons/favourite.png";
            favIconNode.title = "Remove from favorites";
            favIconNode.id = "rem-fav";
        } else {
            favIconNode.src = "../../assets/icons/no_favourite.png";
            favIconNode.title = "Add to favorites";
            favIconNode.id = "add-fav";
        }
        favIconContainer.appendChild(favIconNode);

        nodeImageContainer.appendChild(nodeImage);
        nodeHyperlink.appendChild(nodeImageContainer);
        nodeHyperlink.appendChild(nodeText);
        node.appendChild(nodeHyperlink);

        if(tools[i]["autoGraph"] ?? false) {
            optionsContainer.appendChild(graphIconContainer);
        }

        if(tools[i]["submitQuery"] ?? false) {
            optionsContainer.appendChild(uiIconContainer);
        }

        if(tools[i]["accountRequired"] ?? false) {
            optionsContainer.appendChild(keyIconContainer);
        }
        optionsContainer.appendChild(openIconContainer);
        optionsContainer.appendChild(favIconContainer);
        node.appendChild(optionsContainer);

        // Add animation to show the entire text
        nodeText.addEventListener("mouseenter", (e) => {
            const container = e.target;
            const text = container.querySelector('.text');
            const containerWidth = container.offsetWidth;
            const textWidth = text.scrollWidth;

            if (!text.classList.contains('animate')) {
                if (textWidth > containerWidth) {
                    text.classList.add('animate');
                } else {
                    text.classList.remove('animate');
                }
            }

            // Add animation to tags container to see all tags, if necessary
            const tagsContainer = container.querySelector(".tool-tags-container");
            if (tagsContainer) {
                const tagsContainerWidth = tagsContainer.offsetWidth;
                const tagsWidth = tagsContainer.scrollWidth;

                if (!tagsContainer.classList.contains('animate')) {
                    if (tagsWidth > tagsContainerWidth) {
                        tagsContainer.classList.add('animate');
                    } else {
                        tagsContainer.classList.remove('animate');
                    }
                }
            }
        });
        // Remove the animation when the mouse leaves
        nodeText.addEventListener("mouseleave", (e) => {
            const container = e.target;
            const text = container.querySelector('.text');

            if (text.classList.contains('animate')) {
                text.classList.remove('animate');
            }

            const tagsContainer = container.querySelector(".tool-tags-container");
            if (tagsContainer) {
                if (tagsContainer.classList.contains('animate')) {
                    tagsContainer.classList.remove('animate');
                }
            }
        });

        
        // Set click event function
        node.addEventListener("click", function(e) {
            const openPopups = document.querySelectorAll(".open-popup");
            // If settings popup is opened, don't allow clicking 
            if(node.url && openPopups.length == 0) {
                browser.storage.local.get("settings").then( (result) => {
                    const settings = result.settings;

                    const targetId = e.target.id;
                    if(targetId === "add-fav") { 
                        browser.storage.local.get("fav").then( (result) => {
                            let favTools = result.fav || Array();
                            if(favTools) {
                                favTools.push(node.name);
                            } else {
                                favTools = [node.name];
                            }
                            browser.storage.local.set({"fav": favTools});
                            e.target.title = "Remove from favorites";
                            e.target.id = "rem-fav";
                            e.target.src = "../../assets/icons/favourite.png";
                        });
                    } else if(targetId === "rem-fav") {
                        browser.storage.local.get("fav").then( (result) => {
                            let favTools = result.fav || Array();
                            if(favTools) {
                                favTools = favTools.filter(item => item != node.name);
                            }                
                            browser.storage.local.set({"fav": favTools});
                            e.target.title = "Add to favorites";
                            e.target.id = "add-fav";
                            e.target.src = "../../assets/icons/no_favourite.png";
                        });
                    } else {
                        browser.storage.local.get("indicator").then( (result) => {
                            const currentIndicator = result.indicator || {};
                            let indicator = currentIndicator.value || "";
                            // Keep the prefix of threat actors and malware, otherwise they can't be searched again from the history
                            if (indicator && (currentIndicator.type === "threat-actor" || currentIndicator.type === "malware")) {
                                indicator = `${currentIndicator.type}:${indicator}`;
                            }
                            browser.storage.local.get("history").then( (result) => {
                                let historySet = result.history;
                                // If the indicator is the same as the last saved, ignore it
                                if(indicator && indicator != historySet[0]) {
                                    if(historySet.length >= 50) {
                                        historySet.pop();
                                    }
                                    historySet.unshift(indicator);
                                    browser.storage.local.set({"history": historySet});
                                }
                            });
                        });
                        // Save the autofill request only when the tool is actually opened,
                        // bound to the tool URL so that only that website can consume it
                        browser.storage.local.set({"autofill": {
                            inputSelector: node.inputSelector || "",
                            submitQuery: node.submitQuery || "",
                            url: node.url
                        }}).then( () => {
                            return browser.storage.local.get("settings");
                        }).then( (result) => {
                            const settings = result.settings;
                            const newtab = settings.newtab;
                            if(targetId === "open-icon-out" || (targetId != "open-icon-in" && newtab)) {
                                // Open web resource in a new tab
                                browser.tabs.create({
                                    url: node.url
                                });
                            } else {
                                // Otherwise open in current tab
                                browser.tabs.update({
                                    url: node.url
                                });
                            }
                            // close popup
                            window.close();
                        });
                    } 
                });
            }
        });
        document.getElementById("tools-list").appendChild(node);

    }
}

/**
 * Create the indicator list inside the popup
 * @param {indicatorsList} indicator list
 */
function createIndicatorsList(indicatorsList){
    document.getElementById("filter-container-tags").style.display = "none";
    document.getElementById("filter-container-types").style.display = "block";
    document.getElementById("download").style.display = "block";
    document.getElementById("popup-text").style.display = "none";
    document.getElementById("text-field").style.borderColor = "#6E6C69";
    document.getElementById("main").style.display = "none";
    document.getElementById("bin-icon").style.display = "block";
    document.getElementById("hist-icon").style.display = "none";
    showCountryFlag("");
    document.getElementById("disclaimer").style.display = "none";
    // Set input field placeholder
    document.getElementById("input-box").placeholder = "Filter indicators";

    let indicatorsListNode = document.getElementById("catch-res-list");

    let typesList = [];
    if(!indicatorsList || indicatorsList.length == 0) {
        document.getElementById("no-indicators").style.display="block";
        return;
    }
    for (let i =0; i<indicatorsList.length; i++) {
        const type = indicatorsList[i]['type'];
        let node = document.createElement('div');
        
        node.classList.add("catch-res-entry");
        
        // This node will contain the resource's icon
        let nodeImageContainer = document.createElement("div");
        nodeImageContainer.classList.add("tool-icon");
   
        let nodeImage = document.createElement("img");


        // This node will contain the web resource's name
        let nodeText = document.createElement("div");

        // Set button colors
        let color;
        // Add type to array
        typesList = typesList.concat(type);
        if(type === 'domain') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "domain.png");
            color = "#BB0000";
        } else if(type === 'ip') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "ip.png");
            color = "#00BB00";
        } else if (type === 'url') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "url.png");
            color = "#FF4D00";
        } else if (type === 'hash') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "hash.png");
            color = "#00FFCC";
        } else if (type === 'email') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "email.png");
            color = "#001EFF";
        } else if (type === 'cve') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "cve.png");
            color = "#FFE136";
        } else if (type === 'phone') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "phone.png");
            color = "#AE1AB8";
        } else if (type === 'asn') {
            nodeImage.setAttribute("src", indicatorIcoBasePath + "asn.png");
            color = "#FF44B2";
        }
        node.style.backgroundColor = nodeText.style.backgroundColor = color;
        // If the web resource has tags, add more space for them
        nodeText.classList.add("tool-name-with-tags");

        const text = document.createElement("div");
        text.textContent = indicatorsList[i]['value'];
        text.classList.add("text");
        
        nodeText.appendChild(text);
        nodeText.classList.add("tool-name");

        // Add container for tags
        let nodeTagsContainer = document.createElement("div");
        nodeTagsContainer.classList.add("tool-tags-container");
        // Add a node for each tag
        let nodeTag = document.createElement("div");
        // Tag to upper case
        nodeTag.textContent = type.toUpperCase();
        nodeTag.classList.add("tool-tag");
        nodeTagsContainer.appendChild(nodeTag);
        nodeText.insertAdjacentElement("beforeend", nodeTagsContainer);

        node.indicator = indicatorsList[i]['value'];
        node.type = indicatorsList[i]['type'];
        node.title = node.indicator;

        nodeImageContainer.appendChild(nodeImage);
        node.appendChild(nodeImageContainer);
        node.appendChild(nodeText);

        // Add animation to show the entire text
        nodeText.addEventListener("mouseenter", (e) => {
            const container = e.target;
            const text = container.querySelector('.text');
            const containerWidth = container.offsetWidth;
            const textWidth = text.scrollWidth;

            if (!text.classList.contains('animate')) {
                if (textWidth > containerWidth) {
                    text.classList.add('animate');
                } else {
                    text.classList.remove('animate');
                }
            }
        });
        // Remove the animation when the mouse leaves
        nodeText.addEventListener("mouseleave", (e) => {
            const container = e.target;
            const text = container.querySelector('.text');

            if (text.classList.contains('animate')) {
                text.classList.remove('animate');
            }
        });

        indicatorsListNode.appendChild(node);
        indicatorsListNode.style.display = "block";
        node.addEventListener("mouseover", function() {
            browser.tabs.query({active:true}).then(tabs => {
                let activeTab = tabs[0].id;
                browser.tabs.sendMessage(activeTab, {'cmd':'find',indicator:node.indicator});
            })
        });
        // Set click event function
        node.addEventListener("click", function(evt) {
            let type = evt.target.closest(".catch-res-entry").type;
            let tld  = ""
            let value = node.indicator;
            if(type=="phone") {
                value = value.replaceAll(/[^+0-9]/g, '');
                if(value[0] !== '+') {
                    value = '+' + value;
                }
            } else {
                [type, tld] = indicatorParser.getIndicatorType(node.indicator);
                if(type=="defanged") {
                    value = indicatorParser.refangIndicator(node.indicator); 
                    [type, tld] = indicatorParser.getIndicatorType(value);
                }
            }

            document.getElementById("input-box").value = value;
            submitIndicator(value, type, tld);
        });
    }
    createTypesOptionsList([...new Set(typesList)]);

}

/*
 * Show Indicators by type
 * @param {indicatorType} type of indicators to show
 * @param {searchText} text inserted by the user to filter indicators
 */
function showIndicatorsByType(indicatorType, searchText = "") {
    // Keep track of whether there are any indicators to display
    var noIndicators = true;
    // retrieve the list of indicators
    document.querySelectorAll(".catch-res-entry").forEach((node)=>{
        if(indicatorType != "all" && node.type != indicatorType) {
            // hide the entry
            node.style.display = "none";
        } else if (searchText !== "" && !node.indicator.toLowerCase().includes(searchText.toLowerCase())) {
            node.style.display = "none";
        } else {
            noIndicators = false;
            node.style.display = "grid";
        }
    });

    // Show the message only when no indicator matches the current filters
    document.getElementById("no-indicators").style.display = noIndicators ? "grid" : "none";
}
