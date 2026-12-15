#!/usr/bin/env python3
"""Dependency-free static checks for the TopCuz Pub HTML/Workers application."""
from html.parser import HTMLParser
from pathlib import Path
import json
import re
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
PAGES = ("index.html", "login.html", "pos.html", "dashboard.html", "set-password.html", "customer-menu.html")
PROTECTED_PAGES = ("login.html", "pos.html", "dashboard.html", "set-password.html")

class ScriptCollector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.inline_scripts = []
        self._script_attrs = None
        self._script_parts = []

    def handle_starttag(self, tag, attrs):
        if tag.lower() == "script":
            self._script_attrs = dict(attrs)
            self._script_parts = []

    def handle_data(self, data):
        if self._script_attrs is not None and "src" not in self._script_attrs:
            self._script_parts.append(data)

    def handle_endtag(self, tag):
        if tag.lower() == "script" and self._script_attrs is not None:
            code = "".join(self._script_parts)
            if code.strip():
                self.inline_scripts.append((self._script_attrs.get("type", ""), code))
            self._script_attrs = None
            self._script_parts = []


def strip_jsonc(text):
    """Remove JSONC comments and trailing commas while preserving JSON strings."""
    result = []
    index = 0
    in_string = False
    escaped = False

    while index < len(text):
        char = text[index]
        next_char = text[index + 1] if index + 1 < len(text) else ""

        if in_string:
            result.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            index += 1
            continue

        if char == '"':
            in_string = True
            result.append(char)
            index += 1
        elif char == "/" and next_char == "/":
            index += 2
            while index < len(text) and text[index] not in "\r\n":
                index += 1
        elif char == "/" and next_char == "*":
            index += 2
            while index + 1 < len(text) and (text[index] != "*" or text[index + 1] != "/"):
                index += 1
            index += 2 if index + 1 < len(text) else 0
        else:
            result.append(char)
            index += 1

    without_comments = "".join(result)
    return re.sub(r",(\s*[}\]])", r"\1", without_comments)


def fail(message):
    print(f"FAIL: {message}", file=sys.stderr)
    raise SystemExit(1)

def parse_jsonc(text):
    result = []
    index = 0
    in_string = False
    escaped = False

    while index < len(text):
        char = text[index]
        next_char = text[index + 1] if index + 1 < len(text) else ""

        if in_string:
            result.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            index += 1
            continue

        if char == '"':
            in_string = True
            result.append(char)
            index += 1
        elif char == "/" and next_char == "/":
            index += 2
            while index < len(text) and text[index] not in "\r\n":
                index += 1
        elif char == "/" and next_char == "*":
            index += 2
            comment_start = index - 2
            while index + 1 < len(text) and text[index:index + 2] != "*/":
                index += 1
            if index + 1 >= len(text):
                raise ValueError(f"unterminated block comment at character {comment_start}")
            index += 2
        else:
            result.append(char)
            index += 1

    text = "".join(result)
    result = []
    index = 0
    in_string = False
    escaped = False

    while index < len(text):
        char = text[index]
        if in_string:
            result.append(char)
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            index += 1
            continue
        if char == '"':
            in_string = True
            result.append(char)
            index += 1
            continue
        if char == ",":
            lookahead = index + 1
            while lookahead < len(text) and text[lookahead].isspace():
                lookahead += 1
            if lookahead < len(text) and text[lookahead] in "}]":
                index += 1
                continue
        result.append(char)
        index += 1

    return json.loads("".join(result))

config_path = ROOT / "wrangler.jsonc"
try:
    config = parse_jsonc(config_path.read_text(encoding="utf-8"))
except Exception as exc:
    fail(f"wrangler.jsonc must be valid JSON-compatible JSONC: {exc}")

if config.get("name") != "topcuz-pub":
    fail("Wrangler worker name must remain topcuz-pub")
if config.get("assets", {}).get("directory") != ".":
    fail("Workers Static Assets directory must remain the repository root")
if not isinstance(config.get("previews"), dict):
    fail('wrangler.jsonc must contain a "previews": {} block for Cloudflare Preview Builds')

ignore_text = (ROOT / ".assetsignore").read_text(encoding="utf-8")
for required in ("supabase/", "docs/", ".github/", ".env*", ".dev.vars"):
    if required not in ignore_text:
        fail(f".assetsignore must exclude {required}")

for page in PAGES:
    path = ROOT / page
    if not path.is_file():
        fail(f"required application page is missing: {page}")
    parser = ScriptCollector()
    try:
        parser.feed(path.read_text(encoding="utf-8"))
        parser.close()
    except Exception as exc:
        fail(f"HTML parser failed for {page}: {exc}")

    if page in PROTECTED_PAGES:
        page_source = path.read_text(encoding="utf-8")
        config_index = page_source.find("./tenant-config.js")
        auth_index = page_source.find("./auth.js")
        if config_index < 0 or auth_index < 0 or config_index > auth_index:
            fail(f"{page} must load tenant-config.js before the shared auth.js guard/client")

    for index, (script_type, code) in enumerate(parser.inline_scripts, start=1):
        suffix = ".mjs" if script_type == "module" else ".js"
        with tempfile.NamedTemporaryFile("w", suffix=suffix, encoding="utf-8", delete=False) as tmp:
            tmp.write(code)
            temp_path = Path(tmp.name)
        try:
            check = subprocess.run(
                ["node", "--check", str(temp_path)],
                capture_output=True, text=True, check=False
            )
            if check.returncode:
                fail(f"inline JavaScript syntax error in {page} script {index}:\n{check.stderr}")
        finally:
            temp_path.unlink(missing_ok=True)

