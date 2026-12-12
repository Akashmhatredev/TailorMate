import re

from flask import request


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message = message
        self.status = status


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError("Send a JSON object.")
    return data


def text(data, key, label, max_len, required=False):
    """Trimmed string from the request body, or None when empty."""
    value = data.get(key)
    if value is None:
        value = ""
    if not isinstance(value, str):
        raise ApiError(f"{label} must be text.")
    value = value.strip()
    if not value:
        if required:
            raise ApiError(f"{label} is required.")
        return None
    if len(value) > max_len:
        raise ApiError(f"{label} must be {max_len} characters or fewer.")
    return value


def phone(data, key, label, required=False):
    """Phone number stored without spaces or dashes so search by digits always matches."""
    value = text(data, key, label, 30, required)
    if value is None:
        return None
    value = normalize_phone(value)
    if not re.fullmatch(r"\+?\d{7,15}", value):
        raise ApiError(f"{label} must be 7 to 15 digits.")
    return value


def normalize_phone(value):
    return re.sub(r"[\s\-().]", "", value)
