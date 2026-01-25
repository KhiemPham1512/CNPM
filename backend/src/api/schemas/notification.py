from marshmallow import Schema, fields


class NotificationResponseSchema(Schema):
    """Schema for notification response."""

    noti_id = fields.Int(required=True)
    user_id = fields.Int(required=True)
    type = fields.Str(required=True)
    title = fields.Str(required=True)
    body = fields.Str(required=True)
    ref_entity = fields.Str(allow_none=True)
    ref_id = fields.Str(allow_none=True)
    is_read = fields.Bool(required=True)
    created_at = fields.Raw(required=True)

