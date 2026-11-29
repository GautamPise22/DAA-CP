"""One local worker, bounded queue, cooperative cancellation. No external broker."""

from concurrent.futures import ThreadPoolExecutor
from threading import Lock
from uuid import uuid4
from time import time
from backend.algorithms.control import Control, Stopped
from backend.config import JOB_TIMEOUT


class Jobs:
    def __init__(self):
        self.pool = ThreadPoolExecutor(max_workers=1, thread_name_prefix="logscope")
        self.jobs = {}
        self.lock = Lock()

    def submit(self, function):
        with self.lock:
            if sum(j["status"] in ("queued", "running") for j in self.jobs.values()) >= 3:
                raise ValueError("Worker queue full; wait for a job or cancel one")
            # Retain a bounded history; persisted benchmark data survives eviction.
            if len(self.jobs) >= 100:
                oldest = next(
                    (k for k, j in self.jobs.items() if j["status"] not in ("queued", "running")), None
                )
                if oldest:
                    del self.jobs[oldest]
            ident = uuid4().hex
            job = dict(
                id=ident,
                status="queued",
                progress=0.0,
                message="Queued",
                result=None,
                error=None,
                created_at=time(),
            )
            control = Control(timeout=JOB_TIMEOUT)
            job["_control"] = control
            self.jobs[ident] = job

        def progress(value, message):
            job.update(progress=value, message=message)

        def work():
            try:
                # Queue wait is excluded from execution timeout.
                control.started = __import__("time").monotonic()
                control.check()
                job.update(status="running", message="Computing")
                result = function(control, progress)
                state = result.get("status", "complete") if isinstance(result, dict) else "complete"
                if control.event.is_set():
                    state = "cancelled"
                job.update(status=state, result=result, progress=1.0, message=state)
            except Stopped as exc:
                job.update(status=str(exc), message=str(exc))
            except Exception as exc:
                job.update(status="failed", error=str(exc), message="Failed")

        self.pool.submit(work)
        return self.get(ident)

    def get(self, ident):
        if ident not in self.jobs:
            raise ValueError("Job not found (jobs are retained for this server session)")
        return {k: v for k, v in self.jobs[ident].items() if not k.startswith("_")}

    def cancel(self, ident):
        self.get(ident)
        self.jobs[ident]["_control"].event.set()
        return self.get(ident)


jobs = Jobs()
