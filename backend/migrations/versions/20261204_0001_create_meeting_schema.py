"""Create meeting persistence schema."""

from alembic import op
import sqlalchemy as sa

revision = "20261204_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("meetings",
        sa.Column("id", sa.String(128), primary_key=True),
        sa.Column("title", sa.String(500), nullable=False),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True)),
        sa.Column("duration_seconds", sa.Integer()),
        sa.Column("recording_reference", sa.Text()),
        sa.Column("recording_mime_type", sa.String(128)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_table("speakers",
        sa.Column("id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("speaker_key", sa.String(128), nullable=False),
        sa.Column("display_name", sa.String(200)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("meeting_id", "speaker_key", name="uq_speakers_meeting_key"))
    op.create_table("transcript_segments",
        sa.Column("id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("speaker_id", sa.BigInteger(), sa.ForeignKey("speakers.id", ondelete="SET NULL")),
        sa.Column("provider_segment_id", sa.String(256), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("start_ms", sa.BigInteger(), nullable=False),
        sa.Column("end_ms", sa.BigInteger(), nullable=False),
        sa.Column("is_final", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("sequence_number", sa.Integer()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("meeting_id", "provider_segment_id", name="uq_transcript_meeting_provider_segment"))
    op.create_index("ix_transcript_meeting_start_ms", "transcript_segments", ["meeting_id", "start_ms"])
    op.create_table("meeting_summaries",
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("content", sa.Text(), nullable=False, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_table("decisions",
        sa.Column("id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_index("ix_decisions_meeting_id", "decisions", ["meeting_id"])
    op.create_table("action_items",
        sa.Column("id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("owner", sa.String(200)),
        sa.Column("due_at", sa.DateTime(timezone=True)),
        sa.Column("is_complete", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_index("ix_action_items_meeting_id", "action_items", ["meeting_id"])
    op.create_table("share_links",
        sa.Column("id", sa.BigInteger(), autoincrement=True, primary_key=True),
        sa.Column("meeting_id", sa.String(128), sa.ForeignKey("meetings.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(128), nullable=False, unique=True),
        sa.Column("expires_at", sa.DateTime(timezone=True)),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False))
    op.create_index("ix_share_links_meeting_id", "share_links", ["meeting_id"])


def downgrade() -> None:
    op.drop_index("ix_share_links_meeting_id", table_name="share_links")
    op.drop_table("share_links")
    op.drop_index("ix_action_items_meeting_id", table_name="action_items")
    op.drop_table("action_items")
    op.drop_index("ix_decisions_meeting_id", table_name="decisions")
    op.drop_table("decisions")
    op.drop_table("meeting_summaries")
    op.drop_index("ix_transcript_meeting_start_ms", table_name="transcript_segments")
    op.drop_table("transcript_segments")
    op.drop_table("speakers")
    op.drop_table("meetings")
