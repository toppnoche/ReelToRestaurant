"""
SQLAlchemy ORM models for the Share Reel system.
"""

from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, nullable=False)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    saved_reels = relationship("SavedReel", back_populates="user", cascade="all, delete-orphan")


class SavedReel(Base):
    __tablename__ = "saved_reels"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    reel_url = Column(String(512), nullable=False)
    reel_id = Column(String(64), nullable=True)
    creator = Column(String(120), nullable=True)
    caption = Column(Text, nullable=True)
    status = Column(String(32), default="processing")  # processing | completed | failed
    processed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="saved_reels")
    restaurants = relationship("SavedRestaurant", back_populates="saved_reel", cascade="all, delete-orphan")


class SavedRestaurant(Base):
    __tablename__ = "saved_restaurants"

    id = Column(Integer, primary_key=True, index=True)
    saved_reel_id = Column(Integer, ForeignKey("saved_reels.id"), nullable=False)
    restaurant_name = Column(String(255), nullable=False)
    city = Column(String(120), nullable=True)
    extracted_address = Column(String(512), nullable=True)
    eazydiner_address = Column(String(512), nullable=True)
    eazydiner_id = Column(Integer, nullable=True)
    match_confidence = Column(Float, nullable=True)

    saved_reel = relationship("SavedReel", back_populates="restaurants")
    dishes = relationship("SavedDish", back_populates="restaurant", cascade="all, delete-orphan")


class SavedDish(Base):
    __tablename__ = "saved_dishes"

    id = Column(Integer, primary_key=True, index=True)
    saved_restaurant_id = Column(Integer, ForeignKey("saved_restaurants.id"), nullable=False)
    dish_name = Column(String(255), nullable=False)
    detected_from = Column(String(32), nullable=True)  # caption | video | audio

    restaurant = relationship("SavedRestaurant", back_populates="dishes")
