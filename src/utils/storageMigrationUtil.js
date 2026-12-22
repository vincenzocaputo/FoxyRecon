function executeMigration() {
    const oldVersion = localStorage.getItem("version");
    if (oldVersion) {
        const fav = JSON.parse(localStorage.getItem("fav")) || Array();
        const graph = JSON.parse(localStorage.getItem("graph")) || {
            nodes: [],
            links: []
        };
        const settings = {
            autocatch: localStorage.getItem("settings.autocatch") === "true",
            autograph: localStorage.getItem("settings.autograph") === "true",
            geolocation: false,
            autosubmit: localStorage.getItem("settings.autosubmit") === "true",
            newtab: localStorage.getItem("settings.newtab") === "true",
            typeanim: localStorage.getItem("settings.typanim") === "true",
        };
        const toolsExt = JSON.parse(localStorage.getItem("tools-ext")) || Array();
        const history = JSON.parse(localStorage.getItem("history")) || Array();

        localStorage.clear();
        return Promise.all([
            browser.storage.local.set({"history": history}),
            browser.storage.local.set({"toolsExt": toolsExt}),
            browser.storage.local.set({"fav": fav}),
            browser.storage.local.set({"autofill": {
                inputSelector: "",
                submitQuery: ""
            }
            }),
            browser.storage.local.set({"settings": settings}),
            browser.storage.local.set({"graph": graph}),
            browser.storage.local.set({"graphSettings": {
                icontheme: "square-lite",
                repulsion: 50,
                edgelength: 50,
                nodesize: 15,
                edgesize: 1,
                labelsize: 14,
                edgecolor: "#444444",
                nodelabelcolor: "#444444"
            }})
        ]);
    }
    // Nothing to migrate
    return Promise.resolve(false);
}
