"""Run from repo root. No input sent to the OS."""
import ctypes
import sys
import time
from types import SimpleNamespace as NS
from unittest.mock import Mock

sys.path.insert(0, "src/macro")
events = []
class Device:
    def press(self, key):
        events.append(("down", key))
    def release(self, key):
        events.append(("up", key))

keys = NS(**{k:k for k in "shift shift_l shift_r f6 f7 f12".split()})
buttons = NS(**{k:k for k in "left right middle x1 x2".split()})
kb = NS(Key=keys, KeyCode=type("KeyCode", (), {}), Controller=Device)
ms = NS(Button=buttons, Controller=Device)
sys.modules.update({"pynput":NS(keyboard=kb, mouse=ms), "pynput.keyboard":kb,
                    "pynput.mouse":ms})
ctypes.WinDLL = Mock()
ctypes.windll = Mock()
from main import configure, rt

rt.install_guards()
rt.run_enabled = True
assert len(rt.COMBO_MAP) == 5
for combo in rt.COMBO_MAP:
    configure(dict(FPS=120, comboSignKeys={combo:"f6"}, customCombos=[]))
    rt.is_game_foreground = lambda: False
    rt.on_press("f6")
    assert not rt.pressed
    rt.is_game_foreground = lambda: True
    events.clear()
    rt.on_press("f6")
    first = rt.current
    rt.on_press("f6")
    assert rt.current is first
    time.sleep(.25)
    rt.on_release("f6")
    first.join(2)
    assert events and not first.is_alive(), (combo,events)
    assert not rt._macros.keyboard.held and not rt._macros.mouse.held
    print("OK",combo,events[:2])
custom = [{"name":"Test","hotkey":"mouse_3","pythonSequence":["skke","is_no_key_pressed","wait_50"]}]
configure(dict(FPS=90,comboSignKeys={},customCombos=custom))
events.clear()
rt.on_click(0,0,"x1",True)
time.sleep(.04)
rt.is_game_foreground = lambda: False
rt.current.join(1)
assert events and events[-1][0]=="up" and not rt.current.is_alive()
rt.on_press("f12")
assert rt.shutdown.is_set()
for key in ("f12", "left", "mouse_3"):
    try:
        configure(dict(FPS=90, comboSignKeys={combo:key},customCombos=custom))
    except ValueError:
        continue
    raise AssertionError(key)
print("Custom, focus, emergency stop and duplicate checks OK")

from main import monitor, trigger_vk
assert trigger_vk(NS(value=NS(vk=117))) == 117
assert trigger_vk(NS(char='r')) == ord('R')
for name, code in [('mouse_3', 5), ('mouse_4', 6), ('f6', 117)]:
    rt.shutdown.clear()
    rt.cancel()
    events.clear()
    configure(dict(FPS=60, comboSignKeys={next(iter(rt.COMBO_MAP)):name}, customCombos=[]))
    key = next(iter(rt.active_bindings))
    if name != 'f6':
        assert trigger_vk(key) == code
    messages = []
    start = time.monotonic()
    def down(vk):
        elapsed = time.monotonic() - start
        if vk == 123:
            return elapsed > .45
        assert vk == code
        return elapsed < .15
    rt.is_game_foreground = lambda: time.monotonic() - start < .32
    monitor(key, code, down, messages.append)
    rt.current.join(2)
    assert events and not rt.current.is_alive() and not rt.pressed
    assert '1 lần' in messages[-1] and rt.shutdown.is_set(), messages
    print('OK', name, messages)
