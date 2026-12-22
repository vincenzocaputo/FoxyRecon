![GitHub tag (latest by date)](https://img.shields.io/github/v/tag/vincenzocaputo/FoxyRecon?style=plastic&color=%2310e317&logo=github&logoColor=white)
![Mozilla Add-on](https://img.shields.io/amo/v/foxyrecon?style=plastic&color=%23ff6200&logo=firefox&logoColor=white)
![Mozilla Add-on](https://img.shields.io/amo/users/foxyrecon?style=plastic&color=%23ff6200&logo=firefox&logoColor=white)
![Chrome Add-on](https://img.shields.io/chrome-web-store/v/adpceplidmllpibncjajnmakfeigkeci?style=plastic&color=%23fff829&logo=googlechrome&logoColor=white)

<h1 align="left">
  <img src="._media/foxyrecon.png" width="50" height="50" />
  FoxyRecon
</h1>

**An OSINT investigation toolkit in your browser, for Firefox and Chrome.**

Paste or select an indicator — a domain, an IP, a hash, a CVE — and FoxyRecon recognizes its type and shows you the online resources that can tell you more about it. Collect the indicators on any page, and map your findings as a STIX graph as you go.

<p align="left">
  <a href="https://addons.mozilla.org/en-US/firefox/addon/foxyrecon/">
  <img src="._media/get-the-addon-178x60px.dad84b42.png"/>
  </a>
  <a href="https://chromewebstore.google.com/detail/foxyrecon/adpceplidmllpibncjajnmakfeigkeci">
  <img src="._media/get-extension-chrome.png"/>
  </a>
</p>

![Popup](._media/popup_0.26.0.gif) 

## Features

- **160+ OSINT resources, one click away.** Search from the popup or from the context menu on selected text. FoxyRecon detects the indicator type and suggests only the tools that support it; many tools are auto-filled and auto-submitted for you.
- **Indicator collection.** Harvest every indicator on the page you are visiting, review them, and export them to CSV. → [Wiki](https://github.com/vincenzocaputo/FoxyRecon/wiki/5.-Collecting-Indicators)
- **Graph editor.** Build an investigation graph from your findings, based on STIX 2.1 for compatibility with other tools. Searches made through FoxyRecon can add nodes to the graph automatically.
![Graph](._media/graph_example.png)

- **Custom tools.** Add your own resources, including local platforms such as MISP or OpenCTI, and import/export them. → [Wiki](https://github.com/vincenzocaputo/FoxyRecon/wiki/7.-Add-custom-web-tools)

## Supported indicators

| Indicator | Example |
|---|---|
| Domain | `example.com` |
| IPv4 address | `8.8.8.8` |
| URL | `https://example.com/path` |
| File hash | MD5, SHA-1, SHA-256 |
| Email address | `user@example.com` |
| CVE | `CVE-2021-44228` |
| Phone number | `+1 555 0100` |
| Autonomous System Number | `AS15169` |
| Threat actor / Malware | selected from the search box |

## Finding the right tool

- **Filter by tag** — narrow the list to one kind of information:
  `reputation` · `intel` · `whois` · `dns` · `certs` · `ports` · `headers` · `history` · `sandbox` · `leaks` · `vuln` · `exploit` · `malware` · `techs` · `scans` · `screenshot` · `callerid` · `links` · `search` · `favicon`
- **Filter by name** — append `!` and a name to your query, e.g. `example.com !abuse`.
- **Favorites** — star the tools you use most and show only those.

The full list of resources is on the [wiki](https://github.com/vincenzocaputo/FoxyRecon/wiki/3.-Web-Resources).

## Custom Tools
You can add your custom tools to FoxyRecon using the dedicated page reachable from settings. See the [Wiki Page](https://github.com/vincenzocaputo/FoxyRecon/wiki/7.-Add-custom-web-tools) for more information.

## Contributing

Issues and pull requests are welcome: bug reports, new OSINT resources, and ideas. Please record your change in [CHANGELOG.md](CHANGELOG.md).

## Privacy

FoxyRecon does not collect or retain any user data. Indicators you search are sent only to the external resources you choose, and are handled under those services' own terms. Be mindful of what you submit, and avoid sending personal or sensitive information.

## Credits

The country flag of IP addresses (optional: enable "IP geolocation" in the settings) is based on the [IP Geolocation by DB-IP](https://db-ip.com) (IP to Country Lite database, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), converted to a compact format. The database is bundled with the add-on, so IP addresses are looked up locally. It is updated every month by a GitHub workflow; to update it manually, run `python3 tools/build_ip_country.py`.

## License

GPL-3.0 — see [LICENSE](LICENSE).
