#!/usr/bin/env python3
"""Add a new web resource to src/json/tools.json.

The entry is inserted in alphabetical order as text, so the rest of the
hand-formatted file is left untouched.

Example:
    python3 tools/add_tool.py -n "AbuseIPDB" -d "IP address abuse reports" \
        -c "#4E7E14" -i abuseipdb.png -T reputation \
        -u domain=https://www.abuseipdb.com/check/%s \
        -u ip=https://www.abuseipdb.com/check/%s --auto-graph
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOOLS_JSON = ROOT / 'src' / 'json' / 'tools.json'
ICONS_DIR = ROOT / 'assets' / 'tools-icons'

text = TOOLS_JSON.read_text()
tools = json.loads(text)['tools']

tags = sorted({tag for t in tools for tag in t.get('tags', [])})
types = sorted({ty for t in tools for ty in t.get('types', [])})


def url_arg(value):
    ty, sep, url = value.partition('=')
    if not sep or not url:
        raise argparse.ArgumentTypeError(f"expected TYPE=URL, got '{value}'")
    if ty not in types:
        raise argparse.ArgumentTypeError(f"unknown type '{ty}' (choose from {', '.join(types)})")
    if not url.startswith(('http://', 'https://')):
        raise argparse.ArgumentTypeError(f"URL must start with http:// or https://: '{url}'")
    return ty, url


def color_arg(value):
    if not re.fullmatch(r'#[0-9a-fA-F]{6}', value):
        raise argparse.ArgumentTypeError(f"expected a HEX color like #1A2B3C, got '{value}'")
    return value


parser = argparse.ArgumentParser(
    description="A utility to add a new resource to tools.json",
    formatter_class=argparse.RawDescriptionHelpFormatter,
    epilog=f"Types: {', '.join(types)}\nTags: {', '.join(tags)}\n\n"
           "In a URL, %s is replaced by the indicator. Without %s, use "
           "--input-selector and --submit-query to autofill the tool's page.")
parser.add_argument('-n', '--name', required=True, help="The name of the web resource")
parser.add_argument('-d', '--description', required=True, help="A short description")
parser.add_argument('-c', '--color', required=True, type=color_arg, help="The color for the tool button (HEX)")
parser.add_argument('-i', '--icon', required=True, help=f"Icon file name in {ICONS_DIR.relative_to(ROOT)}")
parser.add_argument('-u', '--url', required=True, action='append', type=url_arg, metavar='TYPE=URL',
                    help="URL for an accepted indicator type; repeat for each type")
parser.add_argument('-T', '--tags', required=True, nargs='+', choices=tags, metavar='TAG', help="One or more tags")
parser.add_argument('--input-selector', help="CSS selector of the input field to autofill")
parser.add_argument('--submit-query', help="CSS selector of the button that submits the form")
parser.add_argument('--account-required', action='store_true', help="The tool requires an account")
parser.add_argument('--auto-graph', action='store_true', help="Add searches with this tool to the graph")
parser.add_argument('--dry-run', action='store_true', help="Print the entry without writing tools.json")
args = parser.parse_args()


def fail(msg):
    sys.exit(f"error: {msg}")


if any(t['name'].lower() == args.name.lower() for t in tools):
    fail(f"a tool named '{args.name}' already exists")

urls = {}
for ty, url in args.url:
    if ty in urls:
        fail(f"type '{ty}' given twice")
    urls[ty] = url

if bool(args.input_selector) != bool(args.submit_query):
    fail("--input-selector and --submit-query must be given together")
for ty, url in urls.items():
    if '%s' not in url and not args.input_selector:
        fail(f"URL for '{ty}' has no %s: give --input-selector and --submit-query")

if not (ICONS_DIR / args.icon).is_file():
    print(f"warning: icon {args.icon} not found in {ICONS_DIR.relative_to(ROOT)}", file=sys.stderr)

entry = {
    'name': args.name,
    'url': urls,
    'desc': args.description,
    'icon': args.icon,
    'color': args.color,
}
if args.input_selector:
    entry['inputSelector'] = args.input_selector
    entry['submitQuery'] = args.submit_query
entry['types'] = list(urls)
entry['tags'] = list(dict.fromkeys(args.tags))
if args.account_required:
    entry['accountRequired'] = True
entry['autoGraph'] = args.auto_graph


def render(e):
    """Format an entry like the existing ones in tools.json."""
    ind = ' ' * 12
    lines = []
    for key, value in e.items():
        if key == 'url':
            inner = ',\n'.join(f'{ind}    {json.dumps(k)}: {json.dumps(v)}' for k, v in value.items())
            lines.append(f'{ind}"url": {{\n{inner}\n{ind}}}')
        elif isinstance(value, list):
            lines.append(f'{ind}{json.dumps(key)}: [{",".join(json.dumps(v) for v in value)}]')
        else:
            lines.append(f'{ind}{json.dumps(key)}: {json.dumps(value, ensure_ascii=False)}')
    return '        {\n' + ',\n'.join(lines) + '\n        }'


block = render(entry)

# Insert before the first tool whose name sorts after the new one, else at the end.
following = next((t['name'] for t in tools if t['name'].lower() > args.name.lower()), None)
if following:
    m = re.search(r'^[ \t]*\{\s*"name":\s*' + re.escape(json.dumps(following)), text, re.M)
    if not m:
        fail(f"could not locate '{following}' in tools.json")
    new_text = text[:m.start()] + block + ',\n' + text[m.start():]
else:
    m = re.search(r'\}(\s*\]\s*\}\s*)$', text)
    if not m:
        fail("could not locate the end of the tools list")
    new_text = text[:m.start() + 1] + ',\n' + block + m.group(1) + text[m.end():]

# Make sure the result is still valid and contains the new entry.
check = json.loads(new_text)['tools']
assert len(check) == len(tools) + 1 and entry in check

if args.dry_run:
    print(block)
else:
    TOOLS_JSON.write_text(new_text)
    print(f"Added '{args.name}' to {TOOLS_JSON.relative_to(ROOT)}"
          + (f" before '{following}'" if following else " at the end"))
