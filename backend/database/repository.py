
"""SQLite persistence for explicitly saved experiments."""
from contextlib import closing
from pathlib import Path
import json
import os
import sqlite3


def connect():
    path = os.environ.get("QUANTUM_QUERY_DB", str(Path(__file__).resolve().parents[1] / "experiments.sqlite3"))
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.execute("""CREATE TABLE IF NOT EXISTS experiments (
        id INTEGER PRIMARY KEY, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        nodes INTEGER NOT NULL, depth INTEGER NOT NULL, payload TEXT NOT NULL)""")
    return db


def save(nodes, depth, payload):
    with closing(connect()) as db, db:
        cursor = db.execute("INSERT INTO experiments (nodes,depth,payload) VALUES (?,?,?)",
                            (nodes,depth,json.dumps(payload)))
        return cursor.lastrowid


def list_recent():
    with closing(connect()) as db:
        return [dict(row) for row in db.execute("SELECT id,created,nodes,depth FROM experiments ORDER BY id DESC LIMIT 50")]


def get(entry_id):
    with closing(connect()) as db:
        row = db.execute("SELECT payload FROM experiments WHERE id=?",(entry_id,)).fetchone()
    return json.loads(row["payload"]) if row else None


def delete(entry_id):
    with closing(connect()) as db, db:
        return db.execute("DELETE FROM experiments WHERE id=?",(entry_id,)).rowcount > 0
