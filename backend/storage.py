"""Private scenario persistence. API exports record IDs, never database URLs."""
from datetime import datetime, timezone
import os
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import JSON, DateTime, String, create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, Session
from sqlalchemy.pool import NullPool

ROOT = Path(__file__).resolve().parents[1]


class Base(DeclarativeBase):
    pass


class Run(Base):
    __tablename__ = 'tiq_scenarios'
    id: Mapped[int] = mapped_column(primary_key=True)
    created: Mapped[datetime] = mapped_column(DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc))
    label: Mapped[str] = mapped_column(String(80), default='')
    sensors: Mapped[list] = mapped_column(JSON)
    estimates: Mapped[dict] = mapped_column(JSON)
    model_hash: Mapped[str] = mapped_column(String(64))

    def output(self):
        timestamp = self.created
        if timestamp.tzinfo is None:
            timestamp = timestamp.replace(tzinfo=timezone.utc)
        return dict(id=self.id, created=timestamp.isoformat(), label=self.label,
                    values=self.sensors, results=self.estimates, model=self.model_hash)


def build_engine():
    raw = os.getenv('DATABASE_URL') or f"sqlite:///{(ROOT / 'turbineiq.sqlite3').as_posix()}"
    url = make_url(raw)
    options = {}
    if url.get_backend_name() in ('postgres', 'postgresql'):
        url = url.set(drivername='postgresql+psycopg')
        options = {'prepare_threshold': None, 'connect_timeout': 10}
    elif url.get_backend_name() != 'sqlite' or not url.database or url.database == ':memory:':
        raise ValueError('Use file-backed SQLite or PostgreSQL.')
    return create_engine(url, poolclass=NullPool, connect_args=options, hide_parameters=True)


def migrate(engine):
    cfg = Config()
    cfg.set_main_option('script_location', str(ROOT / 'migrations').replace('%', '%%'))
    with engine.begin() as connection:
        cfg.attributes['connection'] = connection
        command.upgrade(cfg, 'head')


engine = build_engine()


def session():
    with Session(engine, expire_on_commit=False) as db:
        yield db


if __name__ == '__main__':
    migrate(engine)
    print('TurbineIQ schema is current.')
