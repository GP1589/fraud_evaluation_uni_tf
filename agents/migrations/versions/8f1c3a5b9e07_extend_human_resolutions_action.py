"""extend human_resolutions action values

Revision ID: 8f1c3a5b9e07
Revises: 1276e208c3d9
Create Date: 2026-08-04 21:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '8f1c3a5b9e07'
down_revision: Union[str, Sequence[str], None] = '5f8a2b3c4d5e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_CHECK_NAME = 'human_resolutions_action_check'
_MAX_VALUE_LEN = 9  # len('CHALLENGE') — el valor más largo del enum ampliado


def upgrade() -> None:
    """Amplía la columna y la constraint de `human_resolutions.action`.

    `HumanAction` pasa de `APPROVE`/`REJECT` a `APPROVE`/`REJECT`/`BLOCK`/
    `CHALLENGE`. La columna era `varchar(7)` (longitud del valor más largo
    previo) y `CHALLENGE` (9) no cabe, así que se amplía a `varchar(9)` — la
    misma longitud que el modelo genera. Se usa `IF EXISTS` porque la base
    desplegada no tiene constraint previa (el `Enum` original no la generó);
    los registros previos (`APPROVE`/`REJECT`) siguen siendo válidos.
    """
    op.execute(
        f'ALTER TABLE human_resolutions DROP CONSTRAINT IF EXISTS "{_CHECK_NAME}"'
    )
    op.alter_column(
        'human_resolutions',
        'action',
        type_=sa.String(length=_MAX_VALUE_LEN),
        existing_type=sa.String(length=7),
    )
    op.create_check_constraint(
        _CHECK_NAME,
        'human_resolutions',
        "action IN ('APPROVE', 'REJECT', 'BLOCK', 'CHALLENGE')",
    )


def downgrade() -> None:
    """Restaura la constraint y la longitud a los valores previos. Aditivo en
    datos: los registros con `BLOCK`/`CHALLENGE` quedarían fuera de la
    constraint y la longitud previa ya no los cubre; se documenta y se re-aplica
    la migración en vez de hacer downgrade (riesgo D2 del diseño)."""
    op.execute(
        f'ALTER TABLE human_resolutions DROP CONSTRAINT IF EXISTS "{_CHECK_NAME}"'
    )
    op.create_check_constraint(
        _CHECK_NAME,
        'human_resolutions',
        "action IN ('APPROVE', 'REJECT')",
    )
    op.alter_column(
        'human_resolutions',
        'action',
        type_=sa.String(length=7),
        existing_type=sa.String(length=_MAX_VALUE_LEN),
    )
