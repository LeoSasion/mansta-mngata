"""Exercise backups without using the service runtime or a real account."""
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase

from backup import snapshot


class BackupTests(TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)
        self.source = self.base / "business.sqlite3"
        self.stamp = datetime(2026, 12, 31, 23, 59, 1)

    def test_committed_rows_and_no_overwrite(self):
        with closing(sqlite3.connect(self.source)) as db:
            db.execute("PRAGMA journal_mode=WAL")
            db.execute("CREATE TABLE orders (qty INTEGER)")
            db.execute("INSERT INTO orders VALUES (44)")
            db.commit()
            db.execute("INSERT INTO orders VALUES (29)")
            path = snapshot(self.base, self.stamp)
            db.commit()
            with self.assertRaises(FileExistsError):
                snapshot(self.base, self.stamp)
        self.assertEqual([path], list(path.parent.iterdir()))
        with closing(sqlite3.connect(path)) as check:
            self.assertEqual([(44,)], check.execute("SELECT qty FROM orders").fetchall())

    def test_incomplete_snapshot_is_not_published(self):
        with self.assertRaises(FileNotFoundError):
            snapshot(self.base, self.stamp)
        self.source.write_bytes(b"not a database")
        with self.assertRaises(sqlite3.DatabaseError):
            snapshot(self.base, self.stamp)
        self.assertEqual([], list((self.base / "backups").iterdir()))
