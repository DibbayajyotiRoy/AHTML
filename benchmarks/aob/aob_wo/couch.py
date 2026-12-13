"""Stub replacing AssetOpsBench src/servers/wo/couch.py (CouchDB client).
workorders.py only needs DatabaseUnavailable from here; the store is in ../run.py."""


class CouchError(Exception):
    pass


class DatabaseUnavailable(CouchError):
    pass
