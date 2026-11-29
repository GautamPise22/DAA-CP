"""Single pass over sorted requests; equal times use original sequence order."""


def sessionize(records, timeout_minutes=30, control=None):
    if timeout_minutes <= 0:
        raise ValueError("Timeout must be positive")
    current = None
    previous_key = None
    for record in records:
        if control:
            control.check()
        key = (record["host_id"], record["timestamp"], record["sequence"])
        if previous_key is not None and key < previous_key:
            raise ValueError("Sessionization requires sorted (host, timestamp, sequence) input")
        previous_key = key
        if (
            current is None
            or current["host_id"] != record["host_id"]
            or (record["timestamp"] - current["end"]).total_seconds() > timeout_minutes * 60
        ):
            if current:
                yield finish(current)
            current = dict(
                id=f"s-{record['sequence']}",
                host_id=record["host_id"],
                start=record["timestamp"],
                end=record["timestamp"],
                pages=[],
            )
        current["pages"].append(record["endpoint"])
        current["end"] = record["timestamp"]
    if current:
        yield finish(current)


def finish(session):
    return dict(
        **session,
        duration_seconds=(session["end"] - session["start"]).total_seconds(),
        request_count=len(session["pages"]),
        unique_pages=sorted(set(session["pages"])),
    )
