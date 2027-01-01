"""Run one local check and its entire child tree with a verified Windows CPU cap.

Usage from the project directory (64-bit Python + psutil):
    python tools/capped.py python -X utf8 tests/lifecycle.py
    python tools/capped.py node tests/office_book.cjs
QA_LIMIT is in hundredths of a percent of total CPU, between 75 and 600.
Set QA_WAIT=1 to wait for a quiet sample before attempting a check.
"""
import ctypes as c
from ctypes import wintypes as w
import os
import subprocess
import sys

import psutil


def main(argv):
    if not argv:
        raise SystemExit(__doc__)
    if os.name != 'nt' or c.sizeof(c.c_void_p) != 8:
        raise SystemExit('This runner requires 64-bit Windows. Nothing started.')
    limit = int(os.environ.get('QA_LIMIT', '400'))
    if not 75 <= limit <= 600:
        raise SystemExit('Set QA_LIMIT to a value between 75 and 600.')
    wait = os.environ.get('QA_WAIT') == '1'
    for _ in range(30 if wait else 1):
        cpu = psutil.cpu_percent(interval=2.5)
        if cpu <= 60:
            break
    if cpu > (60 if wait else 73):
        print(f'Natural CPU {cpu}%. Deferred. No child started.', flush=True)
        return 75
    if cpu > 60:
        limit = min(limit, 300)

    kernel = c.WinDLL('kernel32', use_last_error=True)

    def bind(name, result, *args):
        fn = getattr(kernel, name)
        fn.restype, fn.argtypes = result, list(args)
        def checked(*values):
            out = fn(*values)
            if not out:
                raise c.WinError(c.get_last_error())
            return out
        return checked

    H, D, P, B = w.HANDLE, w.DWORD, c.c_void_p, w.BOOL
    create = bind('CreateJobObjectW', H, P, w.LPCWSTR)
    update = bind('SetInformationJobObject', B, H, c.c_int, P, D)
    query = bind('QueryInformationJobObject', B, H, c.c_int, P, D, P)
    assign = bind('AssignProcessToJobObject', B, H, H)
    current = bind('GetCurrentProcess', H)
    inside = bind('IsProcessInJob', B, H, H, c.POINTER(B))
    stop = bind('TerminateJobObject', B, H, D)
    job = create(None, None)
    # JOBOBJECT_EXTENDED_LIMIT_INFORMATION on x64. Only the launcher has a
    # job handle. Disallow breakaway and close the process tree on exit.
    info = c.create_string_buffer(144)
    D.from_buffer(info, 16).value = 0x2000  # JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE
    update(job, 9, c.byref(info), c.sizeof(info))

    def configure(rate):
        # JOB_OBJECT_CPU_RATE_CONTROL_ENABLE | JOB_OBJECT_CPU_RATE_CONTROL_HARD_CAP
        requested = (D * 2)(5, rate)
        actual = (D * 2)()
        update(job, 15, c.byref(requested), c.sizeof(requested))
        query(job, 15, c.byref(actual), c.sizeof(actual), None)
        if list(actual) != list(requested):
            raise RuntimeError('CPU limit readback failed.')

    def verify(handle):
        answer = B()
        inside(handle, job, c.byref(answer))
        if not answer.value:
            raise RuntimeError('Process did not inherit the job.')

    configure(limit)
    assign(job, current())
    verify(current())
    print(f'Natural CPU before {cpu}%. Job hard cap {limit/100:g}%, inherited by children.', flush=True)
    env = dict(os.environ, PERF_JOB=str(os.getpid()), PYTHONDONTWRITEBYTECODE='1',
               PYTHONUNBUFFERED='1', PYTHONUTF8='1')
    proc = subprocess.Popen(argv, env=env, stdout=sys.stdout, stderr=sys.stderr,
                            creationflags=subprocess.CREATE_NO_WINDOW)
    verify(proc._handle)
    high = 0
    psutil.cpu_percent()
    while proc.poll() is None:
        try:
            return proc.wait(timeout=1.5)
        except subprocess.TimeoutExpired:
            pass
        cpu = psutil.cpu_percent()
        high = high + 1 if cpu > 78 else 0
        if cpu > 91 or high >= 4:
            print('High system activity. Stopping this check.', flush=True)
            stop(job, 72)
            return 72
        if high >= 2 and limit > 300:
            limit = 300
            configure(limit)
            print('Aggregate job limit reduced to 3% for user activity.', flush=True)
    return proc.returncode


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
