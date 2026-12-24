"""Windows backend. One parent pipe per RUN session, EOF means STOP."""
import json
import sys
import threading

if __name__ == '__main__' and sys.argv[1:] == ['--fps']:
    import fps_monitor
    fps_monitor.run()
    sys.exit(0)

from pynput import keyboard, mouse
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


def main():
    configure(json.loads(sys.stdin.buffer.readline()))
    rt.install_guards()
    with keyboard.Listener(on_press=rt.on_press, on_release=rt.on_release) as kb, \
            mouse.Listener(on_click=rt.on_click) as ms:
        try:
            rt.run_enabled = True
            print('READY', flush=True)
            def wait_for_stop():
                try:
                    sys.stdin.buffer.read(1)
                finally:
                    rt.shutdown.set()
            threading.Thread(target=wait_for_stop, daemon=True).start()
            while not rt.shutdown.wait(.025):
                if not kb.is_alive() or not ms.is_alive():
                    raise RuntimeError("Mất kết nối bàn phím hoặc chuột.")
                if rt.pressed and not rt.is_game_foreground():
                    rt.cancel()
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
