from pathlib import PurePosixPath

STATIC = {".gif", ".jpg", ".jpeg", ".png", ".svg", ".ico", ".css", ".js", ".woff", ".woff2", ".map", ".ttf"}


def behavioral(record, exclude_static=True, statuses=None):
    allowed = statuses if statuses is not None else range(200, 400)
    return record["status"] in allowed and (
        not exclude_static or PurePosixPath(record["endpoint"].split("?")[0]).suffix.lower() not in STATIC
    )
