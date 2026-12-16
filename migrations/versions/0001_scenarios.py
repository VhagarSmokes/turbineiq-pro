"""Isolated schema, independent of older emission_runs tables."""
from alembic import op
import sqlalchemy as sa

revision = '0001'
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        'tiq_scenarios',
        sa.Column('id', sa.Integer, primary_key=True),
        sa.Column('created', sa.DateTime(timezone=True), nullable=False),
        sa.Column('label', sa.String(80), nullable=False),
        sa.Column('sensors', sa.JSON, nullable=False),
        sa.Column('estimates', sa.JSON, nullable=False),
        sa.Column('model_hash', sa.String(64), nullable=False),
        sqlite_autoincrement=True,
    )


def downgrade():
    op.drop_table('tiq_scenarios')
