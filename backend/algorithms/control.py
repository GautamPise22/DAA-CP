"""Cooperative resource bounds shared by all expensive algorithms."""

from dataclasses import dataclass, field
from time import monotonic
from threading import Event
from backend.config import JOB_TIMEOUT, MAX_OPERATIONS, MAX_PATTERNS


class Stopped(Exception):
    pass


@dataclass
class Control:
    timeout: float = JOB_TIMEOUT
    max_operations: int = MAX_OPERATIONS
    max_patterns: int = MAX_PATTERNS
    event: Event = field(default_factory=Event)
    started: float = field(default_factory=monotonic)
    operations: int = 0

    def check(self, steps=1):
        self.operations += steps
        if self.event.is_set():
            raise Stopped("cancelled")
        if monotonic() - self.started > self.timeout:
            raise Stopped("timed_out")
        if self.operations > self.max_operations:
            raise Stopped("operation_limit")
