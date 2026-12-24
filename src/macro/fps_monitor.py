"""Measure game presents in a separate process. No hooks or macro listeners."""
import csv
import ctypes
import json
import math
import os
import subprocess
import sys
import threading
import time
from collections import defaultdict, deque
from ctypes import wintypes
from pathlib import Path


class Frames:
    def __init__(self):
        self.samples = defaultdict(lambda: deque(maxlen=600))
        self.lock = threading.Lock()

    def read(self, rows):
        columns = {}
        for row in csv.reader(rows):
            if any(x.strip().lower() == 'msbetweenpresents' for x in row):
                columns = {k.strip().lower(): i for i, k in enumerate(row)}
                continue
            try:
                ms = float(row[columns['msbetweenpresents']])
                chain = row[columns['swapchainaddress']]
            except (KeyError, ValueError, IndexError):
                continue
            if math.isfinite(ms) and 0 < ms <= 2000:
                with self.lock:
                    self.samples[chain].append((time.monotonic(), ms))

    def fps(self):
        with self.lock:
            cutoff = time.monotonic() - 1.6
            for key, q in list(self.samples.items()):
                while q and q[0][0] < cutoff:
                    q.popleft()
                if not q:
                    del self.samples[key]
            main = max(self.samples.values(), key=len, default=[])
            elapsed = 0
            for count, (_, ms) in enumerate(reversed(main), 1):
                elapsed += ms
                if elapsed >= 800:
                    break
            return round(1000 * count / elapsed) if elapsed >= 100 else None


def foreground():
    from core.focus import is_game_foreground
    ui = ctypes.windll.user32
    hwnd = ui.GetForegroundWindow()
    if not hwnd or not is_game_foreground() or hwnd != ui.GetForegroundWindow():
        return None
    pid = wintypes.DWORD()
    rect = wintypes.RECT()
    ui.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
    handle = wintypes.HWND(hwnd)
    if not pid.value or ui.IsIconic(handle) or not ui.GetClientRect(handle, ctypes.byref(rect)):
        return None
    pt = wintypes.POINT(0, rect.bottom)
    if rect.right < 120 or rect.bottom < 60 or not ui.ClientToScreen(handle, ctypes.byref(pt)):
        return None
    return pid.value, pt.x, pt.y - 1


def stop(child):
    if child and child.poll() is None:
        try:
            subprocess.run([child.args[0], '--session_name', 'CryssFPS',
                            '--terminate_existing_session'], timeout=2,
                           creationflags=subprocess.CREATE_NO_WINDOW,
                           stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL)
            child.wait(timeout=1)
        except (OSError, subprocess.TimeoutExpired):
            child.kill()
            child.wait(timeout=2)


def run():
    import core.focus  # registers 64-bit HWND signature before the first poll
    try:
        ctypes.windll.user32.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
    except AttributeError:
        ctypes.windll.user32.SetProcessDPIAware()
    exe = Path(os.environ['LOCALAPPDATA']) / 'CryssFPS' / 'PresentMon-2.3.1-x64.exe'
    closed = threading.Event()
    def listen():
        try:
            sys.stdin.buffer.read(1)
        finally:
            closed.set()
    threading.Thread(target=listen, daemon=True).start()
    proc = None
    target = None
    failed = ''
    last_seen = 0
    frames = Frames()
    try:
        while not closed.wait(.10):
            game = foreground()
            now = time.monotonic()
            if not game:
                print('null', flush=True)
                if target and now - last_seen > 4:
                    stop(proc)
                    target = proc = None
                continue
            pid, x, bottom = game
            last_seen = now
            if pid != target:
                stop(proc)
                target, proc, frames, failed = pid, None, Frames(), ''
                try:
                    proc = subprocess.Popen([str(exe), '--process_id', str(pid),
                        '--output_stdout', '--no_console_stats', '--v1_metrics',
                        '--session_name', 'CryssFPS', '--stop_existing_session', '--terminate_on_proc_exit'],
                        creationflags=subprocess.CREATE_NO_WINDOW, stdin=subprocess.DEVNULL,
                        stdout=subprocess.PIPE, text=True, errors='replace')
                    threading.Thread(target=frames.read, args=(proc.stdout,), daemon=True).start()
                except FileNotFoundError:
                    failed = 'Thiếu PresentMon'
                except OSError as exc:
                    failed = 'Lỗi PresentMon'
                    print(str(exc), file=sys.stderr, flush=True)
            if proc and proc.poll() is not None:
                failed = 'Lỗi đo FPS'
            fps = frames.fps()
            print(json.dumps([x, bottom, failed or ('—' if fps is None else str(fps))]), flush=True)
    finally:
        stop(proc)
