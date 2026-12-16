"""Use the connection supplied by python -m backend.storage."""
from alembic import context

context.configure(
    connection=context.config.attributes['connection'],
    version_table='tiq_schema_version',
    transactional_ddl=True,
)
with context.begin_transaction():
    context.run_migrations()