browser_files = [ROOT / "tenant-config.js", ROOT / "auth.js", ROOT / "management.js", ROOT / "product-photos.js", ROOT / "system-control.js"] + [ROOT / page for page in PAGES]
management_script = ROOT / "management.js"
system_control_script = ROOT / "system-control.js"
if not system_control_script.is_file():
    fail("System Control Centre script is missing")
system_control_check = subprocess.run(
    ["node", "--check", str(system_control_script)],
    capture_output=True, text=True, check=False
)
if system_control_check.returncode:
    fail(f"system-control.js syntax error: {system_control_check.stderr}")
if not management_script.is_file():
    fail("premium management command-centre script is missing")
management_check = subprocess.run(
    ["node", "--check", str(management_script)],
    capture_output=True, text=True, check=False
)
if management_check.returncode:
    fail(f"management.js syntax error: {management_check.stderr}")
tenant_config_source = (ROOT / "tenant-config.js").read_text(encoding="utf-8")
auth_source = (ROOT / "auth.js").read_text(encoding="utf-8")
if "supabaseUrl" not in tenant_config_source or "supabasePublishableKey" not in tenant_config_source:
    fail("tenant-config.js must provide a shop-specific Supabase URL and publishable key")
if "patemxbffkquryeehpfx" in auth_source or re.search(r"sb_publishable_[A-Za-z0-9_-]{20,}", auth_source):
    fail("auth.js must not hardcode a specific shop project URL or publishable key")
if "window.TOPCUZ_CONFIG" not in auth_source or "new URL(topcuzConfig.supabaseUrl)" not in auth_source:
    fail("auth.js must initialise from the validated tenant-specific configuration")
dashboard_source = (ROOT / "dashboard.html").read_text(encoding="utf-8")
login_source = (ROOT / "login.html").read_text(encoding="utf-8")
staff_accounts_source = (ROOT / "supabase/functions/staff-accounts/index.ts").read_text(encoding="utf-8")
staff_login_source = (ROOT / "supabase/functions/staff-login/index.ts").read_text(encoding="utf-8")
if "./system-control.js" not in dashboard_source or "system-control.js" not in dashboard_source:
    fail("management dashboard must load the System Control Centre")
system_control_source = (ROOT / "system-control.js").read_text(encoding="utf-8")
if "system_settings" not in system_control_source or 'topcuzRequireStaff(["manager","owner"])' not in system_control_source:
    fail("System Control Centre must use persisted settings and manager/owner session guards")
if "newStaffUsername" not in dashboard_source or 'functions.invoke("staff-accounts"' not in dashboard_source:
    fail("management dashboard must create and manage staff usernames through the trusted Edge Function")
if 'functions.invoke("staff-login"' not in login_source or 'auth.setSession' not in login_source:
    fail("login page must exchange username credentials for a Supabase session through staff-login")
if 'staff.role!=="owner"' not in login_source:
    fail("only the owner administrator may use email sign-in")
if '["cashier", "manager"].includes(r.role)' not in staff_login_source:
    fail("username sign-in must exclude the owner administrator account")
if "staff.topcuz.invalid" not in staff_accounts_source or "email_confirm: true" not in staff_accounts_source:
    fail("new staff accounts must use a confirmed internal non-deliverable Auth identifier without email invitations")
if not re.search(r"value\.length\s*>=\s*8", staff_accounts_source):
    fail("staff password policy must require at least 8 characters")
if "topcuz_staff_login_throttle" not in staff_login_source:
    fail("public username login must use server-side attempt throttling")
if not all(token in staff_login_source for token in ("/[A-Z]/", "/[a-z]/", "/[0-9]/")):
    fail("staff sign-in must enforce the mixed-character password policy")
secret_patterns = (r"sb_secret_", r"SUPABASE_SERVICE_ROLE_KEY", r"service_role[ \\t]*[:=]")
for path in browser_files:
    source = path.read_text(encoding="utf-8")
    for pattern in secret_patterns:
        if re.search(pattern, source, re.IGNORECASE):
            fail(f"possible privileged Supabase credential in browser file: {path.name}")

for script_path in (ROOT / "tenant-config.js", ROOT / "auth.js"):
    syntax_check = subprocess.run(
        ["node", "--check", str(script_path)],
        capture_output=True, text=True, check=False
    )
    if syntax_check.returncode:
        fail(f"{script_path.name} JavaScript syntax error: {syntax_check.stderr}")

if "configureAutoRefresh" not in system_control_source or "window.setInterval" not in system_control_source:
    fail("saved dashboard refresh interval must activate an automatic refresh timer")
if "document.visibilityState" not in system_control_source:
    fail("automatic dashboard refresh must pause while the page is hidden")

print("PASS: Wrangler config, asset exclusions, required pages, tenant config ordering, shared auth references, and inline JavaScript syntax.")
print("NOTE: This is a static gate; it does not replace authenticated POS/database acceptance tests.")
