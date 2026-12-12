from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()

# garment_type -> label stored on the record. "custom" takes its label from the user.
GARMENTS = {
    "blouse": "Blouse",
    "kurti": "Kurti",
    "salwar": "Salwar / Pant",
    "custom": "Custom",
}
UNITS = ("in", "cm")


class Timestamps:
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, server_default=db.func.now(), onupdate=db.func.now()
    )


class User(Timestamps, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), nullable=False, unique=True)
    password_hash = db.Column(db.String(255), nullable=False)

    def to_dict(self):
        return {"id": self.id, "name": self.name, "email": self.email}


class Customer(Timestamps, db.Model):
    __tablename__ = "customers"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = db.Column(db.String(120), nullable=False)
    mobile = db.Column(db.String(20), nullable=False)
    alt_mobile = db.Column(db.String(20))
    address = db.Column(db.Text)
    notes = db.Column(db.Text)

    records = db.relationship(
        "MeasurementRecord", back_populates="customer", cascade="all, delete-orphan", passive_deletes=True
    )

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "mobile": self.mobile,
            "alt_mobile": self.alt_mobile,
            "address": self.address,
            "notes": self.notes,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
        }


class MeasurementRecord(Timestamps, db.Model):
    __tablename__ = "measurement_records"

    id = db.Column(db.Integer, primary_key=True)
    customer_id = db.Column(
        db.Integer, db.ForeignKey("customers.id", ondelete="CASCADE"), nullable=False, index=True
    )
    garment_type = db.Column(db.String(20), nullable=False)
    garment_name = db.Column(db.String(80), nullable=False)
    unit = db.Column(db.String(2), nullable=False, default="in")
    measured_on = db.Column(db.Date, nullable=False)
    notes = db.Column(db.Text)

    customer = db.relationship("Customer", back_populates="records")
    values = db.relationship(
        "MeasurementRecordValue",
        back_populates="record",
        cascade="all, delete-orphan",
        passive_deletes=True,
        order_by="MeasurementRecordValue.position",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "customer_id": self.customer_id,
            "garment_type": self.garment_type,
            "garment_name": self.garment_name,
            "unit": self.unit,
            "measured_on": self.measured_on.isoformat(),
            "notes": self.notes,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat(),
            "values": [v.to_dict() for v in self.values],
        }


class MeasurementRecordValue(db.Model):
    """One measurement line. The label is copied in, so later template changes never alter history."""

    __tablename__ = "measurement_record_values"

    id = db.Column(db.Integer, primary_key=True)
    record_id = db.Column(
        db.Integer, db.ForeignKey("measurement_records.id", ondelete="CASCADE"), nullable=False, index=True
    )
    label = db.Column(db.String(80), nullable=False)
    value = db.Column(db.Numeric(8, 3))  # three decimals, so 1/8 inch (0.125) is exact
    position = db.Column(db.Integer, nullable=False, default=0)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, server_default=db.func.now())

    record = db.relationship("MeasurementRecord", back_populates="values")

    def to_dict(self):
        return {"label": self.label, "value": None if self.value is None else float(self.value)}


class ShopSettings(Timestamps, db.Model):
    __tablename__ = "shop_settings"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True
    )
    shop_name = db.Column(db.String(120), nullable=False, default="")
    phone = db.Column(db.String(20))
    address = db.Column(db.Text)
    logo = db.Column(db.Text)  # PNG/JPEG data URL, resized in the browser before upload
    default_unit = db.Column(db.String(2), nullable=False, default="in")

    def to_dict(self):
        return {
            "shop_name": self.shop_name,
            "phone": self.phone,
            "address": self.address,
            "logo": self.logo,
            "default_unit": self.default_unit,
        }
