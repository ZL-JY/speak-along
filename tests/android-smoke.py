import pathlib
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

PACKAGE = "com.speakalong.practice"
ACTIVITY = PACKAGE + "/.MainActivity"
DUMP_PATH = "/data/local/tmp/speakalong-smoke.xml"
DIAGNOSTICS = pathlib.Path("build/android-smoke")
SAMPLE = "The public library opens at nine."


def adb(*args, timeout=30):
    result = subprocess.run(["adb", *args], capture_output=True, timeout=timeout)
    if result.returncode:
        output = (result.stdout + result.stderr).decode("utf-8", errors="replace").strip()
        raise RuntimeError(f"adb {' '.join(args)} exited {result.returncode}: {output}")
    return result.stdout


def shell(*args, timeout=30):
    return adb("shell", *args, timeout=timeout).decode("utf-8", errors="replace")


def ui_nodes():
    shell("uiautomator", "dump", DUMP_PATH, timeout=20)
    xml = adb("exec-out", "cat", DUMP_PATH)
    (DIAGNOSTICS / "last-ui.xml").write_bytes(xml)
    return [node for node in ET.fromstring(xml).iter("node") if node.get("package") == PACKAGE]


def labels(node):
    return (node.get("text", ""), node.get("content-desc", ""))


def wait_for(description, predicate, timeout=35):
    deadline = time.monotonic() + timeout
    last_dump_error = None
    while time.monotonic() < deadline:
        try:
            nodes = ui_nodes()
        except (RuntimeError, ET.ParseError, subprocess.TimeoutExpired) as error:
            last_dump_error = error
            time.sleep(1)
            continue
        match = next((node for node in nodes if predicate(node)), None)
        if match is not None:
            return match
        failures = [label for node in nodes for label in labels(node)
                    if "无法完成本机翻译" in label or "不支持本机翻译" in label]
        if failures:
            raise AssertionError(f"{description}: {' / '.join(failures)}")
        time.sleep(0.5)
    raise AssertionError(f"Timed out waiting for {description}; see last-ui.xml") from last_dump_error


def has_label(text):
    return lambda node: any(text in label for label in labels(node))


def tap(node):
    bounds = list(map(int, re.findall(r"\d+", node.get("bounds", ""))))
    if len(bounds) != 4:
        raise AssertionError(f"Node has no usable bounds: {node.get('bounds')}")
    left, top, right, bottom = bounds
    if right <= left or bottom <= top:
        raise AssertionError(f"Refusing to tap a clipped/off-screen node: {node.get('bounds')}")
    shell("input", "tap", str((left + right) // 2), str((top + bottom) // 2))


def scroll_to_top():
    # The restored draft reopens at the previous reading position. UI
    # Automation still exposes clipped header links there, so scroll the
    # WebView back to the top before tapping the "示例句库" link.
    for _ in range(3):
        shell("input", "swipe", "540", "600", "540", "1900", "250")
    time.sleep(0.5)


def start():
    output = shell("am", "start", "-W", "-n", ACTIVITY)
    if "Status: ok" not in output:
        raise AssertionError(output)


def run(apk):
    install = adb("install", apk, timeout=120).decode()
    if "Success" not in install:
        raise AssertionError(install)
    version = pathlib.Path("VERSION").read_text(encoding="utf-8").strip()
    package = shell("dumpsys", "package", PACKAGE)
    if not re.search(rf"^\s*versionName={re.escape(version)}\s*$", package, re.MULTILINE):
        raise AssertionError(f"Installed app version does not match VERSION ({version})")
    print(f"PASS: Installed Speak Along {version} on Android API {shell('getprop', 'ro.build.version.sdk').strip()}")

    shell("settings", "put", "secure", "show_ime_with_hard_keyboard", "0")
    shell("cmd", "connectivity", "airplane-mode", "enable")
    shell("svc", "wifi", "disable")
    if shell("settings", "get", "global", "airplane_mode_on").strip() != "1":
        raise AssertionError("Airplane mode did not turn on")
    start()

    field = wait_for("reading input", lambda node:
                     node.get("resource-id", "").split("/")[-1] == "reading-input"
                     or node.get("class") == "android.widget.EditText")
    tap(field)
    shell("input", "text", SAMPLE.replace(" ", "%s"))
    tap(wait_for("generate button", has_label("生成练习")))
    wait_for("library word", lambda node: "library" in labels(node))
    print("PASS: Reader generated word-by-word practice in airplane mode")

    translation = wait_for("local Chinese translation", has_label("图书馆"), timeout=120)
    print("PASS: Local translation in airplane mode:", " ".join(filter(None, labels(translation))))

    shell("am", "force-stop", PACKAGE)
    start()
    wait_for("restored draft", lambda node: node.get("class") == "android.widget.EditText"
             and SAMPLE in labels(node))
    print("PASS: Personal draft restored after a cold reopen in airplane mode")
    scroll_to_top()
    tap(wait_for("example library link", has_label("示例句库")))
    wait_for("bundled lesson", has_label("Could you say that again?"))
    print("PASS: Bundled sentence library opens in airplane mode")


if __name__ == "__main__":
    DIAGNOSTICS.mkdir(parents=True, exist_ok=True)
    try:
        run(sys.argv[1])
    except Exception:
        for filename, command in (
            ("screen.png", ("exec-out", "screencap", "-p")),
            ("logcat.txt", ("logcat", "-d", "-t", "800")),
        ):
            try:
                (DIAGNOSTICS / filename).write_bytes(adb(*command))
            except (RuntimeError, subprocess.TimeoutExpired) as error:
                print(f"Could not collect {filename}: {error}", file=sys.stderr)
        raise
