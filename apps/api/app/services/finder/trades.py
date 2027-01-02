"""The kinds of business people can search for, and how the open places dataset names them.

Each one is here for two reasons: one customer is worth a lot to it, so it can pay for a website, and a
website would take work off it, such as bookings, fees, quotes or listings. Salons, barbers, spas and
restaurants were removed for that reason. See docs/kinds-of-business.md for the numbers.
"""

import re
from dataclasses import dataclass

from app.models import Niche, Sector


@dataclass(frozen=True)
class Trade:
    niche: Niche
    # What to type into Google Maps to see the best known ones nearby.
    search: str
    categories: frozenset[str]
    sector: Sector | None = None


TRADES: dict[str, Trade] = {
    "clinics": Trade(
        Niche.CLINIC_SPA,
        "private hospitals and clinics",
        frozenset(
            {"hospital", "medical_center", "doctor", "doctors_office", "health_care", "outpatient_care_facility",
             "dental_clinic", "general_dentistry", "dentist", "cosmetic_dentist", "orthodontist",
             "vision_or_eye_care_clinic", "optometry", "fertility_clinic", "physical_therapy", "laboratory_testing",
             "diagnostic_services", "medical_service_organization", "medical_spa", "veterinarian"}
        ),
        Sector.CLINIC,
    ),
    "schools": Trade(
        Niche.SCHOOL,
        "private schools",
        frozenset(
            {"school", "private_school", "education", "preschool", "day_care_preschool", "elementary_school",
             "middle_school", "high_school", "religious_school", "montessori_school"}
        ),
        Sector.PRIVATE_SCHOOL,
    ),
    "training": Trade(
        Niche.SCHOOL,
        "training institutes",
        frozenset(
            {"educational_service", "specialty_school", "computer_coaching", "vocational_and_technical_school",
             "driving_school", "flight_school", "language_school", "music_school", "art_school", "cooking_school",
             "cosmetology_school", "tutoring_service", "test_preparation"}
        ),
    ),
    "hotels": Trade(
        Niche.HOTEL_SHORTLET,
        "hotels",
        frozenset(
            {"hotel", "lodging", "lodge", "service_apartment", "resort", "beach_resort", "bed_and_breakfast",
             "guest_house", "vacation_rental", "holiday_rental_home", "hostel"}
        ),
        Sector.HOTEL_SHORTLET,
    ),
    "event_centres": Trade(
        Niche.EVENT_CENTRE,
        "event centres",
        frozenset(
            {"event_venue", "venue_and_event_space", "party_and_event_planning", "wedding_planning", "wedding_venue",
             "banquet_hall", "conference_center", "auditorium", "caterer"}
        ),
        Sector.EVENT_CENTRE,
    ),
    "real_estate": Trade(
        Niche.CAR_PROPERTY,
        "real estate companies",
        frozenset(
            {"real_estate_agent", "real_estate_service", "real_estate", "commercial_real_estate", "home_developer",
             "property_management", "apartments", "real_estate_investment"}
        ),
        Sector.REAL_ESTATE,
    ),
    "construction": Trade(
        Niche.CONTRACTOR,
        "building contractors",
        frozenset(
            {"building_or_construction_service", "contractor", "engineering_service", "architectural_designer",
             "roofing", "windows_installation", "land_surveying", "custom_home_builder"}
        ),
        Sector.CONSTRUCTION,
    ),
    "solar": Trade(
        Niche.CONTRACTOR,
        "solar and inverter companies",
        frozenset(
            {"solar_installation", "energy_company", "b2b_energy_and_utility_service", "home_security",
             "hvac_service", "elevator_service"}
        ),
        Sector.SOLAR,
    ),
    # Few are listed. Around Lagos and Abeokuta the open data has about 20.
    "quarries": Trade(
        Niche.CONTRACTOR,
        "quarries and granite suppliers",
        frozenset({"b2b_mining", "granite_supplier"}),
        Sector.QUARRY,
    ),
    "manufacturing": Trade(
        Niche.CONTRACTOR,
        "manufacturing companies",
        frozenset({"manufacturer", "metal_fabricator", "industrial_company", "commercial_industrial"}),
        Sector.MANUFACTURING,
    ),
    "furniture": Trade(
        Niche.FURNITURE,
        "furniture and interior design companies",
        frozenset({"furniture_store", "interior_design", "home_improvement_store", "lighting_store"}),
    ),
    "law_firms": Trade(
        Niche.PROFESSIONAL,
        "law firms",
        frozenset(
            {"attorney_or_law_firm", "legal_service", "immigration_law", "personal_injury_law", "real_estate_law",
             "corporate_or_business_law"}
        ),
        Sector.LAW_FIRM,
    ),
    "consultants": Trade(
        Niche.PROFESSIONAL,
        "accounting and consulting firms",
        frozenset(
            {"accountant", "financial_advising", "b2b_business_management_service", "employment_agency",
             "insurance_agency"}
        ),
    ),
    "car_dealers": Trade(
        Niche.CAR_PROPERTY,
        "car dealers and auto workshops",
        frozenset(
            {"auto_dealer", "used_auto_dealer", "car_dealer", "used_car_dealer", "auto_company", "truck_dealer",
             "automotive_repair", "auto_body_shop", "truck_repair"}
        ),
        Sector.AUTO,
    ),
    "logistics": Trade(
        Niche.LOGISTICS,
        "logistics and cargo companies",
        frozenset({"freight_and_cargo_service", "shipping_center", "courier_and_delivery_service", "moving_service"}),
        Sector.LOGISTICS,
    ),
    "travel": Trade(
        Niche.TRAVEL,
        "travel agencies",
        frozenset(
            {"travel_service", "travel_company", "travel_agent", "tour_operator", "passport_and_visa_service",
             "car_rental_service"}
        ),
    ),
}  # fmt: skip


# What people pick to search every kind at once.
ALL_TRADES = "all"

# The same question for a lead that has a sector.
SECTOR_SEARCHES: dict[Sector, str] = {trade.sector: trade.search for trade in TRADES.values() if trade.sector}

# The same question for a lead added by hand, which has no kind from the list. Two of the types are too wide for it.
SEARCHES: dict[Niche, str] = {
    Niche.CLINIC_SPA: TRADES["clinics"].search,
    Niche.SCHOOL: TRADES["schools"].search,
    Niche.HOTEL_SHORTLET: TRADES["hotels"].search,
    Niche.EVENT_CENTRE: TRADES["event_centres"].search,
    Niche.CONTRACTOR: TRADES["construction"].search,
    Niche.FURNITURE: TRADES["furniture"].search,
    Niche.LOGISTICS: TRADES["logistics"].search,
    Niche.TRAVEL: TRADES["travel"].search,
}

# Run by the government, so nobody there can buy a website from a freelancer.
_PUBLIC = re.compile(
    r"\b(government|govt|ministry|federal|general hospital|state hospital|primary health|health cent(re|er) phc|phc|"
    r"lgea|l\.?g\.?a|local government|public school|community (primary|secondary|junior|senior|high)|"
    r"(junior|senior) (secondary|gramm[ae]r)|university teaching hospital|police|army|naval|air ?force)\b",
    re.IGNORECASE,
)


def is_public_body(name: str) -> bool:
    return bool(_PUBLIC.search(name))


def trades_for(*categories: str | None) -> list[str]:
    named = {category for category in categories if category}
    return [key for key, trade in TRADES.items() if trade.categories & named]
