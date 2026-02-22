"""
Safe SQLite migration utility.
Adds missing columns and tables to existing databases without data loss.
Called on every startup — idempotent (safe to run multiple times).
"""
import json
from sqlalchemy import text, inspect
from app.utils.logger import get_logger

logger = get_logger("migrate")


def run_migrations(engine):
    """Add any missing columns/tables to existing SQLite database."""
    with engine.connect() as conn:
        _add_missing_columns(conn, engine)
        _create_missing_tables(conn, engine)
        conn.commit()
    logger.info("Database migration check complete")


def _table_exists(engine, table_name: str) -> bool:
    inspector = inspect(engine)
    return table_name in inspector.get_table_names()


def _column_exists(engine, table_name: str, column_name: str) -> bool:
    inspector = inspect(engine)
    if table_name not in inspector.get_table_names():
        return False
    cols = [c["name"] for c in inspector.get_columns(table_name)]
    return column_name in cols


def _safe_add_column(conn, engine, table: str, column: str, definition: str):
    if not _table_exists(engine, table):
        return  # table doesn't exist yet, create_all will handle it
    if not _column_exists(engine, table, column):
        try:
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {definition}"))
            logger.info(f"  + {table}.{column}")
        except Exception as e:
            logger.warning(f"  ! Could not add {table}.{column}: {e}")


def _add_missing_columns(conn, engine):
    """Add all new columns introduced in v2."""
    # servers table
    _safe_add_column(conn, engine, "servers", "maintenance_mode", "BOOLEAN DEFAULT 0")

    # assignments table — threshold overrides
    _safe_add_column(conn, engine, "assignments", "cpu_override",  "FLOAT")
    _safe_add_column(conn, engine, "assignments", "ram_override",  "FLOAT")
    _safe_add_column(conn, engine, "assignments", "disk_override", "FLOAT")

    # email_settings — escalation
    _safe_add_column(conn, engine, "email_settings", "escalation_email",          "VARCHAR")
    _safe_add_column(conn, engine, "email_settings", "escalation_delay_minutes",  "INTEGER DEFAULT 30")

    # monitoring_logs — assignment_id (may be missing in v1)
    _safe_add_column(conn, engine, "monitoring_logs", "assignment_id", "INTEGER")

    # audit_logs — enhanced fields
    _safe_add_column(conn, engine, "audit_logs", "entity_type",    "VARCHAR")
    _safe_add_column(conn, engine, "audit_logs", "entity_id",      "INTEGER")
    _safe_add_column(conn, engine, "audit_logs", "ip_address",     "VARCHAR")
    _safe_add_column(conn, engine, "audit_logs", "metadata_json",  "TEXT")


def _create_missing_tables(conn, engine):
    """Create new tables introduced in v2 if they don't exist."""
    if not _table_exists(engine, "server_tags"):
        conn.execute(text("""
            CREATE TABLE server_tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name VARCHAR NOT NULL UNIQUE,
                color VARCHAR DEFAULT '#22d3ee',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        logger.info("  + table: server_tags")

    if not _table_exists(engine, "server_tag_mapping"):
        conn.execute(text("""
            CREATE TABLE server_tag_mapping (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
                tag_id INTEGER NOT NULL REFERENCES server_tags(id) ON DELETE CASCADE
            )
        """))
        logger.info("  + table: server_tag_mapping")

    if not _table_exists(engine, "alert_history"):
        conn.execute(text("""
            CREATE TABLE alert_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
                template_id INTEGER NOT NULL,
                assignment_id INTEGER,
                previous_status VARCHAR,
                current_status VARCHAR NOT NULL,
                alert_type VARCHAR NOT NULL,
                acknowledged BOOLEAN DEFAULT 0,
                acknowledged_by VARCHAR,
                ack_comment VARCHAR,
                acknowledged_at DATETIME,
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_alert_history_server ON alert_history(server_id)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_alert_history_ts ON alert_history(timestamp)"))
        logger.info("  + table: alert_history")

    # Indexes on monitoring_logs (safe — IF NOT EXISTS)
    try:
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_logs_server_checked ON monitoring_logs(server_id, checked_at)"))
        conn.execute(text("CREATE INDEX IF NOT EXISTS ix_logs_status_checked ON monitoring_logs(status, checked_at)"))
    except Exception:
        pass
