"""The kinds of business people can search for, and how the open places dataset names them."""

from dataclasses import dataclass

from app.models import Niche


@dataclass(frozen=True)
class Trade:
    niche: Niche
    categories: frozenset[str]


TRADES: dict[str, Trade] = {
    "event_centres": Trade(
        Niche.EVENT_CENTRE,
        frozenset(
            {"event_venue", "venue_and_event_space", "party_and_event_planning", "wedding_planning", "wedding_venue",
             "banquet_hall", "conference_center", "music_venue"}
        ),
    ),
    "car_dealers": Trade(
        Niche.CAR_PROPERTY,
        frozenset({"auto_dealer", "used_auto_dealer", "car_dealer", "used_car_dealer", "auto_company"}),
    ),
    "real_estate": Trade(
        Niche.CAR_PROPERTY,
        frozenset(
            {"real_estate_agent", "real_estate_service", "real_estate", "commercial_real_estate", "home_developer",
             "property_management", "apartments", "real_estate_investment"}
        ),
    ),
    "salons": Trade(
        Niche.SALON_FOOD,
        frozenset({"beauty_salon", "hair_salon", "barber", "nail_salon", "skin_care_and_makeup", "hair_extensions"}),
    ),
    "restaurants": Trade(
        Niche.SALON_FOOD,
        frozenset(
            {"restaurant", "african_restaurant", "fast_food_restaurant", "bar_and_grill_restaurant", "cafe", "bakery",
             "caterer", "pizza_restaurant", "barbecue_restaurant", "chinese_restaurant", "seafood_restaurant",
             "food_delivery_service", "breakfast_and_brunch_restaurant", "lounge", "food_truck_stand"}
        ),
    ),
    "hotels": Trade(
        Niche.HOTEL_SHORTLET,
        frozenset(
            {"hotel", "lodging", "lodge", "service_apartment", "resort", "beach_resort", "bed_and_breakfast",
             "guest_house", "vacation_rental", "holiday_rental_home", "hostel"}
        ),
    ),
    "clinics": Trade(
        Niche.CLINIC_SPA,
        frozenset(
            {"dental_clinic", "general_dentistry", "dentist", "medical_center", "doctor", "health_care",
             "outpatient_care_facility", "vision_or_eye_care_clinic", "fertility_clinic", "physical_therapy",
             "veterinarian", "medical_service_organization"}
        ),
    ),
    "spas": Trade(Niche.CLINIC_SPA, frozenset({"spa", "day_spa", "health_spa", "medical_spa", "massage_therapy"})),
}  # fmt: skip


# What people pick to search every kind at once.
ALL_TRADES = "all"


def trades_for(*categories: str | None) -> list[str]:
    named = {category for category in categories if category}
    return [key for key, trade in TRADES.items() if trade.categories & named]
