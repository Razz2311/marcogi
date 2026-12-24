"""Windows backend. One parent pipe per RUN session, EOF means STOP."""
import json
import sys
import threading

if __name__ == '__main__' and sys.argv[1:] == ['--fps']:
    import fps_monitor
    fps_monitor.run()
    sys.exit(0)

import ctypes
from core import runtime as rt


def configure(config):
    fps = config["FPS"]
    if type(fps) is not int or not 1 <= fps <= 1000:
        raise ValueError("FPS phải từ 1 đến 1000.")
    binds = config["comboSignKeys"]
    combos = config["customCombos"]
    keys = list(binds.values())
    for combo in combos:
        if not combo.get("hotkey"):
            continue
        steps = combo["pythonSequence"]
        if not steps or not any(s in rt.STEP_MAP for s in steps) or any(
                s != "is_no_key_pressed" and s not in rt.STEP_MAP for s in steps):
            raise ValueError("Combo có thao tác không hợp lệ.")
        keys.append(combo["hotkey"])
    if not keys:
        raise ValueError("Hãy gán phím cho ít nhất một combo.")
    for key in keys:
        if key in {"left", "right", "shift", "shift_l", "shift_r", "w",
                   "q", "e", "a", "d", "1", "f12"}:
            raise ValueError(f"Phím {key} dành cho thao tác hoặc dừng. Hãy chọn phím khác.")
    rt.FPSinput = fps
    rt.apply_all_bindings(binds, combos)
    if len(rt.active_bindings) != len(keys):
        raise ValueError("Phím trùng hoặc không hỗ trợ. Hãy thử F6, F7 hoặc nút hông chuột.")


def trigger_vk(key):
    """Resolve only the configured trigger. Use the actual binding object."""
    from pynput.mouse import Button
    for button, code in ((Button.middle, 4), (Button.x1, 5), (Button.x2, 6)):
        if key == button:
            return code
    char = getattr(key, "char", None)
    if char and char.isascii() and char.isalnum():
        return ord(char.upper())
    vk = getattr(getattr(key, "value", key), "vk", None)
    if isinstance(vk, int) and 0 < vk < 255:
        return vk
    if char and len(char) == 1:
        scan = ctypes.windll.user32.VkKeyScanW
        scan.argtypes = [ctypes.c_wchar]
        scan.restype = ctypes.c_short
        result = scan(char)
        if result != -1 and not result & 0xff00:
            return result
    raise ValueError("Không nhận diện được phím. Thử F6 hoặc nút hông chuột.")


def report(message):
    print(json.dumps({"status": message}), flush=True)


def monitor(key, vk, down, notify):
    held = False
    pending = False
    focused = False
    count = 0
    while not rt.shutdown.wait(.01):
        if down(0x7B):  # F12 also works after switching windows.
            rt.shutdown.set()
            break
        if rt.worker_error:
            raise RuntimeError(rt.worker_error)
        game = rt.is_game_foreground()
        if game != focused:
            focused = game
            if game:
                notify("Đã nhận Genshin · Đang chờ phím")
            else:
                rt.cancel()
                notify("Đã rời game · Đã nhận phím " + str(count) + " lần")
        if not game:
            held = pending = False
            continue
        now = down(vk)
        if now and not held:
            pending = True
        if not now and held:
            rt.on_release(key)
            pending = False
        held = now
        if pending and not (rt.current and rt.current.is_alive()):
            rt.on_press(key)
            if key in rt.pressed:
                pending = False
                count += 1
                notify("Đã kích hoạt combo " + str(count) + " lần")


def main():
    configure(json.loads(sys.stdin.buffer.readline()))
    if len(rt.active_bindings) != 1:
        raise ValueError("Chỉ chọn một combo cho phím chung.")
    key = next(iter(rt.active_bindings))
    vk = trigger_vk(key)
    read_key = ctypes.windll.user32.GetAsyncKeyState
    read_key.argtypes = [ctypes.c_int]
    read_key.restype = ctypes.c_short
    rt.install_guards()
    if sys.argv[1:] == ['--check-package']:
        print(f"CHECK OK {vk}", flush=True)
        return
    rt.run_enabled = True

    def wait_for_stop():
        try:
            sys.stdin.buffer.raw.read(1)
        finally:
            rt.shutdown.set()

    threading.Thread(target=wait_for_stop, daemon=True).start()
    print("READY", flush=True)
    try:
        monitor(key, vk, lambda code: bool(read_key(code) & 0x8000), report)
    finally:
        rt.run_enabled = False
        rt.cancel()
        if rt.current:
            rt.current.join(timeout=1)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(json.dumps({"error": str(exc)}), flush=True)
        sys.exit(1)
